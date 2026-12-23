import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { Icon, subjectIcon } from "@/components/icons";
import { TeacherPhoto, yearsText } from "@/components/teacher";
import { Button, ButtonLink, Notice } from "@/components/ui";
import { getTexts } from "@/i18n";
import type { TeacherCard } from "@/lib/api";
import type { PageTexts } from "@/lib/page-props";
import { getSubjects, searchTeachers } from "@/lib/public-api";

type Props = PageProps<"/[lang]/teachers">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getTexts(params);
  return { title: t.teachers.title, description: t.teachers.text };
}

/** Search for a teacher. It works by address (`?q=…&subject=…`), so a search can be shared and needs no code in the browser. */
export default async function Page({ params, searchParams }: Props) {
  const { lang, t } = await getTexts(params);
  return (
    <main className="flex-1">
      <div className="bg-primary text-on-primary">
        <div className="mx-auto max-w-[1160px] px-5 pt-6 pb-8 md:px-6 md:pt-10 md:pb-12">
          <h1 className="text-heading font-bold md:text-[44px] md:leading-[1.35]">{t.teachers.title}</h1>
          <p className="mt-1">{t.teachers.text}</p>
          <Suspense fallback={<SearchForm lang={lang} t={t} />}>
            <CurrentSearchForm lang={lang} t={t} searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <div className="mx-auto max-w-[1160px] px-5 py-6 md:px-6 md:py-10">
        <Suspense fallback={<p role="status">{t.common.loading}</p>}>
          <Results lang={lang} t={t} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

async function readSearch(searchParams: Props["searchParams"]) {
  const { q, subject, after } = await searchParams;
  return { q: first(q).slice(0, 80), subject: first(subject), after: first(after) };
}

const address = (lang: string, search: Record<string, string>) => {
  const query = new URLSearchParams(Object.entries(search).filter(([, value]) => value)).toString();
  return `/${lang}/teachers${query && `?${query}`}`;
};

async function CurrentSearchForm({ searchParams, ...texts }: PageTexts & Pick<Props, "searchParams">) {
  const { q, subject } = await readSearch(searchParams);
  return <SearchForm {...texts} q={q} subject={subject} />;
}

function SearchForm({ lang, t, q = "", subject = "" }: PageTexts & { q?: string; subject?: string }) {
  return (
    <Form action={`/${lang}/teachers`} role="search" className="mt-5 max-w-[640px]">
      <label htmlFor="q" className="text-label font-bold">
        {t.teachers.search}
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
  );
}

async function Results({ lang, t, searchParams }: PageTexts & Pick<Props, "searchParams">) {
  const { q, subject, after } = await readSearch(searchParams);
  const found = await Promise.all([
    getSubjects(),
    searchTeachers({ q, ...(subject && { subject }), ...(after && { cursor: after }) }),
  ]).catch((error: unknown) => {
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
        {/* One row to swipe on phones, so the teachers stay in view. */}
        <ul className="flex gap-2 max-md:-mx-5 max-md:overflow-x-auto max-md:px-5 max-md:py-1 md:flex-wrap">
          {[{ id: "", name: { ar: t.teachers.allSubjects, en: t.teachers.allSubjects } }, ...subjects].map(({ id, name }) => (
            <li key={id}>
              <Link
                href={address(lang, { q, subject: id })}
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
          {q || subject || after ? t.teachers.none : t.teachers.empty}
        </p>
      ) : (
        <ul className="mt-6 grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
          {items.map((teacher) => (
            <Card key={teacher.id} lang={lang} t={t} teacher={teacher} />
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
        {nextCursor && <ButtonLink href={address(lang, { q, subject, after: nextCursor })}>{t.teachers.more}</ButtonLink>}
        {after && (
          <ButtonLink look="quiet" href={address(lang, { q, subject })}>
            {t.teachers.first}
          </ButtonLink>
        )}
      </div>
    </>
  );
}

function Card({ lang, t, teacher }: PageTexts & { teacher: TeacherCard }) {
  const { id, name, subjects, school, yearsExperience } = teacher;
  return (
    <li className="relative flex gap-4 rounded-md border border-transparent bg-surface p-4 transition-colors hover:border-primary">
      <TeacherPhoto teacher={teacher} size={72} />
      <div className="min-w-0">
        <h2 className="text-title font-bold break-words">
          {/* The whole card is the link. */}
          <Link href={`/${lang}/teachers/${id}`} className="after:absolute after:inset-0 after:rounded-md">
            <bdi>{name}</bdi>
          </Link>
        </h2>
        <p className="text-label">{subjects.map((subject) => subject.name[lang]).join(lang === "ar" ? "، " : ", ")}</p>
        {yearsExperience !== null && <p className="text-small text-muted">{yearsText(yearsExperience, lang, t.teachers)}</p>}
        {school && (
          <p className="text-small break-words text-muted">
            <bdi>{school}</bdi>
          </p>
        )}
      </div>
    </li>
  );
}
