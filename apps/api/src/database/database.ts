import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

export type Database = NodePgDatabase;

/** PostgreSQL's unique violation, which Drizzle wraps: walk the causes. */
export const isUniqueViolation = (error: unknown) => hasCode(error, '23505');
export const isForeignKeyViolation = (error: unknown) =>
  hasCode(error, '23503');

function hasCode(error: unknown, code: string): boolean {
  for (
    let e = error as { code?: string; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (e.code === code) return true;
  }
  return false;
}
