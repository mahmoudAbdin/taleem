import { z } from 'zod';
import { courseCardSchema } from '../courses/course.schemas.js';

export const progressSchema = z.object({
  lessonId: z.uuid(),
  /** Where to continue. */
  seconds: z.number().int(),
  finished: z.boolean(),
});
export type Progress = z.infer<typeof progressSchema>;

export const newProgressSchema = z.object({
  seconds: z.number().int().min(0).max(86_400),
});
export type NewProgress = z.infer<typeof newProgressSchema>;

const nextSchema = z.object({
  lessonId: z.uuid(),
  title: z.string(),
  seconds: z.number().int(),
});

export const courseProgressSchema = z.object({
  /** Every lesson I started. */
  lessons: z.array(progressSchema),
  /** The lesson to continue with. Null: not started, or nothing left that I can open. */
  next: nextSchema.nullable(),
  /** Whether I can open the paid lessons too. */
  opensPaid: z.boolean(),
});
export type CourseProgress = z.infer<typeof courseProgressSchema>;

export const learningSchema = z.object({
  course: courseCardSchema,
  finishedLessons: z.number().int(),
  next: nextSchema.nullable(),
});
export type Learning = z.infer<typeof learningSchema>;

export const learningPageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.iso.datetime().optional(),
});
export type LearningPage = z.infer<typeof learningPageSchema>;

export const playReportSchema = z.object({
  version: z.enum(['audio', 'light', 'clear']),
  /** From pressing play to the first sound. Null: it never started. */
  startedAfterMs: z.number().int().min(0).nullable(),
});
export type PlayReport = z.infer<typeof playReportSchema>;

export const playSummarySchema = z.object({
  days: z.number().int(),
  plays: z.number().int(),
  /** Started within 3 seconds, the target for sound. */
  fast: z.number().int(),
  slow: z.number().int(),
  failed: z.number().int(),
});
export type PlaySummary = z.infer<typeof playSummarySchema>;
