import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  InjectDisk,
  S3Disk,
  StorageDisk,
  StorageFileNotFoundError,
  StorageMultipartUploadError,
} from '@nestjs/storage';
import { and, asc, eq, exists, isNull, lt, max, ne, sql } from 'drizzle-orm';
import { apiError, assertVerified } from '../common/api-error.js';
import type { Database } from '../database/database.js';
import {
  courses,
  type LessonFailure,
  lessons,
  teacherProfiles,
  users,
} from '../database/schema.js';
import { ORIGINALS } from '../files/storage.js';
import { LimitsService } from '../limits/limits.service.js';
import { MediaQueue } from '../media/media-queue.js';
import { mediaLink } from '../media/media-token.js';
import type { User } from '../users/user.js';
import { CourseAccess } from './course-access.js';
import {
  type LessonChanges,
  type LessonFile,
  MAX_LESSONS,
  type MyLesson,
  type NewLesson,
  type Play,
  type Upload,
} from './course.schemas.js';
import { type LessonRow, visible } from './courses.repository.js';
import {
  courseIncomplete,
  courseRemoved,
  CoursesService,
  lessonRemoved,
  toMyLesson,
} from './courses.service.js';
import { studentLesson } from './lesson-filter.js';

/** Every part has this size except the last one, as R2 requires. */
export const PART_SIZE = 10 * 1024 * 1024;
export const UPLOAD_DAYS = 7;
type LessonState = LessonRow['state'];

