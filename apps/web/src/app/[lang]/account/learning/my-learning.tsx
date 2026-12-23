"use client";

import Link from "next/link";
import { CourseCover } from "@/components/course";
import { Badge, Button, ButtonLink, Card, EmptyState, Notice, PageHead, Problem, ProgressBar, Skeleton } from "@/components/ui";
import { api, errorText, type Learning } from "@/lib/api";
import { isSignedOut, useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export interface LearningPage {
  items: Learning[];
  nextCursor: string | null;
}

/** Cards fill the width: 3 columns from 1024px, 2 from 640px, 1 on phones (DESIGN.md §4 Lists). */
export const learningGrid = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";

/** The courses a student started, the last one played first (DESIGN.md §6 Student). */
export function MyLearning({ lang, t }: PageTexts) {
  const { result, reload, set } = useLoad<LearningPage>("/me/learning");
  const { pending, error, run } = useRequest();
  const m = t.learning;
  const page = result.state === "ready" ? result.data : null;
  const count = page && page.items.length > 0 ? m.count.replace("{n}", page.items.length.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB")) : undefined;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t.nav.learning} text={count}>
        {page && page.items.length > 0 && (
          <ButtonLink look="secondary" icon="search" href={`/${lang}/teachers`}>
            {t.nav.findTeacher}
          </ButtonLink>
        )}
      </PageHead>
      {(result.state === "loading" || (result.state === "error" && isSignedOut(result.error))) && <LearningSkeleton label={t.common.loading} />}
      {result.state === "error" && !isSignedOut(result.error) && <Problem error={result.error} t={t} retry={reload} />}
      {page && page.items.length === 0 && (
        <Card>
          <LearningEmpty lang={lang} t={t} />
        </Card>
      )}
      {page && page.items.length > 0 && (
        <ul className={learningGrid}>
          {page.items.map((item) => (
            <LearningCard key={item.course.id} lang={lang} t={t} item={item} />
          ))}
        </ul>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {page?.nextCursor && (
        <Button
          look="secondary"
          className="self-center"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const more = await api<LearningPage>("GET", `/me/learning?cursor=${encodeURIComponent(page.nextCursor!)}`);
              // A course played on another device in the meantime may come twice.
              const seen = new Set(page.items.map(({ course }) => course.id));
              set({ items: [...page.items, ...more.items.filter(({ course }) => !seen.has(course.id))], nextCursor: more.nextCursor });
            })
          }
        >
          {pending ? t.common.loading : m.more}
        </Button>
      )}
    </div>
  );
}

/** Nothing started yet: the way to a teacher. */
export function LearningEmpty({ lang, t }: PageTexts) {
  return (
    <EmptyState icon="student" title={t.learning.emptyTitle} text={t.learning.emptyText}>
      <ButtonLink icon="search" href={`/${lang}/teachers`}>
        {t.nav.findTeacher}
      </ButtonLink>
    </EmptyState>
  );
}

/** Cards in the shape of what is coming. */
export function LearningSkeleton({ label, cards = 3 }: { label: string; cards?: number }) {
  return (
    <div role="status" aria-label={label} className={learningGrid}>
      {Array.from({ length: cards }, (_, index) => (
        <div key={index} className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
          <Skeleton className="aspect-video rounded-none" />
          <div className="flex flex-col gap-3 p-4">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-2" />
            <Skeleton className="h-12" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** A progress card: picture, title, subject and teacher, finished lessons, and the way back in. */
export function LearningCard({ lang, t, item: { course, finishedLessons, next }, heading: Heading = "h2" }: PageTexts & { item: Learning; heading?: "h2" | "h3" }) {
  const m = t.learning;
  const page = `/${lang}/courses/${course.id}`;
  const number = (n: number) => n.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB");
  const done = m.done.replace("{n}", number(finishedLessons)).replace("{all}", number(course.lessons));
  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
      <div className="relative">
        <CourseCover course={course} sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" />
        {!next && (
          <span className="absolute start-3 top-3">
            <Badge tone="success">{m.finished}</Badge>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <Heading className="text-title font-bold break-words">
            <Link href={page} className="underline-offset-4 hover:underline">
              <bdi>{course.title}</bdi>
            </Link>
          </Heading>
          <p className="text-small text-muted">
            {course.subject.name[lang]} · <bdi>{course.teacher.name}</bdi>
          </p>
        </div>
        <ProgressBar value={course.lessons ? (finishedLessons / course.lessons) * 100 : 0} label={done} text={done} />
        <div className="mt-auto flex flex-col gap-2">
          {next ? (
            <>
              <p className="text-small break-words text-muted">
                <bdi>{t.player.next.replace("{title}", next.title)}</bdi>
              </p>
              <ButtonLink icon="play" href={`${page}#lesson=${next.lessonId}`}>
                {t.common.continue}
              </ButtonLink>
            </>
          ) : (
            <ButtonLink look="secondary" href={page}>
              {m.open}
            </ButtonLink>
          )}
        </div>
      </div>
    </li>
  );
}
