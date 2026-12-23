import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  lt,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import type { Database } from '../database/database.js';
import {
  courses,
  lessons,
  subjects,
  teacherProfiles,
  users,
} from '../database/schema.js';
import { searchForm, searchPatterns } from '../teachers/arabic-search.js';
import { visible as visibleTeacher } from '../teachers/teachers.repository.js';
import type { CourseSearch, Page } from './course.schemas.js';

export type CourseRow = typeof courses.$inferSelect;
export type LessonRow = typeof lessons.$inferSelect;

/** INV-7 and INV-10: the only courses students may ever see. Needs the joins of `cards()`. */
export const visible = and(eq(courses.status, 'published'), visibleTeacher);

const ready = sql`filter (where ${lessons.state} = 'ready')`;
const counts = {
  all: sql<number>`count(${lessons.id})::int`,
  ready: sql<number>`count(${lessons.id}) ${ready}::int`,
  free: sql<number>`(count(${lessons.id}) filter (where ${lessons.state} = 'ready' and ${lessons.free}))::int`,
  seconds: sql<number>`coalesce(sum(${lessons.durationSeconds}) ${ready}, 0)::int`,
};

@Injectable()
export class CoursesRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Newest first. Every word must be in the title, the teacher's name or the subject. */
  search({ q, subject, teacher, limit, cursor }: CourseSearch) {
    return this.cards(
      and(
        visible,
        cursor ? lt(courses.id, cursor) : undefined,
        subject ? eq(courses.subjectId, subject) : undefined,
        teacher ? eq(courses.profileId, teacher) : undefined,
        ...searchPatterns(q).map((pattern) =>
          or(
            ...[
              courses.title,
              users.name,
              subjects.nameAr,
              subjects.nameEn,
            ].map((column) => sql`${searchForm(column)} like ${pattern}`),
          ),
        ),
      ),
      limit,
    );
  }

  async findVisible(id: string) {
    return (await this.cards(and(eq(courses.id, id), visible), 1)).at(0);
  }

  /** The ones of these that students can see now, in no special order. */
  findAllVisible(ids: string[]) {
    return this.cards(and(inArray(courses.id, ids), visible), ids.length);
  }

  ofTeacher(userId: string, { limit, cursor }: Page) {
    return this.cards(
      and(
        eq(teacherProfiles.userId, userId),
        cursor ? lt(courses.id, cursor) : undefined,
      ),
      limit,
    );
  }

  async findOwned(userId: string, id: string) {
    return (
      await this.cards(
        and(eq(courses.id, id), eq(teacherProfiles.userId, userId)),
        1,
      )
    ).at(0);
  }

  countOfProfile(profileId: string) {
    return this.db.$count(courses, eq(courses.profileId, profileId));
  }

  async create(
    values: Pick<CourseRow, 'profileId' | 'subjectId' | 'title'>,
  ): Promise<string> {
    const [row] = await this.db
      .insert(courses)
      .values(values)
      .returning({ id: courses.id });
    return row.id;
  }

  /** False when the course no longer has one of these states. */
  async update(
    id: string,
    changes: Partial<CourseRow>,
    whileStatus: CourseRow['status'][],
  ): Promise<boolean> {
    const rows = await this.db
      .update(courses)
      .set({ ...changes, updatedAt: new Date() })
      .where(and(eq(courses.id, id), inArray(courses.status, whileStatus)))
      .returning({ id: courses.id });
    return rows.length > 0;
  }

  /** Only a draft. Its lessons go with it. */
  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(courses)
      .where(and(eq(courses.id, id), eq(courses.status, 'draft')))
      .returning({ id: courses.id });
    return rows.length > 0;
  }

  lessonsOf(courseId: string): Promise<LessonRow[]> {
    return this.db
      .select()
      .from(lessons)
      .where(eq(lessons.courseId, courseId))
      .orderBy(asc(lessons.position), asc(lessons.id));
  }

  private cards(where: SQL | undefined, limit: number) {
    return this.db
      .select({
        course: courses,
        subject: subjects,
        teacher: {
          id: teacherProfiles.id,
          userId: users.id,
          name: users.name,
          status: teacherProfiles.status,
        },
        counts,
      })
      .from(courses)
      .innerJoin(subjects, eq(subjects.id, courses.subjectId))
      .innerJoin(teacherProfiles, eq(teacherProfiles.id, courses.profileId))
      .innerJoin(users, eq(users.id, teacherProfiles.userId))
      .leftJoin(lessons, eq(lessons.courseId, courses.id))
      .where(where)
      .groupBy(courses.id, subjects.id, teacherProfiles.id, users.id)
      .orderBy(desc(courses.id))
      .limit(limit);
  }
}
export type CourseFound = NonNullable<
  Awaited<ReturnType<CoursesRepository['findVisible']>>
>;
