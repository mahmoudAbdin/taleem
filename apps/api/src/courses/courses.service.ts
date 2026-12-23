import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { z } from 'zod';
import { apiError, assertVerified } from '../common/api-error.js';
import {
  PhotosService,
  type photoUploadSchema,
} from '../files/photos.service.js';
import { LimitsService } from '../limits/limits.service.js';
import { MediaQueue } from '../media/media-queue.js';
import { toSubject } from '../subjects/subject.schemas.js';
import { SubjectsService } from '../subjects/subjects.service.js';
import { TeachersRepository } from '../teachers/teachers.repository.js';
import type { User } from '../users/user.js';
import {
  type Course,
  type CourseCard,
  type CourseChanges,
  type CourseSearch,
  DESCRIPTION_MIN,
  MAX_COURSES,
  type MyCourse,
  type MyCourseCard,
  type MyLesson,
  type NewCourse,
  type Page,
} from './course.schemas.js';
import {
  type CourseFound,
  CoursesRepository,
  type LessonRow,
} from './courses.repository.js';
import { studentLesson } from './lesson-filter.js';

const EDITABLE = ['draft', 'published', 'unpublished'] as const;

export const courseRemoved = () =>
  apiError(409, 'course_removed', 'Taleem removed this course');

export const lessonRemoved = () =>
  apiError(409, 'lesson_removed', 'Taleem removed this lesson');

export const courseIncomplete = (missing: string[]) =>
  apiError(400, 'course_incomplete', 'Fill in the missing parts first', {
    missing,
  });

export const toMyLesson = (row: LessonRow): MyLesson => ({
  id: row.id,
  title: row.title,
  kind: row.kind,
  free: row.free,
  durationSeconds: row.durationSeconds,
  state: row.state,
  failure: row.failure,
  fileName: row.fileName,
  fileSize: row.fileSize,
  removalReason: row.removalReason,
  removedAt: row.removedAt?.toISOString() ?? null,
});

@Injectable()
export class CoursesService {
  constructor(
    private readonly courses: CoursesRepository,
    private readonly teachers: TeachersRepository,
    private readonly subjects: SubjectsService,
    private readonly photos: PhotosService,
    private readonly limits: LimitsService,
    private readonly media: MediaQueue,
  ) {}

  // For students.

  async search(search: CourseSearch) {
    return page(
      await this.courses.search({ ...search, limit: search.limit + 1 }),
      search.limit,
      (found) => this.card(found),
    );
  }

  async get(id: string): Promise<Course> {
    const found = await this.courses.findVisible(id);
    if (!found) throw new NotFoundException();
    const lessons = await this.courses.lessonsOf(id, studentLesson);
    return {
      ...this.card(found),
      description: found.course.description,
      lessons: lessons.map(
        ({ id: lessonId, title, kind, free, durationSeconds }) => ({
          id: lessonId,
          title,
          kind,
          free,
          durationSeconds,
        }),
      ),
    };
  }

  // For the course's teacher.

  async mine(user: User, { limit, cursor }: Page) {
    return page(
      await this.courses.ofTeacher(user.id, { limit: limit + 1, cursor }),
      limit,
      (found) => this.myCard(found),
    );
  }

  async getMine(user: User, id: string): Promise<MyCourse> {
    const found = await this.owned(user, id);
    const { description, publishedAt, removalReason, removedAt } = found.course;
    return {
      ...this.myCard(found),
      description,
      removalReason,
      removedAt: removedAt?.toISOString() ?? null,
      lessons: (await this.courses.lessonsOf(id)).map(toMyLesson),
      missing: missing(description, found.counts.ready),
      deletable: publishedAt === null,
      teacherApproved: found.teacher.status === 'approved',
    };
  }

  async create(user: User, { title, subject }: NewCourse): Promise<MyCourse> {
    const { id: profileId } = await this.teachers.ofUser(user.id);
    if ((await this.courses.countOfProfile(profileId)) >= MAX_COURSES)
      throw apiError(409, 'limit_reached', `At most ${MAX_COURSES} courses`);
    await this.assertSubject(subject);
    const id = await this.courses.create({
      profileId,
      subjectId: subject,
      title,
    });
    return this.getMine(user, id);
  }

