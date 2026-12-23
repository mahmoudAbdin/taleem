import "server-only";
import { cacheLife } from "next/cache";
import type { Course, CourseCard, Subject, Teacher, TeacherCard } from "./api";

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

/** The same rules: an unpublished course is gone within 5 minutes. Its lessons stop at once. */
export async function getCourse(id: string): Promise<Course | null> {
  "use cache";
  cacheLife(minute);
  return get<Course>(`/courses/${encodeURIComponent(id)}`);
}

export async function getTeacherCourses(teacher: string): Promise<CourseCard[]> {
  "use cache";
  cacheLife(minute);
  return (await get<{ items: CourseCard[] }>(`/courses?${new URLSearchParams({ teacher, limit: "50" })}`))?.items ?? [];
}

interface Found<T> {
  items: T[];
  nextCursor: string | null;
}

/** Always asked fresh. */
async function search<T>(path: string, values: Record<string, string>): Promise<Found<T>> {
  const query = new URLSearchParams({ ...values, limit: "24" });
  return (await get<Found<T>>(`${path}?${query}`)) ?? { items: [], nextCursor: null };
}
export const searchTeachers = (values: Record<string, string>) => search<TeacherCard>("/teachers", values);
export const searchCourses = (values: Record<string, string>) => search<CourseCard>("/courses", values);
