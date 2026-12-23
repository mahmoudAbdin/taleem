import { z } from 'zod';
import { line, paragraphs } from '../common/text.js';
import { photoSchema } from '../files/photos.service.js';
import { subjectSchema } from '../subjects/subject.schemas.js';

export const BIO_MIN = 50;

export const profileChangesSchema = z
  .object({
    bio: paragraphs(1500),
    school: line(120),
    yearsExperience: z.number().int().min(0).max(60).nullable(),
    subjects: z
      .array(z.string().max(40))
      .max(5)
      .transform((ids) => [...new Set(ids)]),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type ProfileChanges = z.infer<typeof profileChangesSchema>;

export const missingSchema = z.enum([
  'bio',
  'yearsExperience',
  'subjects',
  'idDocument',
  'sampleLesson',
]);
export type Missing = z.infer<typeof missingSchema>;

/** What students see. Never add the teacher's email or account id. */
export const teacherCardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  photo: photoSchema.nullable(),
  school: z.string(),
  yearsExperience: z.number().int().nullable(),
  subjects: z.array(subjectSchema),
});
export type TeacherCard = z.infer<typeof teacherCardSchema>;
export const teacherSchema = teacherCardSchema.extend({ bio: z.string() });
export type Teacher = z.infer<typeof teacherSchema>;

export const statusSchema = z.enum([
  'draft',
  'pending',
  'approved',
  'rejected',
]);

/** That a file is there, never the file or its address: the teacher can replace it, not download it. */
export const idDocumentSchema = z.object({
  contentType: z.string(),
  uploadedAt: z.iso.datetime(),
});

export const sampleLessonSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  courseTitle: z.string(),
  kind: z.enum(['audio', 'video']),
  durationSeconds: z.number().int().nullable(),
});
export type SampleLesson = z.infer<typeof sampleLessonSchema>;

/** What the teacher sees about their own page. */
export const myProfileSchema = teacherSchema.extend({
  status: statusSchema,
  rejectionReason: z.string().nullable(),
  idDocument: idDocumentSchema.nullable(),
  sampleLesson: sampleLessonSchema.nullable(),
  /** What must be filled in before asking for approval. */
  missing: z.array(missingSchema),
});
export type MyProfile = z.infer<typeof myProfileSchema>;

export const ID_DOCUMENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/heic',
  'application/pdf',
] as const;
export const MAX_ID_DOCUMENT_BYTES = 10 * 1024 * 1024;

/** Checked by the service, so that a refusal has an `errorCode` the page can explain. */
export const idDocumentUploadSchema = z.object({
  contentType: z.string().max(100),
  size: z.number().int().min(1),
});
export const uploadedKeySchema = z.object({ key: z.string().max(200) });
export const sampleChoiceSchema = z.object({ lessonId: z.uuid() });

export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(100).optional(),
});
export type Page = z.infer<typeof pageSchema>;

/** What admins see in the list of teachers. */
export const reviewCardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  status: statusSchema,
  subjects: z.array(subjectSchema),
  submittedAt: z.iso.datetime().nullable(),
});
export type ReviewCard = z.infer<typeof reviewCardSchema>;

/** Everything an admin needs to decide. */
export const reviewSchema = reviewCardSchema.extend({
  photo: photoSchema.nullable(),
  bio: z.string(),
  school: z.string(),
  yearsExperience: z.number().int().nullable(),
  rejectionReason: z.string().nullable(),
  reviewedAt: z.iso.datetime().nullable(),
  /** Null when deleted, or never sent. */
  idDocument: idDocumentSchema.nullable(),
  /** Play it with POST /lessons/{id}/play. */
  sampleLesson: sampleLessonSchema.nullable(),
  /** The teacher's courses in every state, newest first. Each opens with GET /admin/courses/{id}. */
  courses: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      status: z.enum(['draft', 'published', 'unpublished', 'removed']),
    }),
  ),
});
export type Review = z.infer<typeof reviewSchema>;

export const reviewSearchSchema = pageSchema.extend({
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
});
export type ReviewSearch = z.infer<typeof reviewSearchSchema>;

export const rejectionSchema = z.object({ reason: line(500, 1) });

export const documentLinkSchema = z.object({
  url: z.url(),
  expiresAt: z.iso.datetime(),
});

export const searchSchema = z.object({
  q: line(80).default(''),
  subject: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.uuid().optional(),
});
export type Search = z.infer<typeof searchSchema>;