  /** Changes to a published course are live at once, but it can never become incomplete. */
  async update(
    user: User,
    id: string,
    { subject, ...changes }: CourseChanges,
  ): Promise<MyCourse> {
    const { course, counts } = await this.owned(user, id);
    if (subject && subject !== course.subjectId)
      await this.assertSubject(subject);
    const gaps = missing(
      changes.description ?? course.description,
      counts.ready,
    );
    if (course.status === 'published' && gaps.length)
      throw courseIncomplete(gaps);
    const saved = await this.courses.update(
      id,
      { ...changes, subjectId: subject },
      [course.status].filter((status) => status !== 'removed'),
    );
    if (saved) return this.getMine(user, id);
    if (course.status === 'removed') throw courseRemoved();
    // Published or unpublished in the meantime: the check above no longer holds.
    return this.update(user, id, { subject, ...changes });
  }

  /** The teacher's own decision (INV-7). Students see it once the teacher is approved (INV-10). */
  async publish(user: User, id: string): Promise<MyCourse> {
    assertVerified(user);
    const { course, counts } = await this.owned(user, id);
    const gaps = missing(course.description, counts.ready);
    if (gaps.length) throw courseIncomplete(gaps);
    const done = await this.courses.update(
      id,
      {
        status: 'published',
        publishedAt: course.publishedAt ?? new Date(),
      },
      [...EDITABLE],
    );
    if (!done) throw courseRemoved();
    return this.getMine(user, id);
  }

  async unpublish(user: User, id: string): Promise<MyCourse> {
    const { course } = await this.owned(user, id);
    if (course.status === 'removed') throw courseRemoved();
    await this.courses.update(id, { status: 'unpublished' }, ['published']);
    return this.getMine(user, id);
  }

  async delete(user: User, id: string): Promise<void> {
    const { course } = await this.owned(user, id);
    if (course.status === 'removed') throw courseRemoved();
    const lessons = await this.courses.lessonsOf(id);
    if (!(await this.courses.delete(id)))
      throw apiError(
        409,
        'course_was_published',
        'Unpublish it: students may have it',
      );
    await this.photos.remove(course.coverId, 'covers');
    await this.media.deleteFiles(lessons);
  }

  async startCover(
    user: User,
    id: string,
    upload: z.infer<typeof photoUploadSchema>,
  ) {
    assertVerified(user);
    const { course } = await this.owned(user, id);
    if (course.status === 'removed') throw courseRemoved();
    await this.limits.take({
      key: `photo-hour:${user.id}`,
      max: 20,
      seconds: 3600,
    });
    return this.photos.createUpload(user.id, upload);
  }

  async setCover(user: User, id: string, key: string | null) {
    const { course } = await this.owned(user, id);
    if (course.status === 'removed') throw courseRemoved();
    const coverId = key && (await this.photos.publish(user.id, key, 'covers'));
    if (!(await this.courses.update(id, { coverId }, [...EDITABLE]))) {
      // Removed in the meantime: the new picture is not used, and the old one stays.
      await this.photos.remove(coverId, 'covers');
      throw courseRemoved();
    }
    await this.photos.remove(course.coverId, 'covers');
    return this.getMine(user, id);
  }

  /** 404 for another teacher's course: nothing says that it exists. */
  async owned(user: User, id: string): Promise<CourseFound> {
    const found = await this.courses.findOwned(user.id, id);
    if (!found) throw new NotFoundException();
    return found;
  }

  private async assertSubject(id: string) {
    if (!(await this.subjects.offered()).some((subject) => subject.id === id))
      throw new BadRequestException('Unknown subject');
  }

  card({ course, subject, teacher, counts }: CourseFound): CourseCard {
    return {
      id: course.id,
      title: course.title,
      cover: this.photos.coverUrls(course.coverId),
      subject: toSubject(subject),
      teacher: { id: teacher.id, name: teacher.name },
      lessons: counts.ready,
      freeLessons: counts.free,
      durationSeconds: counts.seconds,
    };
  }

  private myCard({ course, subject, counts }: CourseFound): MyCourseCard {
    return {
      id: course.id,
      title: course.title,
      cover: this.photos.coverUrls(course.coverId),
      subject: toSubject(subject),
      status: course.status,
      lessons: counts.all,
    };
  }
}

const missing = (description: string, readyLessons: number) => [
  ...(description.length < DESCRIPTION_MIN ? (['description'] as const) : []),
  ...(readyLessons === 0 ? (['lesson'] as const) : []),
];

function page<T>(
  found: CourseFound[],
  limit: number,
  toItem: (found: CourseFound) => T,
) {
  const shown = found.slice(0, limit);
  return {
    items: shown.map(toItem),
    nextCursor: found.length > limit ? shown[shown.length - 1].course.id : null,
  };
}
