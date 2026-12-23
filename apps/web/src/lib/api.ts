import type { Dictionary } from "@/i18n";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export interface User {
  id: string;
  email: string;
  pendingEmail: string | null;
  emailVerified: boolean;
  name: string;
  role: "student" | "teacher" | "admin";
  locale: "ar" | "en";
  shareProfileViews: boolean;
}

export interface Subject {
  id: string;
  name: { ar: string; en: string };
}

export interface TeacherCard {
  id: string;
  name: string;
  photo: { small: string; medium: string; large: string } | null;
  school: string;
  yearsExperience: number | null;
  subjects: Subject[];
}

export interface Teacher extends TeacherCard {
  bio: string;
}

export interface MyTeacherProfile extends Teacher {
  status: "draft" | "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  missing: ("bio" | "yearsExperience" | "subjects")[];
}

export interface Lesson {
  id: string;
  title: string;
  kind: "audio" | "video";
  free: boolean;
  durationSeconds: number | null;
}

export interface LessonProgress {
  lessonId: string;
  seconds: number;
  finished: boolean;
}

interface NextLesson {
  lessonId: string;
  title: string;
  seconds: number;
}

/** Where I am in one course. */
export interface CourseProgress {
  lessons: LessonProgress[];
  next: NextLesson | null;
  opensPaid: boolean;
}

/** A course I started. */
export interface Learning {
  course: CourseCard;
  finishedLessons: number;
  next: NextLesson | null;
}

export interface CourseCard {
  id: string;
  title: string;
  cover: { small: string; large: string } | null;
  subject: Subject;
  teacher: { id: string; name: string };
  lessons: number;
  freeLessons: number;
  durationSeconds: number;
}

export interface Course extends Omit<CourseCard, "lessons"> {
  description: string;
  lessons: Lesson[];
}

export interface MyLesson extends Lesson {
  state: "uploading" | "processing" | "ready" | "failed";
  failure: "not_media" | "no_sound" | "too_long" | "conversion_failed" | "upload_expired" | null;
  fileName: string;
  fileSize: number;
}

export interface MyCourseCard {
  id: string;
  title: string;
  cover: CourseCard["cover"];
  subject: Subject;
  status: "draft" | "published" | "unpublished" | "removed";
  lessons: number;
}

export interface MyCourse extends Omit<MyCourseCard, "lessons"> {
  description: string;
  lessons: MyLesson[];
  missing: ("description" | "lesson")[];
  deletable: boolean;
  teacherApproved: boolean;
}

/** One request that sends (a part of) a file. */
export interface SendLink {
  url: string;
  method: string;
  headers: Record<string, string>;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: { retryAfter?: number; attemptsLeft?: number; reason?: string } = {},
  ) {
    super(code);
  }
}

/** Calls the Taleem API with this browser's session. Throws `ApiError`. `keepalive`: also when the page is closing. */
export async function api<T = void>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: object, { keepalive = false } = {}): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}/api/v1${path}`, {
      method,
      credentials: "include",
      headers: body && { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      keepalive,
      // Generous: connections in Sudan can be slow.
      signal: AbortSignal.timeout(45_000),
    });
    text = await response.text();
  } catch {
    throw new ApiError(0, "network");
  }
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new ApiError(response.status, "unknown");
  }
  if (response.ok) return data as T;
  const error = (data ?? {}) as { errorCode?: string; details?: ApiError["details"] };
  throw new ApiError(response.status, error.errorCode ?? (response.status === 400 ? "invalid_input" : "unknown"), error.details);
}

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Uploads a picture and uses it: `path` is the photo's address in the API. Returns what the API answers. */
export async function sendPhoto<T>(path: string, file: File): Promise<T> {
  if (!PHOTO_TYPES.includes(file.type)) throw new ApiError(400, "invalid_photo");
  if (file.size > MAX_PHOTO_BYTES) throw new ApiError(400, "photo_too_large");
  const link = await api<SendLink & { key: string }>("POST", `${path}/uploads`, { contentType: file.type, size: file.size });
  await sendFile(link, file);
  return api<T>("PUT", path, { key: link.key });
}

/** Sends a file to the link the API gave for it (our own server in development, Cloudflare R2 in production). */
async function sendFile(link: SendLink, file: File): Promise<void> {
  let response: Response;
  try {
    // Photos on slow connections: 5 minutes.
    response = await fetch(link.url, { method: link.method, headers: link.headers, body: file, signal: AbortSignal.timeout(300_000) });
  } catch {
    throw new ApiError(0, "network");
  }
  if (!response.ok) throw new ApiError(response.status, "unknown");
}

/** What went wrong, in the reader's language. */
export function errorText(error: unknown, t: Dictionary["errors"]): string {
  if (!(error instanceof ApiError)) return t.unknown;
  const { code, details } = error;
  if (code === "too_many_attempts") {
    const seconds = details.retryAfter ?? 60;
    const time = seconds < 90 ? t.seconds.replace("{n}", String(seconds)) : t.minutes.replace("{n}", String(Math.ceil(seconds / 60)));
    return t.too_many_attempts.replace("{time}", time);
  }
  if (code === "invalid_code" && details.attemptsLeft !== undefined) {
    return details.attemptsLeft > 0 ? t.code_left.replace("{n}", String(details.attemptsLeft)) : t.code_used_up;
  }
  const key = code === "weak_password" ? (details.reason ?? code) : code;
  return key in t ? t[key as keyof typeof t] : t.unknown;
}
