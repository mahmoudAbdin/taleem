import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import {
  subjects,
  teacherProfiles,
  teacherSubjects,
  users,
} from '../database/schema.js';
import { searchForm, searchPatterns } from './arabic-search.js';
import { type Subject, toSubject } from '../subjects/subject.schemas.js';
import type { Search } from './teacher.schemas.js';

type ProfileRow = typeof teacherProfiles.$inferSelect;
export type ProfileWithPerson = ProfileRow & {
  name: string;
  subjects: Subject[];
};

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

  /** Changes a profile while it still has one of these states. False when it no longer does. */
  async update(
    id: string,
    changes: Partial<Omit<ProfileRow, 'id' | 'userId'>>,
    options: { subjects?: string[]; whileStatus?: ProfileRow['status'][] } = {},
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
      return true;
    });
  }

  private async find(
    where: ReturnType<typeof and>,
    limit: number,
  ): Promise<ProfileWithPerson[]> {
    const rows = await this.db
      .select({ profile: teacherProfiles, name: users.name })
      .from(teacherProfiles)
      .innerJoin(users, eq(users.id, teacherProfiles.userId))
      .where(where)
      .orderBy(desc(teacherProfiles.id))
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
    return rows.map(({ profile, name }) => ({
      ...profile,
      name,
      subjects: taught
        .filter(({ profileId }) => profileId === profile.id)
        .map(({ subject }) => toSubject(subject)),
    }));
  }
}
