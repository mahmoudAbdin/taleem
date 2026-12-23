import Link from "next/link";
import type { Dictionary } from "@/i18n";
import type { CourseCard } from "@/lib/api";
import type { PageTexts } from "@/lib/page-props";
import { Icon, subjectIcon } from "./icons";
import { Badge } from "./ui";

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

/** A course in a grid of cards (DESIGN.md §4 Lists): picture, title, subject and teacher, counts. The whole card is the link. */
export function CourseItem({ lang, t, course, heading: Heading = "h2" }: PageTexts & { course: CourseCard; heading?: "h2" | "h3" }) {
  const { id, title, subject, teacher, lessons, freeLessons } = course;
  return (
    <li className="group relative flex flex-col rounded-lg border border-line bg-surface transition-colors duration-150 hover:border-primary has-[a:focus-visible]:border-primary">
      <div className="relative">
        <CourseCover course={course} sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" className="rounded-t-lg" />
        {freeLessons > 0 && (
          <span className="absolute start-3 top-3">
            <Badge tone="free">{t.courses.freeCount.replace("{n}", String(freeLessons))}</Badge>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4 sm:p-5">
        <Heading className="text-title font-bold break-words text-ink underline-offset-4 group-hover:underline">
          <Link href={`/${lang}/courses/${id}`} className="after:absolute after:inset-0 after:rounded-lg">
            <bdi>{title}</bdi>
          </Link>
        </Heading>
        <p className="flex min-w-0 items-center gap-2 text-small text-muted">
          <Icon name={subjectIcon(subject.id)} size={20} className="text-primary" />
          <span className="min-w-0 break-words">
            {subject.name[lang]} · <bdi>{teacher.name}</bdi>
          </span>
        </p>
        <p className="mt-auto flex items-center gap-2 pt-1 text-small text-muted">
          <Icon name="play" size={20} className="text-primary" />
          {t.courses.lessonCount.replace("{n}", String(lessons))}
        </p>
      </div>
    </li>
  );
}
