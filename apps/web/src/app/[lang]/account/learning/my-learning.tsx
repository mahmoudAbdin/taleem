"use client";

import { CourseCover } from "@/components/course";
import { Button, ButtonLink, Notice, Panel, TextLink } from "@/components/ui";
import { api, errorText, type Learning } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { TeacherOnly } from "../courses/teacher-only";

interface Page {
  items: Learning[];
  nextCursor: string | null;
}

/** The courses a student started, the last one played first. */
export function MyLearning({ lang, t }: PageTexts) {
  const { result, reload, set } = useLoad<Page>("/me/learning");
  const { pending, error, run } = useRequest();
  const m = t.learning;
  if (result.state !== "ready") return <TeacherOnly lang={lang} t={t} title={m.title} result={result} retry={reload} />;
  const { items, nextCursor } = result.data;
  return (
    <Panel title={m.title}>
      {items.length === 0 ? (
        <p>{m.none}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((item) => (
            <Item key={item.course.id} lang={lang} t={t} item={item} />
          ))}
        </ul>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {nextCursor && (
        <Button
          look="quiet"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const more = await api<Page>("GET", `/me/learning?cursor=${encodeURIComponent(nextCursor)}`);
              // A course played on another device in the meantime may come twice.
              const seen = new Set(items.map(({ course }) => course.id));
              set({ items: [...items, ...more.items.filter(({ course }) => !seen.has(course.id))], nextCursor: more.nextCursor });
            })
          }
        >
          {m.more}
        </Button>
      )}
      <ButtonLink look={items.length ? "quiet" : "primary"} href={`/${lang}/courses`}>
        {m.find}
      </ButtonLink>
      <TextLink href={`/${lang}/account`}>{t.common.account}</TextLink>
    </Panel>
  );
}

function Item({ lang, t, item: { course, finishedLessons, next } }: PageTexts & { item: Learning }) {
  const m = t.learning;
  const page = `/${lang}/courses/${course.id}`;
  const done = m.done.replace("{n}", String(finishedLessons)).replace("{all}", String(course.lessons));
  return (
    <li className="flex flex-col gap-4 rounded-md bg-surface p-4">
      <div className="flex items-center gap-4">
        <CourseCover course={course} sizes="112px" className="w-28! shrink-0 rounded-sm" />
        <div className="min-w-0">
          <h2 className="font-bold break-words">
            <bdi>{course.title}</bdi>
          </h2>
          <p className="text-small text-muted">
            {course.subject.name[lang]} · <bdi>{course.teacher.name}</bdi>
          </p>
        </div>
      </div>
      <div>
        <div role="progressbar" aria-valuenow={finishedLessons} aria-valuemin={0} aria-valuemax={course.lessons} aria-label={done} className="h-3 overflow-hidden rounded-sm bg-surface-soft">
          <div className="h-full bg-primary" style={{ width: `${(finishedLessons / course.lessons) * 100}%` }} />
        </div>
        <p className="mt-1 text-small text-muted">{done}</p>
      </div>
      {next ? (
        <ButtonLink href={`${page}#lesson=${next.lessonId}`}>
          <span className="min-w-0 break-words">{m.next.replace("{title}", next.title)}</span>
        </ButtonLink>
      ) : (
        <ButtonLink look="quiet" href={page}>
          {m.open}
        </ButtonLink>
      )}
    </li>
  );
}
