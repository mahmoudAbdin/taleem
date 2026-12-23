"use client";

import { type ReactNode, useRef, useState } from "react";
import { clock, lessonKind } from "@/components/course";
import { Icon } from "@/components/icons";
import { Player } from "@/components/player";
import { SortableList } from "@/components/sortable";
import { Badge, Button, Card, ConfirmModal, EmptyState, Field, FilePicker, Form, Modal, ModalFoot, Notice, ProgressBar, toast } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, errorText, type MyLesson } from "@/lib/api";
import { useRequest } from "@/lib/hooks";
import { describe, LESSON_FILES, type Progress, sendLesson, type Started, stopUpload, useUploads, wasStopped } from "@/lib/uploads";
import type { PartProps } from "./editor";

type Changed = () => Promise<void>;

/** The course's lessons: their order, their files and what is happening to them (DESIGN.md §6 Teacher, "A course"). */
export function Lessons({ lang, t, course, path, onSaved, onChanged }: PartProps & { onChanged: Changed }) {
  const uploads = useUploads();
  const ordering = useRequest();
  // By lesson: an upload goes on while the teacher does something else.
  const [failures, setFailures] = useState<Record<string, unknown>>({});
  const [adding, setAdding] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const m = t.myCourses;
  const { lessons } = course;
  const removed = course.status === "removed";
  const number = (n: number) => n.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB");
  // Looked up again on each change, so the modal follows polling and uploads; gone once deleted.
  const open = lessons.find((lesson) => lesson.id === opened) ?? null;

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
  const reorder = (next: MyLesson[]) => {
    onSaved({ ...course, lessons: next });
    void ordering.run(async () => {
      try {
        await api("PUT", `${path}/lessons/order`, { ids: next.map(({ id }) => id) });
      } catch (problem) {
        await onChanged(); // the saved order comes back
        throw problem;
      }
    });
  };

  const addButton = !removed && (
    <Button icon="plus" onClick={() => setAdding(true)}>
      {m.addLesson}
    </Button>
  );
  const row = (lesson: MyLesson, index: number, handle?: ReactNode) => (
    <LessonRow
      t={t}
      lesson={lesson}
      number={number(index + 1)}
      first={index === 0}
      handle={handle}
      busy={uploads.has(lesson.id)}
      progress={uploads.get(lesson.id)}
      onOpen={() => setOpened(lesson.id)}
    />
  );

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          {m.lessons}
          {lessons.length > 0 && <Badge tone="neutral">{number(lessons.length)}</Badge>}
        </span>
      }
      actions={lessons.length > 0 && addButton}
    >
      {ordering.error !== null && <Notice kind="error">{errorText(ordering.error, t.errors)}</Notice>}
      {lessons.length === 0 ? (
        removed ? (
          <p className="text-muted">{m.noLessons}</p>
        ) : (
          <EmptyState icon="upload" title={m.noLessonsTitle} text={m.noLessonsText}>
            {addButton}
          </EmptyState>
        )
      ) : removed ? (
        // Read-only: the teacher keeps the course, but can't change it (INV-12).
        <>
          <p className="text-small text-muted">{m.removedLessons}</p>
          <ol className="flex flex-col">
            {lessons.map((lesson, index) => (
              <li key={lesson.id}>{row(lesson, index)}</li>
            ))}
          </ol>
        </>
      ) : (
        <SortableList
          items={lessons}
          onReorder={reorder}
          disabled={ordering.pending}
          handleLabel={(lesson) => t.sort.move.replace("{name}", lesson.title)}
          hint={t.sort.hint}
          moved={(lesson, n, all) => t.sort.moved.replace("{name}", lesson.title).replace("{n}", number(n)).replace("{all}", number(all))}
        >
          {(lesson, index, handle) => row(lesson, index, handle)}
        </SortableList>
      )}

      {!removed && (
        <Modal open={adding} onClose={() => setAdding(false)} title={m.addLesson} closeLabel={t.common.close}>
          <NewLesson
            t={t}
            path={path}
            onChanged={onChanged}
            onStarted={(started, file) => {
              setAdding(false);
              toast(m.lessonStarted);
              void upload(started, file);
            }}
          />
        </Modal>
      )}
      <LessonModal
        t={t}
        lesson={open}
        readOnly={removed}
        progress={open ? uploads.get(open.id) : undefined}
        failure={open ? (failures[open.id] ?? null) : null}
        onUpload={upload}
        onChanged={onChanged}
        onClose={() => setOpened(null)}
      />
    </Card>
  );
}

