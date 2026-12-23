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

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: { retryAfter?: number; attemptsLeft?: number; reason?: string } = {},
  ) {
    super(code);
  }
}

/** Calls the Taleem API with this browser's session. Throws `ApiError`. */
export async function api<T = void>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: object): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}/api/v1${path}`, {
      method,
      credentials: "include",
      headers: body && { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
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
