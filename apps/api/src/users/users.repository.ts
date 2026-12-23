import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { apiError } from '../common/api-error.js';
import { type Database, isUniqueViolation } from '../database/database.js';
import { emailCodes, sessions, users } from '../database/schema.js';
import { toUser, type User, type UserRow } from './user.js';

export const emailTaken = () =>
  apiError(409, 'email_taken', 'This email already has an account');

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(values: typeof users.$inferInsert): Promise<User> {
    try {
      const [row] = await this.db.insert(users).values(values).returning();
      return toUser(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw emailTaken();
      throw error;
    }
  }

  /** `null` for someone who is gone or suspended: their sessions stop working at once. */
  async findActive(id: string): Promise<User | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.suspendedAt)));
    return row ? toUser(row) : null;
  }

  async findRow(
    where: { id: string } | { email: string },
  ): Promise<UserRow | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(
        'id' in where ? eq(users.id, where.id) : eq(users.email, where.email),
      );
    return row;
  }

  async update(
    id: string,
    changes: Partial<
      Pick<
        UserRow,
        | 'name'
        | 'locale'
        | 'shareProfileViews'
        | 'passwordHash'
        | 'pendingEmail'
      >
    >,
  ): Promise<User | null> {
    const [row] = await this.db
      .update(users)
      .set(changes)
      .where(eq(users.id, id))
      .returning();
    return row ? toUser(row) : null;
  }

  /** Marks the address verified if it is still the user's current or waiting one, and drops the code. */
  async markVerified(id: string, email: string): Promise<boolean> {
    try {
      const updated = await this.db.transaction(async (tx) => {
        const rows = await tx
          .update(users)
          .set({
            email,
            emailVerified: true,
            pendingEmail: sql`case when ${users.pendingEmail} = ${email} then null else ${users.pendingEmail} end`,
          })
          .where(
            and(
              eq(users.id, id),
              or(eq(users.email, email), eq(users.pendingEmail, email)),
            ),
          )
          .returning({ id: users.id });
        if (rows.length)
          await tx
            .delete(emailCodes)
            .where(and(eq(emailCodes.userId, id), eq(emailCodes.email, email)));
        return rows;
      });
      return updated.length === 1;
    } catch (error) {
      // Someone else registered the new address while it was waiting.
      if (isUniqueViolation(error)) return false;
      throw error;
    }
  }

  async deleteUnverifiedBefore(date: Date): Promise<number> {
    return this.db.transaction(async (tx) => {
      const deleted = await tx
        .delete(users)
        .where(
          and(
            eq(users.emailVerified, false),
            lt(users.createdAt, date),
            ne(users.role, 'admin'),
          ),
        )
        .returning({ id: users.id });
      for (const { id } of deleted)
        await tx.delete(sessions).where(eq(sessions.userId, id));
      return deleted.length;
    });
  }
}
