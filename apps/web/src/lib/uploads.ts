import { useSyncExternalStore } from "react";
import { api, ApiError, type MyLesson, type SendLink } from "./api";

export type Upload =
  | ({ mode: "single" } & SendLink)
  | { mode: "parts"; partSize: number; partCount: number; done: number[] };
export interface Started {
  lesson: MyLesson;
  upload: Upload;
}

export interface Progress {
  sent: number;
  size: number;
  /** Unknown until a few seconds have passed. */
  secondsLeft: number | null;
  waiting: boolean;
}

/** By extension: browsers disagree about the types of MKV, M4A and WAV files. */
const TYPES: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};
export const LESSON_FILES = Object.keys(TYPES)
  .map((extension) => `.${extension}`)
  .join(",");

/** What the API wants to know about a file. Says at once what it would refuse. */
export function describe(file: File) {
  const type = TYPES[file.name.split(".").pop()!.toLowerCase()];
  if (!type) throw new ApiError(400, "file_type");
  const GB = 1024 ** 3;
  if (file.size > (type.startsWith("audio/") ? GB / 2 : 5 * GB)) throw new ApiError(400, "file_too_large");
  return { name: file.name.slice(-255), type, size: file.size };
}

const PARALLEL = 3;
const TRIES = 8;

/** Running uploads by lesson. Kept outside the pages, so moving around Taleem doesn't stop them. */
let running: ReadonlyMap<string, Progress> = new Map();
const stops = new Map<string, AbortController>();
const listeners = new Set<() => void>();

const none: ReadonlyMap<string, Progress> = new Map();
export const useUploads = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => running,
    () => none,
  );

const warn = (event: BeforeUnloadEvent) => event.preventDefault();
function show(lesson: string, progress: Progress | null) {
  const next = new Map(running);
  if (progress) next.set(lesson, progress);
  else next.delete(lesson);
  if (next.size && !running.size) window.addEventListener("beforeunload", warn);
  if (!next.size) window.removeEventListener("beforeunload", warn);
  running = next;
  listeners.forEach((listener) => listener());
}

export const stopUpload = (lesson: string) => stops.get(lesson)?.abort();

/**
 * Sends a lesson's file and starts its conversion. Rejects with an "AbortError" after `stopUpload()`.
 * The progress stays until `refresh` is done, so the page never shows the lesson as it was before.
 */
export async function sendLesson({ lesson, upload }: Started, file: File, refresh: () => Promise<void>) {
  const { id } = lesson;
  const stop = new AbortController();
  const began = Date.now();
  const parts = new Map<number, number>();
  if (upload.mode === "parts") for (const number of upload.done) parts.set(number, sizeOf(upload, number, file));
  const before = sum(parts.values());
  let waiting = false;
  let shown = 0;
  const report = (always = false) => {
    const now = Date.now();
    if (!always && now - shown < 500) return;
    shown = now;
    const sent = sum(parts.values());
    const speed = (sent - before) / (now - began);
    show(id, { sent, size: file.size, secondsLeft: now - began > 5000 && speed > 0 ? (file.size - sent) / speed / 1000 : null, waiting });
  };
  /** Tries a part again after 2, 4, 8… seconds, at most 30. */
  const send = async (number: number, body: Blob, link: () => Promise<SendLink>) => {
    for (let attempt = 1; ; attempt++) {
      try {
        await put(await link(), body, stop.signal, (sent) => {
          parts.set(number, sent);
          waiting = false;
          report();
        });
        parts.set(number, body.size);
        return report(true);
      } catch (error) {
        parts.set(number, 0);
        // The answer itself says no: asking again changes nothing.
        const final = error instanceof ApiError && error.status >= 400 && error.status < 500 && ![403, 408, 429].includes(error.status);
        if (stop.signal.aborted || final || attempt === TRIES) throw error;
        waiting = true;
        report(true);
        await pause(Math.min(30, 2 ** attempt) * 1000, stop.signal);
      }
    }
  };

  stops.set(id, stop);
  report(true);
  try {
    if (upload.mode === "single") {
      await send(1, file, () => Promise.resolve(upload));
    } else {
      const left = Array.from({ length: upload.partCount }, (_, index) => index + 1).filter((number) => !upload.done.includes(number));
      const work = async () => {
        for (let number = left.shift(); number; number = left.shift()) {
          const part = number;
          const from = (part - 1) * upload.partSize;
          // A new link for every try: they run out after an hour.
          await send(part, file.slice(from, from + upload.partSize), async () => (await api<{ items: SendLink[] }>("POST", `/me/lessons/${id}/upload/parts`, { numbers: [part] })).items[0]);
        }
      };
      try {
        await Promise.all(Array.from({ length: PARALLEL }, work));
      } catch (error) {
        stop.abort(); // the other parts
        throw error;
      }
    }
    await api("POST", `/me/lessons/${id}/upload/complete`);
    await refresh();
  } finally {
    stops.delete(id);
    show(id, null);
  }
}

const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0);
const sizeOf = ({ partSize }: { partSize: number }, number: number, file: File) => Math.min(partSize, file.size - (number - 1) * partSize);

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const end = () => {
      clearTimeout(timer);
      window.removeEventListener("online", end);
      signal.removeEventListener("abort", end);
      if (signal.aborted) reject(stoppedError());
      else resolve();
    };
    const timer = setTimeout(end, ms);
    window.addEventListener("online", end);
    signal.addEventListener("abort", end);
  });
}

const stoppedError = () => new DOMException("Stopped", "AbortError");
export const wasStopped = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

/** `fetch` can't say how much was sent, so this uses the older request. */
function put({ url, method, headers }: SendLink, body: Blob, signal: AbortSignal, onSent: (bytes: number) => void) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(stoppedError());
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    signal.addEventListener("abort", abort);
    // Nothing sent for a minute: the connection is dead even if nobody said so.
    let quiet = setTimeout(abort, 60_000);
    request.upload.onprogress = ({ loaded }) => {
      clearTimeout(quiet);
      quiet = setTimeout(abort, 60_000);
      onSent(loaded);
    };
    request.onloadend = () => {
      clearTimeout(quiet);
      signal.removeEventListener("abort", abort);
      if (signal.aborted) reject(stoppedError());
      else if (request.status >= 200 && request.status < 300) resolve();
      else reject(new ApiError(request.status, request.status ? "unknown" : "network"));
    };
    request.open(method, url);
    // The browser sets the length itself and refuses to be told.
    for (const [name, value] of Object.entries(headers)) if (name.toLowerCase() !== "content-length") request.setRequestHeader(name, value);
    request.send(body);
  });
}
