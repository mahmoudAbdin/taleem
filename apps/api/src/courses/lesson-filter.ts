import { and, eq, isNull, type SQL } from 'drizzle-orm';
import { lessons } from '../database/schema.js';

/**
 * INV-3 and INV-10: the only lessons students may ever see, play or count: ready, and not removed
 * by an admin. The course needs `visible` as well. The teacher's own views show every lesson.
 * In its own file because both the courses and the teachers repositories use it.
 */
export const studentLesson = and(
  eq(lessons.state, 'ready'),
  isNull(lessons.removedAt),
) as SQL;
