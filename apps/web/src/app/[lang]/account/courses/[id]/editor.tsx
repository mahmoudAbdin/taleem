"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CourseCover, dateTime } from "@/components/course";
import { Button, ButtonLink, Field, Form, Notice, Panel, Section, Select, TextArea, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, errorText, type MyCourse, PHOTO_TYPES, sendPhoto, type Subject } from "@/lib/api";
import { useLoad, useReady, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { TeacherOnly } from "../teacher-only";
import { Lessons } from "./lessons";

export interface PartProps {
  t: Dictionary;
  course: MyCourse;
  path: string;
  onSaved: (course: MyCourse) => void;
}

export function CourseEditor({ lang, t, id }: PageTexts & { id: string }) {
  const path = `/me/courses/${encodeURIComponent(id)}`;
  const { result, reload, set } = useLoad<MyCourse>(path);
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
  const part = { t, course, path, onSaved: set };
  const hidden = status === "published" && !teacherApproved;
  return (
    <Panel title={course.title}>
      <Notice kind={status === "removed" ? "error" : "info"}>
        {hidden ? m.waitingApproval : m.statusText[status]}
        {course.removedAt && <span className="block">{m.removedOn.replace("{date}", dateTime(lang, course.removedAt))}</span>}
        {course.removalReason && (
          <>
            <span className="block">{t.teacherPage.reason}</span>
            <span dir="auto" className="block break-words">{course.removalReason}</span>
          </>
        )}
      </Notice>
      {hidden && <ButtonLink href={`/${lang}/account/teacher-page`}>{m.toApproval}</ButtonLink>}
      {status === "published" && teacherApproved && <ButtonLink href={`/${lang}/courses/${course.id}`}>{m.view}</ButtonLink>}
      {status !== "removed" && (
        <>
          <Lessons {...part} onChanged={() => api<MyCourse>("GET", path).then(set, reload)} />
          <Details lang={lang} {...part} />
          <Cover {...part} />
          <Publishing lang={lang} {...part} />
        </>
      )}
      {status === "removed" && course.lessons.length > 0 && (
        // Read-only: the teacher keeps the course, but can't change it (INV-12).
        <Section title={m.lessons}>
          <p className="text-small text-muted">{m.removedLessons}</p>
          <ol className="list-decimal ps-6">
            {course.lessons.map((lesson) => (
              <li key={lesson.id} className="break-words">
                <bdi>{lesson.title}</bdi>
              </li>
            ))}
          </ol>
        </Section>
      )}
      <TextLink href={`/${lang}/account/courses`}>{m.title}</TextLink>
    </Panel>
  );
}

function Details({ lang, t, course, path, onSaved }: PartProps & PageTexts) {
  const { pending, error, run } = useRequest();
  const { result } = useLoad<{ items: Subject[] }>("/subjects");
  const [saved, setSaved] = useState(false);
  const m = t.myCourses;
  const { subject } = course;
  const offered = result.state === "ready" ? result.data.items : [];
  // A subject that admins have hidden stays with the course.
  const subjects = offered.some(({ id }) => id === subject.id) ? offered : [subject, ...offered];
  return (
    <Section title={m.details}>
      <div onChange={() => setSaved(false)}>
        <Form
          t={t}
          submit={t.common.save}
          pending={pending}
          error={error}
          onSubmit={({ title, subject: picked, description }) =>
            run(async () => {
              onSaved(await api<MyCourse>("PATCH", path, { title, subject: picked, description }));
              setSaved(true);
            })
          }
        >
          <Field t={t} name="title" label={m.name} defaultValue={course.title} minLength={3} maxLength={120} autoComplete="off" />
          {/* A new key picks the course's subject again once the list has loaded. */}
          <Select key={subjects.length} name="subject" label={m.subject} defaultValue={subject.id} options={subjects.map(({ id, name }) => [id, name[lang]])} />
          <TextArea name="description" label={m.description} hint={m.descriptionHint} defaultValue={course.description} maxLength={3000} />
          {saved && <Notice>{t.common.saved}</Notice>}
        </Form>
      </div>
    </Section>
  );
}

function Cover({ t, course, path, onSaved }: PartProps) {
  const ready = useReady();
  const { pending, error, run } = useRequest();
  const input = useRef<HTMLInputElement>(null);
  const m = t.myCourses;
  return (
    <Section title={m.cover}>
      <CourseCover course={course} sizes="440px" className="rounded-sm" />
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
        <Button look="quiet" disabled={!ready || pending} onClick={() => input.current?.click()}>
          {pending ? t.teacherPage.uploading : course.cover ? t.teacherPage.changePhoto : t.teacherPage.choosePhoto}
        </Button>
        {course.cover && !pending && (
          <Button look="quiet" onClick={() => run(async () => onSaved(await api<MyCourse>("DELETE", `${path}/cover`)))}>
            {t.teacherPage.removePhoto}
          </Button>
        )}
      </div>
      <p className="text-small text-muted">{m.coverHint}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </Section>
  );
}

function Publishing({ lang, t, course, path, onSaved }: PartProps & PageTexts) {
  const router = useRouter();
  const { pending, error, run } = useRequest();
  const m = t.myCourses;
  const published = course.status === "published";
  const complete = course.missing.length === 0;
  const change = (action: "publish" | "unpublish") =>
    run(async () => {
      onSaved(await api<MyCourse>("POST", `${path}/${action}`));
      window.scrollTo({ top: 0 }); // to the new status
    });
  return (
    <Section title={m.publishTitle}>
      {published ? (
        <p>{t.teacherPage.liveChanges}</p>
      ) : complete ? (
        <p>{m.readyToPublish}</p>
      ) : (
        <div>
          <p>{m.missingTitle}</p>
          <ul className="mt-1 list-disc ps-6">
            {course.missing.map((gap) => (
              <li key={gap}>{m.missing[gap]}</li>
            ))}
          </ul>
        </div>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {published ? (
        <Button look="quiet" disabled={pending} onClick={() => change("unpublish")}>
          {m.unpublish}
        </Button>
      ) : (
        <Button disabled={!complete || pending} onClick={() => change("publish")}>
          {pending ? t.common.loading : m.publish}
        </Button>
      )}
      {course.deletable && (
        <Button
          look="quiet"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(m.confirmDeleteCourse)) return;
            void run(async () => {
              await api("DELETE", path);
              router.replace(`/${lang}/account/courses`);
            });
          }}
        >
          {m.deleteCourse}
        </Button>
      )}
    </Section>
  );
}
