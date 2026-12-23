"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CourseCover } from "@/components/course";
import { Button, Field, Form, Notice, Panel, Section, Select, TextLink } from "@/components/ui";
import { api, errorText, type MyCourse, type MyCourseCard, type Subject } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { TeacherOnly } from "./teacher-only";

interface Page {
  items: MyCourseCard[];
  nextCursor: string | null;
}

export function MyCourses({ lang, t }: PageTexts) {
  const mine = useLoad<Page>("/me/courses");
  const m = t.myCourses;
  if (mine.result.state !== "ready") return <TeacherOnly lang={lang} t={t} title={m.title} result={mine.result} retry={mine.reload} />;
  const { items } = mine.result.data;
  return (
    <Panel title={m.title}>
      {items.length === 0 ? <p>{m.none}</p> : <List lang={lang} t={t} page={mine.result.data} onMore={mine.set} />}
      <NewCourse lang={lang} t={t} />
      <TextLink href={`/${lang}/account`}>{t.common.account}</TextLink>
    </Panel>
  );
}

function List({ lang, t, page, onMore }: PageTexts & { page: Page; onMore: (page: Page) => void }) {
  const { pending, error, run } = useRequest();
  const m = t.myCourses;
  return (
    <>
      <ul className="flex flex-col gap-2">
        {page.items.map((course) => (
          <li key={course.id} className="relative flex items-center gap-4 rounded-md border border-transparent bg-surface p-3 transition-colors hover:border-primary">
            <CourseCover course={course} sizes="112px" className="w-28! shrink-0 rounded-sm" />
            <div className="min-w-0">
              <h2 className="font-bold break-words">
                <Link href={`/${lang}/account/courses/${course.id}`} className="after:absolute after:inset-0 after:rounded-md">
                  <bdi>{course.title}</bdi>
                </Link>
              </h2>
              <p className="text-small text-muted">
                {m.status[course.status]} · {t.courses.lessonCount.replace("{n}", String(course.lessons))}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {page.nextCursor && (
        <Button
          look="quiet"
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
    </>
  );
}

function NewCourse({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result } = useLoad<{ items: Subject[] }>("/subjects");
  const { pending, error, run } = useRequest();
  // Stays busy until the new page is there, so a second press can't make a second course.
  const [created, setCreated] = useState(false);
  const m = t.myCourses;
  const subjects = result.state === "ready" ? result.data.items : [];
  return (
    <Section title={m.new}>
      <Form
        t={t}
        submit={m.create}
        pending={pending || created || result.state === "loading"}
        error={error ?? (result.state === "error" ? result.error : null)}
        onSubmit={({ title, subject }, form) =>
          run(async () => {
            const { id } = await api<MyCourse>("POST", "/me/courses", { title, subject });
            setCreated(true);
            router.push(`/${lang}/account/courses/${id}`);
            // Next.js keeps this page: it must be ready for the next course.
            form.reset();
            setTimeout(() => setCreated(false), 3000);
          })
        }
      >
        <Field t={t} name="title" label={m.name} hint={m.nameHint} minLength={3} maxLength={120} autoComplete="off" />
        <Select name="subject" label={m.subject} options={subjects.map(({ id, name }) => [id, name[lang]])} />
      </Form>
    </Section>
  );
}
