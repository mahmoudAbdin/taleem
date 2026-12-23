"use client";

import { useId, useRef, useState } from "react";
import { clock, lessonKind } from "@/components/course";
import { Player } from "@/components/player";
import { Button, Field, Form, IconButton, Notice, Section } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, errorText, type MyCourse, type MyLesson } from "@/lib/api";
import { useRequest } from "@/lib/hooks";
import { describe, LESSON_FILES, type Progress, sendLesson, type Started, stopUpload, useUploads, wasStopped } from "@/lib/uploads";
import type { PartProps } from "./editor";

/** The course's lessons: their order, their files and what is happening to them. */
export function Lessons({ t, course, path, onSaved, onChanged }: PartProps & { onChanged: () => Promise<void> }) {
  const uploads = useUploads();
  const { pending, error, run } = useRequest();
  // By lesson: an upload goes on while the teacher does something else.
  const [failures, setFailures] = useState<Record<string, unknown>>({});
  const m = t.myCourses;
  const { lessons } = course;

  const upload = async (started: Started, file: File) => {
    const { id } = started.lesson;
    setFailures((all) => ({ ...all, [id]: null }));
    try {
      await sendLesson(started, file, onChanged);
    } catch (problem) {
      if (!wasStopped(problem)) setFailures((all) => ({ ...all, [id]: problem }));
      await onChanged();
    }
  };
  const move = (index: number, by: 1 | -1) => {
    const next = [...lessons];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onSaved({ ...course, lessons: next });
    void run(async () => {
      try {
        await api("PUT", `${path}/lessons/order`, { ids: next.map(({ id }) => id) });
      } finally {
        await onChanged();
      }
    });
  };
  return (
    <Section title={m.lessons}>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {lessons.length === 0 ? (
        <p>{m.noLessons}</p>
      ) : (
        <ol className="flex flex-col divide-y divide-surface-soft">
          {lessons.map((lesson, index) => (
            <li key={lesson.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-bold break-words">
                    {index + 1}. <bdi>{lesson.title}</bdi>
                  </p>
                  <State t={t} lesson={lesson} busy={uploads.has(lesson.id)} />
                </div>
                <IconButton label={t.adminSubjects.up.replace("{name}", lesson.title)} icon="up" disabled={pending || index === 0} onClick={() => move(index, -1)} />
                <IconButton label={t.adminSubjects.down.replace("{name}", lesson.title)} icon="down" disabled={pending || index === lessons.length - 1} onClick={() => move(index, 1)} />
              </div>
              {lesson.removedAt ? (
                <Removed t={t} lesson={lesson} />
              ) : (
                <>
                  <LessonFile t={t} lesson={lesson} progress={uploads.get(lesson.id)} failure={failures[lesson.id] ?? null} onUpload={upload} />
                  <LessonOptions t={t} lesson={lesson} onChanged={onChanged} />
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      <NewLesson t={t} course={course} path={path} onStarted={upload} onChanged={onChanged} />
    </Section>
  );
}

function State({ t, lesson, busy }: { t: Dictionary; lesson: MyLesson; busy: boolean }) {
  const { state, kind, durationSeconds, free } = lesson;
  const m = t.myCourses;
  return (
    <p className="text-small text-muted">
      {state === "ready" ? (
        <>
          {lessonKind(kind, t.courses)}
          {durationSeconds !== null && (
            <>
              {" · "}
              <bdi dir="ltr">{clock(durationSeconds)}</bdi>
            </>
          )}
        </>
      ) : busy ? (
        m.uploading
      ) : (
        m.state[state]
      )}
      {free && ` · ${t.courses.free}`}
    </p>
  );
}

/** Removed by the Taleem team: students don't see it, and the teacher can't change it (INV-12). */
function Removed({ t, lesson }: { t: Dictionary; lesson: MyLesson }) {
  return (
    <Notice kind="error">
      {t.myCourses.lessonRemoved}
      {lesson.removalReason && (
        <>
          <span className="block">{t.teacherPage.reason}</span>
          <span dir="auto" className="block break-words">{lesson.removalReason}</span>
        </>
      )}
    </Notice>
  );
}

/** What the lesson's file needs now: nothing, patience, or the teacher. */
function LessonFile({ t, lesson, progress, failure, onUpload }: { t: Dictionary; lesson: MyLesson; progress?: Progress; failure: unknown; onUpload: (started: Started, file: File) => void }) {
  const { pending, error, run } = useRequest();
  const m = t.myCourses;
  if (progress) return <UploadProgress t={t} progress={progress} onStop={() => stopUpload(lesson.id)} />;
  if (lesson.state === "processing") return <p className="text-small">{m.processingHint}</p>;
  if (lesson.state === "ready") return null;
  const problem = failure ?? error;
  const failed = lesson.state === "failed";
  return (
    <>
      {problem !== null ? <Notice kind="error">{errorText(problem, t.errors)}</Notice> : failed && lesson.failure && <Notice kind="error">{m.failure[lesson.failure]}</Notice>}
      {!failed && (
        <p className="text-small break-words text-muted">
          <bdi>{lesson.fileName}</bdi>
        </p>
      )}
      <PickFile
        label={pending ? t.common.loading : failed ? m.chooseAnother : m.continueUpload}
        disabled={pending}
        onPick={(file) =>
          run(async () => {
            onUpload(await api<Started>("POST", `/me/lessons/${lesson.id}/upload`, describe(file)), file);
          })
        }
      />
    </>
  );
}

function UploadProgress({ t, progress, onStop }: { t: Dictionary; progress: Progress; onStop: () => void }) {
  const { sent, size, secondsLeft, waiting } = progress;
  const m = t.myCourses;
  const percent = Math.floor((sent / size) * 100);
  const label = m.progress.replace("{percent}", String(percent)).replace("{size}", String(Math.max(1, Math.round(size / 1024 ** 2))));
  return (
    <div className="flex flex-col gap-2">
      <div role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-3 overflow-hidden rounded-sm bg-surface-soft">
        <div className="h-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-small">
        {label}
        {!waiting && secondsLeft !== null && ` · ${m.timeLeft.replace("{n}", String(Math.max(1, Math.ceil(secondsLeft / 60))))}`}
      </p>
      <p role="status" className="text-small text-muted">
        {waiting ? m.waitingNetwork : m.keepOpen}
      </p>
      <Button look="quiet" onClick={onStop}>
        {m.stopUpload}
      </Button>
    </div>
  );
}

function PickFile({ label, disabled, onPick }: { label: string; disabled: boolean; onPick: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={LESSON_FILES}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
      <Button look="quiet" disabled={disabled} onClick={() => input.current?.click()}>
        {label}
      </Button>
    </>
  );
}

function FreeBox({ t, checked }: { t: Dictionary; checked?: boolean }) {
  return (
    <label className="flex min-h-12 items-center gap-3 text-label">
      <input type="checkbox" name="free" defaultChecked={checked} className="size-5 shrink-0 accent-primary" />
      {t.myCourses.freeLesson}
    </label>
  );
}

function LessonOptions({ t, lesson, onChanged }: { t: Dictionary; lesson: MyLesson; onChanged: () => Promise<void> }) {
  const { pending, error, run } = useRequest();
  const [open, setOpen] = useState<"edit" | "play" | null>(null);
  const toggle = (part: "edit" | "play") => setOpen(open === part ? null : part);
  const m = t.myCourses;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {lesson.state === "ready" && (
          <Button look="quiet" aria-expanded={open === "play"} onClick={() => toggle("play")}>
            {open === "play" ? t.courses.close : m.listen}
          </Button>
        )}
        <Button look="quiet" aria-expanded={open === "edit"} onClick={() => toggle("edit")}>
          {m.edit}
        </Button>
      </div>
      {open === "play" && <Player t={t} lesson={lesson} />}
      {open === "edit" && (
        <div className="flex flex-col gap-4">
          <Form
            t={t}
            submit={t.common.save}
            pending={pending}
            error={error}
            onSubmit={({ title, free }) =>
              run(async () => {
                await api("PATCH", `/me/lessons/${lesson.id}`, { title, free: free === "on" });
                setOpen(null);
                onChanged();
              })
            }
          >
            <Field t={t} name="title" label={m.lessonName} defaultValue={lesson.title} minLength={2} maxLength={120} autoComplete="off" />
            <FreeBox t={t} checked={lesson.free} />
          </Form>
          <Button
            look="quiet"
            disabled={pending}
            onClick={() => {
              if (!window.confirm(m.confirmDeleteLesson.replace("{name}", lesson.title))) return;
              void run(async () => {
                stopUpload(lesson.id);
                await api("DELETE", `/me/lessons/${lesson.id}`);
                onChanged();
              });
            }}
          >
            {m.deleteLesson}
          </Button>
        </div>
      )}
    </>
  );
}

function NewLesson({ t, course, path, onStarted, onChanged }: { t: Dictionary; course: MyCourse; path: string; onStarted: (started: Started, file: File) => void; onChanged: () => Promise<void> }) {
  const { pending, error, run } = useRequest();
  const id = useId();
  const title = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const m = t.myCourses;
  return (
    <details open={course.lessons.length === 0} className="border-t border-surface-soft pt-2">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-bold text-primary underline underline-offset-4">{m.addLesson}</summary>
      <div className="pt-3">
        <Form
          t={t}
          submit={m.startUpload}
          pending={pending}
          error={error}
          onSubmit={(values, form) =>
            run(async () => {
              const file = form.querySelector<HTMLInputElement>("input[type=file]")?.files?.[0];
              if (!file) throw new ApiError(400, "file_type");
              const started = await api<Started>("POST", `${path}/lessons`, { title: values.title, free: values.free === "on", file: describe(file) });
              form.reset();
              setFileName("");
              onChanged();
              onStarted(started, file);
            })
          }
        >
          <div className="flex flex-col gap-2">
            <span className="text-label font-bold">{m.file}</span>
            {/* The browser's own button is in the browser's language, so it is hidden behind ours. */}
            <label
              htmlFor={id}
              className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-md border border-muted p-2 text-label transition-colors hover:border-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
            <input
              id={id}
              type="file"
              required
              accept={LESSON_FILES}
              aria-describedby={`${id}-help`}
              className="sr-only"
              onChange={(event) => {
                // The file's name is a start for the title.
                const picked = event.target.files?.[0]?.name ?? "";
                setFileName(picked);
                const name = picked.replace(/\.[^.]+$/, "").slice(0, 120);
                if (name && title.current && !title.current.value) title.current.value = name;
              }}
            />
              <span className="rounded-md bg-surface-soft px-4 py-2 font-bold text-primary">{m.chooseFile}</span>
              <span className="min-w-0 break-words text-muted">
                <bdi>{fileName}</bdi>
              </span>
            </label>
            <p id={`${id}-help`} className="text-small text-muted">
              {m.fileHint} {m.timeHint}
            </p>
          </div>
          <Field t={t} ref={title} name="title" label={m.lessonName} minLength={2} maxLength={120} autoComplete="off" />
          <FreeBox t={t} />
        </Form>
      </div>
    </details>
  );
}
