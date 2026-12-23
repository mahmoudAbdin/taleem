"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Notice, Panel, Problem, TextLink } from "@/components/ui";
import { api, ApiError, errorText, type ReviewCard } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

type Found = { items: ReviewCard[]; nextCursor: string | null };
const LISTS = ["pending", "approved", "rejected"] as const;
type List = (typeof LISTS)[number];

/** Teachers who sent their page, oldest first (CAP-8). */
export function AdminTeachers({ lang, t }: PageTexts) {
  // Approved and rejected pages too: their courses are where admins remove and restore content.
  const [list, setList] = useState<List>("pending");
  // A new list starts from scratch: nothing of the one before, not even a "more" still loading.
  return <TeacherList key={list} lang={lang} t={t} list={list} onList={setList} />;
}

function TeacherList({ lang, t, list, onList }: PageTexts & { list: List; onList: (list: List) => void }) {
  const router = useRouter();
  const PATH = `/admin/teachers?status=${list}&limit=20`;
  const { result, reload } = useLoad<Found>(PATH);
  const [more, setMore] = useState<Found | null>(null);
  const { pending, error, run } = useRequest();
  // The admin page shows the right step: sign in, second step, or away.
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);

  const a = t.adminTeachers;
  const lists = (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={a.show}>
      <span className="text-label">{a.show}</span>
      {LISTS.map((one) => (
        <Button
          key={one}
          look={one === list ? "primary" : "quiet"}
          aria-pressed={one === list}
          onClick={() => onList(one)}
        >
          {a.lists[one]}
        </Button>
      ))}
    </div>
  );
  if (result.state === "loading" || refused)
    return (
      <Panel title={a.title}>
        {lists}
        {t.common.loading}
      </Panel>
    );
  if (result.state === "error") {
    return (
      <Panel title={a.title}>
        {lists}
        <Problem error={result.error} t={t} retry={reload} />
      </Panel>
    );
  }
  const items = [...result.data.items, ...(more?.items ?? [])];
  const cursor = more ? more.nextCursor : result.data.nextCursor;
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  return (
    <Panel title={a.title}>
      <p>{a.text}</p>
      {lists}
      {items.length === 0 ? (
        <p>{list === "pending" ? a.none : a.emptyList}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((teacher) => (
            <li key={teacher.id} className="flex flex-wrap items-center gap-3 rounded-md bg-surface p-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold break-words">{teacher.name}</p>
                <p className="text-small break-words text-muted">
                  {teacher.subjects.map(({ name }) => name[lang]).join("، ")}
                  {teacher.submittedAt && <span className="block">{a.sentOn.replace("{date}", date(teacher.submittedAt))}</span>}
                </p>
              </div>
              <ButtonLink look="quiet" href={`/${lang}/admin/teachers/${teacher.id}`}>
                {a.open}
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {cursor && (
        <Button
          look="quiet"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const page = await api<Found>("GET", `${PATH}&cursor=${encodeURIComponent(cursor)}`);
              setMore({ items: [...(more?.items ?? []), ...page.items], nextCursor: page.nextCursor });
            })
          }
        >
          {pending ? t.common.loading : a.more}
        </Button>
      )}
      <TextLink href={`/${lang}/admin`}>{t.admin.title}</TextLink>
    </Panel>
  );
}
