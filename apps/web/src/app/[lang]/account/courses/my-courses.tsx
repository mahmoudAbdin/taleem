"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CourseCover } from "@/components/course";
import { Icon, type IconName } from "@/components/icons";
import { Button, Field, Form, Modal, Notice, PageHead, Select, pageWidth } from "@/components/ui";
import { api, errorText, type MyCourse, type MyCourseCard, type Subject } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { TeacherOnly } from "./teacher-only";

interface Page {
  items: MyCourseCard[];
  nextCursor: string | null;
}

type Status = MyCourseCard["status"];
type View = "grid" | "list";

const statuses: Status[] = ["published", "draft", "unpublished", "removed"];
const VIEW_KEY = "taleem.my-courses.view";

/** The state label of a course: green when students see it, soft green while it is the teacher's alone, red when removed. */
export const statusLook: Record<Status, string> = {
  draft: "bg-surface-soft text-primary",
  published: "bg-leaf text-on-primary",
  unpublished: "bg-surface-soft text-muted",
  removed: "border border-error bg-surface text-error",
};

/** On a picture the soft labels turn white, so they stand out from the picture. */
const onPicture: Partial<Record<Status, string>> = { draft: "bg-surface text-primary", unpublished: "bg-surface text-muted" };

export function StatusLabel({ t, status, overPicture }: Pick<PageTexts, "t"> & { status: Status; overPicture?: boolean }) {
  const look = (overPicture && onPicture[status]) || statusLook[status];
  return <span className={`inline-block rounded-sm px-2 py-0.5 text-small font-bold whitespace-nowrap ${look}`}>{t.myCourses.status[status]}</span>;
}

export function MyCourses({ lang, t }: PageTexts) {
  const mine = useLoad<Page>("/me/courses");
  const m = t.myCourses;
  if (mine.result.state !== "ready") return <TeacherOnly lang={lang} t={t} title={m.title} result={mine.result} retry={mine.reload} />;
  const page = mine.result.data;
  const count = (page.nextCursor ? m.countMore : m.count).replace("{n}", String(page.items.length));
  return (
    <main className={`${pageWidth} flex flex-1 flex-col gap-6 py-8 lg:py-10`}>
      <nav aria-label={t.common.account} className="text-small text-muted">
        <Link href={`/${lang}/account`} className="font-bold text-primary underline-offset-4 hover:underline">
          {t.common.account}
        </Link>
        <span aria-hidden="true" className="mx-2">
          /
        </span>
        <span aria-current="page">{m.title}</span>
      </nav>
      <PageHead title={m.title} text={page.items.length > 0 ? count : undefined}>
        {page.items.length > 0 && <NewCourseButton lang={lang} t={t} />}
      </PageHead>
      {page.items.length === 0 ? <Empty lang={lang} t={t} /> : <Browse lang={lang} t={t} page={page} onMore={mine.set} />}
    </main>
  );
}

function Empty({ lang, t }: PageTexts) {
  const m = t.myCourses;
  return (
    <section className="flex flex-col items-center gap-4 rounded-md bg-surface px-5 py-12 text-center">
      <span className="flex size-16 items-center justify-center rounded-md bg-surface-soft text-primary">
        <Icon name="book" size={32} />
      </span>
      <h2 className="text-title font-bold">{m.emptyTitle}</h2>
      <p className="max-w-[46ch] text-muted">{m.none}</p>
      <NewCourseButton lang={lang} t={t} />
    </section>
  );
}

