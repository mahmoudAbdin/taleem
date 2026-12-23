"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Card, Notice, Panel, Problem, SkeletonRows } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { isSignedOut } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** What a teacher's screen shows while it loads, for people who are not teachers, and after a failure. */
export function TeacherOnly({ lang, t, title, result, retry }: PageTexts & { title: string; result: { state: "loading" } | { state: "error"; error: unknown }; retry: () => void }) {
  const router = useRouter();
  const signedOut = result.state === "error" && isSignedOut(result.error);
  useEffect(() => {
    if (signedOut) router.replace(`/${lang}/sign-in`);
  }, [signedOut, router, lang]);
  if (result.state === "loading" || signedOut)
    return (
      <Panel title={title}>
        <Card>
          <SkeletonRows rows={4} label={t.common.loading} />
        </Card>
      </Panel>
    );
  const status = result.error instanceof ApiError ? result.error.status : 0;
  return (
    <Panel title={title}>
      {status === 403 ? (
        <Notice>{t.teacherPage.onlyTeachers}</Notice>
      ) : status === 404 ? (
        <Notice kind="error">{t.notFound.title}</Notice>
      ) : (
        <div className="flex flex-col gap-3">
          <Problem error={result.error} t={t} retry={retry} />
        </div>
      )}
    </Panel>
  );
}
