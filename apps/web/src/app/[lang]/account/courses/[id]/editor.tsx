"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CourseCover, dateTime } from "@/components/course";
import { Icon } from "@/components/icons";
import { Badge, Button, ButtonLink, Card, ConfirmModal, Field, Form, Modal, ModalFoot, Notice, PageHead, Select, TextArea, toast } from "@/components/ui";
import type { Dictionary, Locale } from "@/i18n";
import { api, errorText, type MyCourse, PHOTO_TYPES, sendPhoto, type Subject } from "@/lib/api";
import { useLoad, useReady, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { StatusLabel } from "../my-courses";
import { TeacherOnly } from "../teacher-only";
import { Lessons } from "./lessons";

export interface PartProps {
  lang: Locale;
  t: Dictionary;
  course: MyCourse;
  path: string;
  onSaved: (course: MyCourse) => void;
}

/** The teacher's course screen (DESIGN.md §6 Teacher, "A course"). */
export function CourseEditor({ lang, t, id }: PageTexts & { id: string }) {
  const path = `/me/courses/${encodeURIComponent(id)}`;
  const { result, reload, set } = useLoad<MyCourse>(path);
  const router = useRouter();
  const publishing = useRequest();
  const removing = useRequest();
  const [details, setDetails] = useState(false);
  // A sibling of the details modal, not inside it: a dialog's close would reach its parent's.
  const [confirm, setConfirm] = useState(false);
  // The worker prepares lessons in the background: look again until it is done.
  const preparing = result.state === "ready" && result.data.lessons.some(({ state }) => state === "processing");
  useEffect(() => {
    if (!preparing) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") api<MyCourse>("GET", path).then(set, () => undefined);
    }, 5000);
    return () => clearInterval(timer);
  }, [preparing, path, set]);

  const m = t.myCourses;
  if (result.state !== "ready") return <TeacherOnly lang={lang} t={t} title={m.title} result={result} retry={reload} />;
  const course = result.data;
  const { status, teacherApproved } = course;
  const part: PartProps = { lang, t, course, path, onSaved: set };
  const removed = status === "removed";
  const published = status === "published";
  const hidden = published && !teacherApproved;
  const lessonCount = t.courses.lessonCount.replace("{n}", course.lessons.length.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB"));
  const change = (action: "publish" | "unpublish") =>
    publishing.run(async () => {
      set(await api<MyCourse>("POST", `${path}/${action}`));
      toast(action === "publish" ? m.coursePublished : m.courseHidden);
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        trail={[[`/${lang}/account/courses`, m.title]]}
        title={<bdi>{course.title}</bdi>}
        badge={hidden ? <Badge tone="waiting">{m.waitingBadge}</Badge> : <StatusLabel t={t} status={status} />}
        text={`${course.subject.name[lang]} · ${lessonCount}`}
      >
        {!removed && (
          <Button look="secondary" icon="edit" onClick={() => setDetails(true)}>
            {m.detailsButton}
          </Button>
        )}
        {published && teacherApproved && (
          <ButtonLink look="secondary" icon="shown" href={`/${lang}/courses/${course.id}`}>
            {m.viewAsStudent}
          </ButtonLink>
        )}
        {!removed &&
          (published ? (
            <Button look="secondary" disabled={publishing.pending} onClick={() => change("unpublish")}>
              {publishing.pending ? t.common.loading : m.unpublish}
            </Button>
          ) : (
            <Button disabled={course.missing.length > 0 || publishing.pending} onClick={() => change("publish")}>
              {publishing.pending ? t.common.loading : m.publish}
            </Button>
          ))}
      </PageHead>

      {publishing.error !== null && <Notice kind="error">{errorText(publishing.error, t.errors)}</Notice>}
      {hidden && (
        <Notice>
          <p>{m.waitingApproval}</p>
          <Link href={`/${lang}/account/teacher-page`} className="mt-1 inline-block py-1 font-bold text-primary underline underline-offset-4">
            {m.toApproval}
          </Link>
        </Notice>
      )}
      {removed && (
        <Notice kind="error">
          {m.statusText.removed}
          {course.removedAt && <span className="block">{m.removedOn.replace("{date}", dateTime(lang, course.removedAt))}</span>}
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

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Lessons {...part} onChanged={() => api<MyCourse>("GET", path).then(set, reload)} />
        <div className="flex flex-col gap-6">
          <Summary {...part} onEdit={removed ? undefined : () => setDetails(true)} />
          {!removed && <PublishCard {...part} />}
        </div>
      </div>

      {!removed && (
        <Modal open={details} onClose={() => setDetails(false)} title={m.details} closeLabel={t.common.close}>
          <Details {...part} onDone={() => setDetails(false)} onDelete={() => setConfirm(true)} />
        </Modal>
      )}
      {course.deletable && (
        <ConfirmModal
          open={confirm}
          onClose={() => setConfirm(false)}
          title={m.deleteCourseTitle}
          text={m.deleteCourseText}
          confirm={m.deleteCourse}
          pending={removing.pending}
          error={removing.error}
          t={t}
          onConfirm={() =>
            removing.run(async () => {
              await api("DELETE", path);
              toast(m.courseDeleted);
              router.replace(`/${lang}/account/courses`);
            })
          }
        />
      )}
    </div>
  );
}

/** The side card: picture, subject and the start of the description. */
function Summary({ lang, t, course, onEdit }: PartProps & { onEdit?: () => void }) {
  const m = t.myCourses;
  return (
    <Card title={m.summary}>
      <CourseCover course={course} sizes="(min-width: 1024px) 320px, 100vw" className="rounded-lg" />
      <div className="flex flex-col gap-1">
        <p className="text-small text-muted">{m.subject}</p>
        <p className="font-bold">{course.subject.name[lang]}</p>
      </div>
      <p dir="auto" className={`line-clamp-3 break-words ${course.description ? "" : "text-muted"}`}>
        {course.description || m.noDescription}
      </p>
      {onEdit && (
        <Button look="ghost" icon="edit" className="self-start" onClick={onEdit}>
          {m.editDetails}
        </Button>
      )}
    </Card>
  );
}

/** What is left before publishing, as a short checklist. */
function PublishCard({ t, course }: PartProps) {
  const m = t.myCourses;
  const needs = ["lesson", "description"] as const;
  return (
    <Card title={m.publishTitle}>
      {course.status === "published" ? (
        <p>{t.teacherPage.liveChanges}</p>
      ) : course.missing.length === 0 ? (
        <p className="flex items-start gap-2">
          <Icon name="check" size={20} className="mt-1 shrink-0 text-leaf" />
          {m.readyToPublish}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p>{m.missingTitle}</p>
          <ul className="flex flex-col gap-2">
            {needs.map((need) => {
              const done = !course.missing.includes(need);
              return (
                <li key={need} className={`flex items-start gap-2 ${done ? "text-muted" : "font-bold"}`}>
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm ${done ? "bg-leaf text-on-primary" : "border border-muted"}`}
                  >
                    {done && <Icon name="check" size={16} />}
                  </span>
                  {m.missing[need]}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** The course's own settings, in a modal: title, subject, description, picture, and deleting a draft. */
function Details({ lang, t, course, path, onSaved, onDone, onDelete }: PartProps & { onDone: () => void; onDelete: () => void }) {
  const { pending, error, run } = useRequest();
  const { result } = useLoad<{ items: Subject[] }>("/subjects");
  const m = t.myCourses;
  const { subject } = course;
  const offered = result.state === "ready" ? result.data.items : [];
  // A subject that admins have hidden stays with the course.
  const subjects = offered.some(({ id }) => id === subject.id) ? offered : [subject, ...offered];
  return (
    <>
      <Cover t={t} course={course} path={path} onSaved={onSaved} />
      <Form
        t={t}
        submit={t.common.save}
        pending={pending}
        error={error}
        onSubmit={({ title, subject: picked, description }) =>
          run(async () => {
            onSaved(await api<MyCourse>("PATCH", path, { title, subject: picked, description }));
            toast(t.common.saved);
            onDone();
          })
        }
      >
        <Field t={t} name="title" label={m.name} defaultValue={course.title} minLength={3} maxLength={120} autoComplete="off" />
        {/* A new key picks the course's subject again once the list has loaded. */}
        <Select key={subjects.length} name="subject" label={m.subject} defaultValue={subject.id} options={subjects.map(({ id, name }) => [id, name[lang]])} />
        <TextArea name="description" label={m.description} hint={m.descriptionHint} defaultValue={course.description} maxLength={3000} />
      </Form>
      {course.deletable && (
        <ModalFoot
          start={
            <Button look="dangerGhost" icon="trash" onClick={onDelete}>
              {m.deleteCourse}
            </Button>
          }
        />
      )}
    </>
  );
}

function Cover({ t, course, path, onSaved }: Pick<PartProps, "t" | "course" | "path" | "onSaved">) {
  const ready = useReady();
  const { pending, error, run } = useRequest();
  const input = useRef<HTMLInputElement>(null);
  const m = t.myCourses;
  return (
    <div className="flex flex-col gap-3">
      <span className="text-label font-bold">{m.cover}</span>
      <CourseCover course={course} sizes="520px" className="rounded-lg" />
      <input
        ref={input}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // the same file can be picked again after a failure
          if (file) void run(async () => onSaved(await sendPhoto<MyCourse>(`${path}/cover`, file)));
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button look="secondary" size="sm" icon="upload" disabled={!ready || pending} onClick={() => input.current?.click()}>
          {pending ? t.teacherPage.uploading : course.cover ? t.teacherPage.changePhoto : t.teacherPage.choosePhoto}
        </Button>
        {course.cover && !pending && (
          <Button look="ghost" size="sm" onClick={() => run(async () => onSaved(await api<MyCourse>("DELETE", `${path}/cover`)))}>
            {t.teacherPage.removePhoto}
          </Button>
        )}
      </div>
      <p className="text-small text-muted">{m.coverHint}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </div>
  );
}
