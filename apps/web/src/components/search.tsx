import Form from "next/form";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Icon, subjectIcon } from "@/components/icons";
import { Button, ButtonLink, Notice } from "@/components/ui";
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

/** Search for teachers or courses. It works by address (`?q=…&subject=…`), so a search can be shared and needs no code in the browser. */
export function SearchPage(props: Props) {
  const { lang, t, kind, searchParams } = props;
  return (
    <main className="flex-1">
      <div className="bg-primary text-on-primary">
        <div className="mx-auto max-w-[1160px] px-5 pt-6 pb-8 md:px-6 md:pt-10 md:pb-12">
          <h1 className="text-heading font-bold md:text-[44px] md:leading-[1.35]">{t[kind].title}</h1>
          <p className="mt-1">{t[kind].text}</p>
          <Suspense fallback={<SearchForm lang={lang} t={t} kind={kind} />}>
            <CurrentSearchForm lang={lang} t={t} kind={kind} searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <div className="mx-auto max-w-[1160px] px-5 py-6 md:px-6 md:py-10">
        <Suspense fallback={<p role="status">{t.common.loading}</p>}>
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
      <nav className="mt-5 flex gap-2">
        {(["teachers", "courses"] as const).map((other) => (
          <Link
            key={other}
            href={address(lang, other, { q, subject })}
            aria-current={other === kind ? "page" : undefined}
            className="flex min-h-12 items-center rounded-md border border-on-primary px-4 text-label font-bold transition-colors hover:bg-on-primary hover:text-primary aria-[current]:border-accent aria-[current]:bg-accent aria-[current]:text-ink"
          >
            {t.common[other]}
          </Link>
        ))}
      </nav>
      <Form action={`/${lang}/${kind}`} role="search" className="mt-5 max-w-[640px]">
        <label htmlFor="q" className="text-label font-bold">
          {t[kind].search}
        </label>
        <div className="mt-2 flex gap-2">
          <input
            key={q}
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={80}
            enterKeyHint="search"
            className="min-h-[52px] w-full min-w-0 rounded-md bg-surface px-4 text-body text-ink focus-visible:outline-accent"
          />
          {subject && <input type="hidden" name="subject" value={subject} />}
          <Button type="submit" look="onDark" className="focus-visible:outline-accent">
            {t.teachers.submit}
          </Button>
        </div>
      </Form>
    </>
  );
}

async function Results({ lang, t, kind, searchParams, load }: Props) {
  const { q, subject, after } = await readSearch(searchParams);
  const found = await Promise.all([getSubjects(), load({ q, ...(subject && { subject }), ...(after && { cursor: after }) })]).catch((error: unknown) => {
    // Next.js prepares pages ahead and stops at the first request: that is not a failure.
    unstable_rethrow(error);
    if (error instanceof Error && error.name === "AbortError") throw error;
    console.error(error);
    return null;
  });
  if (!found) return <Notice kind="error">{t.errors.unknown}</Notice>;
  const [subjects, { items, nextCursor }] = found;
  return (
    <>
      <nav aria-label={t.common.subjects}>
        {/* One row to swipe on phones, so the results stay in view. */}
        <ul className="flex gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 max-md:py-1 md:flex-wrap">
          {[{ id: "", name: { ar: t.teachers.allSubjects, en: t.teachers.allSubjects } }, ...subjects].map(({ id, name }) => (
            <li key={id}>
              <Link
                href={address(lang, kind, { q, subject: id })}
                aria-current={id === subject ? "true" : undefined}
                className="flex min-h-12 items-center gap-2 rounded-md bg-surface px-4 text-label whitespace-nowrap transition-colors hover:bg-surface-soft aria-[current]:bg-primary aria-[current]:font-bold aria-[current]:text-on-primary"
              >
                {id && <Icon name={subjectIcon(id)} size={20} />}
                {name[lang]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {items.length === 0 ? (
        <p role="status" className="mt-8">
          {q || subject || after ? t[kind].none : t[kind].empty}
        </p>
      ) : (
        <ul className="mt-6 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">{items}</ul>
      )}
      <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
        {nextCursor && <ButtonLink href={address(lang, kind, { q, subject, after: nextCursor })}>{t[kind].more}</ButtonLink>}
        {after && (
          <ButtonLink look="quiet" href={address(lang, kind, { q, subject })}>
            {t.teachers.first}
          </ButtonLink>
        )}
      </div>
    </>
  );
}
