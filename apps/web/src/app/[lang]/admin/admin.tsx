"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { renderSVG } from "uqr";
import { Icon, type IconName } from "@/components/icons";
import { Button, Card, Choice, CodeField, EmptyState, Field, Form, Modal, PageHead, Problem, Skeleton, SkeletonRows, toast } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError } from "@/lib/api";
import { isSignedOut, useLoad, useMe, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** The API decides who may do what; this page only shows the right step. */
export function Admin({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload } = useMe();
  const away =
    result.state === "error" && isSignedOut(result.error)
      ? "sign-in"
      : result.state === "ready" && result.data.user.role !== "admin"
        ? "account"
        : null;
  useEffect(() => {
    if (away) router.replace(`/${lang}/${away}`);
  }, [away, router, lang]);
  if (result.state === "ready" && !away) return <AdminHome lang={lang} t={t} />;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t.admin.title} />
      {result.state === "error" && !away ? <Problem error={result.error} t={t} retry={reload} /> : <Loading t={t} />}
    </div>
  );
}

function Loading({ t }: { t: Dictionary }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 rounded-lg" />
        <Skeleton className="h-28 rounded-lg" />
      </div>
      <Card>
        <SkeletonRows label={t.common.loading} />
      </Card>
    </div>
  );
}

interface Invitation {
  email: string;
  expiresAt: string;
}

