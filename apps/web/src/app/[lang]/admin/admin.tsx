"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { renderSVG } from "uqr";
import { Button, ButtonLink, Choice, CodeField, Field, Form, Notice, Panel, Problem, Section } from "@/components/ui";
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
  return (
    <Panel title={t.admin.title}>
      {result.state === "error" && !away ? (
        <Problem error={result.error} t={t} retry={reload} />
      ) : result.state === "ready" && !away ? (
        <AdminHome lang={lang} t={t} />
      ) : (
        <p>{t.common.loading}</p>
      )}
    </Panel>
  );
}

interface Invitation {
  email: string;
  expiresAt: string;
}

function AdminHome({ lang, t }: PageTexts) {
  const { result, reload } = useLoad<{ items: Invitation[] }>("/admin/invitations");
  const { pending, error, run } = useRequest();
  const [sent, setSent] = useState(false);
  if (result.state === "loading") return <p>{t.common.loading}</p>;
  if (result.state === "error") {
    // Signed in as an admin, but without the second step yet.
    if (result.error instanceof ApiError && result.error.code === "mfa_required") return <Setup t={t} onDone={reload} />;
    return <Problem error={result.error} t={t} retry={reload} />;
  }
  const format = new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <>
      <ButtonLink href={`/${lang}/admin/teachers`}>{t.adminTeachers.title}</ButtonLink>
      <ButtonLink look="quiet" href={`/${lang}/admin/subjects`}>
        {t.adminSubjects.title}
      </ButtonLink>
      <Section title={t.admin.inviteTitle}>
        {sent && <Notice>{t.admin.invited}</Notice>}
        <Form
          t={t}
          submit={t.admin.inviteSubmit}
          pending={pending}
          error={error}
          onSubmit={(values, form) => {
            setSent(false);
            return run(async () => {
              await api("POST", "/admin/invitations", values);
              form.reset();
              setSent(true);
              reload();
            });
          }}
        >
          <Field t={t} name="email" type="email" label={t.fields.email} autoComplete="off" />
          <Choice
            legend={t.account.language}
            name="locale"
            value={lang}
            options={[
              ["ar", "العربية"],
              ["en", "English"],
            ]}
          />
        </Form>
      </Section>
      <Plays t={t} />
      <Section title={t.admin.waiting}>
        {result.data.items.length === 0 ? (
          <p>{t.admin.none}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {result.data.items.map((invitation) => (
              <li key={invitation.email}>
                <bdi dir="ltr" className="block font-bold break-all">
                  {invitation.email}
                </bdi>
                <span className="text-small text-muted">
                  {t.admin.until}: {format.format(new Date(invitation.expiresAt))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

/** OKR-5: how many lesson plays start without error. */
function Plays({ t }: { t: Dictionary }) {
  const { result, reload } = useLoad<{ plays: number; fast: number; slow: number }>("/admin/play-reports");
  const percent = (part: number, all: number) => String(Math.round((part / all) * 1000) / 10);
  return (
    <Section title={t.admin.playsTitle}>
      {result.state === "loading" ? (
        <p>{t.common.loading}</p>
      ) : result.state === "error" ? (
        <Problem error={result.error} t={t} retry={reload} />
      ) : result.data.plays === 0 ? (
        <p>{t.admin.playsNone}</p>
      ) : (
        <p>
          {t.admin.plays
            .replace("{ok}", percent(result.data.fast + result.data.slow, result.data.plays))
            .replace("{n}", String(result.data.plays))
            .replace("{fast}", percent(result.data.fast, result.data.plays))}
        </p>
      )}
    </Section>
  );
}

function Setup({ t, onDone }: { t: Dictionary; onDone: () => void }) {
  const { pending, error, run } = useRequest();
  const [app, setApp] = useState<{ secret: string; uri: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  if (recoveryCodes) {
    return (
      <Section title={t.admin.recoveryTitle}>
        <p>{t.admin.recoveryText}</p>
        <ul dir="ltr" className="grid grid-cols-2 gap-2 text-center text-label font-bold">
          {recoveryCodes.map((code) => (
            <li key={code} className="rounded-sm bg-surface-soft p-2">
              {code}
            </li>
          ))}
        </ul>
        <Button onClick={onDone}>{t.admin.recoverySaved}</Button>
      </Section>
    );
  }
  return (
    <Section title={t.admin.setupTitle}>
      <p>{t.admin.setupText}</p>
      {app ? (
        <>
          {/* The picture is made here, in the browser: the secret goes to no other service. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt=""
            width={220}
            height={220}
            className="self-center"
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
          <Button disabled={pending} onClick={() => run(async () => setApp(await api("POST", "/auth/second-step/setup")))}>
            {t.admin.setupStart}
          </Button>
        </>
      )}
    </Section>
  );
}
