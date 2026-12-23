"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Player } from "@/components/player";
import { TeacherPhoto } from "@/components/teacher";
import { Button, Form, Notice, Panel, Problem, Section, TextArea, TextLink } from "@/components/ui";
import { api, ApiError, errorText, type Review } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** One teacher page: the ID document, the sample lesson, and the decision. */
export function TeacherReview({ lang, t, id }: PageTexts & { id: string }) {
  const router = useRouter();
  const path = `/admin/teachers/${id}`;
  const { result, reload, set } = useLoad<Review>(path);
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
  const teacher = result.data;
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  return (
    <Panel title={teacher.name}>
      <Notice kind={teacher.status === "rejected" ? "error" : "info"}>
        {a.status[teacher.status]}
        {teacher.reviewedAt && <span className="block">{a.decided.replace("{date}", date(teacher.reviewedAt))}</span>}
        {teacher.rejectionReason && (
          <span className="block">
            {t.teacherPage.reason} <bdi>{teacher.rejectionReason}</bdi>
          </span>
        )}
      </Notice>
      <Section title={a.page}>
        <div className="flex items-center gap-4">
          <TeacherPhoto teacher={teacher} size={72} />
          <dl className="min-w-0 text-small">
            <dt className="font-bold">{a.email}</dt>
            <dd dir="ltr" className="break-all">
              <bdi>{teacher.email}</bdi>
            </dd>
            {teacher.submittedAt && <dd className="text-muted">{a.sentOn.replace("{date}", date(teacher.submittedAt))}</dd>}
          </dl>
        </div>
        <p dir="auto" className="whitespace-pre-line break-words">{teacher.bio}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-small">
          <dt className="font-bold">{t.common.subjects}</dt>
          <dd>{teacher.subjects.map(({ name }) => name[lang]).join("، ")}</dd>
          <dt className="font-bold">{a.years}</dt>
          <dd>{teacher.yearsExperience ?? "—"}</dd>
          <dt className="font-bold">{a.school}</dt>
          <dd className="break-words">{teacher.school || "—"}</dd>
        </dl>
      </Section>
      <IdDocument t={t} lang={lang} teacher={teacher} />
      <Section title={a.sample}>
        {teacher.sampleLesson ? (
          <>
            <p className="font-bold break-words">
              {teacher.sampleLesson.title} · <span className="font-normal">{teacher.sampleLesson.courseTitle}</span>
            </p>
            <Player t={t} lesson={teacher.sampleLesson} teacher={teacher.name} />
          </>
        ) : (
          <p>{a.noSample}</p>
        )}
      </Section>
      <Section title={a.courses}>
        {teacher.courses.length === 0 ? (
          <p>{a.noCourses}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {teacher.courses.map((course) => (
              <li key={course.id}>
                <TextLink href={`/${lang}/admin/courses/${course.id}`}>
                  <bdi>{course.title}</bdi>
                </TextLink>
                <span className="text-small text-muted"> · {t.myCourses.status[course.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      {teacher.status === "pending" && <Decision t={t} lang={lang} teacher={teacher} path={path} onDone={set} />}
      <TextLink href={`/${lang}/admin/teachers`}>{a.back}</TextLink>
    </Panel>
  );
}

/** Each opening is recorded by the API. The link ends after 5 minutes, so it is never kept here. */
function IdDocument({ t, teacher }: PageTexts & { teacher: Review }) {
  const { pending, error, run } = useRequest();
  const [link, setLink] = useState<string | null>(null);
  const a = t.adminTeachers;
  return (
    <Section title={a.idDocument}>
      {/* A draft was never sent: the API does not open its document. */}
      {teacher.idDocument && teacher.status !== "draft" ? (
        <>
          <p className="text-small text-muted">{a.idDocumentHint}</p>
          <Button
            look="quiet"
            className="self-start"
            disabled={pending}
            onClick={() => {
              // Opened at once, so the browser doesn't block it as a pop-up; filled in when the link arrives.
              const opened = window.open("", "_blank");
              if (opened) opened.opener = null;
              void run(async () => {
                setLink(null);
                try {
                  const { url } = await api<{ url: string }>("POST", `/admin/teachers/${teacher.id}/id-document-link`);
                  if (opened) opened.location.href = url;
                  setLink(url);
                } catch (problem) {
                  opened?.close();
                  throw problem;
                }
              });
            }}
          >
            {pending ? t.common.loading : a.openIdDocument}
          </Button>
          {link && (
            <p className="text-small">
              {a.idOpened}{" "}
              <a href={link} target="_blank" rel="noreferrer noopener" className="font-bold text-primary underline underline-offset-4">
                {a.idLink}
              </a>
            </p>
          )}
        </>
      ) : (
        <p>{a.noIdDocument}</p>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </Section>
  );
}

function Decision({ t, teacher, path, onDone }: PageTexts & { teacher: Review; path: string; onDone: (review: Review) => void }) {
  const approving = useRequest();
  const rejecting = useRequest();
  const a = t.adminTeachers;
  const done = (review: Review) => {
    onDone(review);
    window.scrollTo({ top: 0 }); // to the new status
  };
  return (
    <Section title={a.decision}>
      {approving.error !== null && <Notice kind="error">{errorText(approving.error, t.errors)}</Notice>}
      <Button
        disabled={approving.pending || rejecting.pending}
        onClick={() => {
          if (window.confirm(a.confirmApprove.replace("{name}", teacher.name))) void approving.run(async () => done(await api<Review>("POST", `${path}/approve`)));
        }}
      >
        {approving.pending ? t.common.loading : a.approve}
      </Button>
      <Form
        t={t}
        submit={a.reject}
        pending={rejecting.pending}
        error={rejecting.error}
        onSubmit={({ reason }) => rejecting.run(async () => done(await api<Review>("POST", `${path}/reject`, { reason })))}
      >
        <TextArea name="reason" label={a.reason} hint={a.reasonHint} required maxLength={500} />
      </Form>
    </Section>
  );
}
