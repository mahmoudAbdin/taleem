import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  countDistinct,
  desc,
  eq,
  inArray,
  lt,
  max,
  sql,
} from 'drizzle-orm';
import { CourseAccess } from '../courses/course-access.js';
import { CoursesRepository, visible } from '../courses/courses.repository.js';
import { CoursesService } from '../courses/courses.service.js';
import { studentLesson } from '../courses/lesson-filter.js';
import { LessonsService } from '../courses/lessons.service.js';
import type { Database } from '../database/database.js';
import {
  courses,
  lessonProgress,
  lessons,
  teacherProfiles,
  users,
} from '../database/schema.js';
import type { User } from '../users/user.js';
import type {
  CourseProgress,
  Learning,
  LearningPage,
  NewProgress,
  Progress,
} from './learning.schemas.js';

/** The last words of a lesson are often "see you next time": this near the end, it is finished. */
const END_SECONDS = 20;
const END_SHARE = 0.05;

@Injectable()
export class LearningService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly lessons: LessonsService,
    private readonly courses: CoursesService,
    private readonly repository: CoursesRepository,
    private readonly access: CourseAccess,
  ) {}

  /** Only for a lesson this person may play now. The last place sent counts, from any device. */
  async save(
    user: User,
    lessonId: string,
    { seconds }: NewProgress,
  ): Promise<Progress> {
    const lesson = await this.lessons.playable(user, lessonId);
    const length = lesson.durationSeconds ?? seconds;
    const place = Math.min(seconds, length);
    const finished =
      place > 0 && place >= length - Math.min(END_SECONDS, length * END_SHARE);
    const values = { seconds: place, finished, updatedAt: new Date() };
    const [saved] = await this.db
      .insert(lessonProgress)
      .values({ userId: user.id, lessonId, ...values })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          ...values,
          finished: sql`${lessonProgress.finished} or excluded.finished`,
        },
      })
      .returning();
    return { lessonId, seconds: saved.seconds, finished: saved.finished };
  }

  /** Courses this person started and can still see, the last one played first. */
  async mine(user: User, { limit, cursor }: LearningPage) {
    const last = max(lessonProgress.updatedAt);
    const started = await this.db
      .select({
        id: courses.id,
        last: last.mapWith(lessonProgress.updatedAt),
        finished: countDistinct(
          sql`case when ${lessonProgress.finished} then ${lessons.id} end`,
        ),
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .innerJoin(teacherProfiles, eq(teacherProfiles.id, courses.profileId))
      .innerJoin(users, eq(users.id, teacherProfiles.userId))
      .where(and(eq(lessonProgress.userId, user.id), studentLesson, visible))
      .groupBy(courses.id)
      .having(cursor ? lt(last, new Date(cursor)) : undefined)
      .orderBy(desc(last))
      .limit(limit + 1);
    const shown = started.slice(0, limit);
    const ids = shown.map(({ id }) => id);
    const [found, places] = ids.length
      ? await Promise.all([
          this.repository.findAllVisible(ids),
          this.places(user, ids),
        ])
      : [[], []];
    const items = shown.flatMap(({ id, finished }): Learning[] => {
      const course = found.find((one) => one.course.id === id);
      if (!course) return []; // hidden a moment ago
      const opensPaid = this.access.opensPaid(user, course.teacher.userId);
      return [
        {
          course: this.courses.card(course),
          finishedLessons: finished,
          next: nextLesson(
            places.filter(({ courseId }) => courseId === id),
            opensPaid,
          ),
        },
      ];
    });
    return {
      items,
      nextCursor:
        started.length > limit
          ? shown[shown.length - 1].last!.toISOString()
          : null,
    };
  }

  /** Only for a course students can see now (INV-10). The saved places are kept either way. */
  async ofCourse(user: User, courseId: string): Promise<CourseProgress> {
    const [[owner], places] = await Promise.all([
      this.db
        .select({ id: teacherProfiles.userId })
        .from(courses)
        .innerJoin(teacherProfiles, eq(teacherProfiles.id, courses.profileId))
        .innerJoin(users, eq(users.id, teacherProfiles.userId))
        .where(and(eq(courses.id, courseId), visible)),
      this.places(user, [courseId]),
    ]);
    if (!owner) throw new NotFoundException();
    const opensPaid = this.access.opensPaid(user, owner.id);
    return {
      lessons: places.flatMap(({ lessonId, seconds, finished }) =>
        seconds === null
          ? []
          : [{ lessonId, seconds, finished: finished === true }],
      ),
      next: nextLesson(places, opensPaid),
      opensPaid,
    };
  }

  /** Every playable lesson of these courses in order, with this person's place if there is one. */
  private places(user: User, courseIds: string[]) {
    return this.db
      .select({
        courseId: lessons.courseId,
        lessonId: lessons.id,
        title: lessons.title,
        free: lessons.free,
        seconds: lessonProgress.seconds,
        finished: lessonProgress.finished,
        at: lessonProgress.updatedAt,
      })
      .from(lessons)
      .leftJoin(
        lessonProgress,
        and(
          eq(lessonProgress.lessonId, lessons.id),
          eq(lessonProgress.userId, user.id),
        ),
      )
      .where(and(inArray(lessons.courseId, courseIds), studentLesson))
      .orderBy(asc(lessons.position), asc(lessons.id));
  }
}

export interface LessonPlace {
  lessonId: string;
  title: string;
  free: boolean;
  seconds: number | null;
  finished: boolean | null;
  at: Date | null;
}

/** The last lesson played, or when that one is finished, the next one that is not. */
export function nextLesson(places: LessonPlace[], opensPaid: boolean) {
  const last = places.reduce(
    (latest, { at }, index) =>
      at && (latest < 0 || at > places[latest].at!) ? index : latest,
    -1,
  );
  if (last < 0) return null;
  const next = places
    .slice(last)
    .find(({ free, finished }) => !finished && (free || opensPaid));
  return next
    ? {
        lessonId: next.lessonId,
        title: next.title,
        seconds: next.seconds ?? 0,
      }
    : null;
}
