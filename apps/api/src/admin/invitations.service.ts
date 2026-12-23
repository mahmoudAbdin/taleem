import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gt } from 'drizzle-orm';
import { AuthService } from '../auth/auth.service.js';
import { assertGoodPassword } from '../auth/password-policy.js';
import { apiError } from '../common/api-error.js';
import { randomToken, sha256 } from '../common/crypto.js';
import { env } from '../config/env.js';
import { type Database, isUniqueViolation } from '../database/database.js';
import { adminAudit, adminInvitations, users } from '../database/schema.js';
import type { Locale } from '../emails/email-content.js';
import { EmailsService } from '../emails/emails.service.js';
import { toUser, type User } from '../users/user.js';
import { emailTaken, UsersRepository } from '../users/users.repository.js';

const HOURS = 48;

@Injectable()
export class InvitationsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly users: UsersRepository,
    private readonly emails: EmailsService,
    private readonly auth: AuthService,
  ) {}

  /** Inviting the same address again replaces the earlier invitation. */
  async invite(
    admin: User,
    email: string,
    locale: Locale,
  ): Promise<{ expiresAt: string }> {
    const { url, expiresAt } = await this.create(email, locale, admin.id);
    await this.emails.send(email, locale, { kind: 'admin-invitation', url });
    return { expiresAt: expiresAt.toISOString() };
  }

  /** For the command line: works only while there is no admin. Returns the link instead of sending it. */
  async inviteFirst(email: string, locale: Locale): Promise<string> {
    if ((await this.db.$count(users, eq(users.role, 'admin'))) > 0) {
      throw new Error('There is already an admin. Ask them to invite others.');
    }
    return (await this.create(email, locale, null)).url;
  }

  async list() {
    const rows = await this.db
      .select({
        email: adminInvitations.email,
        expiresAt: adminInvitations.expiresAt,
      })
      .from(adminInvitations)
      .where(gt(adminInvitations.expiresAt, new Date()))
      .orderBy(desc(adminInvitations.createdAt))
      .limit(100);
    return rows.map((row) => ({
      email: row.email,
      expiresAt: row.expiresAt.toISOString(),
    }));
  }

  /** The link proves the address, so the account starts verified. Two-step login is set up next. */
  async accept(token: string, name: string, password: string): Promise<User> {
    const valid = and(
      eq(adminInvitations.tokenHash, sha256(token)),
      gt(adminInvitations.expiresAt, new Date()),
    );
    const [invitation] = await this.db
      .select()
      .from(adminInvitations)
      .where(valid);
    if (!invitation) throw invalidLink();
    assertGoodPassword(password, {
      name,
      email: invitation.email,
      role: 'admin',
    });
    const passwordHash = await this.auth.hash(password);

    const user = await this.db
      .transaction(async (tx) => {
        // Deleting is what uses the invitation: of two requests at once, one gets the row.
        const [used] = await tx
          .delete(adminInvitations)
          .where(valid)
          .returning();
        if (!used) throw invalidLink();
        const [row] = await tx
          .insert(users)
          .values({
            email: used.email,
            locale: used.locale,
            emailVerified: true,
            passwordHash,
            name,
            role: 'admin',
          })
          .returning();
        await tx.insert(adminAudit).values({
          adminId: row.id,
          action: 'admin.joined',
          details: { email: used.email, invitedBy: used.invitedBy },
        });
        return toUser(row);
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error) ? emailTaken() : error;
      });
    await this.auth.startSession(user);
    return user;
  }

  private async create(
    email: string,
    locale: Locale,
    invitedBy: string | null,
  ) {
    if (await this.users.findRow({ email })) throw emailTaken();
    const token = randomToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + HOURS * 3_600_000);
    const values = {
      locale,
      tokenHash: sha256(token),
      invitedBy,
      createdAt: now,
      expiresAt,
    };
    await this.db.transaction(async (tx) => {
      await tx
        .insert(adminInvitations)
        .values({ email, ...values })
        .onConflictDoUpdate({ target: adminInvitations.email, set: values });
      await tx
        .insert(adminAudit)
        .values({
          adminId: invitedBy ?? 'command-line',
          action: 'admin.invited',
          details: { email },
        });
    });
    return {
      url: `${env().WEB_URL}/${locale}/admin/join#token=${token}`,
      expiresAt,
    };
  }
}

const invalidLink = () =>
  apiError(400, 'invalid_link', 'This invitation is wrong, used or expired');