/** One lesson: the handle, then a button that opens the lesson modal; upload progress under it. */
function LessonRow({
  t,
  lesson,
  number,
  first,
  handle,
  busy,
  progress,
  onOpen,
}: {
  t: Dictionary;
  lesson: MyLesson;
  number: string;
  first: boolean;
  handle?: ReactNode;
  busy: boolean;
  progress?: Progress;
  onOpen: () => void;
}) {
  return (
    <div className={`flex flex-col gap-2 py-2 ${first ? "" : "border-t border-line"}`}>
      <div className="flex items-center gap-1">
        {handle}
        <button
          type="button"
          onClick={onOpen}
          className="flex min-h-16 min-w-0 flex-1 items-center gap-2 rounded-md p-2 text-start transition-colors duration-150 hover:bg-background sm:gap-3"
        >
          <span className="w-6 shrink-0 text-center text-small font-bold text-muted">{number}</span>
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-soft text-primary max-sm:hidden">
            <Icon name={lesson.kind === "audio" ? "audio" : "play"} size={20} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <bdi className="font-bold break-words">{lesson.title}</bdi>
            <Meta t={t} lesson={lesson} />
            <Badges t={t} lesson={lesson} busy={busy} />
          </span>
          <Icon name="forward" size={20} className="shrink-0 text-muted rtl:-scale-x-100" />
        </button>
      </div>
      {progress && (
        <div className="ps-2 pe-2 sm:ps-14">
          <UploadProgress t={t} progress={progress} onStop={() => stopUpload(lesson.id)} />
        </div>
      )}
    </div>
  );
}

/** "Video · 12:30" */
function Meta({ t, lesson }: { t: Dictionary; lesson: MyLesson }) {
  return (
    <span className="text-small text-muted">
      {lessonKind(lesson.kind, t.courses)}
      {lesson.state === "ready" && lesson.durationSeconds !== null && (
        <>
          {" · "}
          <bdi dir="ltr">{clock(lesson.durationSeconds)}</bdi>
        </>
      )}
    </span>
  );
}

function Badges({ t, lesson, busy }: { t: Dictionary; lesson: MyLesson; busy: boolean }) {
  const b = t.myCourses.lessonBadge;
  const { state } = lesson;
  const shown: ReactNode[] = [];
  if (lesson.removedAt)
    shown.push(
      <Badge key="removed" tone="danger">
        {b.removed}
      </Badge>,
    );
  if (busy)
    shown.push(
      <Badge key="state" tone="waiting">
        {b.uploading}
      </Badge>,
    );
  else if (state !== "ready")
    shown.push(
      <Badge key="state" tone={state === "failed" ? "danger" : "waiting"}>
        {state === "uploading" ? b.stalled : b[state]}
      </Badge>,
    );
  if (lesson.free)
    shown.push(
      <Badge key="free" tone="free">
        {t.courses.free}
      </Badge>,
    );
  return shown.length > 0 ? <span className="flex flex-wrap gap-2">{shown}</span> : null;
}

/** Removed by the Taleem team: students don't see it, and the teacher can't change it (INV-12). */
function Removed({ t, lesson }: { t: Dictionary; lesson: MyLesson }) {
  return (
    <Notice kind="error">
      {t.myCourses.lessonRemoved}
      {lesson.removalReason && (
        <>
          <span className="block">{t.teacherPage.reason}</span>
          <span dir="auto" className="block break-words">
            {lesson.removalReason}
          </span>
        </>
      )}
    </Notice>
  );
}

/**
 * A lesson opened from its row (DESIGN.md §5 View and Edit): the player or what the file needs,
 * then "Delete" and "Edit". "Edit" turns the same modal into a form.
 */
