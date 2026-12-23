import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { apiError } from '../common/api-error.js';
import { env } from '../config/env.js';
import type { Database } from '../database/database.js';
import { lessons } from '../database/schema.js';
import type { Email } from '../emails/email-content.js';
import { EmailsService } from '../emails/emails.service.js';
import { PhotosService } from '../files/photos.service.js';
import { toSubject } from '../subjects/subject.schemas.js';
import { TeachersRepository } from '../teachers/teachers.repository.js';
import type { User } from '../users/user.js';
import type { AdminCourse } from './course.schemas.js';
import { CoursesRepository } from './courses.repository.js';
import { courseRemoved, lessonRemoved, toMyLesson } from './courses.service.js';

type WithoutUrl<T> = T extends unknown ? Omit<T, 'url'> : never;

const notRemoved = () => apiError(409, 'not_removed', 'This was not removed');

/**
 * Content removal by admins (CAP-8). Removing hides a course or lesson from students at once and
 * keeps everything (INV-12); restoring undoes it. Each change commits with its `admin_audit` row,
 * and the teacher is emailed after the commit.
 */
@Injectable()
export class RemovalsService {
  private readonly logger = new Logger(RemovalsService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly courses: CoursesRepository,
    private readonly teachers: TeachersRepository,
    private readonly photos: PhotosService,
    private readonly emails: EmailsService,
  ) {}

  /** Any course, whatever its state, with every lesson. */
  async course(id: string): Promise<AdminCourse> {
    const found = await this.courses.findAny(id);
    if (!found) throw new NotFoundException();
    const { course, subject, teacher } = found;
    return {
      id: course.id,
      title: course.title,
      cover: this.photos.coverUrls(course.coverId),
      subject: toSubject(subject),
      status: course.status,
      description: course.description,
      teacher: { id: teacher.id, name: teacher.name },
      publishedAt: course.publishedAt?.toISOString() ?? null,
      removalReason: course.removalReason,
      removedAt: course.removedAt?.toISOString() ?? null,
      lessons: (await this.courses.lessonsOf(id)).map(toMyLesson),
    };
  }

  async removeCourse(admin: User, id: string, reason: string) {
    const { title } = await this.course(id);
    const done = await this.courses.update(
      id,
      {
        status: 'removed',
        removalReason: reason,
        removedAt: new Date(),
        removedBy: admin.id,
      },
      ['draft', 'published', 'unpublished'],
      (tx) =>
        this.teachers.record(
          admin.id,
          'course.removed',
          { courseId: id, reason },
          tx,
        ),
    );
    if (!done) throw courseRemoved();
    await this.tell(id, { kind: 'course-removed', course: title, reason });
    return this.course(id);
  }

  /** Back as it was before publishing: the teacher decides when students see it again. */
  async restoreCourse(admin: User, id: string) {
    const { title, publishedAt } = await this.course(id);
    const done = await this.courses.update(
      id,
      {
        // A draft that was never published stays a draft, so the teacher can still delete it.
        status: publishedAt ? 'unpublished' : 'draft',
        removalReason: null,
        removedAt: null,
        removedBy: null,
      },
      ['removed'],
      (tx) =>
        this.teachers.record(admin.id, 'course.restored', { courseId: id }, tx),
    );
    if (!done) throw notRemoved();
    await this.tell(id, {
      kind: 'course-restored',
      course: title,
      draft: !publishedAt,
    });
    return this.course(id);
  }

  async removeLesson(admin: User, id: string, reason: string) {
    const lesson = await this.lesson(id);
    const done = await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(lessons)
        .set({
          removedAt: new Date(),
          removalReason: reason,
          removedBy: admin.id,
        })
        .where(and(eq(lessons.id, id), isNull(lessons.removedAt)))
        .returning({ id: lessons.id });
      if (!rows.length) return false;
      await this.teachers.record(
        admin.id,
        'lesson.removed',
        { lessonId: id, courseId: lesson.courseId, reason },
        tx,
      );
      return true;
    });
    if (!done) throw lessonRemoved();
    const { title } = await this.course(lesson.courseId);
    await this.tell(lesson.courseId, {
      kind: 'lesson-removed',
      lesson: lesson.title,
      course: title,
      reason,
    });
    return this.course(lesson.courseId);
  }

  async restoreLesson(admin: User, id: string) {
    const lesson = await this.lesson(id);
    const done = await this.db.transaction(async (tx) => {
      const rows = await tx
        .update(lessons)
        .set({ removedAt: null, removalReason: null, removedBy: null })
        .where(and(eq(lessons.id, id), isNotNull(lessons.removedAt)))
        .returning({ id: lessons.id });
      if (!rows.length) return false;
      await this.teachers.record(
        admin.id,
        'lesson.restored',
        { lessonId: id, courseId: lesson.courseId },
        tx,
      );
      return true;
    });
    if (!done) throw notRemoved();
    const { title } = await this.course(lesson.courseId);
    await this.tell(lesson.courseId, {
      kind: 'lesson-restored',
      lesson: lesson.title,
      course: title,
    });
    return this.course(lesson.courseId);
  }

  private async lesson(id: string) {
    const [found] = await this.db
      .select({ courseId: lessons.courseId, title: lessons.title })
      .from(lessons)
      .where(eq(lessons.id, id));
    if (!found) throw new NotFoundException();
    return found;
  }

  /** In the teacher's language, with a link to the course in the editor (INV-5). */
  private async tell(
    courseId: string,
    email: WithoutUrl<
      Extract<
        Email,
        { kind: `${'course' | 'lesson'}-${'removed' | 'restored'}` }
      >
    >,
  ) {
    const teacher = await this.courses.teacherOf(courseId);
    if (!teacher) return;
    const url = `${env().WEB_URL}/${teacher.locale}/account/courses/${courseId}`;
    // The change stands even if the queue fails: a retry would only get 409.
    await this.emails
      .send(teacher.email, teacher.locale, { ...email, url } as Email)
      .catch((error: Error) =>
        this.logger.error(
          `The ${email.kind} email was not queued: ${error.name}`,
        ),
      );
  }
}
