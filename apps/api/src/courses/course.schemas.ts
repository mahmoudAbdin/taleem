import { z } from 'zod';
import { line, paragraphs } from '../common/text.js';
import { coverSchema } from '../files/photos.service.js';
import { subjectSchema } from '../subjects/subject.schemas.js';

export const DESCRIPTION_MIN = 30;
export const MAX_LESSONS = 200;
export const MAX_COURSES = 100;

export const newCourseSchema = z.object({
  title: line(120, 3),
  subject: z.string().max(80),
});
export type NewCourse = z.infer<typeof newCourseSchema>;

export const courseChangesSchema = newCourseSchema
  .extend({ description: paragraphs(3000) })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type CourseChanges = z.infer<typeof courseChangesSchema>;

export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.uuid().optional(),
});
export type Page = z.infer<typeof pageSchema>;
export const courseSearchSchema = pageSchema.extend({
  q: line(80).default(''),
  subject: z.string().max(80).optional(),
  teacher: z.uuid().optional(),
});
export type CourseSearch = z.infer<typeof courseSearchSchema>;

// What students see.

const kind = z.enum(['audio', 'video']);
export const publicLessonSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind,
  free: z.boolean(),
  durationSeconds: z.number().int().nullable(),
});
export const courseCardSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  cover: coverSchema.nullable(),
  subject: subjectSchema,
  teacher: z.object({ id: z.uuid(), name: z.string() }),
  /** Lessons ready to play. */
  lessons: z.number().int(),
  freeLessons: z.number().int(),
  durationSeconds: z.number().int(),
});
export type CourseCard = z.infer<typeof courseCardSchema>;
export const courseSchema = courseCardSchema
  .omit({ lessons: true })
  .extend({ description: z.string(), lessons: z.array(publicLessonSchema) });
export type Course = z.infer<typeof courseSchema>;

// What the teacher sees.

export const failureSchema = z.enum([
  'not_media',
  'no_sound',
  'too_long',
  'conversion_failed',
  'upload_expired',
]);
export const myLessonSchema = publicLessonSchema.extend({
  state: z.enum(['uploading', 'processing', 'ready', 'failed']),
  failure: failureSchema.nullable(),
  fileName: z.string(),
  fileSize: z.number().int(),
  /** Set while the Taleem team has removed the lesson: students don't see it. */
  removalReason: z.string().nullable(),
  removedAt: z.iso.datetime().nullable(),
});
export type MyLesson = z.infer<typeof myLessonSchema>;
export const courseStatusSchema = z.enum([
  'draft',
  'published',
  'unpublished',
  'removed',
]);
export const myCourseCardSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  cover: coverSchema.nullable(),
  subject: subjectSchema,
  status: courseStatusSchema,
  lessons: z.number().int(),
});
export type MyCourseCard = z.infer<typeof myCourseCardSchema>;
export const missingSchema = z.enum(['description', 'lesson']);
export const myCourseSchema = myCourseCardSchema
  .omit({ lessons: true })
  .extend({
    description: z.string(),
    lessons: z.array(myLessonSchema),
    /** What is needed before publishing. */
    missing: z.array(missingSchema),
    /** False once it was published: students may have it. */
    deletable: z.boolean(),
    /** False while the teacher is not approved: then a published course is still hidden. */
    teacherApproved: z.boolean(),
    /** Set while the Taleem team has removed the course. */
    removalReason: z.string().nullable(),
    removedAt: z.iso.datetime().nullable(),
  });
export type MyCourse = z.infer<typeof myCourseSchema>;

// What admins see (CAP-8).

export const removalSchema = z.object({ reason: line(500, 1) });
export const adminCourseSchema = myCourseCardSchema
  .omit({ lessons: true })
  .extend({
    description: z.string(),
    /** The teacher page: GET /admin/teachers/{id}. */
    teacher: z.object({ id: z.uuid(), name: z.string() }),
    publishedAt: z.iso.datetime().nullable(),
    removalReason: z.string().nullable(),
    removedAt: z.iso.datetime().nullable(),
    /** Every lesson, removed ones included. Admins play them with POST /lessons/{id}/play. */
    lessons: z.array(myLessonSchema),
  });
export type AdminCourse = z.infer<typeof adminCourseSchema>;

// Lessons.

export const FILE_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
  'video/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
] as const;
const GB = 1024 ** 3;
export const MAX_VIDEO_BYTES = 5 * GB;
export const MAX_AUDIO_BYTES = GB / 2;

export const lessonFileSchema = z
  .object({
    name: line(255, 1),
    type: z.enum(FILE_TYPES),
    size: z.number().int().min(1),
  })
  .refine(
    ({ type, size }) =>
      size <= (type.startsWith('audio/') ? MAX_AUDIO_BYTES : MAX_VIDEO_BYTES),
    { path: ['size'], message: 'Too large: video 5 GB, audio 500 MB' },
  );
export type LessonFile = z.infer<typeof lessonFileSchema>;
export const newLessonSchema = z.object({
  title: line(120, 2),
  free: z.boolean().default(false),
  file: lessonFileSchema,
});
export type NewLesson = z.infer<typeof newLessonSchema>;
export const lessonChangesSchema = z
  .object({ title: line(120, 2), free: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type LessonChanges = z.infer<typeof lessonChangesSchema>;
export const lessonOrderSchema = z.object({
  /** Every lesson of the course, in the new order. */
  ids: z.array(z.uuid()).max(MAX_LESSONS),
});

const signedSchema = z.object({
  url: z.string(),
  method: z.string(),
  headers: z.record(z.string(), z.string()),
});
export const uploadSchema = z.discriminatedUnion('mode', [
  /** Send the whole file in one request. */
  signedSchema.extend({ mode: z.literal('single') }),
  /** Ask for a link for each part that is not in `done`, and send it there. */
  z.object({
    mode: z.literal('parts'),
    partSize: z.number().int(),
    partCount: z.number().int(),
    done: z.array(z.number().int()),
  }),
]);
export type Upload = z.infer<typeof uploadSchema>;
export const partNumbersSchema = z.object({
  numbers: z.array(z.number().int().min(1).max(10_000)).min(1).max(20),
});
export const partsSchema = z.object({
  items: z.array(signedSchema.extend({ number: z.number().int() })),
});
export const startedLessonSchema = z.object({
  lesson: myLessonSchema,
  upload: uploadSchema,
});

export const playSchema = z.object({
  /** Addresses of HLS playlists, from least to most data. Null: this lesson has no such version. */
  audio: z.string(),
  light: z.string().nullable(),
  clear: z.string().nullable(),
  /** Ask again before this time. */
  expiresAt: z.iso.datetime(),
});
export type Play = z.infer<typeof playSchema>;
