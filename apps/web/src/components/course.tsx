import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { CourseCard } from "@/lib/api";
import type { PageTexts } from "@/lib/page-props";
import { Icon, subjectIcon } from "./icons";

/** The picture, or the subject's drawing. */
export function CourseCover({ course, sizes, eager, className = "" }: { course: Pick<CourseCard, "cover" | "subject">; sizes: string; eager?: boolean; className?: string }) {
  const { cover, subject } = course;
  if (!cover) {
    return (
      <span aria-hidden="true" className={`flex aspect-video items-center justify-center bg-surface-soft text-primary ${className}`}>
        <Icon name={subjectIcon(subject.id)} size={56} />
      </span>
    );
  }
  return (
    // The API already made small copies, so Next.js has nothing left to do.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cover.small}
      srcSet={`${cover.small} 400w, ${cover.large} 800w`}
      sizes={sizes}
      width={400}
      height={225}
      loading={eager ? undefined : "lazy"}
      alt=""
      className={`aspect-video w-full bg-surface-soft object-cover ${className}`}
    />
  );
}

/** 1:05:09 or 12:30 */
export function clock(seconds: number): string {
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.round(seconds) % 60];
  return (parts[0] ? parts : parts.slice(1)).map((part, index) => (index ? String(part).padStart(2, "0") : part)).join(":");
}

/** A date and time in the page's language. */
export const dateTime = (lang: PageTexts["lang"], iso: string) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

export const lessonKind = (kind: "audio" | "video", t: Dictionary["courses"]) => (kind === "audio" ? t.audio : t.video);

export function CourseItem({ lang, t, course, heading: Heading = "h2" }: PageTexts & { course: CourseCard; heading?: "h2" | "h3" }) {
  const { id, title, subject, teacher, lessons, freeLessons } = course;
  return (
    <li className="relative flex flex-col overflow-hidden rounded-md border border-transparent bg-surface transition-colors hover:border-primary">
      <CourseCover course={course} sizes="(min-width: 1024px) 370px, (min-width: 768px) 50vw, 100vw" />
      <div className="flex flex-col gap-1 p-4">
        <Heading className="text-title font-bold break-words">
          {/* The whole card is the link. */}
          <Link href={`/${lang}/courses/${id}`} className="after:absolute after:inset-0 after:rounded-md">
            <bdi>{title}</bdi>
          </Link>
        </Heading>
        <p className="text-label break-words">
          {subject.name[lang]} · <bdi>{teacher.name}</bdi>
        </p>
        <p className="text-small text-muted">
          {t.courses.lessonCount.replace("{n}", String(lessons))}
          {freeLessons > 0 && ` · ${t.courses.freeCount.replace("{n}", String(freeLessons))}`}
        </p>
      </div>
    </li>
  );
}
