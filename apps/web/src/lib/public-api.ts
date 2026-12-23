import "server-only";
import { cacheLife } from "next/cache";
import type { Subject, Teacher, TeacherCard } from "./api";

// Inside Docker the web server reaches the API under another name than the browser does.
const API_URL = process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Public data for pages made on the server. `null` when the API answers "not found". */
async function get<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API_URL}/api/v1${path}`, { signal: AbortSignal.timeout(10_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`GET ${path} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Asked again after a minute, and never older than 5 minutes. */
const minute = { stale: 60, revalidate: 60, expire: 300 };

export async function getSubjects(): Promise<Subject[]> {
  "use cache";
  cacheLife(minute);
  return (await get<{ items: Subject[] }>("/subjects"))?.items ?? [];
}

/** Kept for a minute: a popular page asks the API once, and a hidden teacher is gone within 5 minutes. */
export async function getTeacher(id: string): Promise<Teacher | null> {
  "use cache";
  cacheLife(minute);
  return get<Teacher>(`/teachers/${encodeURIComponent(id)}`);
}

/** Always asked fresh. */
export async function searchTeachers(search: Record<string, string>) {
  const query = new URLSearchParams({ ...search, limit: "24" });
  return (await get<{ items: TeacherCard[]; nextCursor: string | null }>(`/teachers?${query}`)) ?? { items: [], nextCursor: null };
}
