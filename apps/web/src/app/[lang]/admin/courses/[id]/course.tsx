"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clock, dateTime, lessonKind } from "@/components/course";
import { Icon } from "@/components/icons";
import { Player } from "@/components/player";
import { Badge, type BadgeTone, Button, ButtonLink, Card, EmptyState, Form, Modal, ModalFoot, Notice, PageHead, Problem, Skeleton, SkeletonRows, TextArea, toast } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, type AdminCourse as Course, errorText, type MyLesson } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

const courseTone: Record<Course["status"], BadgeTone> = { draft: "neutral", published: "success", unpublished: "neutral", removed: "danger" };

/** `#lesson-…` from the course page's "Remove" next to a lesson opens that lesson. */
const lessonInAddress = () => (typeof window === "undefined" ? null : (/^#lesson-(.+)$/.exec(window.location.hash)?.[1] ?? null));

/** One course in any state: remove or restore it, or one of its lessons (CAP-8). The API records each change. */
export function AdminCourse({ lang, t, id }: PageTexts & { id: string }) {
  const router = useRouter();
  const { result, reload, set } = useLoad<Course>(`/admin/courses/${id}`);
  const [asking, setAsking] = useState<"remove" | "restore" | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(lessonInAddress);
  // The admin page shows the right step: sign in, second step, or away.
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);

  const a = t.adminCourses;
  const teachers: [string, string] = [`/${lang}/admin/teachers`, t.adminTeachers.heading];
  if (result.state === "loading" || refused || result.state === "error") {
    return (
      <div className="flex flex-col gap-6">
        <PageHead trail={[teachers]} title={result.state === "error" && !refused ? a.title : <Skeleton className="h-9 w-56" />} />
        {result.state === "error" && !refused ? (
          <Problem error={result.error} t={t} retry={reload} />
        ) : (
          <Card>
            <SkeletonRows rows={4} label={t.common.loading} />
          </Card>
        )}
      </div>
    );
  }
  const course = result.data;
  const removed = course.status === "removed";
  const lesson = course.lessons.find((one) => one.id === lessonId);
  const lessonNumber = lesson ? course.lessons.indexOf(lesson) + 1 : 0;
  const done = (next: Course, message: string) => {
    set(next);
    setAsking(null);
    setLessonId(null);
    toast(message);
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHead
        trail={[teachers, [`/${lang}/admin/teachers/${course.teacher.id}`, course.teacher.name]]}
        title={<bdi>{course.title}</bdi>}
        badge={<Badge tone={courseTone[course.status]}>{t.myCourses.status[course.status]}</Badge>}
        text={
          <>
            {course.subject.name[lang]} · {t.courses.lessonCount.replace("{n}", String(course.lessons.length))} · {a.teacher}{" "}
            <Link href={`/${lang}/admin/teachers/${course.teacher.id}`} className="font-bold text-primary underline-offset-4 hover:underline">
              <bdi>{course.teacher.name}</bdi>
            </Link>
          </>
        }
      >
        {course.status === "published" && (
          <ButtonLink look="secondary" href={`/${lang}/courses/${course.id}`}>
            {a.viewPage}
          </ButtonLink>
        )}
        {removed ? (
          <Button onClick={() => setAsking("restore")}>{a.restoreCourse}</Button>
        ) : (
          <Button look="dangerGhost" icon="trash" className="border border-line" onClick={() => setAsking("remove")}>
            {a.removeCourse}
          </Button>
        )}
      </PageHead>
      {removed && (
        <Notice kind="error">
          {course.removedAt && <span className="block font-bold">{a.removedOn.replace("{date}", dateTime(lang, course.removedAt))}</span>}
          {course.removalReason && (
            <>
              <span className="block">{t.teacherPage.reason}</span>
              <span dir="auto" className="block break-words">
                {course.removalReason}
              </span>
            </>
          )}
        </Notice>
      )}
      <Card title={a.lessons}>
        {course.lessons.length === 0 ? (
          <EmptyState icon="play" title={a.noLessons} />
        ) : (
          <ol className="-mx-4 -mb-4 flex flex-col divide-y divide-line border-t border-line sm:-mx-5 sm:-mb-5">
            {course.lessons.map((one, index) => (
              <li key={one.id} id={`lesson-${one.id}`} className="scroll-mt-32">
                <button
                  type="button"
                  onClick={() => setLessonId(one.id)}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-background sm:px-5"
                >
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-soft text-primary">
                    <Icon name={one.kind === "audio" ? "audio" : "play"} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold break-words">
                      {index + 1}. <bdi>{one.title}</bdi>
                    </span>
                    <LessonMeta t={t} lesson={one} />
                  </span>
                  <LessonBadges t={t} lesson={one} />
                  <Icon name="forward" size={20} className="text-muted rtl:-scale-x-100" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <Modal open={asking === "remove"} onClose={() => setAsking(null)} title={a.removeCourse} closeLabel={t.common.close}>
        <RemoveCourse t={t} course={course} onDone={(next) => done(next, a.courseRemoved)} />
      </Modal>
      <Modal open={asking === "restore"} onClose={() => setAsking(null)} title={a.restoreTitle} closeLabel={t.common.close} size="sm">
        <Restore t={t} course={course} onCancel={() => setAsking(null)} onDone={(next) => done(next, a.courseRestored)} />
      </Modal>
      <Modal open={lesson !== undefined} onClose={() => setLessonId(null)} title={lesson ? <bdi>{`${lessonNumber}. ${lesson.title}`}</bdi> : ""} closeLabel={t.common.close}>
        {lesson && <LessonView t={t} lesson={lesson} onDone={done} />}
      </Modal>
    </div>
  );
}

function LessonMeta({ t, lesson }: { t: Dictionary; lesson: MyLesson }) {
  return (
    <span className="block text-small text-muted">
      {lesson.state === "ready" ? lessonKind(lesson.kind, t.courses) : t.myCourses.state[lesson.state]}
      {lesson.durationSeconds !== null && (
        <>
          {" · "}
          <bdi dir="ltr">{clock(lesson.durationSeconds)}</bdi>
        </>
      )}
    </span>
  );
}

function LessonBadges({ t, lesson }: { t: Dictionary; lesson: MyLesson }) {
  if (!lesson.free && !lesson.removedAt) return null;
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {lesson.free && <Badge tone="free">{t.courses.free}</Badge>}
      {lesson.removedAt && <Badge tone="danger">{t.myCourses.status.removed}</Badge>}
    </span>
  );
}

function RemoveCourse({ t, course, onDone }: { t: Dictionary; course: Course; onDone: (course: Course) => void }) {
  const { pending, error, run } = useRequest();
  const a = t.adminCourses;
  return (
    <>
      <p className="font-bold">{a.confirmRemoveCourse.replace("{name}", course.title)}</p>
      <p>{a.removeCourseText}</p>
      <p className="text-small text-muted">{a.publicHint}</p>
      <Form
        t={t}
        submit={a.removeCourse}
        pending={pending}
        error={error}
        onSubmit={({ reason }) => run(async () => onDone(await api<Course>("POST", `/admin/courses/${course.id}/remove`, { reason })))}
      >
        <TextArea name="reason" label={a.reason} hint={a.reasonHint} required maxLength={500} />
      </Form>
    </>
  );
}

function Restore({ t, course, onCancel, onDone }: { t: Dictionary; course: Course; onCancel: () => void; onDone: (course: Course) => void }) {
  const { pending, error, run } = useRequest();
  const a = t.adminCourses;
  return (
    <>
      <p>{a.restoreCourseText}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <ModalFoot>
        <Button look="secondary" onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <Button disabled={pending} onClick={() => run(async () => onDone(await api<Course>("POST", `/admin/courses/${course.id}/restore`)))}>
          {pending ? t.common.loading : a.restoreCourse}
        </Button>
      </ModalFoot>
    </>
  );
}

/** A lesson over the page: its player, its state, and removing or restoring it. */
function LessonView({ t, lesson, onDone }: { t: Dictionary; lesson: MyLesson; onDone: (course: Course, message: string) => void }) {
  const [removing, setRemoving] = useState(false);
  const restoring = useRequest();
  const remove = useRequest();
  const a = t.adminCourses;
  if (removing && !lesson.removedAt) {
    return (
      <>
        <p className="font-bold">{a.confirmRemoveLesson.replace("{name}", lesson.title)}</p>
        <Form
          t={t}
          submit={a.removeLesson}
          pending={remove.pending}
          error={remove.error}
          onSubmit={({ reason }) => remove.run(async () => onDone(await api<Course>("POST", `/admin/lessons/${lesson.id}/remove`, { reason }), a.lessonRemoved))}
        >
          <TextArea name="reason" label={a.reason} hint={a.reasonHint} required maxLength={500} />
        </Form>
        <Button look="ghost" className="self-start" onClick={() => setRemoving(false)}>
          <Icon name="back" size={20} className="rtl:-scale-x-100" />
          {t.common.cancel}
        </Button>
      </>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <LessonMeta t={t} lesson={lesson} />
        <LessonBadges t={t} lesson={lesson} />
      </div>
      {lesson.removedAt && (
        <Notice kind="error">
          <span className="block font-bold">{t.myCourses.status.removed}</span>
          {lesson.removalReason && (
            <>
              <span className="block">{t.teacherPage.reason}</span>
              <span dir="auto" className="block break-words">
                {lesson.removalReason}
              </span>
            </>
          )}
        </Notice>
      )}
      {lesson.state === "ready" && <Player t={t} lesson={lesson} />}
      {restoring.error !== null && <Notice kind="error">{errorText(restoring.error, t.errors)}</Notice>}
      <ModalFoot
        start={
          !lesson.removedAt && (
            <Button look="dangerGhost" icon="trash" onClick={() => setRemoving(true)}>
              {a.removeLesson}
            </Button>
          )
        }
      >
        {lesson.removedAt && (
          <Button
            disabled={restoring.pending}
            onClick={() => restoring.run(async () => onDone(await api<Course>("POST", `/admin/lessons/${lesson.id}/restore`), a.lessonRestored))}
          >
            {restoring.pending ? t.common.loading : a.restoreLesson}
          </Button>
        )}
      </ModalFoot>
    </>
  );
}
