"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CourseCover } from "@/components/course";
import { Icon } from "@/components/icons";
import { Badge, type BadgeTone, Button, Card, EmptyState, Field, Filters, Form, Modal, Notice, PageHead, Select, toast, useView, ViewSwitch } from "@/components/ui";
import { api, errorText, type MyCourse, type MyCourseCard, type Subject } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { TeacherOnly } from "./teacher-only";

interface Page {
  items: MyCourseCard[];
  nextCursor: string | null;
}

type Status = MyCourseCard["status"];

const statuses: Status[] = ["published", "draft", "unpublished", "removed"];
const VIEW_KEY = "taleem.my-courses.view";

/** The badge tone of each course state (DESIGN.md §4 Badge). */
export const statusLook: Record<Status, BadgeTone> = {
  draft: "neutral",
  published: "success",
  unpublished: "neutral",
  removed: "danger",
};

export function StatusLabel({ t, status, overPicture }: Pick<PageTexts, "t"> & { status: Status; overPicture?: boolean }) {
  return (
    <Badge tone={statusLook[status]} solid={overPicture}>
      {t.myCourses.status[status]}
    </Badge>
  );
}

export function MyCourses({ lang, t }: PageTexts) {
  const mine = useLoad<Page>("/me/courses");
  const m = t.myCourses;
  if (mine.result.state !== "ready") return <TeacherOnly lang={lang} t={t} title={m.title} result={mine.result} retry={mine.reload} />;
  const page = mine.result.data;
  const count = (page.nextCursor ? m.countMore : m.count).replace("{n}", page.items.length.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB"));
  const empty = page.items.length === 0;
  return (
    <div className="flex flex-col gap-6">
      <PageHead trail={[[`/${lang}/account`, t.common.account]]} title={m.title} text={empty ? undefined : count}>
        {!empty && <NewCourseButton lang={lang} t={t} />}
      </PageHead>
      {empty ? (
        <Card>
          <EmptyState icon="book" title={m.emptyTitle} text={m.none}>
            <NewCourseButton lang={lang} t={t} />
          </EmptyState>
        </Card>
      ) : (
        <Browse lang={lang} t={t} page={page} onMore={mine.set} />
      )}
    </div>
  );
}

/** The teacher's courses as a grid of cards or a list of rows, filtered by state. */
function Browse({ lang, t, page, onMore }: PageTexts & { page: Page; onMore: (page: Page) => void }) {
  const m = t.myCourses;
  const { pending, error, run } = useRequest();
  const [shown, setShown] = useState<Status | "all">("all");
  const [view, setView] = useView(VIEW_KEY);
  const counted = statuses.map((status) => [status, page.items.filter((course) => course.status === status).length] as const).filter(([, n]) => n > 0);
  const items = shown === "all" ? page.items : page.items.filter((course) => course.status === shown);
  // Counts are only exact once every course is loaded.
  const label = (text: string, n: number) => (page.nextCursor ? text : `${text} (${n.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB")})`);
  return (
    <section aria-label={m.title} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          {counted.length > 1 && (
            <Filters
              label={m.filter}
              value={shown}
              onChange={setShown}
              options={[["all", label(m.all, page.items.length)], ...counted.map(([status, n]): [Status, string] => [status, label(m.status[status], n)])]}
            />
          )}
        </div>
        <ViewSwitch value={view} onChange={setView} labels={{ views: m.views, grid: m.grid, list: m.list }} />
      </div>
      {items.length === 0 ? (
        <Card>
          <p className="text-muted">{m.noneHere}</p>
        </Card>
      ) : view === "grid" ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((course) => (
            <CourseTile key={course.id} lang={lang} t={t} course={course} />
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
          {items.map((course) => (
            <CourseRow key={course.id} lang={lang} t={t} course={course} />
          ))}
        </ul>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {page.nextCursor && (
        <Button
          look="secondary"
          className="self-center"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const next = await api<Page>("GET", `/me/courses?cursor=${page.nextCursor}`);
              onMore({ items: [...page.items, ...next.items], nextCursor: next.nextCursor });
            })
          }
        >
          {pending ? t.common.loading : m.more}
        </Button>
      )}
    </section>
  );
}

const lessons = (t: PageTexts["t"], n: number) => t.courses.lessonCount.replace("{n}", String(n));

/** A course card: picture with its state, title, subject and lessons. The whole card is the link. */
export function CourseTile({ lang, t, course, heading: Heading = "h2" }: PageTexts & { course: MyCourseCard; heading?: "h2" | "h3" }) {
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors duration-150 hover:border-primary">
      <div className="relative">
        <CourseCover course={course} sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" />
        <span className="absolute start-3 top-3">
          <StatusLabel t={t} status={course.status} overPicture />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <Heading className="text-title font-bold break-words">
          <Link href={`/${lang}/account/courses/${course.id}`} className="after:absolute after:inset-0 after:rounded-lg group-hover:underline group-hover:underline-offset-4">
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
    <li className="group relative flex min-h-16 items-center gap-3 border-b border-line p-3 transition-colors duration-150 last:border-b-0 hover:bg-background sm:gap-4">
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
          <StatusLabel t={t} status={course.status} />
        </span>
      </div>
      <span className="max-sm:hidden">
        <StatusLabel t={t} status={course.status} />
      </span>
      <Icon name="forward" size={20} className="shrink-0 text-muted rtl:-scale-x-100" />
    </li>
  );
}

/** "New course": opens a modal over the page; after creating, the teacher lands on the new course. */
export function NewCourseButton({ lang, t, look = "primary" }: PageTexts & { look?: "primary" | "onDark" }) {
  const [open, setOpen] = useState(false);
  const m = t.myCourses;
  return (
    <>
      <Button look={look} icon="plus" onClick={() => setOpen(true)}>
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
            toast(m.courseCreated);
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
