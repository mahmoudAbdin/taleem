"use client";

import { useState } from "react";
import { clock, lessonKind } from "@/components/course";
import { Icon } from "@/components/icons";
import { Player } from "@/components/player";
import type { Dictionary } from "@/i18n";
import type { Lesson } from "@/lib/api";

/** Free lessons play here. The API refuses the others (INV-3). */
export function Lessons({ t, lessons }: { t: Dictionary; lessons: Lesson[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <ol className="flex flex-col gap-2">
        {lessons.map((lesson, index) => (
          <li key={lesson.id} className="rounded-md bg-surface">
            <LessonLine t={t} lesson={lesson} number={index + 1} open={open === lesson.id} onToggle={() => setOpen(open === lesson.id ? null : lesson.id)} />
            {open === lesson.id && (
              <div className="px-4 pb-4">
                <Player t={t} lesson={lesson} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {lessons.some(({ free }) => !free) && <p className="mt-3 text-small text-muted">{t.courses.paidSoon}</p>}
    </>
  );
}

function LessonLine({ t, lesson, number, open, onToggle }: { t: Dictionary; lesson: Lesson; number: number; open: boolean; onToggle: () => void }) {
  const { title, kind, free, durationSeconds } = lesson;
  const content = (
    <>
      <Icon name={kind === "audio" ? "audio" : "play"} className="text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold break-words">
          {number}. <bdi>{title}</bdi>
        </span>
        <span className="block text-small text-muted">
          {lessonKind(kind, t.courses)}
          {durationSeconds !== null && (
            <>
              {" · "}
              <bdi dir="ltr">{clock(durationSeconds)}</bdi>
            </>
          )}
        </span>
      </span>
      <span className={`rounded-sm px-2 py-1 text-small ${free ? "bg-accent font-bold text-ink" : "bg-surface-soft"}`}>{free ? t.courses.free : t.courses.paid}</span>
    </>
  );
  const shape = "flex w-full items-center gap-3 p-4 text-start";
  if (!free) return <div className={shape}>{content}</div>;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={open ? t.courses.close : t.courses.play.replace("{title}", title)}
      onClick={onToggle}
      className={`${shape} rounded-md transition-colors hover:bg-surface-soft`}
    >
      {content}
    </button>
  );
}