/** The teacher's courses as a grid of cards or a list of rows, filtered by state. */
function Browse({ lang, t, page, onMore }: PageTexts & { page: Page; onMore: (page: Page) => void }) {
  const m = t.myCourses;
  const { pending, error, run } = useRequest();
  const [shown, setShown] = useState<Status | "all">("all");
  // This part only exists in the browser (after the courses loaded), so the saved choice can be read at once.
  const [view, setView] = useState<View>(() => (localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"));
  const choose = (next: View) => {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  };
  const counted = statuses.map((status) => [status, page.items.filter((course) => course.status === status).length] as const).filter(([, n]) => n > 0);
  const items = shown === "all" ? page.items : page.items.filter((course) => course.status === shown);
  // Counts are only exact once every course is loaded.
  const label = (text: string, n: number) => (page.nextCursor ? text : `${text} (${n.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB")})`);
  return (
    <section aria-label={m.title} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {counted.length > 1 ? (
          <div role="group" aria-label={m.filter} className="-mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
            <Chip on={shown === "all"} onClick={() => setShown("all")}>
              {label(m.all, page.items.length)}
            </Chip>
            {counted.map(([status, n]) => (
              <Chip key={status} on={shown === status} onClick={() => setShown(status)}>
                {label(m.status[status], n)}
              </Chip>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div role="group" aria-label={m.views} className="flex rounded-md border border-muted bg-surface p-1">
          <ViewButton icon="grid" label={m.grid} on={view === "grid"} onClick={() => choose("grid")} />
          <ViewButton icon="list" label={m.list} on={view === "list"} onClick={() => choose("list")} />
        </div>
      </div>
      {items.length === 0 ? (
        <p className="rounded-md bg-surface p-5 text-muted">{m.noneHere}</p>
      ) : view === "grid" ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((course) => (
            <CourseTile key={course.id} lang={lang} t={t} course={course} />
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-md bg-surface">
          {items.map((course) => (
            <CourseRow key={course.id} lang={lang} t={t} course={course} />
          ))}
        </ul>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {page.nextCursor && (
        <Button
          look="quiet"
          className="self-center"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const next = await api<Page>("GET", `/me/courses?cursor=${page.nextCursor}`);
              onMore({ items: [...page.items, ...next.items], nextCursor: next.nextCursor });
            })
          }
        >
          {m.more}
        </Button>
      )}
    </section>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 shrink-0 rounded-md border px-4 text-label whitespace-nowrap transition-colors ${
        on ? "border-primary bg-primary font-bold text-on-primary" : "border-muted bg-surface text-primary hover:border-primary hover:bg-surface-soft"
      }`}
    >
      {children}
    </button>
  );
}

function ViewButton({ icon, label, on, onClick }: { icon: IconName; label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex min-h-10 items-center gap-2 rounded-sm px-3 text-label transition-colors ${on ? "bg-primary font-bold text-on-primary" : "text-primary hover:bg-surface-soft"}`}
    >
      <Icon name={icon} size={20} />
      <span className="max-sm:sr-only">{label}</span>
    </button>
  );
}

const lessons = (t: PageTexts["t"], n: number) => t.courses.lessonCount.replace("{n}", String(n));

/** A course card: picture with its state, title, subject and lessons. The whole card is the link. */
export function CourseTile({ lang, t, course, heading: Heading = "h2" }: PageTexts & { course: MyCourseCard; heading?: "h2" | "h3" }) {
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-md border border-transparent bg-surface transition-colors hover:border-primary">
      <div className="relative">
        <CourseCover course={course} sizes="(min-width: 1024px) 370px, (min-width: 640px) 50vw, 100vw" />
        <span className="absolute start-3 top-3">
          <StatusLabel t={t} status={course.status} overPicture />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <Heading className="text-title font-bold break-words">
          <Link href={`/${lang}/account/courses/${course.id}`} className="after:absolute after:inset-0 after:rounded-md group-hover:underline group-hover:underline-offset-4">
            <bdi>{course.title}</bdi>
          </Link>
        </Heading>
        <p className="text-small text-muted">
          {course.subject.name[lang]} · {lessons(t, course.lessons)}
        </p>
      </div>
    </li>
  );
}

function CourseRow({ lang, t, course }: PageTexts & { course: MyCourseCard }) {
  return (
    <li className="group relative flex items-center gap-4 border-b border-surface-soft p-3 transition-colors last:border-b-0 hover:bg-background">
      <CourseCover course={course} sizes="112px" className="w-20! shrink-0 rounded-sm sm:w-28!" />
      <div className="min-w-0 flex-1">
        <h2 className="font-bold break-words">
          <Link href={`/${lang}/account/courses/${course.id}`} className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4">
            <bdi>{course.title}</bdi>
          </Link>
        </h2>
        <p className="text-small text-muted">
          {course.subject.name[lang]} · {lessons(t, course.lessons)}
        </p>
        <span className="mt-1 inline-block sm:hidden">
          <StatusLabel t={t} status={course.status} overPicture />
        </span>
      </div>
      <span className="max-sm:hidden">
        <StatusLabel t={t} status={course.status} />
      </span>
      <Icon name="forward" size={20} className="text-muted rtl:-scale-x-100" />
    </li>
  );
}

/** "New course": opens a modal over the page; after creating, the teacher lands on the new course. */
export function NewCourseButton({ lang, t, look = "primary" }: PageTexts & { look?: "primary" | "onDark" }) {
  const [open, setOpen] = useState(false);
  const m = t.myCourses;
  return (
    <>
      <Button look={look} onClick={() => setOpen(true)} className="gap-2">
        <Icon name="plus" size={20} />
        {m.new}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={m.new} closeLabel={t.common.close}>
        {/* Next.js keeps this page alive behind the new one: close the modal once that page is showing. */}
        <NewCourse lang={lang} t={t} onCreated={() => setTimeout(() => setOpen(false), 1500)} />
      </Modal>
    </>
  );
}

function NewCourse({ lang, t, onCreated }: PageTexts & { onCreated: () => void }) {
  const router = useRouter();
  const { result } = useLoad<{ items: Subject[] }>("/subjects");
  const { pending, error, run } = useRequest();
  // Stays busy until the new page is there, so a second press can't make a second course.
  const [created, setCreated] = useState(false);
  const m = t.myCourses;
  const subjects = result.state === "ready" ? result.data.items : [];
  return (
    <>
      <p className="text-muted">{m.newText}</p>
      <Form
        t={t}
        submit={m.create}
        pending={pending || created || result.state === "loading"}
        error={error ?? (result.state === "error" ? result.error : null)}
        onSubmit={({ title, subject }) =>
          run(async () => {
            const { id } = await api<MyCourse>("POST", "/me/courses", { title, subject });
            setCreated(true);
            router.push(`/${lang}/account/courses/${id}`);
            onCreated();
          })
        }
      >
        <Field t={t} name="title" label={m.name} hint={m.nameHint} minLength={3} maxLength={120} autoComplete="off" />
        <Select name="subject" label={m.subject} options={subjects.map(({ id, name }) => [id, name[lang]])} />
      </Form>
    </>
  );
}