@Injectable()
export class LessonsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectDisk(ORIGINALS) private readonly originals: StorageDisk,
    private readonly courses: CoursesService,
    private readonly media: MediaQueue,
    private readonly limits: LimitsService,
    private readonly access: CourseAccess,
  ) {}

  /** Adds a lesson at the end of the course and says how to send its file. */
  async create(user: User, courseId: string, { title, free, file }: NewLesson) {
    assertVerified(user);
    const { course, counts } = await this.courses.owned(user, courseId);
    if (course.status === 'removed') throw courseRemoved();
    if (counts.all >= MAX_LESSONS)
      throw apiError(409, 'limit_reached', `At most ${MAX_LESSONS} lessons`);
    const target = await this.beginUpload(user, file);
    const lesson = await this.db.transaction(async (tx) => {
      // Locked, so an admin's removal can't slip in between this check and the insert.
      const [locked] = await tx
        .select({ status: courses.status })
        .from(courses)
        .where(eq(courses.id, courseId))
        .for('update');
      if (locked.status === 'removed') throw courseRemoved();
      const [last] = await tx
        .select({ position: max(lessons.position) })
        .from(lessons)
        .where(eq(lessons.courseId, courseId));
      const [row] = await tx
        .insert(lessons)
        .values({
          courseId,
          title,
          free,
          position: (last.position ?? 0) + 1,
          ...target,
        })
        .returning();
      return row;
    });
    return { lesson: toMyLesson(lesson), upload: await this.upload(lesson) };
  }

  /** Continues an interrupted upload when it is the same file. Another file starts again. */
  async restartUpload(user: User, id: string, file: LessonFile) {
    assertVerified(user);
    const lesson = await this.owned(user, id);
    if (lesson.state !== 'uploading' && lesson.state !== 'failed')
      throw uploadClosed();
    const same =
      lesson.state === 'uploading' &&
      lesson.fileName === file.name &&
      lesson.fileSize === file.size &&
      lesson.fileType === file.type;
    if (same) {
      const upload = await this.upload(lesson).catch((error: unknown) => {
        // The storage has already dropped the unfinished upload.
        if (error instanceof StorageMultipartUploadError) return null;
        throw error;
      });
      if (upload) return { lesson: toMyLesson(lesson), upload };
    }
    const target = await this.beginUpload(user, file);
    const next = await this.change(lesson, {
      ...target,
      state: 'uploading',
      failure: null,
    });
    await this.media.deleteFiles([lesson]);
    return { lesson: toMyLesson(next), upload: await this.upload(next) };
  }

  async signParts(user: User, id: string, numbers: number[]) {
    const lesson = await this.owned(user, id);
    if (lesson.state !== 'uploading' || !lesson.uploadId) throw uploadClosed();
    const { originalKey, uploadId, fileSize } = lesson;
    const count = partCount(fileSize);
    if (numbers.some((number) => number > count))
      throw new BadRequestException('No such part');
    const disk = this.s3();
    return Promise.all(
      numbers.map(async (number) => {
        const size =
          number < count ? PART_SIZE : fileSize - PART_SIZE * (count - 1);
        const { url, method, headers } = await disk.signedUploadPart(
          originalKey,
          uploadId,
          number,
          { contentLength: size, expiresIn: '1h' },
        );
        return { number, url, method, headers };
      }),
    );
  }

  /** The browser says it is done. The storage says whether that is true. Safe to call again. */
  async completeUpload(user: User, id: string): Promise<MyLesson> {
    const lesson = await this.owned(user, id);
    if (lesson.state === 'processing' || lesson.state === 'ready')
      return toMyLesson(lesson);
    if (lesson.state !== 'uploading') throw uploadClosed();
    if ((await this.sizeOf(lesson)) !== lesson.fileSize) {
      if (!lesson.uploadId || !(await this.joinParts(lesson)))
        throw apiError(400, 'upload_incomplete', 'Some parts are missing');
    }
    const next = await this.change(lesson, { state: 'processing' });
    try {
      await this.media.convert({
        lessonId: id,
        originalKey: lesson.originalKey,
      });
    } catch (error) {
      // Nothing would ever convert it. The teacher can press again.
      await this.change(next, { state: 'uploading' });
      throw error;
    }
    return toMyLesson(next);
  }

  async update(
    user: User,
    id: string,
    changes: LessonChanges,
  ): Promise<MyLesson> {
    return toMyLesson(
      await this.change(await this.owned(user, id), changes, false),
    );
  }

  async delete(user: User, id: string): Promise<void> {
    const lesson = await this.owned(user, id);
    await this.db.transaction(async (tx) => {
      // Locked, so two deletions at once can't empty a published course.
      const [course] = await tx
        .select()
        .from(courses)
        .where(eq(courses.id, lesson.courseId))
        .for('update');
      if (course.status === 'removed') throw courseRemoved();
      const others = await tx.$count(
        lessons,
        and(
          eq(lessons.courseId, lesson.courseId),
          studentLesson,
          ne(lessons.id, id),
        ),
      );
      if (course.status === 'published' && others === 0)
        throw courseIncomplete(['lesson']);
      // INV-12: a lesson an admin removed in the meantime is kept.
      const deleted = await tx
        .delete(lessons)
        .where(and(eq(lessons.id, id), isNull(lessons.removedAt)))
        .returning({ id: lessons.id });
      if (!deleted.length) throw lessonRemoved();
    });
    await this.media.deleteFiles([lesson]);
  }

  /** Removed lessons stay in the order too: moving them changes nothing for students. */
  async reorder(user: User, courseId: string, ids: string[]) {
    const { course } = await this.courses.owned(user, courseId);
    if (course.status === 'removed') throw courseRemoved();
    await this.db.transaction(async (tx) => {
      const rows = await tx
        .select({ id: lessons.id })
        .from(lessons)
        .where(eq(lessons.courseId, courseId))
        .orderBy(asc(lessons.id))
        .for('update');
      const same =
        ids.length === rows.length &&
        new Set(ids).size === ids.length &&
        rows.every(({ id }) => ids.includes(id));
      if (!same)
        throw new BadRequestException('Send every lesson exactly once');
      for (const [index, id] of ids.entries())
        await tx
          .update(lessons)
          .set({ position: index + 1 })
          .where(eq(lessons.id, id));
    });
  }

  /**
   * A lesson that this person may play now: its teacher and admins always, everybody when it is a
   * free lesson of a course they can see, and paid lessons as `CourseAccess` says (INV-3).
   */
  async playable(user: User | null, id: string) {
    const [found] = await this.db
      .select({
        lesson: lessons,
        ownerId: users.id,
        // The same filters as every student route.
        forStudents: sql<boolean>`${and(visible, studentLesson)}`,
      })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .innerJoin(teacherProfiles, eq(teacherProfiles.id, courses.profileId))
      .innerJoin(users, eq(users.id, teacherProfiles.userId))
      .where(eq(lessons.id, id));
    if (!found) throw new NotFoundException();
    const { lesson } = found;
    const staff = this.access.isStaff(user, found.ownerId);
    if (!staff && !found.forStudents) throw new NotFoundException();
    if (!lesson.free && !this.access.opensPaid(user, found.ownerId))
      throw apiError(403, 'subscription_needed', 'This lesson is paid');
    if (lesson.state !== 'ready' || !lesson.mediaId)
      throw apiError(409, 'lesson_not_ready', 'Not ready yet');
    return { ...lesson, mediaId: lesson.mediaId };
  }

  /** An expiring link to a lesson (INV-6). */
  async play(user: User | null, id: string): Promise<Play> {
    const lesson = await this.playable(user, id);
    const { base, expiresAt } = mediaLink(lesson.mediaId);
    const version = (name: 'light' | 'clear') =>
      lesson.versions.includes(name) ? `${base}/${name}.m3u8` : null;
    return {
      audio: `${base}/audio.m3u8`,
      light: version('light'),
      clear: version('clear'),
      expiresAt,
    };
  }

  /** Once a day: uploads nobody finished, and conversions that got lost, within a week. */
  async closeUnfinished(): Promise<number> {
    const close = (state: LessonState, failure: LessonFailure) =>
      this.db
        .update(lessons)
        .set({ state: 'failed', failure })
        .where(
          and(
            eq(lessons.state, state),
            lt(
              lessons.updatedAt,
              new Date(Date.now() - UPLOAD_DAYS * 86_400_000),
            ),
          ),
        )
        .returning();
    const rows = [
      ...(await close('uploading', 'upload_expired')),
      ...(await close('processing', 'conversion_failed')),
    ];
    if (rows.length) await this.media.deleteFiles(rows);
    return rows.length;
  }

  private async owned(user: User, id: string): Promise<LessonRow> {
    const [found] = await this.db
      .select({ lesson: lessons, status: courses.status })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .innerJoin(teacherProfiles, eq(teacherProfiles.id, courses.profileId))
      .where(and(eq(lessons.id, id), eq(teacherProfiles.userId, user.id)));
    if (!found) throw new NotFoundException();
    if (found.status === 'removed') throw courseRemoved();
    // INV-12: the teacher can't change, replace or delete what an admin removed.
    if (found.lesson.removedAt) throw lessonRemoved();
    return found.lesson;
  }

  /** Saves changes to the lesson as it was read; refuses if its upload moved on in the meantime. */
  private async change(
    lesson: LessonRow,
    changes: Partial<LessonRow>,
    sameUpload = true,
  ): Promise<LessonRow> {
    const [row] = await this.db
      .update(lessons)
      .set({ ...changes, updatedAt: new Date() })
      .where(
        and(
          eq(lessons.id, lesson.id),
          // Removed by an admin in the meantime, the lesson or its course: nothing changes.
          isNull(lessons.removedAt),
          exists(
            this.db
              .select({ id: courses.id })
              .from(courses)
              .where(
                and(
                  eq(courses.id, lesson.courseId),
                  ne(courses.status, 'removed'),
                ),
              )
              // Waits for a removal in progress, then sees it.
              .for('share'),
          ),
          sameUpload ? eq(lessons.state, lesson.state) : undefined,
          sameUpload ? eq(lessons.originalKey, lesson.originalKey) : undefined,
        ),
      )
      .returning();
    if (row) return row;
    const [now] = await this.db
      .select({ removedAt: lessons.removedAt, status: courses.status })
      .from(lessons)
      .innerJoin(courses, eq(courses.id, lessons.courseId))
      .where(eq(lessons.id, lesson.id));
    if (now?.status === 'removed') throw courseRemoved();
    if (now?.removedAt) throw lessonRemoved();
    throw new ConflictException('Changed in the meantime');
  }

  private async beginUpload(user: User, file: LessonFile) {
    await this.limits.take({
      key: `lesson-upload-day:${user.id}`,
      max: 100,
      seconds: 86_400,
    });
    const originalKey = `lessons/${randomUUID()}`;
    const uploadId =
      this.originals instanceof S3Disk
        ? (
            await this.originals.createMultipartUpload(originalKey, {
              contentType: file.type,
            })
          ).uploadId
        : null;
    return {
      originalKey,
      uploadId,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      kind: file.type.startsWith('audio/')
        ? ('audio' as const)
        : ('video' as const),
    };
  }

  private async upload(lesson: LessonRow): Promise<Upload> {
    const { originalKey, uploadId, fileSize, fileType } = lesson;
    if (uploadId) {
      const parts = await this.s3().listUploadedParts(originalKey, uploadId);
      return {
        mode: 'parts',
        partSize: PART_SIZE,
        partCount: partCount(fileSize),
        done: parts.map(({ partNumber }) => partNumber),
      };
    }
    // Local files have no parts: one request, only in development.
    const { url, method, headers } = await this.originals.signedUpload(
      originalKey,
      { contentType: fileType, contentLength: fileSize, expiresIn: '6h' },
    );
    return { mode: 'single', url, method, headers };
  }

  private async sizeOf({ originalKey }: LessonRow): Promise<number | null> {
    try {
      return (await this.originals.stat(originalKey)).size;
    } catch (error) {
      if (error instanceof StorageFileNotFoundError) return null;
      throw error;
    }
  }

  /** The storage lists what arrived, so the browser can't claim parts it never sent. */
  private async joinParts(lesson: LessonRow): Promise<boolean> {
    const { originalKey, uploadId, fileSize } = lesson;
    const disk = this.s3();
    try {
      const parts = await disk.listUploadedParts(originalKey, uploadId!);
      if (parts.reduce((sum, { size }) => sum + size, 0) !== fileSize)
        return false;
      await disk.completeMultipartUpload(originalKey, uploadId!, parts);
      return true;
    } catch (error) {
      if (error instanceof StorageMultipartUploadError) return false;
      throw error;
    }
  }

  private s3(): S3Disk {
    if (!(this.originals instanceof S3Disk)) throw uploadClosed();
    return this.originals;
  }
}

const partCount = (size: number) => Math.ceil(size / PART_SIZE);
const uploadClosed = () =>
  apiError(409, 'upload_closed', 'This lesson does not wait for a file');
