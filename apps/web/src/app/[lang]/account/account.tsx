"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink, Choice, Field, Form, Notice, Panel, Problem, Section } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, errorText, type User } from "@/lib/api";
import { isSignedOut, openFresh, useLoad, useMe, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function Account({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload, set } = useMe();
  const signOut = useRequest();
  const signedOut = result.state === "error" && isSignedOut(result.error);
  useEffect(() => {
    if (signedOut) router.replace(`/${lang}/sign-in`);
  }, [signedOut, router, lang]);

  if (result.state === "loading" || signedOut) return <Panel title={t.account.title}>{t.common.loading}</Panel>;
  if (result.state === "error") {
    return (
      <Panel title={t.account.title}>
        <Problem error={result.error} t={t} retry={reload} />
      </Panel>
    );
  }
  const { user } = result.data;
  return (
    <Panel title={t.account.title}>
      <p>
        <span className="block text-title font-bold">
          <bdi>{user.name}</bdi>
        </span>
        <bdi dir="ltr" className="break-all">
          {user.email}
        </bdi>
        <span className="block text-muted">{t.account[user.role]}</span>
      </p>
      {(!user.emailVerified || user.pendingEmail) && (
        <>
          <Notice>
            {user.pendingEmail ? (
              <>
                {t.account.pending} <bdi dir="ltr" className="break-all">{user.pendingEmail}</bdi>
              </>
            ) : (
              t.account.unverified
            )}
          </Notice>
          <ButtonLink href={`/${lang}/verify-email`}>{t.account.verifyNow}</ButtonLink>
        </>
      )}
      {user.role === "admin" && <ButtonLink href={`/${lang}/admin`}>{t.account.adminPages}</ButtonLink>}
      {user.role === "teacher" && (
        <>
          <ButtonLink href={`/${lang}/account/courses`}>{t.account.courses}</ButtonLink>
          <ButtonLink look="quiet" href={`/${lang}/account/teacher-page`}>
            {t.account.teacherPage}
          </ButtonLink>
        </>
      )}
      {user.role === "student" && (
        <>
          <ButtonLink href={`/${lang}/account/learning`}>{t.learning.title}</ButtonLink>
          <ButtonLink look="quiet" href={`/${lang}/teachers`}>
            {t.account.findTeacher}
          </ButtonLink>
        </>
      )}
      <Profile t={t} user={user} onSaved={(saved) => set({ user: saved })} />
      <ChangeEmail
        t={t}
        onChanged={(changed) => {
          set({ user: changed });
          router.push(`/${lang}/verify-email`);
        }}
      />
      <ChangePassword t={t} />
      <Devices lang={lang} t={t} />
      {signOut.error !== null && <Notice kind="error">{errorText(signOut.error, t.errors)}</Notice>}
      <Button
        look="quiet"
        disabled={signOut.pending}
        onClick={() =>
          signOut.run(async () => {
            await api("POST", "/auth/sign-out");
            openFresh(`/${lang}`);
          })
        }
      >
        {t.account.signOut}
      </Button>
    </Panel>
  );
}

function Profile({ t, user, onSaved }: { t: Dictionary; user: User; onSaved: (user: User) => void }) {
  const { pending, error, run } = useRequest();
  const [saved, setSaved] = useState(false);
  return (
    <Section title={t.account.profile}>
      <Form
        t={t}
        submit={t.common.save}
        pending={pending}
        error={error}
        onSubmit={({ name, locale, share }) => {
          setSaved(false);
          return run(async () => {
            const shareProfileViews = user.role === "student" ? share === "on" : undefined;
            onSaved((await api<{ user: User }>("PATCH", "/me", { name, locale, shareProfileViews })).user);
            setSaved(true);
          });
        }}
      >
        <Field t={t} name="name" label={t.fields.name} defaultValue={user.name} autoComplete="name" minLength={2} maxLength={80} />
        <Choice
          legend={t.account.language}
          name="locale"
          value={user.locale}
          options={[
            ["ar", "العربية"],
            ["en", "English"],
          ]}
        />
        {user.role === "student" && (
          <div>
            <label className="flex min-h-12 items-center gap-3 text-label">
              <input type="checkbox" name="share" defaultChecked={user.shareProfileViews} className="size-5 shrink-0 accent-primary" />
              {t.account.shareViews}
            </label>
            <p className="text-small text-muted">{t.account.shareViewsHint}</p>
          </div>
        )}
        {saved && <Notice>{t.common.saved}</Notice>}
      </Form>
    </Section>
  );
}

function ChangeEmail({ t, onChanged }: { t: Dictionary; onChanged: (user: User) => void }) {
  const { pending, error, run } = useRequest();
  return (
    <Collapsed title={t.account.changeEmail}>
      <Form
        t={t}
        submit={t.account.changeEmail}
        pending={pending}
        error={error}
        onSubmit={(values) => run(async () => onChanged((await api<{ user: User }>("PUT", "/me/email", values)).user))}
      >
        <Field t={t} name="email" type="email" label={t.account.newEmail} autoComplete="email" />
        <Field t={t} name="password" type="password" label={t.fields.currentPassword} autoComplete="current-password" />
      </Form>
    </Collapsed>
  );
}

function ChangePassword({ t }: { t: Dictionary }) {
  const { pending, error, run } = useRequest();
  const [done, setDone] = useState(false);
  return (
    <Collapsed title={t.account.changePassword}>
      {done && <Notice>{t.account.passwordChanged}</Notice>}
      <Form
        t={t}
        submit={t.account.changePassword}
        pending={pending}
        error={error}
        onSubmit={(values, form) => {
          setDone(false);
          return run(async () => {
            await api("PUT", "/me/password", values);
            form.reset();
            setDone(true);
          });
        }}
      >
        <Field t={t} name="currentPassword" type="password" label={t.fields.currentPassword} autoComplete="current-password" />
        <Field t={t} name="newPassword" type="password" label={t.fields.newPassword} hint={t.fields.passwordHint} autoComplete="new-password" />
      </Form>
    </Collapsed>
  );
}

function Collapsed({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-md bg-surface">
      <summary className="min-h-12 cursor-pointer px-5 py-4 text-title font-bold">{title}</summary>
      <div className="flex flex-col gap-4 px-5 pb-5">{children}</div>
    </details>
  );
}

interface Device {
  id: string;
  current: boolean;
  userAgent: string;
  lastActiveAt: string;
}

/** "Chrome, Android" from the text browsers send about themselves. */
function deviceName(userAgent: string): string {
  const browser = [
    [/Edg/, "Edge"],
    [/OPR|Opera/, "Opera"],
    [/SamsungBrowser/, "Samsung Internet"],
    [/Firefox|FxiOS/, "Firefox"],
    [/Chrome|CriOS/, "Chrome"],
    [/Safari/, "Safari"],
  ].find(([pattern]) => (pattern as RegExp).test(userAgent))?.[1];
  const system = [
    [/Android/, "Android"],
    [/iPhone|iPad/, "iOS"],
    [/Windows/, "Windows"],
    [/Mac OS/, "macOS"],
    [/Linux/, "Linux"],
  ].find(([pattern]) => (pattern as RegExp).test(userAgent))?.[1];
  return [browser, system].filter(Boolean).join(", ");
}

function Devices({ lang, t }: PageTexts) {
  const { result, reload } = useLoad<{ items: Device[] }>("/me/devices");
  const { pending, error, run } = useRequest();
  const signOut = (path: string) =>
    run(async () => {
      await api("DELETE", path);
      reload();
    });
  const format = new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <Section title={t.account.devices}>
      {result.state === "loading" && <p>{t.common.loading}</p>}
      {result.state === "error" && <Problem error={result.error} t={t} retry={reload} />}
      {result.state === "ready" && (
        <>
          <ul className="flex flex-col divide-y divide-surface-soft">
            {result.data.items.map((device) => (
              <li key={device.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <bdi className="block text-label font-bold">{deviceName(device.userAgent) || t.account.unknownDevice}</bdi>
                  <span className="text-small text-muted">
                    {device.current ? t.account.thisDevice : `${t.account.lastUsed}: ${format.format(new Date(device.lastActiveAt))}`}
                  </span>
                </div>
                {!device.current && (
                  <Button look="quiet" disabled={pending} onClick={() => signOut(`/me/devices/${device.id}`)}>
                    {t.account.signOutDevice}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
          {result.data.items.length > 1 && (
            <Button look="quiet" disabled={pending} onClick={() => signOut("/me/devices")}>
              {t.account.signOutOthers}
            </Button>
          )}
        </>
      )}
    </Section>
  );
}
