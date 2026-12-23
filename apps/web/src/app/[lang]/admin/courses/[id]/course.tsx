"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clock, dateTime, lessonKind } from "@/components/course";
import { Player } from "@/components/player";
import { Button, ButtonLink, Form, Notice, Panel, Problem, Section, TextArea, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, type AdminCourse as Course, errorText, type MyLesson } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** One course in any state: remove or restore it, or one of its lessons (CAP-8). The API records each change. */
export function AdminCourse({ lang, t, id }: PageTexts & { id: string }) {
  const router = useRouter();
  const { result, reload, set } = useLoad<Course>(`/admin/courses/${id}`);
  // The admin page shows the right step: sign in, second step, or away.
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);
  // `#lesson-…` from the course page: the lesson is there only once the course has loaded.
  const loaded = result.state === "ready";
  useEffect(() => {
    if (loaded && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [loaded]);

  const a = t.adminCourses;
  if (result.state === "loading" || refused) return <Panel title={a.title}>{t.common.loading}</Panel>;
  if (result.state === "error") {
    return (
      <Panel title={a.title}>
        <Problem error={result.error} t={t} retry={reload} />
      </Panel>
    );
  }
  const course = result.data;
  const removed = course.status === "removed";
  const done = (next: Course) => {
    set(next);
    window.scrollTo({ top: 0 }); // to the new status
  };
  return (
    <Panel title={course.title}>
      <Notice kind={removed ? "error" : "info"}>
        {t.myCourses.status[course.status]}
        {course.removedAt && <span className="block">{a.removedOn.replace("{date}", dateTime(lang, course.removedAt))}</span>}
        {course.removalReason && (
          <>
            <span className="block">{t.teacherPage.reason}</span>
            <span dir="auto" className="block break-words">{course.removalReason}</span>
          </>
        )}
      </Notice>
      <p>
        <TextLink href={`/${lang}/admin/teachers/${course.teacher.id}`}>
          {a.teacher} <bdi>{course.teacher.name}</bdi>
        </TextLink>
      </p>
      {course.status === "published" && (
        <ButtonLink look="quiet" href={`/${lang}/courses/${course.id}`}>
          {a.viewPage}
        </ButtonLink>
      )}
      <Section title={a.lessons}>
        {course.lessons.length === 0 ? (
          <p>{a.noLessons}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-surface-soft">
            {course.lessons.map((lesson, index) => (
              <LessonLine key={lesson.id} t={t} lesson={lesson} number={index + 1} onDone={done} />
            ))}
          </ol>
        )}
      </Section>
      {removed ? <Restore t={t} path={`/admin/courses/${course.id}/restore`} title={a.restoreCourse} text={a.restoreCourseText} onDone={done} /> : <RemoveCourse t={t} course={course} onDone={done} />}
      <TextLink href={`/${lang}/admin`}>{t.admin.title}</TextLink>
    </Panel>
  );
}

function RemoveCourse({ t, course, onDone }: { t: Dictionary; course: Course; onDone: (course: Course) => void }) {
  const { pending, error, run } = useRequest();
  const a = t.adminCourses;
  return (
    <Section title={a.removeCourse}>
      <p>{a.removeCourseText}</p>
      <p className="text-small text-muted">{a.publicHint}</p>
      <Form
        t={t}
        submit={a.removeCourse}
        pending={pending}
        error={error}
        onSubmit={({ reason }) =>
          run(async () => {
            if (!window.confirm(a.confirmRemoveCourse.replace("{name}", course.title))) return;
            onDone(await api<Course>("POST", `/admin/courses/${course.id}/remove`, { reason }));
          })
        }
      >
        <TextArea name="reason" label={a.reason} hint={a.reasonHint} required maxLength={500} />
      </Form>
    </Section>
  );
}

function Restore({ t, path, title, text, onDone }: { t: Dictionary; path: string; title: string; text: string; onDone: (course: Course) => void }) {
  const { pending, error, run } = useRequest();
  return (
    <Section title={title}>
      <p>{text}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button className="self-start" disabled={pending} onClick={() => run(async () => onDone(await api<Course>("POST", path)))}>
        {pending ? t.common.loading : title}
      </Button>
    </Section>
  );
}

function LessonLine({ t, lesson, number, onDone }: { t: Dictionary; lesson: MyLesson; number: number; onDone: (course: Course) => void }) {
  const restoring = useRequest();
  const removing = useRequest();
  const [open, setOpen] = useState<"play" | "remove" | null>(null);
  const toggle = (part: "play" | "remove") => setOpen(open === part ? null : part);
  const a = t.adminCourses;
  return (
    // `#lesson-…` comes from the course page's "Remove" next to a lesson.
    <li id={`lesson-${lesson.id}`} className="flex scroll-mt-20 flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div>
        <p className="font-bold break-words">
          {number}. <bdi>{lesson.title}</bdi>
        </p>
        <p className="text-small text-muted">
          {lesson.state === "ready" ? lessonKind(lesson.kind, t.courses) : t.myCourses.state[lesson.state]}
          {lesson.durationSeconds !== null && (
            <>
              {" · "}
              <bdi dir="ltr">{clock(lesson.durationSeconds)}</bdi>
            </>
          )}
          {lesson.free && ` · ${t.courses.free}`}
        </p>
      </div>
      {lesson.removedAt && (
        <Notice kind="error">
          {t.myCourses.status.removed}
          <>
            <span className="block">{t.teacherPage.reason}</span>
            <span dir="auto" className="block break-words">{lesson.removalReason}</span>
          </>
        </Notice>
      )}
      {restoring.error !== null && <Notice kind="error">{errorText(restoring.error, t.errors)}</Notice>}
      <div className="flex flex-wrap gap-2">
        {lesson.state === "ready" && (
          <Button look="quiet" aria-expanded={open === "play"} onClick={() => toggle("play")}>
            {open === "play" ? t.courses.close : a.play}
          </Button>
        )}
        {lesson.removedAt ? (
          <Button look="quiet" disabled={restoring.pending} onClick={() => restoring.run(async () => onDone(await api<Course>("POST", `/admin/lessons/${lesson.id}/restore`)))}>
            {restoring.pending ? t.common.loading : a.restoreLesson}
          </Button>
        ) : (
          <Button look="quiet" aria-expanded={open === "remove"} onClick={() => toggle("remove")}>
            {a.removeLesson}
          </Button>
        )}
      </div>
      {open === "play" && <Player t={t} lesson={lesson} />}
      {open === "remove" && !lesson.removedAt && (
        <Form
          t={t}
          submit={a.removeLesson}
          pending={removing.pending}
          error={removing.error}
          onSubmit={({ reason }) =>
            removing.run(async () => {
              if (!window.confirm(a.confirmRemoveLesson.replace("{name}", lesson.title))) return;
              const next = await api<Course>("POST", `/admin/lessons/${lesson.id}/remove`, { reason });
              // Closed only once it worked, so a refusal stays in view with its reason.
              setOpen(null);
              onDone(next);
            })
          }
        >
          <TextArea name="reason" label={a.reason} hint={a.reasonHint} required maxLength={500} />
        </Form>
      )}
    </li>
  );
}
