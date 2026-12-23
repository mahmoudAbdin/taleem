import { z } from 'zod';
import { line } from '../common/text.js';
import type { subjects } from '../database/schema.js';

export const subjectSchema = z.object({
  id: z.string(),
  name: z.object({ ar: z.string(), en: z.string() }),
});
export type Subject = z.infer<typeof subjectSchema>;

export const toSubject = (row: typeof subjects.$inferSelect): Subject => ({
  id: row.id,
  name: { ar: row.nameAr, en: row.nameEn },
});

/** What admins see. */
export const managedSubjectSchema = subjectSchema.extend({
  hidden: z.boolean(),
  /** How many teachers and courses have it. It can only be deleted when both are 0. */
  teachers: z.number().int(),
  courses: z.number().int(),
});
export type ManagedSubject = z.infer<typeof managedSubjectSchema>;

export const newSubjectSchema = z.object({
  name: z.object({ ar: line(60, 2), en: line(60, 2) }),
});
export type NewSubject = z.infer<typeof newSubjectSchema>;

export const subjectChangesSchema = newSubjectSchema
  .extend({ hidden: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
export type SubjectChanges = z.infer<typeof subjectChangesSchema>;

export const subjectOrderSchema = z.object({
  /** Every subject's id, hidden ones too, in the new order. */
  ids: z.array(z.string().max(80)).max(500),
});
export type SubjectOrder = z.infer<typeof subjectOrderSchema>;
