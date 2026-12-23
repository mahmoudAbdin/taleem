import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  AuthenticationStorage,
  EmailVerificationHandler,
  type EmailVerificationLink,
  EmailVerificationService,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import { apiError } from '../common/api-error.js';
import { equalHashes, keyedHash } from '../common/crypto.js';
import { env } from '../config/env.js';
import type { Database } from '../database/database.js';
import { emailCodes } from '../database/schema.js';
import { EmailsService } from '../emails/emails.service.js';
import { LimitsService } from '../limits/limits.service.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

const CODE_MINUTES = 15;
const MAX_WRONG_CODES = 5;

const codeHash = (userId: string, email: string, code: string) =>
  keyedHash('email-code', `${userId}|${email}|${code}`);

/** Adds the 6-digit code to each verification link and sends both in one email. */
@Injectable()
export class VerificationHandler extends EmailVerificationHandler {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly emails: EmailsService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink): Promise<void> {
    const user = await this.users.findActive(link.userId);
    if (!user) return;
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const values = {
      email: link.email,
      codeHash: codeHash(link.userId, link.email, code),
      attempts: 0,
      expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000),
    };
    await this.db
      .insert(emailCodes)
      .values({ userId: link.userId, ...values })
      .onConflictDoUpdate({ target: emailCodes.userId, set: values });
    await this.emails.send(link.email, user.locale, {
      kind: 'verify',
      code,
      url: webLink(user.locale, 'verify-email', link.url),
    });
  }

  markVerified(userId: string, email: string): Promise<boolean> {
    return this.users.markVerified(userId, email);
  }
}

@Injectable()
export class VerificationService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly links: EmailVerificationService,
    private readonly storage: AuthenticationStorage,
    private readonly users: UsersRepository,
    private readonly limits: LimitsService,
  ) {}

  /** Sends a new code and link to the address waiting to be verified. Earlier ones stop working. */
  async send(user: User): Promise<void> {
    const email = user.pendingEmail ?? (user.emailVerified ? null : user.email);
    if (!email)
      throw apiError(409, 'already_verified', 'This email is already verified');
    await this.limits.take(
      { key: `verify-minute:${user.id}`, max: 1, seconds: 60 },
      { key: `verify-hour:${user.id}`, max: 5, seconds: 3600 },
      { key: `verify-day:${user.id}`, max: 10, seconds: 86_400 },
    );
    await this.storage.emailTokens.deleteUserEmailTokens(
      user.id,
      'email-verification',
    );
    await this.links.send({ id: user.id, email });
  }

  async verifyCode(user: User, code: string): Promise<void> {
    // Counted before it is checked, in one statement: parallel guesses each use up an attempt.
    const [row] = await this.db
      .update(emailCodes)
      .set({ attempts: sql`${emailCodes.attempts} + 1` })
      .where(
        and(
          eq(emailCodes.userId, user.id),
          lt(emailCodes.attempts, MAX_WRONG_CODES),
          gt(emailCodes.expiresAt, new Date()),
        ),
      )
      .returning();
    if (!row) throw invalidCode(0);
    if (!equalHashes(row.codeHash, codeHash(user.id, row.email, code))) {
      throw invalidCode(MAX_WRONG_CODES - row.attempts);
    }
    if (!(await this.users.markVerified(user.id, row.email)))
      throw invalidCode(0);
    await this.storage.emailTokens.deleteUserEmailTokens(
      user.id,
      'email-verification',
    );
  }

  async verifyLink(token: string): Promise<void> {
    if (!(await this.links.verify(token))) {
      throw apiError(
        400,
        'invalid_link',
        'This link is wrong, used or expired',
      );
    }
  }
}

/** `attemptsLeft: 0` means a new code is needed. */
const invalidCode = (attemptsLeft: number) =>
  apiError(400, 'invalid_code', 'Wrong or expired code', { attemptsLeft });

/**
 * The website page for an email link, in the person's language. The token goes after `#`, which
 * browsers never send to servers, so it stays out of logs.
 */
export function webLink(locale: string, page: string, link: string): string {
  const token = new URL(link).searchParams.get('token') ?? '';
  return `${env().WEB_URL}/${locale}/${page}#token=${encodeURIComponent(token)}`;
}
