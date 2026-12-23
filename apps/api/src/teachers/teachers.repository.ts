import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import type { Database } from '../database/database.js';
import {
  adminAudit,
  courses,
  lessons,
  subjects,
  teacherProfiles,
  teacherSubjects,
  users,
} from '../database/schema.js';
import { z } from 'zod';
import { studentLesson } from '../courses/lesson-filter.js';
import { searchForm, searchPatterns } from './arabic-search.js';
import { type Subject, toSubject } from '../subjects/subject.schemas.js';
import type {
  Page,
  ReviewSearch,
  SampleLesson,
  Search,
} from './teacher.schemas.js';

type ProfileRow = typeof teacherProfiles.$inferSelect;
export type ProfileWithPerson = ProfileRow & {
  name: string;
  /** For admins and emails only. Never in what students see. */
  email: string;
  locale: 'ar' | 'en';
  subjects: Subject[];
};
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
type LessonRow = typeof lessons.$inferSelect;
export type Sample = SampleLesson & { state: LessonRow['state'] };

/** INV-10: the only profiles students may ever see. For queries that join `users`. */
export const visible = and(
  eq(teacherProfiles.status, 'approved'),
  isNull(users.suspendedAt),
);

@Injectable()
export class TeachersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The teacher's own profile, started the first time it is asked for. */
  async ofUser(userId: string): Promise<ProfileWithPerson> {
    await this.db
      .insert(teacherProfiles)
      .values({ userId })
      .onConflictDoNothing();
    const [profile] = await this.find(eq(teacherProfiles.userId, userId), 1);
    return profile;
  }

  async findVisible(id: string): Promise<ProfileWithPerson | undefined> {
    const [profile] = await this.find(
      and(eq(teacherProfiles.id, id), visible),
      1,
    );
    return profile;
  }

  /** Newest teachers first. Every word must be in the name or in one of the subjects. */
  search({ q, subject, limit, cursor }: Search): Promise<ProfileWithPerson[]> {
    const teaches = (condition: ReturnType<typeof or>) =>
      inArray(
        teacherProfiles.id,
        this.db
          .select({ id: teacherSubjects.profileId })
          .from(teacherSubjects)
          .innerJoin(subjects, eq(subjects.id, teacherSubjects.subjectId))
          .where(condition),
      );
    return this.find(
      and(
        visible,
        cursor ? lt(teacherProfiles.id, cursor) : undefined,
        subject ? teaches(eq(subjects.id, subject)) : undefined,
        ...searchPatterns(q).map((pattern) =>
          or(
            sql`${searchForm(users.name)} like ${pattern}`,
            teaches(
              or(
                sql`${searchForm(subjects.nameAr)} like ${pattern}`,
                sql`${searchForm(subjects.nameEn)} like ${pattern}`,
              ),
            ),
          ),
        ),
      ),
      limit,
    );
  }

  /** Any profile, whatever its state: for admins. */
  async findById(id: string): Promise<ProfileWithPerson | undefined> {
    const [profile] = await this.find(eq(teacherProfiles.id, id), 1);
    return profile;
  }

  /** For admins: oldest sent first. The cursor is the last row's `submittedAt` and id. */
  async reviews({
    status,
    limit,
    cursor,
  }: ReviewSearch): Promise<ProfileWithPerson[]> {
    // A cursor that is not ours starts from the beginning.
    const [at, id] = cursor?.split('_') ?? [];
    const valid =
      z.iso.datetime().safeParse(at).success && z.uuid().safeParse(id).success;
    const after = valid
      ? or(
          gt(teacherProfiles.submittedAt, new Date(at)),
          and(
            eq(teacherProfiles.submittedAt, new Date(at)),
            gt(teacherProfiles.id, id),
          ),
        )
      : undefined;
    return this.find(
      and(
        eq(teacherProfiles.status, status),
        isNotNull(teacherProfiles.submittedAt),
        after,
      ),
      limit,
      [asc(teacherProfiles.submittedAt), asc(teacherProfiles.id)],
    );
  }

  /** The profile's sample lesson, only while it is one of the teacher's own and not removed. */
  async sample(profile: ProfileRow): Promise<Sample | null> {
    if (!profile.sampleLessonId) return null;
    const [found] = await this.ownLessons(
      profile.id,
      and(eq(lessons.id, profile.sampleLessonId), isNull(lessons.removedAt)),
      1,
    );
    return found ?? null;
  }

  /** The teacher's ready lessons, newest first, to choose a sample from. */
  readyLessons(profileId: string, { limit, cursor }: Page): Promise<Sample[]> {
    const valid = cursor && z.uuid().safeParse(cursor).success;
    return this.ownLessons(
      profileId,
      and(studentLesson, valid ? lt(lessons.id, cursor) : undefined),
      limit,
    );
  }

  /** For admins: the teacher's courses in every state, newest first. At most MAX_COURSES. */
  coursesOf(profileId: string) {
    return this.db
      .select({ id: courses.id, title: courses.title, status: courses.status })
      .from(courses)
      .where(eq(courses.profileId, profileId))
      .orderBy(desc(courses.id))
      .limit(100);
  }

  /** ID documents whose time is up (media design §6). Never while the page waits for a decision. */
  expiredDocuments(now: Date, decidedDays: number, unsentDays: number) {
    const decided = new Date(now.getTime() - decidedDays * 86_400_000);
    const unsent = new Date(now.getTime() - unsentDays * 86_400_000);
    // A file sent and decided on, or one added after the last decision and never sent.
    const wasDecided = and(
      isNotNull(teacherProfiles.reviewedAt),
      lte(teacherProfiles.idDocumentUploadedAt, teacherProfiles.reviewedAt),
    );
    return this.db
      .select({
        id: teacherProfiles.id,
        key: teacherProfiles.idDocumentKey,
      })
      .from(teacherProfiles)
      .where(
        and(
          isNotNull(teacherProfiles.idDocumentKey),
          or(
            and(
              inArray(teacherProfiles.status, ['approved', 'rejected']),
              wasDecided,
              lt(teacherProfiles.reviewedAt, decided),
            ),
            and(
              inArray(teacherProfiles.status, ['draft', 'rejected']),
              or(
                isNull(teacherProfiles.reviewedAt),
                gt(
                  teacherProfiles.idDocumentUploadedAt,
                  teacherProfiles.reviewedAt,
                ),
              ),
              lt(teacherProfiles.idDocumentUploadedAt, unsent),
            ),
          ),
        ),
      )
      .orderBy(asc(teacherProfiles.idDocumentUploadedAt))
      .limit(500);
  }

  /** Which of these keys a profile still names. */
  async namedDocuments(keys: string[]): Promise<Set<string>> {
    if (!keys.length) return new Set();
    const rows = await this.db
      .select({ key: teacherProfiles.idDocumentKey })
      .from(teacherProfiles)
      .where(inArray(teacherProfiles.idDocumentKey, keys));
    return new Set(rows.map(({ key }) => key!));
  }

  /** Who did what as an admin. Inside `tx` when it must stand or fall with a change. */
  async record(
    adminId: string,
    action: string,
    details: Record<string, unknown>,
    tx: Transaction | Database = this.db,
  ): Promise<void> {
    await tx.insert(adminAudit).values({ adminId, action, details });
  }

  /**
   * Forgets a document, unless another one replaced it or the page was sent again in the meantime.
   * True when it did: only then may the file go.
   */
  async forgetDocument(id: string, key: string): Promise<boolean> {
    const rows = await this.db
      .update(teacherProfiles)
      .set({
        idDocumentKey: null,
        idDocumentType: null,
        idDocumentUploadedAt: null,
      })
      .where(
        and(
          eq(teacherProfiles.id, id),
          eq(teacherProfiles.idDocumentKey, key),
          ne(teacherProfiles.status, 'pending'),
        ),
      )
      .returning({ id: teacherProfiles.id });
    return rows.length > 0;
  }

  /**
   * Changes a profile while it still has one of these states. False when it no longer does.
   * `alongside` runs in the same transaction, only when the change was made.
   */
  async update(
    id: string,
    changes: Partial<Omit<ProfileRow, 'id' | 'userId'>>,
    options: {
      subjects?: string[];
      whileStatus?: ProfileRow['status'][];
      /** Only while the profile still names this ID document (null: none). */
      whileIdDocumentKey?: string | null;
      alongside?: (tx: Transaction) => Promise<void>;
    } = {},
  ): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .update(teacherProfiles)
        .set({ ...changes, updatedAt: new Date() })
        .where(
          and(
            eq(teacherProfiles.id, id),
            options.whileStatus &&
              inArray(teacherProfiles.status, options.whileStatus),
            options.whileIdDocumentKey === undefined
              ? undefined
              : options.whileIdDocumentKey === null
                ? isNull(teacherProfiles.idDocumentKey)
                : eq(teacherProfiles.idDocumentKey, options.whileIdDocumentKey),
          ),
        )
        .returning({ id: teacherProfiles.id });
      if (!rows.length) return false;
      if (options.subjects) {
        await tx
          .delete(teacherSubjects)
          .where(eq(teacherSubjects.profileId, id));
        if (options.subjects.length)
          await tx.insert(teacherSubjects).values(
            options.subjects.map((subjectId) => ({
              profileId: id,
              subjectId,
            })),
          );
      }
      await options.alongside?.(tx);
      return true;
    });
  }

  private async ownLessons(
    profileId: string,
    where: ReturnType<typeof and>,
    limit: number,
  ): Promise<Sample[]> {
    const rows = await this.db
      .select({
        id: lessons.id,
        title: lessons.title,
        courseTitle: courses.title,
        kind: lessons.kind,
        durationSeconds: lessons.durationSeconds,
        state: lessons.state,
      })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      // Never from a course an admin removed (E06).
      .where(
        and(
          eq(courses.profileId, profileId),
          ne(courses.status, 'removed'),
          where,
        ),
      )
      .orderBy(desc(lessons.id))
      .limit(limit);
    return rows;
  }

  private async find(
    where: ReturnType<typeof and>,
    limit: number,
    order = [desc(teacherProfiles.id)],
  ): Promise<ProfileWithPerson[]> {
    const rows = await this.db
      .select({
        profile: teacherProfiles,
        name: users.name,
        email: users.email,
        locale: users.locale,
      })
      .from(teacherProfiles)
      .innerJoin(users, eq(users.id, teacherProfiles.userId))
      .where(where)
      .orderBy(...order)
      .limit(limit);
    if (!rows.length) return [];
    const taught = await this.db
      .select({ profileId: teacherSubjects.profileId, subject: subjects })
      .from(teacherSubjects)
      .innerJoin(subjects, eq(subjects.id, teacherSubjects.subjectId))
      .where(
        inArray(
          teacherSubjects.profileId,
          rows.map(({ profile }) => profile.id),
        ),
      )
      .orderBy(asc(subjects.position));
    return rows.map(({ profile, name, email, locale }) => ({
      ...profile,
      name,
      email,
      locale,
      subjects: taught
        .filter(({ profileId }) => profileId === profile.id)
        .map(({ subject }) => toSubject(subject)),
    }));
  }
}
