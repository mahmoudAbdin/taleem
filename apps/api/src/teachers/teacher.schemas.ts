import { z } from 'zod';
import { line } from '../common/text.js';
import { photoSchema } from '../files/photos.service.js';
import { subjectSchema } from '../subjects/subject.schemas.js';

export const BIO_MIN = 50;

/** Text that keeps its paragraphs. */
const paragraphs = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((text) =>
      text
        .normalize('NFC')
        .replace(/\r\n?/g, '\n')
        .replace(/[^\S\n]+/g, ' ')
        .replace(/ ?\n ?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim(),
    )
    .pipe(
      z
        .string()
        .max(max)
        .regex(/^(\P{Cc}|\n)*$/u),
    );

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

export const missingSchema = z.enum(['bio', 'yearsExperience', 'subjects']);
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

/** What the teacher sees about their own page. */
export const myProfileSchema = teacherSchema.extend({
  status: z.enum(['draft', 'pending', 'approved', 'rejected']),
  rejectionReason: z.string().nullable(),
  /** What must be filled in before asking for approval. */
  missing: z.array(missingSchema),
});
export type MyProfile = z.infer<typeof myProfileSchema>;

export const searchSchema = z.object({
  q: line(80).default(''),
  subject: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.uuid().optional(),
});
export type Search = z.infer<typeof searchSchema>;
