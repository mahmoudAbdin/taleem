// The database tables. After a change: npm run db:generate -w apps/api -- --name=<what_changed>,
// then read the SQL in apps/api/drizzle before committing it.
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/** What students can choose: sound only, small video, clear video. */
export type LessonVersion = 'audio' | 'light' | 'clear';
export type LessonFailure =
  | 'not_media'
  | 'no_sound'
  | 'too_long'
  | 'conversion_failed'
  | 'upload_expired';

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

/** Subjects, managed by admins. Ids are part of public addresses and never change. */
export const subjects = pgTable(
  'subjects',
  {
    id: text('id').primaryKey(),
    nameAr: text('name_ar').notNull(),
    nameEn: text('name_en').notNull(),
    position: integer('position').notNull(),
    // Not offered any more. Teachers who already have it keep it.
    hidden: boolean('hidden').notNull().default(false),
  },
  (table) => [
    uniqueIndex('subjects_name_ar_idx').on(sql`lower(${table.nameAr})`),
    uniqueIndex('subjects_name_en_idx').on(sql`lower(${table.nameEn})`),
  ],
);

export const teacherStatus = pgEnum('teacher_status', [
  'draft',
  'pending',
  'approved',
  'rejected',
]);

/** A teacher's public page. Students see it only while it is approved (INV-10). */
export const teacherProfiles = pgTable(
  'teacher_profiles',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: teacherStatus('status').notNull().default('draft'),
    bio: text('bio').notNull().default(''),
    school: text('school').notNull().default(''),
    yearsExperience: integer('years_experience'),
    // Names the photo's files: a new photo gets a new id, so no old copy is shown from a cache.
    photoId: uuid('photo_id'),
    submittedAt: at('submitted_at'),
    reviewedAt: at('reviewed_at'),
    // Shown to the teacher after a rejection.
    rejectionReason: text('rejection_reason'),
    // The admin who made the last decision. The admin_audit row keeps it if the account goes.
    reviewedBy: uuid('reviewed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    // The ID document, in the private identity area. Deleted by a daily job (media design §6).
    idDocumentKey: text('id_document_key'),
    // Read from the file's bytes, not from its name.
    idDocumentType: text('id_document_type'),
    idDocumentUploadedAt: at('id_document_uploaded_at'),
    // One of the teacher's own ready lessons, played by the admin who reviews the page.
    sampleLessonId: uuid('sample_lesson_id').references(
      (): AnyPgColumn => lessons.id,
      { onDelete: 'set null' },
    ),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('teacher_profiles_status_id_idx').on(table.status, table.id),
    // The admin list of waiting teachers, oldest first.
    index('teacher_profiles_status_submitted_at_idx').on(
      table.status,
      table.submittedAt,
      table.id,
    ),
    // The daily deletion of ID documents.
    index('teacher_profiles_id_document_idx')
      .on(table.idDocumentUploadedAt)
      .where(sql`${table.idDocumentKey} is not null`),
  ],
);

export const teacherSubjects = pgTable(
  'teacher_subjects',
  {
    profileId: uuid('profile_id')
      .notNull()
      .references(() => teacherProfiles.id, { onDelete: 'cascade' }),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id),
  },
  (table) => [
    primaryKey({ columns: [table.profileId, table.subjectId] }),
    index('teacher_subjects_subject_id_idx').on(table.subjectId),
  ],
);

export const courseStatus = pgEnum('course_status', [
  'draft',
  'published',
  'unpublished',
  'removed', // by an admin (E06)
]);

/** Students see a course only while it is published and its teacher is approved (INV-7, INV-10). */
export const courses = pgTable(
  'courses',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => teacherProfiles.id, { onDelete: 'cascade' }),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    status: courseStatus('status').notNull().default('draft'),
    // Names the cover's files, like teacher_profiles.photo_id.
    coverId: uuid('cover_id'),
    // The first time. A course that was ever published is never deleted.
    publishedAt: at('published_at'),
    // While removed by an admin (E06): shown to the teacher. The admin_audit row keeps the history.
    removalReason: text('removal_reason'),
    removedAt: at('removed_at'),
    removedBy: uuid('removed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('courses_profile_id_id_idx').on(table.profileId, table.id),
    index('courses_status_id_idx').on(table.status, table.id),
    index('courses_subject_id_idx').on(table.subjectId),
  ],
);

export const lessonState = pgEnum('lesson_state', [
  'uploading',
  'processing',
  'ready',
  'failed',
]);
export const lessonKind = pgEnum('lesson_kind', ['audio', 'video']);

export const lessons = pgTable(
  'lessons',
  {
    id: uuid('id')
      .primaryKey()
      .default(sql`uuidv7()`),
    courseId: uuid('course_id')
      .notNull()
      .references(() => courses.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    position: integer('position').notNull(),
    free: boolean('free').notNull().default(false),
    state: lessonState('state').notNull().default('uploading'),
    // Guessed from the file's type, then corrected by the conversion.
    kind: lessonKind('kind').notNull(),
    // What the teacher is uploading. The same file continues an interrupted upload.
    fileName: text('file_name').notNull(),
    fileSize: bigint('file_size', { mode: 'number' }).notNull(),
    fileType: text('file_type').notNull(),
    originalKey: text('original_key').notNull(),
    uploadId: text('upload_id'), // only for an upload in parts
    // Set by the conversion: names the folder of the converted files.
    mediaId: uuid('media_id'),
    versions: text('versions')
      .$type<LessonVersion>()
      .array()
      .notNull()
      .default([]),
    durationSeconds: integer('duration_seconds'),
    failure: text('failure').$type<LessonFailure>(),
    // Set while an admin has removed the lesson (E06): students never see it, the teacher does.
    removedAt: at('removed_at'),
    removalReason: text('removal_reason'),
    removedBy: uuid('removed_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: at('created_at').notNull().defaultNow(),
    updatedAt: at('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('lessons_course_id_position_idx').on(table.courseId, table.position),
    index('lessons_state_updated_at_idx').on(table.state, table.updatedAt),
  ],
);

/** Where a person is in a lesson. */
export const lessonProgress = pgTable(
  'lesson_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lessonId: uuid('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    seconds: integer('seconds').notNull(),
    // Stays true when a finished lesson is played again.
    finished: boolean('finished').notNull(),
    // Always set by the API: cursors need its milliseconds.
    updatedAt: at('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.lessonId] }),
    index('lesson_progress_lesson_id_idx').on(table.lessonId),
  ],
);

export const playOutcome = pgEnum('play_outcome', ['fast', 'slow', 'failed']);

/** How lessons started playing, counted by day (OKR-5). Says nothing about who played what. */
export const playCounts = pgTable(
  'play_counts',
  {
    day: date('day', { mode: 'string' }).notNull(),
    version: text('version').$type<LessonVersion>().notNull(),
    outcome: playOutcome('outcome').notNull(),
    plays: integer('plays').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.day, table.version, table.outcome] }),
  ],
);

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
