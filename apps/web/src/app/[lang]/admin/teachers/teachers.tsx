"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Badge, type BadgeTone, Button, Card, EmptyState, Filters, Notice, PageHead, Problem, SkeletonRows } from "@/components/ui";
import { api, ApiError, errorText, type ReviewCard, type TeacherStatus } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

type Found = { items: ReviewCard[]; nextCursor: string | null };
const LISTS = ["pending", "approved", "rejected"] as const;
type List = (typeof LISTS)[number];

export const teacherTone: Record<TeacherStatus, BadgeTone> = { draft: "neutral", pending: "waiting", approved: "success", rejected: "danger" };

/** Teachers who sent their page, oldest first (CAP-8). */
export function AdminTeachers({ lang, t }: PageTexts) {
  // Approved and rejected pages too: their courses are where admins remove and restore content.
  const [list, setList] = useState<List>("pending");
  const a = t.adminTeachers;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={a.heading} text={a.text} />
      <Filters label={a.show} options={LISTS.map((one) => [one, a.lists[one]])} value={list} onChange={setList} />
      {/* A new list starts from scratch: nothing of the one before, not even a "more" still loading. */}
      <TeacherList key={list} lang={lang} t={t} list={list} />
    </div>
  );
}

function TeacherList({ lang, t, list }: PageTexts & { list: List }) {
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
  if (result.state === "loading" || refused)
    return (
      <Card>
        <SkeletonRows rows={4} label={t.common.loading} />
      </Card>
    );
  if (result.state === "error") return <Problem error={result.error} t={t} retry={reload} />;

  const items = [...result.data.items, ...(more?.items ?? [])];
  const cursor = more ? more.nextCursor : result.data.nextCursor;
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  if (items.length === 0)
    return (
      <Card>
        <EmptyState icon="users" title={list === "pending" ? a.none : a.emptyList} />
      </Card>
    );
  return (
    <>
      <Card>
        <ul className="-mx-4 -my-4 flex flex-col divide-y divide-line sm:-mx-5 sm:-my-5">
          {items.map((teacher) => (
            <li key={teacher.id}>
              <Link
                href={`/${lang}/admin/teachers/${teacher.id}`}
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-background sm:px-5"
              >
                <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-sm bg-accent text-title font-bold text-ink">
                  {[...teacher.name][0]}
                </span>
                <span className="min-w-0 flex-1">
                  <bdi className="block font-bold break-words">{teacher.name}</bdi>
                  <span className="block text-small break-words text-muted">
                    {teacher.subjects.map(({ name }) => name[lang]).join("، ")}
                    {teacher.subjects.length > 0 && teacher.submittedAt && " · "}
                    {teacher.submittedAt && a.sentOn.replace("{date}", date(teacher.submittedAt))}
                  </span>
                </span>
                <span className="max-sm:hidden">
                  <Badge tone={teacherTone[teacher.status]}>{a.status[teacher.status]}</Badge>
                </span>
                <Icon name="forward" size={20} className="text-muted rtl:-scale-x-100" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {cursor && (
        <Button
          look="secondary"
          className="self-center"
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
    </>
  );
}
