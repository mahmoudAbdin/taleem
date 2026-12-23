import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
  type MfaStore,
  type SessionRecord,
  type SessionStore,
  type TotpRecord,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, gt, isNull, lt, lte, or, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import {
  emailTokens,
  mfaAuthenticators,
  mfaFailures,
  mfaRecoveryCodes,
  sessions,
} from '../database/schema.js';

const MINUTE = 60_000;
export const ADMIN_IDLE = 30 * MINUTE;
export const ADMIN_ABSOLUTE = 12 * 60 * MINUTE;

/**
 * Keeps sessions, authenticators and email links in PostgreSQL. Adapted from the NestJS guide
 * (docs.nestjs.com/security/authentication). Whatever decides that something works once is a single
 * conditional statement, so it holds with several copies of the API.
 */
@Injectable()
export class AuthenticationStore
  implements SessionStore, MfaStore, EmailTokenStore
{
  /** Waiting email links kept at most: anyone can create them. */
  protected readonly maxPending: number = 100_000;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this, mfa: this, emailTokens: this });
  }

  // Sessions

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.id, id));
    return row && !isStaleAdmin(row) ? withoutNulls(row) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    await this.db.insert(sessions).values(record);
    await this.db
      .delete(sessions)
      .where(lte(sessions.expiresAt, record.createdAt));
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.db
      .update(sessions)
      .set({ lastActiveAt })
      .where(and(eq(sessions.id, id), lt(sessions.lastActiveAt, lastActiveAt)));
  }

  async deleteSession(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(sessions)
      .where(eq(sessions.id, id))
      .returning({ id: sessions.id });
    return deleted.length > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, userId));
    return rows.map(withoutNulls);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.userId, userId));
  }

  // Authenticator apps, recovery codes and wrong codes

  async getTotp(userId: string): Promise<TotpRecord | undefined> {
    const [row] = await this.db
      .select()
      .from(mfaAuthenticators)
      .where(eq(mfaAuthenticators.userId, userId));
    if (!row) return undefined;
    const { userId: _, ...totp } = row;
    return withoutNulls(totp);
  }

  async saveTotp(userId: string, record: TotpRecord | null): Promise<void> {
    if (!record) {
      await this.db
        .delete(mfaAuthenticators)
        .where(eq(mfaAuthenticators.userId, userId));
      return;
    }
    const values = {
      secret: record.secret,
      confirmed: record.confirmed,
      pendingSecret: record.pendingSecret ?? null,
    };
    await this.db
      .insert(mfaAuthenticators)
      .values({ userId, ...values, lastUsedStep: record.lastUsedStep })
      .onConflictDoUpdate({
        target: mfaAuthenticators.userId,
        // Never lower the used step: the record may have been read before a code was used.
        set: {
          ...values,
          lastUsedStep: sql`greatest(${mfaAuthenticators.lastUsedStep}, excluded.last_used_step)`,
        },
      });
  }

  async claimTotpStep(userId: string, step: number): Promise<boolean> {
    const claimed = await this.db
      .update(mfaAuthenticators)
      .set({ lastUsedStep: step })
      .where(
        and(
          eq(mfaAuthenticators.userId, userId),
          or(
            isNull(mfaAuthenticators.lastUsedStep),
            lt(mfaAuthenticators.lastUsedStep, step),
          ),
        ),
      )
      .returning({ userId: mfaAuthenticators.userId });
    return claimed.length === 1;
  }

  async saveRecoveryCodes(userId: string, hashes: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(mfaRecoveryCodes)
        .where(eq(mfaRecoveryCodes.userId, userId));
      if (hashes.length > 0) {
        await tx
          .insert(mfaRecoveryCodes)
          .values(
            [...new Set(hashes)].map((codeHash) => ({ userId, codeHash })),
          );
      }
    });
  }

  async consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
    const consumed = await this.db
      .delete(mfaRecoveryCodes)
      .where(
        and(
          eq(mfaRecoveryCodes.userId, userId),
          eq(mfaRecoveryCodes.codeHash, hash),
        ),
      )
      .returning({ userId: mfaRecoveryCodes.userId });
    return consumed.length === 1;
  }

  countRecoveryCodes(userId: string): Promise<number> {
    return this.db.$count(
      mfaRecoveryCodes,
      eq(mfaRecoveryCodes.userId, userId),
    );
  }

  async recordMfaFailure(
    userId: string,
    windowMs: number,
    now: number,
  ): Promise<number> {
    // Insert, then count, without a transaction: every attempt counts itself and all before it.
    await this.db
      .insert(mfaFailures)
      .values({ userId, failedAt: new Date(now) });
    const failures = await this.countMfaFailures(userId, windowMs, now);
    await this.db
      .delete(mfaFailures)
      .where(lte(mfaFailures.failedAt, new Date(now - windowMs)));
    return failures;
  }

  countMfaFailures(
    userId: string,
    windowMs: number,
    now: number,
  ): Promise<number> {
    return this.db.$count(
      mfaFailures,
      and(
        eq(mfaFailures.userId, userId),
        gt(mfaFailures.failedAt, new Date(now - windowMs)),
      ),
    );
  }

  async clearMfaFailures(userId: string): Promise<void> {
    await this.db.delete(mfaFailures).where(eq(mfaFailures.userId, userId));
  }

  // Verification and password reset links

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    await this.db.insert(emailTokens).values(record);
    await this.db
      .delete(emailTokens)
      .where(lte(emailTokens.expiresAt, record.createdAt));
    const [cutoff] = await this.db
      .select({ expiresAt: emailTokens.expiresAt })
      .from(emailTokens)
      .orderBy(desc(emailTokens.expiresAt))
      .limit(1)
      .offset(this.maxPending);
    if (cutoff)
      await this.db
        .delete(emailTokens)
        .where(lte(emailTokens.expiresAt, cutoff.expiresAt));
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const [row] = await this.db
      .delete(emailTokens)
      .where(and(eq(emailTokens.id, id), eq(emailTokens.purpose, purpose)))
      .returning();
    return row && withoutNulls(row);
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.db
      .delete(emailTokens)
      .where(
        and(eq(emailTokens.userId, userId), eq(emailTokens.purpose, purpose)),
      );
  }
}

/** Admin sessions end sooner than the module's own limits (ADR 0010). */
export function isStaleAdmin(
  session: Pick<SessionRecord, 'createdAt' | 'lastActiveAt'> & {
    metadata?: Record<string, unknown> | null;
  },
  now = Date.now(),
): boolean {
  if (session.metadata?.role !== 'admin') return false;
  return (
    now - session.lastActiveAt.getTime() >= ADMIN_IDLE ||
    now - session.createdAt.getTime() >= ADMIN_ABSOLUTE
  );
}

/** A row without its NULL columns: the package's records leave optional fields out. */
type WithoutNulls<T> = {
  [K in keyof T as null extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

function withoutNulls<T extends object>(row: T): WithoutNulls<T> {
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== null),
  ) as WithoutNulls<T>;
}
