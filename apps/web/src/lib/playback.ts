import { api, type LessonProgress } from "./api";

export type Version = "audio" | "light" | "clear";
export const VERSIONS: Version[] = ["audio", "light", "clear"];

const KEY = "taleem-version";
/** The student's last choice on this device. Sound only, the least data, until they choose. */
export function chosenVersion(): Version {
  try {
    const kept = localStorage.getItem(KEY) as Version | null;
    return kept && VERSIONS.includes(kept) ? kept : "audio";
  } catch {
    return "audio"; // storage is blocked
  }
}
export function keepVersion(version: Version) {
  try {
    localStorage.setItem(KEY, version);
  } catch {
    // Only a convenience.
  }
}

/** Counts how the lesson started (`null`: it didn't). Waits for the internet if it is gone. */
export function reportPlay(version: Version, startedAfterMs: number | null) {
  const send = () => api("POST", "/play-reports", { version, startedAfterMs: startedAfterMs && Math.round(startedAfterMs) });
  send().catch(() => window.addEventListener("online", () => void send().catch(() => undefined), { once: true }));
}

const EVERY = 30_000;

/**
 * Where the student is in the open lesson. It lasts when the version or the links change. With
 * `onSaved` it is saved every 30 seconds while playing, on pause, when the page is hidden or
 * closed, and when the internet is back. Nothing is sent while the place stays the same.
 */
export class Place {
  playing: boolean;
  private saved: number;
  private started = false;

  constructor(
    private readonly lessonId: string,
    public seconds: number,
    autoplay: boolean,
    private readonly onSaved?: (progress: LessonProgress) => void,
  ) {
    this.playing = autoplay;
    this.saved = Math.floor(seconds);
  }

  moved(seconds: number) {
    // Zero while a new address loads: that is not where the student stopped.
    if (seconds > 0) this.seconds = seconds;
  }

  played(playing: boolean) {
    this.playing = playing;
    this.started ||= playing;
    if (!playing) this.save();
  }

  /** Watches the page. Returns what to do when the lesson closes. */
  watch() {
    const now = () => this.save();
    const closing = () => this.save(true);
    const hidden = () => document.visibilityState === "hidden" && closing();
    const timer = setInterval(now, EVERY);
    window.addEventListener("online", now);
    window.addEventListener("pagehide", closing);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", now);
      window.removeEventListener("pagehide", closing);
      document.removeEventListener("visibilitychange", hidden);
      // Coming back to the page must not start the sound. Before the start there is nothing to stop.
      if (this.started) this.playing = false;
      closing();
    };
  }

  private save(closing = false) {
    const seconds = Math.floor(this.seconds);
    const before = this.saved;
    if (!this.onSaved || seconds === before) return;
    this.saved = seconds;
    api<LessonProgress>("PUT", `/me/learning/lessons/${this.lessonId}`, { seconds }, { keepalive: closing }).then(this.onSaved, () => {
      // Tried again at the next chance, unless a later place was sent in the meantime.
      if (this.saved === seconds) this.saved = before;
    });
  }
}