function AdminHome({ lang, t }: PageTexts) {
  const { result, reload } = useLoad<{ items: Invitation[] }>("/admin/invitations");
  const [inviting, setInviting] = useState(false);
  const a = t.admin;
  if (result.state === "error" && result.error instanceof ApiError && result.error.code === "mfa_required") {
    // Signed in as an admin, but without the second step yet.
    return (
      <div className="flex flex-col gap-6">
        <PageHead title={a.title} />
        <Setup t={t} onDone={reload} />
      </div>
    );
  }
  const format = new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={a.title} text={a.homeText} />
      {result.state === "loading" ? (
        <Loading t={t} />
      ) : result.state === "error" ? (
        <Problem error={result.error} t={t} retry={reload} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <LinkCard href={`/${lang}/admin/teachers`} icon="users" title={t.adminTeachers.heading} text={a.teachersText} />
            <LinkCard href={`/${lang}/admin/subjects`} icon="book" title={t.adminSubjects.title} text={a.subjectsText} />
          </div>
          <Card
            title={a.waiting}
            actions={
              <Button icon="plus" onClick={() => setInviting(true)}>
                {a.inviteTitle}
              </Button>
            }
          >
            {result.data.items.length === 0 ? (
              <EmptyState icon="users" title={a.none} text={a.noInvitations} />
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {result.data.items.map((invitation) => (
                  <li key={invitation.email} className="flex min-h-16 items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-soft text-primary">
                      <Icon name="users" size={20} />
                    </span>
                    <span className="min-w-0">
                      <bdi dir="ltr" className="block font-bold break-all">
                        {invitation.email}
                      </bdi>
                      <span className="block text-small text-muted">
                        {a.until}: {format.format(new Date(invitation.expiresAt))}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Plays t={t} />
        </>
      )}
      <Modal open={inviting} onClose={() => setInviting(false)} title={a.inviteTitle} closeLabel={t.common.close}>
        <Invite
          lang={lang}
          t={t}
          onDone={() => {
            setInviting(false);
            toast(a.invited);
            reload();
          }}
        />
      </Modal>
    </div>
  );
}

/** A card that is a link (DESIGN.md §4 Card): the whole card opens the screen. */
function LinkCard({ href, icon, title, text }: { href: string; icon: IconName; title: string; text: string }) {
  return (
    <Link href={href} className="group flex items-center gap-4 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-primary sm:p-5">
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-md bg-surface-soft text-primary">
        <Icon name={icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-title font-bold text-primary underline-offset-4 group-hover:underline">{title}</span>
        <span className="block text-small text-muted">{text}</span>
      </span>
      <Icon name="forward" className="text-muted rtl:-scale-x-100" />
    </Link>
  );
}

function Invite({ lang, t, onDone }: PageTexts & { onDone: () => void }) {
  const { pending, error, run } = useRequest();
  return (
    <Form
      t={t}
      submit={t.admin.inviteSubmit}
      pending={pending}
      error={error}
      onSubmit={(values) =>
        run(async () => {
          await api("POST", "/admin/invitations", values);
          onDone();
        })
      }
    >
      <Field t={t} name="email" type="email" label={t.fields.email} autoComplete="off" />
      <Choice
        legend={t.admin.inviteLanguage}
        name="locale"
        value={lang}
        options={[
          ["ar", "العربية"],
          ["en", "English"],
        ]}
      />
    </Form>
  );
}

/** OKR-5: how many lesson plays start without error. */
function Plays({ t }: { t: Dictionary }) {
  const { result, reload } = useLoad<{ plays: number; fast: number; slow: number }>("/admin/play-reports");
  const percent = (part: number, all: number) => String(Math.round((part / all) * 1000) / 10);
  return (
    <Card title={t.admin.playsTitle}>
      {result.state === "loading" ? (
        <div role="status" aria-label={t.common.loading} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : result.state === "error" ? (
        <Problem error={result.error} t={t} retry={reload} />
      ) : result.data.plays === 0 ? (
        <p className="text-muted">{t.admin.playsNone}</p>
      ) : (
        <p>
          {t.admin.plays
            .replace("{ok}", percent(result.data.fast + result.data.slow, result.data.plays))
            .replace("{n}", String(result.data.plays))
            .replace("{fast}", percent(result.data.fast, result.data.plays))}
        </p>
      )}
    </Card>
  );
}

function Setup({ t, onDone }: { t: Dictionary; onDone: () => void }) {
  const { pending, error, run } = useRequest();
  const [app, setApp] = useState<{ secret: string; uri: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  if (recoveryCodes) {
    return (
      <Card title={t.admin.recoveryTitle}>
        <p>{t.admin.recoveryText}</p>
        <ul dir="ltr" className="grid max-w-[640px] grid-cols-2 gap-2 text-center text-label font-bold">
          {recoveryCodes.map((code) => (
            <li key={code} className="rounded-sm bg-surface-soft p-2">
              {code}
            </li>
          ))}
        </ul>
        <Button
          className="self-start"
          onClick={() => {
            toast(t.admin.secondStepOn);
            onDone();
          }}
        >
          {t.admin.recoverySaved}
        </Button>
      </Card>
    );
  }
  return (
    <Card title={t.admin.setupTitle}>
      <p className="max-w-[65ch]">{t.admin.setupText}</p>
      {app ? (
        <>
          {/* The picture is made here, in the browser: the secret goes to no other service. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt=""
            width={220}
            height={220}
            className="self-center rounded-md border border-line bg-surface sm:self-start"
            src={`data:image/svg+xml,${encodeURIComponent(renderSVG(app.uri))}`}
          />
          <p>
            {t.admin.manual}
            <span dir="ltr" className="block text-label font-bold break-all">
              {app.secret}
            </span>
          </p>
          <Form
            t={t}
            submit={t.common.continue}
            pending={pending}
            error={error}
            onSubmit={(values) =>
              run(async () => setRecoveryCodes((await api<{ recoveryCodes: string[] }>("POST", "/auth/second-step/confirm", values)).recoveryCodes))
            }
          >
            <CodeField t={t} />
          </Form>
        </>
      ) : (
        <>
          {error !== null && <Problem error={error} t={t} retry={onDone} />}
          <Button className="self-start" disabled={pending} onClick={() => run(async () => setApp(await api("POST", "/auth/second-step/setup")))}>
            {pending ? t.common.loading : t.admin.setupStart}
          </Button>
        </>
      )}
    </Card>
  );
}
