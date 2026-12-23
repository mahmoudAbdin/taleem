import Form from "next/form";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Icon, subjectIcon } from "@/components/icons";
import { Button, ButtonLink, EmptyState, Notice, Skeleton } from "@/components/ui";
import type { PageTexts } from "@/lib/page-props";
import { getSubjects } from "@/lib/public-api";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Kind = "teachers" | "courses";

interface Props extends PageTexts {
  kind: Kind;
  searchParams: SearchParams;
  /** Asks the API, and draws what it found. */
  load: (search: Record<string, string>) => Promise<{ items: ReactNode[]; nextCursor: string | null }>;
}

/** The content width (DESIGN.md §3), as `pageWidth` in ui.tsx: that file runs in the browser, so its strings don't reach server code. */
const wide = "mx-auto w-full max-w-[1160px] px-5 lg:px-6";
/** The grid of cards (DESIGN.md §4 Lists): 1 column on phones, 2 from 640px, 3 from 1024px. */
const grid = "grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3";

/**
 * Search for teachers or courses (DESIGN.md §6 Public): a dark green top with the search field and the subject filter, then a grid of cards.
 * It works by address (`?q=…&subject=…`), so a search can be shared and needs no code in the browser.
 */
export function SearchPage(props: Props) {
  const { lang, t, kind, searchParams } = props;
  return (
    <main className="flex-1">
      <div className="bg-primary text-on-primary">
        <div className={`${wide} pt-6 pb-6 md:pt-10 md:pb-8`}>
          <h1 className="text-[26px] leading-[1.4] font-bold sm:text-heading md:text-[44px] md:leading-[1.35]">{t[kind].title}</h1>
          <p className="mt-1 max-w-[65ch] text-on-primary/85">{t[kind].text}</p>
          <Suspense fallback={<SearchForm lang={lang} t={t} kind={kind} />}>
            <CurrentSearchForm lang={lang} t={t} kind={kind} searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={<SubjectsLoading />}>
            <Subjects {...props} />
          </Suspense>
        </div>
      </div>
      <div className={`${wide} py-6 md:py-10`}>
        <Suspense fallback={<ResultsLoading label={t.search.loading} />}>
          <Results {...props} />
        </Suspense>
      </div>
    </main>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

async function readSearch(searchParams: SearchParams) {
  const { q, subject, after } = await searchParams;
  return { q: first(q).slice(0, 80), subject: first(subject), after: first(after) };
}

const address = (lang: string, kind: Kind, search: Record<string, string>) => {
  const query = new URLSearchParams(Object.entries(search).filter(([, value]) => value)).toString();
  return `/${lang}/${kind}${query && `?${query}`}`;
};

type FormProps = PageTexts & { kind: Kind; q?: string; subject?: string };

async function CurrentSearchForm({ searchParams, ...props }: FormProps & { searchParams: SearchParams }) {
  const { q, subject } = await readSearch(searchParams);
  return <SearchForm {...props} q={q} subject={subject} />;
}

function SearchForm({ lang, t, kind, q = "", subject = "" }: FormProps) {
  return (
    <>
      {/* Teachers or courses, with the same search. */}
      <nav aria-label={t[kind].title} className="mt-5 inline-flex rounded-md bg-on-primary/10 p-1">
        {(["teachers", "courses"] as const).map((other) => (
          <Link
            key={other}
            href={address(lang, other, { q, subject })}
            aria-current={other === kind ? "page" : undefined}
            className="flex min-h-10 items-center rounded-sm px-4 text-label transition-colors duration-150 hover:bg-on-primary/10 aria-[current]:bg-accent aria-[current]:font-bold aria-[current]:text-ink"
          >
            {t.common[other]}
          </Link>
        ))}
      </nav>
      <Form action={`/${lang}/${kind}`} role="search" className="mt-4 max-w-[720px]">
        <label htmlFor="q" className="sr-only">
          {t[kind].search}
        </label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Icon name="search" className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              key={q}
              id="q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t[kind].search}
              maxLength={80}
              enterKeyHint="search"
              className="min-h-[52px] w-full min-w-0 rounded-md bg-surface ps-12 pe-4 text-body text-ink placeholder:text-muted"
            />
          </div>
          {subject && <input type="hidden" name="subject" value={subject} />}
          <Button type="submit" look="onDark" className="min-h-[52px]">
            {t.teachers.submit}
          </Button>
        </div>
      </Form>
    </>
  );
}

/** One row of subjects to swipe on phones, so the results stay in view. The picked one is dark green with a gold ring. */
async function Subjects({ lang, t, kind, searchParams }: Props) {
  const [{ q, subject }, subjects] = await Promise.all([readSearch(searchParams), getSubjects().catch(() => null)]);
  if (!subjects) return null;
  return (
    <nav aria-label={t.common.subjects} className="mt-5">
      <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {[{ id: "", name: { ar: t.teachers.allSubjects, en: t.teachers.allSubjects } }, ...subjects].map(({ id, name }) => (
          <li key={id} className="shrink-0">
            <Link
              href={address(lang, kind, { q, subject: id })}
              aria-current={id === subject ? "true" : undefined}
              className="flex min-h-11 items-center gap-2 rounded-md bg-surface px-4 text-label whitespace-nowrap text-primary transition-colors duration-150 hover:bg-surface-soft aria-[current]:bg-pine aria-[current]:font-bold aria-[current]:text-on-primary aria-[current]:inset-ring-2 aria-[current]:inset-ring-accent"
            >
              {id ? <Icon name={subjectIcon(id)} size={20} /> : <Icon name="grid" size={20} />}
              {name[lang]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SubjectsLoading() {
  return (
    <div aria-hidden="true" className="mt-5 flex gap-2 overflow-hidden py-1">
      {[112, 96, 128, 104, 88].map((width) => (
        <span key={width} className="h-11 shrink-0 rounded-md bg-on-primary/10" style={{ width }} />
      ))}
    </div>
  );
}

function ResultsLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className={grid}>
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex flex-col rounded-lg border border-line bg-surface">
          <Skeleton className="aspect-video w-full rounded-b-none rounded-t-lg" />
          <div className="flex flex-col gap-2 p-5">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

async function Results({ lang, t, kind, searchParams, load }: Props) {
  const { q, subject, after } = await readSearch(searchParams);
  const found = await load({ q, ...(subject && { subject }), ...(after && { cursor: after }) }).catch((error: unknown) => {
    // Next.js prepares pages ahead and stops at the first request: that is not a failure.
    unstable_rethrow(error);
    if (error instanceof Error && error.name === "AbortError") throw error;
    console.error(error);
    return null;
  });
  if (!found) return <Notice kind="error">{t.errors.unknown}</Notice>;
  const { items, nextCursor } = found;
  const searched = Boolean(q || subject || after);
  if (items.length === 0) {
    return (
      <div role="status" className="rounded-lg border border-line bg-surface">
        <EmptyState icon="search" title={searched ? t.search.noneTitle : t.search.emptyTitle} text={searched ? t[kind].none : t[kind].empty}>
          {searched && (
            <ButtonLink look="secondary" href={address(lang, kind, {})}>
              {t.search.clear}
            </ButtonLink>
          )}
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      <ul className={grid}>{items}</ul>
      <div className="mt-8 flex flex-wrap justify-center gap-3 empty:hidden">
        {nextCursor && (
          <ButtonLink look="secondary" href={address(lang, kind, { q, subject, after: nextCursor })}>
            {t[kind].more}
          </ButtonLink>
        )}
        {after && (
          <ButtonLink look="ghost" href={address(lang, kind, { q, subject })}>
            {t.teachers.first}
          </ButtonLink>
        )}
      </div>
    </>
  );
}