function LessonModal({
  t,
  lesson,
  readOnly,
  progress,
  failure,
  onUpload,
  onChanged,
  onClose,
}: {
  t: Dictionary;
  lesson: MyLesson | null;
  readOnly: boolean;
  progress?: Progress;
  failure: unknown;
  onUpload: (started: Started, file: File) => void;
  onChanged: Changed;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  // Kept apart from `lesson`, so the confirm modal still knows it while the lesson modal closes.
  const [doomed, setDoomed] = useState<MyLesson | null>(null);
  const saving = useRequest();
  const removing = useRequest();
  const m = t.myCourses;
  const close = () => {
    setEditing(false);
    onClose();
  };
  const locked = readOnly || Boolean(lesson?.removedAt);
  return (
    <>
      <Modal open={lesson !== null} onClose={close} title={lesson ? <bdi>{editing ? m.editLesson : lesson.title}</bdi> : ""} closeLabel={t.common.close}>
        {lesson &&
          (editing && !locked ? (
            <>
              <Form
                t={t}
                submit={t.common.save}
                pending={saving.pending}
                error={saving.error}
                onSubmit={({ title, free }) =>
                  saving.run(async () => {
                    await api("PATCH", `/me/lessons/${lesson.id}`, { title, free: free === "on" });
                    await onChanged();
                    setEditing(false);
                    toast(t.common.saved);
                  })
                }
              >
                <Field t={t} name="title" label={m.lessonName} defaultValue={lesson.title} minLength={2} maxLength={120} autoComplete="off" />
                <FreeBox t={t} checked={lesson.free} />
              </Form>
              <ModalFoot
                start={
                  <Button look="ghost" onClick={() => setEditing(false)}>
                    {m.back}
                  </Button>
                }
              />
            </>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <Meta t={t} lesson={lesson} />
                <Badges t={t} lesson={lesson} busy={progress !== undefined} />
              </div>
              {lesson.removedAt ? (
                <Removed t={t} lesson={lesson} />
              ) : lesson.state === "ready" ? (
                <Player t={t} lesson={lesson} />
              ) : readOnly ? null : (
                <LessonFile t={t} lesson={lesson} progress={progress} failure={failure} onUpload={onUpload} />
              )}
              {!locked && (
                <ModalFoot
                  start={
                    <Button look="dangerGhost" icon="trash" onClick={() => setDoomed(lesson)}>
                      {m.deleteLesson}
                    </Button>
                  }
                >
                  <Button look="secondary" icon="edit" onClick={() => setEditing(true)}>
                    {m.edit}
                  </Button>
                </ModalFoot>
              )}
            </>
          ))}
      </Modal>
      {/* A sibling of the lesson modal, not inside it: a dialog's close would reach its parent's. */}
      <ConfirmModal
        open={doomed !== null}
        onClose={() => setDoomed(null)}
        title={m.deleteLessonTitle}
        text={m.deleteLessonText.replace("{name}", doomed?.title ?? "")}
        confirm={m.deleteLesson}
        pending={removing.pending}
        error={removing.error}
        t={t}
        onConfirm={() =>
          doomed &&
          removing.run(async () => {
            stopUpload(doomed.id);
            await api("DELETE", `/me/lessons/${doomed.id}`);
            setDoomed(null);
            close();
            await onChanged();
            toast(m.lessonDeleted);
          })
        }
      />
    </>
  );
}

/** What the lesson's file needs now: nothing, patience, or the teacher. */
function LessonFile({ t, lesson, progress, failure, onUpload }: { t: Dictionary; lesson: MyLesson; progress?: Progress; failure: unknown; onUpload: (started: Started, file: File) => void }) {
  const { pending, error, run } = useRequest();
  const m = t.myCourses;
  if (progress) return <UploadProgress t={t} progress={progress} onStop={() => stopUpload(lesson.id)} />;
  if (lesson.state === "processing") return <Notice>{m.processingHint}</Notice>;
  if (lesson.state === "ready") return null;
  const problem = failure ?? error;
  const failed = lesson.state === "failed";
  return (
    <div className="flex flex-col gap-3">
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
    </div>
  );
}

function UploadProgress({ t, progress, onStop }: { t: Dictionary; progress: Progress; onStop: () => void }) {
  const { sent, size, secondsLeft, waiting } = progress;
  const m = t.myCourses;
  const percent = Math.floor((sent / size) * 100);
  const label = m.progress.replace("{percent}", String(percent)).replace("{size}", String(Math.max(1, Math.round(size / 1024 ** 2))));
  return (
    <div className="flex flex-col gap-2">
      <ProgressBar
        value={percent}
        label={label}
        text={
          <>
            {label}
            {!waiting && secondsLeft !== null && ` · ${m.timeLeft.replace("{n}", String(Math.max(1, Math.ceil(secondsLeft / 60))))}`}
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-small text-muted">
          {waiting ? m.waitingNetwork : m.keepOpen}
        </p>
        <Button look="ghost" size="sm" onClick={onStop}>
          {m.stopUpload}
        </Button>
      </div>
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
      <Button look="secondary" icon="upload" className="self-start" disabled={disabled} onClick={() => input.current?.click()}>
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

/** "Add lesson": the file, its title and whether it is free. The upload starts and the modal closes. */
function NewLesson({ t, path, onStarted, onChanged }: { t: Dictionary; path: string; onStarted: (started: Started, file: File) => void; onChanged: Changed }) {
  const { pending, error, run } = useRequest();
  const title = useRef<HTMLInputElement>(null);
  const m = t.myCourses;
  return (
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
          void onChanged();
          onStarted(started, file);
        })
      }
    >
      <FilePicker
        label={m.file}
        choose={m.chooseFile}
        hint={`${m.fileHint} ${m.timeHint}`}
        accept={LESSON_FILES}
        onPick={(file) => {
          // The file's name is a start for the title.
          const name = (file?.name ?? "").replace(/\.[^.]+$/, "").slice(0, 120);
          if (name && title.current && !title.current.value) title.current.value = name;
        }}
      />
      <Field t={t} ref={title} name="title" label={m.lessonName} minLength={2} maxLength={120} autoComplete="off" />
      <FreeBox t={t} />
    </Form>
  );
}

