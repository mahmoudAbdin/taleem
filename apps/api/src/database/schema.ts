// The database tables. After a change: npm run db:generate -w apps/api -- --name=<what_changed>,
// then read the SQL in apps/api/drizzle before committing it.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const at = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

export const userRole = pgEnum('user_role', ['student', 'teacher', 'admin']);
export const userLocale = pgEnum('user_locale', ['ar', 'en']);

export const users = pgTable(
  'users',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    // Always trimmed, lowercased and in Unicode NFC (see normalizeEmail).
    email: text('email').notNull().unique(),
    // A new address waiting to be verified. The old one keeps working until then.
    pendingEmail: text('pending_email'),
    emailVerified: boolean('email_verified').notNull().default(false),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    role: userRole('role').notNull(),
    locale: userLocale('locale').notNull().default('ar'),
    // INV-9: off means teachers never learn who viewed their profile.
    shareProfileViews: boolean('share_profile_views').notNull().default(true),
    suspendedAt: at('suspended_at'),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Serves the daily clean-up of accounts that never verified.
    index('users_unverified_created_at_idx')
      .on(table.createdAt)
      .where(sql`not ${table.emailVerified}`),
    check('users_email_lowercase', sql`${table.email} = lower(${table.email})`),
  ],
);

/** The 6-digit code of the latest verification email. One per user: a new one replaces the old. */
export const emailCodes = pgTable('email_codes', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  // HMAC-SHA256 with AUTH_SECRET: a copy of the database alone doesn't reveal codes.
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: at('expires_at').notNull(),
});

export const adminInvitations = pgTable('admin_invitations', {
  id: uuid('id')
    .primaryKey()
    .default(sql`uuidv7()`),
  email: text('email').notNull().unique(),
  locale: userLocale('locale').notNull().default('ar'),
  tokenHash: text('token_hash').notNull().unique(),
  // Null for the first admin, who is invited from the server's command line.
  invitedBy: uuid('invited_by').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: at('created_at').notNull().defaultNow(),
  expiresAt: at('expires_at').notNull(),
});

/** Who did what as an admin. Rows are only ever added. */
export const adminAudit = pgTable(
  'admin_audit',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    // Kept as text without a foreign key, so the record outlives the account.
    adminId: text('admin_id').notNull(),
    action: text('action').notNull(),
    details: jsonb('details')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    at: at('at').notNull().defaultNow(),
  },
  (table) => [index('admin_audit_admin_id_at_idx').on(table.adminId, table.at)],
);

// Sign-in state kept for @nestjs/authentication by AuthenticationStore (src/auth).
// Sessions and links are stored by their SHA-256; authenticator secrets arrive encrypted.

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
    lastActiveAt: at('last_active_at').notNull(),
    mfa: text('mfa', { enum: ['pending', 'verified'] }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  },
  (table) => [
    index('sessions_user_id_idx').on(table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

export const mfaAuthenticators = pgTable('mfa_authenticators', {
  userId: text('user_id').primaryKey(),
  secret: text('secret').notNull(),
  confirmed: boolean('confirmed').notNull(),
  pendingSecret: text('pending_secret'),
  lastUsedStep: integer('last_used_step'),
});

export const mfaRecoveryCodes = pgTable(
  'mfa_recovery_codes',
  {
    userId: text('user_id').notNull(),
    codeHash: text('code_hash').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.codeHash] })],
);

export const mfaFailures = pgTable(
  'mfa_failures',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    userId: text('user_id').notNull(),
    failedAt: at('failed_at').notNull(),
  },
  (table) => [
    index('mfa_failures_user_id_failed_at_idx').on(
      table.userId,
      table.failedAt,
    ),
    index('mfa_failures_failed_at_idx').on(table.failedAt),
  ],
);

export const emailTokens = pgTable(
  'email_tokens',
  {
    id: text('id').primaryKey(),
    purpose: text('purpose', {
      enum: ['password-reset', 'email-verification'],
    }).notNull(),
    userId: text('user_id').notNull(),
    email: text('email').notNull(),
    fingerprint: text('fingerprint'),
    createdAt: at('created_at').notNull(),
    expiresAt: at('expires_at').notNull(),
  },
  (table) => [
    index('email_tokens_user_id_purpose_idx').on(table.userId, table.purpose),
    index('email_tokens_expires_at_idx').on(table.expiresAt),
  ],
);
