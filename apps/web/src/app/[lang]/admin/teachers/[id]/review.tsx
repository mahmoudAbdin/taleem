"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Player } from "@/components/player";
import { TeacherPhoto } from "@/components/teacher";
import { Badge, type BadgeTone, Button, Card, Form, Modal, ModalFoot, Notice, PageHead, Problem, Skeleton, SkeletonRows, TextArea, toast } from "@/components/ui";
import { api, ApiError, errorText, type MyCourseCard, type Review } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { teacherTone } from "../teachers";

const courseTone: Record<MyCourseCard["status"], BadgeTone> = { draft: "neutral", published: "success", unpublished: "neutral", removed: "danger" };

/** One teacher page: the ID document, the sample lesson, and the decision. */
export function TeacherReview({ lang, t, id }: PageTexts & { id: string }) {
  const router = useRouter();
  const path = `/admin/teachers/${id}`;
  const { result, reload, set } = useLoad<Review>(path);
  const [asking, setAsking] = useState<"approve" | "reject" | null>(null);
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);

  const a = t.adminTeachers;
  const trail: [string, string][] = [[`/${lang}/admin/teachers`, a.heading]];
  if (result.state === "loading" || refused || result.state === "error") {
    return (
      <div className="flex flex-col gap-6">
        <PageHead trail={trail} title={result.state === "error" && !refused ? a.heading : <Skeleton className="h-9 w-56" />} />
        {result.state === "error" && !refused ? (
          <Problem error={result.error} t={t} retry={reload} />
        ) : (
          <Card>
            <SkeletonRows rows={3} label={t.common.loading} />
          </Card>
        )}
      </div>
    );
  }
  const teacher = result.data;
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  const done = (review: Review, message: string) => {
    set(review);
    setAsking(null);
    toast(message);
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHead
        trail={trail}
        title={<bdi>{teacher.name}</bdi>}
        badge={<Badge tone={teacherTone[teacher.status]}>{a.status[teacher.status]}</Badge>}
        text={
          teacher.reviewedAt
            ? a.decided.replace("{date}", date(teacher.reviewedAt))
            : teacher.submittedAt
              ? a.sentOn.replace("{date}", date(teacher.submittedAt))
              : undefined
        }
      >
        {teacher.status === "pending" && (
          <>
            <Button look="secondary" icon="close" onClick={() => setAsking("reject")}>
              {a.rejectShort}
            </Button>
            <Button icon="check" onClick={() => setAsking("approve")}>
              {a.approveShort}
            </Button>
          </>
        )}
      </PageHead>
      {teacher.rejectionReason && (
        <Notice kind="error">
          {t.teacherPage.reason}{" "}
          <bdi dir="auto" className="break-words">
            {teacher.rejectionReason}
          </bdi>
        </Notice>
      )}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title={a.page}>
            <div className="flex items-center gap-4">
              <TeacherPhoto teacher={teacher} size={72} />
              <dl className="min-w-0 text-small">
                <dt className="text-muted">{a.email}</dt>
                <dd dir="ltr" className="font-bold break-all">
                  <bdi>{teacher.email}</bdi>
                </dd>
              </dl>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-y border-line py-3 text-small">
              <dt className="text-muted">{t.common.subjects}</dt>
              <dd className="font-bold">{teacher.subjects.map(({ name }) => name[lang]).join("، ") || "—"}</dd>
              <dt className="text-muted">{a.years}</dt>
              <dd className="font-bold">{teacher.yearsExperience ?? "—"}</dd>
              <dt className="text-muted">{a.school}</dt>
              <dd className="font-bold break-words">{teacher.school || "—"}</dd>
            </dl>
            <p dir="auto" className="max-w-[65ch] break-words whitespace-pre-line">
              {teacher.bio}
            </p>
          </Card>
          <Card title={a.sample}>
            {teacher.sampleLesson ? (
              <>
                <p className="font-bold break-words">
                  <bdi>{teacher.sampleLesson.title}</bdi> ·{" "}
                  <span className="font-normal text-muted">
                    <bdi>{teacher.sampleLesson.courseTitle}</bdi>
                  </span>
                </p>
                <Player t={t} lesson={teacher.sampleLesson} teacher={teacher.name} />
              </>
            ) : (
              <p className="text-muted">{a.noSample}</p>
            )}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <IdDocument t={t} lang={lang} teacher={teacher} />
          <Card title={a.courses}>
            {teacher.courses.length === 0 ? (
              <p className="text-muted">{a.noCourses}</p>
            ) : (
              <ul className="-mx-4 -mb-4 flex flex-col divide-y divide-line border-t border-line sm:-mx-5 sm:-mb-5">
                {teacher.courses.map((course) => (
                  <li key={course.id}>
                    <Link href={`/${lang}/admin/courses/${course.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-background sm:px-5">
                      <bdi className="min-w-0 flex-1 font-bold break-words">{course.title}</bdi>
                      <Badge tone={courseTone[course.status]}>{t.myCourses.status[course.status]}</Badge>
                      <Icon name="forward" size={20} className="text-muted rtl:-scale-x-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
      <Modal open={asking === "approve"} onClose={() => setAsking(null)} title={a.approveTitle} closeLabel={t.common.close} size="sm">
        <Approve t={t} lang={lang} teacher={teacher} path={path} onCancel={() => setAsking(null)} onDone={(review) => done(review, a.approved)} />
      </Modal>
      <Modal open={asking === "reject"} onClose={() => setAsking(null)} title={a.rejectTitle} closeLabel={t.common.close}>
        <Reject t={t} lang={lang} path={path} onDone={(review) => done(review, a.rejected)} />
      </Modal>
    </div>
  );
}

/** Each opening is recorded by the API. The link ends after 5 minutes, so it is never kept here. */
function IdDocument({ t, teacher }: PageTexts & { teacher: Review }) {
  const { pending, error, run } = useRequest();
  const [link, setLink] = useState<string | null>(null);
  const a = t.adminTeachers;
  return (
    <Card title={a.idDocument}>
      {/* A draft was never sent: the API does not open its document. */}
      {teacher.idDocument && teacher.status !== "draft" ? (
        <>
          <p className="text-small text-muted">{a.idDocumentHint}</p>
          <Button
            look="secondary"
            icon="shown"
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
        <p className="text-muted">{a.noIdDocument}</p>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </Card>
  );
}

function Approve({ t, teacher, path, onCancel, onDone }: PageTexts & { teacher: Review; path: string; onCancel: () => void; onDone: (review: Review) => void }) {
  const { pending, error, run } = useRequest();
  const a = t.adminTeachers;
  return (
    <>
      <p>{a.confirmApprove.replace("{name}", teacher.name)}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <ModalFoot>
        <Button look="secondary" onClick={onCancel}>
          {t.common.cancel}
        </Button>
        <Button disabled={pending} onClick={() => run(async () => onDone(await api<Review>("POST", `${path}/approve`)))}>
          {pending ? t.common.loading : a.approve}
        </Button>
      </ModalFoot>
    </>
  );
}

function Reject({ t, path, onDone }: PageTexts & { path: string; onDone: (review: Review) => void }) {
  const { pending, error, run } = useRequest();
  const a = t.adminTeachers;
  return (
    <Form t={t} submit={a.reject} pending={pending} error={error} onSubmit={({ reason }) => run(async () => onDone(await api<Review>("POST", `${path}/reject`, { reason })))}>
      <TextArea name="reason" label={a.reason} hint={a.reasonHint} required maxLength={500} />
    </Form>
  );
}
