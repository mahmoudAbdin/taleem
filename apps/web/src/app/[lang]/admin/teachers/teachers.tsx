"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Notice, Panel, Problem, TextLink } from "@/components/ui";
import { api, ApiError, errorText, type ReviewCard } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

type Found = { items: ReviewCard[]; nextCursor: string | null };
const PATH = "/admin/teachers?status=pending&limit=20";

/** Teachers who sent their page, oldest first (CAP-8). */
export function AdminTeachers({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload } = useLoad<Found>(PATH);
  const [more, setMore] = useState<Found | null>(null);
  const { pending, error, run } = useRequest();
  // The admin page shows the right step: sign in, second step, or away.
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);

  const a = t.adminTeachers;
  if (result.state === "loading" || refused) return <Panel title={a.title}>{t.common.loading}</Panel>;
  if (result.state === "error") {
    return (
      <Panel title={a.title}>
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
      {items.length === 0 ? (
        <p>{a.none}</p>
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
