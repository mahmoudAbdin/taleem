"use client";

import { useEffect, useState } from "react";
import { clock, lessonKind } from "@/components/course";
import { Icon } from "@/components/icons";
import { Player, PlayerLoading } from "@/components/player";
import { Button, ButtonLink, Problem, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import type { CourseProgress, Lesson, LessonProgress } from "@/lib/api";
import { isSignedOut, useLinkValue, useLoad, useMe } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** This near the end, "continue" would only play the goodbye. */
const END_SECONDS = 20;

/** The lessons, and the student's place in them. The API refuses what this person may not play (INV-3). */
export function Lessons({ lang, t, courseId, teacher, lessons }: PageTexts & { courseId: string; teacher: string; lessons: Lesson[] }) {
  const { result, reload } = useLoad<CourseProgress>(`/me/learning/courses/${courseId}`);
  // Loaded here, not on the server: the page itself is cached for everybody.
  const me = useMe();
  const admin = me.result.state === "ready" && me.result.data.user.role === "admin";
  const adminPage = `/${lang}/admin/courses/${courseId}`;
  const [saved, setSaved] = useState<Record<string, LessonProgress>>({});
  // `#lesson=…` comes from "My courses". It opens the lesson; pressing one here also plays it.
  const linked = useLinkValue("lesson");
  const [pressed, setPressed] = useState<{ id: string; far?: boolean } | null>();
  const open = pressed === undefined ? linked : (pressed?.id ?? null);
  // Opened from somewhere else than its own line: bring it into view.
  const far = pressed === undefined ? linked : pressed?.far ? pressed.id : null;
  useEffect(() => {
    if (far) document.getElementById(`lesson-${far}`)?.scrollIntoView();
  }, [far]);

  const guest = result.state === "error" && isSignedOut(result.error);
  const mine = result.state === "ready" ? result.data : null;
  const progress: Record<string, LessonProgress> = { ...Object.fromEntries((mine?.lessons ?? []).map((one) => [one.lessonId, one])), ...saved };
  const opens = ({ free }: Lesson) => free || mine?.opensPaid === true;
  // The page itself can be a few minutes older than the answer about this student.
  const next = lessons.find((lesson) => lesson.id === mine?.next?.lessonId && opens(lesson));
  const close = () => {
    setPressed(null);
    reload();
  };
  return (
    <>
      {admin && (
        <div className="mb-3 flex flex-col gap-2 rounded-md border border-muted p-4">
          <p className="font-bold">{t.adminCourses.adminTools}</p>
          <p className="text-small">{t.adminCourses.adminText}</p>
          <ButtonLink look="quiet" className="self-start" href={adminPage}>
            {t.adminCourses.removeCourse}
          </ButtonLink>
        </div>
      )}
      {next && !open && (
        <Button className="mb-3 w-full" onClick={() => setPressed({ id: next.id, far: true })}>
          <span className="min-w-0 break-words">
            {t.learning.next.replace("{title}", next.title)}
            {progress[next.id]?.seconds > 0 && (
              <>
                {" · "}
                <bdi dir="ltr">{clock(progress[next.id].seconds)}</bdi>
              </>
            )}
          </span>
        </Button>
      )}
      <ol className="flex flex-col gap-2">
        {lessons.map((lesson, index) => {
          const place = progress[lesson.id];
          const following = lessons.slice(index + 1).find(opens);
          return (
            <li key={lesson.id} id={`lesson-${lesson.id}`} className="scroll-mt-20 rounded-md bg-surface">
              <LessonLine
                t={t}
                lesson={lesson}
                number={index + 1}
                place={place}
                opens={opens(lesson)}
                open={open === lesson.id}
                onToggle={() => (open === lesson.id ? close() : setPressed({ id: lesson.id }))}
              />
              {admin && (
                <p className="px-4 pb-3 text-small">
                  <TextLink href={`${adminPage}#lesson-${lesson.id}`}>
                    {t.adminCourses.removeLesson}
                  </TextLink>
                </p>
              )}
              {open === lesson.id && opens(lesson) && (
                <div className="flex flex-col gap-3 px-4 pb-4">
                  {result.state === "loading" ? (
                    <PlayerLoading t={t} />
                  ) : result.state === "error" && !guest ? (
                    // Playing without knowing the place would lose it.
                    <Problem error={result.error} t={t} retry={reload} />
                  ) : (
                    <Player
                      t={t}
                      lesson={lesson}
                      teacher={teacher}
                      from={place && !(place.finished && place.seconds >= (lesson.durationSeconds ?? 0) - END_SECONDS) ? place.seconds : 0}
                      autoplay={pressed?.id === lesson.id}
                      onSaved={guest ? undefined : (one) => setSaved((all) => ({ ...all, [one.lessonId]: one }))}
                      next={following && { title: following.title, open: () => setPressed({ id: following.id, far: true }) }}
                    />
                  )}
                  {guest && (
                    <p className="text-label">
                      {t.learning.signIn} <TextLink href={`/${lang}/sign-in`}>{t.common.signIn}</TextLink>
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {lessons.some((lesson) => !opens(lesson)) && <p className="mt-3 text-small text-muted">{t.courses.paidSoon}</p>}
    </>
  );
}

interface LineProps {
  t: Dictionary;
  lesson: Lesson;
  number: number;
  place?: LessonProgress;
  opens: boolean;
  open: boolean;
  onToggle: () => void;
}

function LessonLine({ t, lesson, number, place, opens, open, onToggle }: LineProps) {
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
        {place &&
          (place.finished ? (
            <span className="flex items-center gap-1 text-small font-bold text-primary">
              <Icon name="check" size={16} />
              {t.learning.finished}
            </span>
          ) : (
            place.seconds > 0 && <span className="block text-small text-primary">{t.learning.stoppedAt.replace("{time}", clock(place.seconds))}</span>
          ))}
      </span>
      <span className={`rounded-sm px-2 py-1 text-small ${free ? "bg-accent font-bold text-ink" : "bg-surface-soft"}`}>{free ? t.courses.free : t.courses.paid}</span>
    </>
  );
  const shape = "flex w-full items-center gap-3 p-4 text-start";
  if (!opens) return <div className={shape}>{content}</div>;
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className={`${shape} rounded-md transition-colors hover:bg-surface-soft`}>
      <span className="sr-only">{open ? t.courses.close : t.courses.play.replace("{title}", title)}</span>
      {content}
    </button>
  );
}
