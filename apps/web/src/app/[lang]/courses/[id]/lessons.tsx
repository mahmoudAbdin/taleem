"use client";

import { useState } from "react";
import { clock, lessonKind } from "@/components/course";
import { Icon } from "@/components/icons";
import { Player, PlayerLoading } from "@/components/player";
import { Badge, Button, ButtonLink, Card, Modal, Notice, Problem, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import type { CourseProgress, Lesson, LessonProgress } from "@/lib/api";
import { isSignedOut, useLinkValue, useLoad, useMe } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** This near the end, "continue" would only play the goodbye. */
const END_SECONDS = 20;

/**
 * The lessons as rows in a card, and the student's place in them (DESIGN.md §6 Public).
 * A lesson this person may play opens its player in a modal. The API refuses what this person may not play (INV-3).
 */
export function Lessons({ lang, t, courseId, teacher, lessons }: PageTexts & { courseId: string; teacher: string; lessons: Lesson[] }) {
  const { result, reload } = useLoad<CourseProgress>(`/me/learning/courses/${courseId}`);
  // Loaded here, not on the server: the page itself is cached for everybody.
  const me = useMe();
  const admin = me.result.state === "ready" && me.result.data.user.role === "admin";
  const adminPage = `/${lang}/admin/courses/${courseId}`;
  const [saved, setSaved] = useState<Record<string, LessonProgress>>({});
  // `#lesson=…` comes from "My courses". It opens the lesson; pressing one here also plays it.
  const linked = useLinkValue("lesson");
  const [pressed, setPressed] = useState<string | null>();
  const open = pressed === undefined ? linked : pressed;

  const guest = result.state === "error" && isSignedOut(result.error);
  const mine = result.state === "ready" ? result.data : null;
  const progress: Record<string, LessonProgress> = { ...Object.fromEntries((mine?.lessons ?? []).map((one) => [one.lessonId, one])), ...saved };
  const opens = ({ free }: Lesson) => free || mine?.opensPaid === true;
  // The page itself can be a few minutes older than the answer about this student.
  const next = lessons.find((lesson) => lesson.id === mine?.next?.lessonId && opens(lesson));
  const index = lessons.findIndex((lesson) => lesson.id === open);
  const current = index >= 0 && opens(lessons[index]) ? lessons[index] : null;
  const following = current && lessons.slice(index + 1).find(opens);
  const place = current ? progress[current.id] : undefined;
  const close = () => {
    setPressed(null);
    reload();
  };
  return (
    <Card title={t.courses.lessons} actions={<span className="text-small text-muted">{t.courses.lessonCount.replace("{n}", String(lessons.length))}</span>}>
      {admin && (
        <Notice>
          <p className="font-bold">{t.adminCourses.adminTools}</p>
          <p className="text-small">{t.adminCourses.adminText}</p>
          <ButtonLink look="secondary" size="sm" className="mt-2" href={adminPage}>
            {t.adminCourses.removeCourse}
          </ButtonLink>
        </Notice>
      )}
      {next && (
        <Button icon="play" className="w-full" onClick={() => setPressed(next.id)}>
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
      <ol className="-mx-4 flex flex-col divide-y divide-line border-y border-line sm:-mx-5">
        {lessons.map((lesson, number) => (
          <li key={lesson.id} id={`lesson-${lesson.id}`} className="flex scroll-mt-20 items-center">
            <LessonRow t={t} lesson={lesson} number={number + 1} place={progress[lesson.id]} opens={opens(lesson)} onOpen={() => setPressed(lesson.id)} />
            {admin && (
              <ButtonLink look="dangerGhost" size="sm" className="me-2 shrink-0 sm:me-3" href={`${adminPage}#lesson-${lesson.id}`}>
                {t.adminCourses.removeLesson}
              </ButtonLink>
            )}
          </li>
        ))}
      </ol>
      {lessons.some((lesson) => !opens(lesson)) && <p className="text-small text-muted">{t.courses.paidSoon}</p>}
      <Modal
        open={current !== null}
        onClose={close}
        closeLabel={t.courses.close}
        title={current && <bdi>{current.title}</bdi>}
      >
        {current && (
          <>
            <div className="-mt-2 flex flex-wrap items-center gap-2 text-small text-muted">
              <span>{t.courses.lessonOf.replace("{n}", String(index + 1)).replace("{all}", String(lessons.length))}</span>
              <span aria-hidden="true">·</span>
              <LessonMeta t={t} lesson={current} />
              {current.free && <Badge tone="free">{t.courses.free}</Badge>}
            </div>
            {result.state === "loading" ? (
              <PlayerLoading t={t} />
            ) : result.state === "error" && !guest ? (
              // Playing without knowing the place would lose it.
              <Problem error={result.error} t={t} retry={reload} />
            ) : (
              <Player
                key={current.id}
                t={t}
                lesson={current}
                teacher={teacher}
                from={place && !(place.finished && place.seconds >= (current.durationSeconds ?? 0) - END_SECONDS) ? place.seconds : 0}
                autoplay={pressed === current.id}
                onSaved={guest ? undefined : (one) => setSaved((all) => ({ ...all, [one.lessonId]: one }))}
                next={following ? { title: following.title, open: () => setPressed(following.id) } : undefined}
              />
            )}
            {guest && (
              <Notice>
                {t.learning.signIn} <TextLink href={`/${lang}/sign-in`}>{t.common.signIn}</TextLink>
              </Notice>
            )}
          </>
        )}
      </Modal>
    </Card>
  );
}

function LessonMeta({ t, lesson: { kind, durationSeconds } }: { t: Dictionary; lesson: Lesson }) {
  return (
    <span>
      {lessonKind(kind, t.courses)}
      {durationSeconds !== null && (
        <>
          {" · "}
          <bdi dir="ltr">{clock(durationSeconds)}</bdi>
        </>
      )}
    </span>
  );
}

interface RowProps {
  t: Dictionary;
  lesson: Lesson;
  number: number;
  place?: LessonProgress;
  opens: boolean;
  onOpen: () => void;
}

/** A lesson row (DESIGN.md §4 Lists): drawing, number and title, kind and length, the student's place, a badge. */
function LessonRow({ t, lesson, number, place, opens, onOpen }: RowProps) {
  const { title, kind, free } = lesson;
  const content = (
    <>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-md ${opens ? "bg-surface-soft text-primary" : "bg-background text-muted"}`}>
        <Icon name={kind === "audio" ? "audio" : "play"} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block font-bold break-words ${opens ? "" : "text-muted"}`}>
          <span className="text-muted">{number}.</span> <bdi>{title}</bdi>
        </span>
        <span className="block text-small text-muted">
          <LessonMeta t={t} lesson={lesson} />
        </span>
        {place &&
          (place.finished ? (
            <span className="flex items-center gap-1 text-small font-bold text-leaf">
              <Icon name="check" size={20} />
              {t.learning.finished}
            </span>
          ) : (
            place.seconds > 0 && <span className="block text-small font-bold text-primary">{t.learning.stoppedAt.replace("{time}", clock(place.seconds))}</span>
          ))}
      </span>
      {free ? (
        <Badge tone="free">{t.courses.free}</Badge>
      ) : (
        <Badge tone="neutral">
          {!opens && <Icon name="pay" size={20} />}
          {t.courses.paid}
        </Badge>
      )}
    </>
  );
  const shape = "flex min-h-16 w-full min-w-0 flex-1 items-center gap-3 px-4 py-3 text-start sm:px-5";
  if (!opens) return <div className={shape}>{content}</div>;
  return (
    <button type="button" onClick={onOpen} className={`${shape} transition-colors duration-150 hover:bg-background`}>
      <span className="sr-only">{t.courses.play.replace("{title}", title)}</span>
      {content}
      <Icon name="forward" size={20} className="text-muted rtl:-scale-x-100" />
    </button>
  );
}
