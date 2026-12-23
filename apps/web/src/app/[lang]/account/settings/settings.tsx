"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Card, Field, Form, Modal, Notice, PageHead, Problem, SettingRow, Skeleton, SkeletonRows, toast } from "@/components/ui";
import { api, errorText, type User } from "@/lib/api";
import { isSignedOut, openFresh, useLoad, useMe, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** Settings for every role (DESIGN.md §6 Teacher, Settings): profile, sign-in and security, then log out. */
export function Settings({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload, set } = useMe();
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={t.nav.settings} />
      {(result.state === "loading" || (result.state === "error" && isSignedOut(result.error))) && (
        <div role="status" aria-label={t.common.loading} className="flex flex-col gap-6">
          <Skeleton className="h-56 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      )}
      {result.state === "error" && !isSignedOut(result.error) && <Problem error={result.error} t={t} retry={reload} />}
      {result.state === "ready" && (
        <>
          <Profile lang={lang} t={t} user={result.data.user} onSaved={(user) => set({ user })} />
          <Security
            lang={lang}
            t={t}
            user={result.data.user}
            onEmailChanged={(user) => {
              set({ user });
              router.push(`/${lang}/verify-email`);
            }}
          />
          <LogOut lang={lang} t={t} />
        </>
      )}
    </div>
  );
}

/** Emails follow the language the person uses Taleem in: saving here sets it to this page's language. */
function Profile({ lang, t, user, onSaved }: PageTexts & { user: User; onSaved: (user: User) => void }) {
  const { pending, error, run } = useRequest();
  return (
    <Card title={t.account.profile}>
      <Form
        t={t}
        submit={t.common.save}
        pending={pending}
        error={error}
        onSubmit={({ name, share }) =>
          run(async () => {
            const shareProfileViews = user.role === "student" ? share === "on" : undefined;
            onSaved((await api<{ user: User }>("PATCH", "/me", { name, locale: lang, shareProfileViews })).user);
            toast(t.common.saved);
          })
        }
      >
        <Field t={t} name="name" label={t.fields.name} defaultValue={user.name} autoComplete="name" minLength={2} maxLength={80} />
        {user.role === "student" && (
          <div>
            <label className="flex min-h-12 items-center gap-3 text-label">
              <input type="checkbox" name="share" defaultChecked={user.shareProfileViews} className="size-5 shrink-0 accent-primary" />
              {t.account.shareViews}
            </label>
            <p className="text-small text-muted">{t.account.shareViewsHint}</p>
          </div>
        )}
      </Form>
    </Card>
  );
}

/** Email, password and devices, each a setting row whose button opens a modal. */
function Security({ lang, t, user, onEmailChanged }: PageTexts & { user: User; onEmailChanged: (user: User) => void }) {
  const [open, setOpen] = useState<"email" | "password" | "devices" | null>(null);
  const email = useRequest();
  const password = useRequest();
  const close = () => setOpen(null);
  return (
    <Card title={t.account.security}>
      {user.pendingEmail && (
        <Notice>
          {t.account.pending}{" "}
          <bdi dir="ltr" className="break-all">
            {user.pendingEmail}
          </bdi>
        </Notice>
      )}
      <div className="flex flex-col divide-y divide-line">
        <SettingRow
          label={t.fields.email}
          value={
            <bdi dir="ltr" className="break-all">
              {user.email}
            </bdi>
          }
          action={
            <Button look="ghost" size="sm" onClick={() => setOpen("email")} aria-label={t.account.changeEmail}>
              {t.account.change}
            </Button>
          }
        />
        <SettingRow
          label={t.account.password}
          value={<span aria-hidden="true">••••••••••</span>}
          action={
            <Button look="ghost" size="sm" onClick={() => setOpen("password")} aria-label={t.account.changePassword}>
              {t.account.change}
            </Button>
          }
        />
        <SettingRow
          label={t.account.devices}
          value={t.account.devicesText}
          action={
            <Button look="ghost" size="sm" onClick={() => setOpen("devices")} aria-label={t.account.devices}>
              {t.account.manage}
            </Button>
          }
        />
      </div>
      <Modal open={open === "devices"} onClose={close} title={t.account.devices} closeLabel={t.common.close}>
        <Devices lang={lang} t={t} />
      </Modal>
      <Modal open={open === "email"} onClose={close} title={t.account.changeEmail} closeLabel={t.common.close}>
        <Form
          t={t}
          submit={t.account.changeEmail}
          pending={email.pending}
          error={email.error}
          onSubmit={(values) =>
            email.run(async () => {
              const changed = (await api<{ user: User }>("PUT", "/me/email", values)).user;
              close();
              onEmailChanged(changed);
            })
          }
        >
          <Field t={t} name="email" type="email" label={t.account.newEmail} autoComplete="email" />
          <Field t={t} name="password" type="password" label={t.fields.currentPassword} autoComplete="current-password" />
        </Form>
      </Modal>
      <Modal open={open === "password"} onClose={close} title={t.account.changePassword} closeLabel={t.common.close}>
        <Form
          t={t}
          submit={t.account.changePassword}
          pending={password.pending}
          error={password.error}
          onSubmit={(values) =>
            password.run(async () => {
              await api("PUT", "/me/password", values);
              close();
              toast(t.account.passwordChanged);
            })
          }
        >
          <Field t={t} name="currentPassword" type="password" label={t.fields.currentPassword} autoComplete="current-password" />
          <Field t={t} name="newPassword" type="password" label={t.fields.newPassword} hint={t.fields.passwordHint} autoComplete="new-password" />
        </Form>
      </Modal>
    </Card>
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

/** The devices list inside its modal: each other device can be signed out. */
function Devices({ lang, t }: PageTexts) {
  const { result, reload } = useLoad<{ items: Device[] }>("/me/devices");
  const { pending, error, run } = useRequest();
  const signOut = (path: string, done: string) =>
    run(async () => {
      await api("DELETE", path);
      reload();
      toast(done);
    });
  const format = new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  if (result.state === "loading") return <SkeletonRows rows={2} label={t.common.loading} />;
  if (result.state === "error") return <Problem error={result.error} t={t} retry={reload} />;
  const { items } = result.data;
  return (
    <>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((device) => (
          <li key={device.id} className="flex min-h-16 items-center justify-between gap-3 py-3 first:pt-0">
            <div className="min-w-0">
              <bdi className="block text-label font-bold">{deviceName(device.userAgent) || t.account.unknownDevice}</bdi>
              <span className="text-small text-muted">
                {device.current ? t.account.thisDevice : `${t.account.lastUsed}: ${format.format(new Date(device.lastActiveAt))}`}
              </span>
            </div>
            {!device.current && (
              <Button look="secondary" size="sm" disabled={pending} onClick={() => signOut(`/me/devices/${device.id}`, t.account.deviceSignedOut)}>
                {t.account.signOutDevice}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {items.length > 1 && (
        <Button look="secondary" disabled={pending} onClick={() => signOut("/me/devices", t.account.devicesSignedOut)}>
          {t.account.signOutOthers}
        </Button>
      )}
    </>
  );
}

/** On phones the side navigation (with its own log out) is hidden, so the way out is here too. */
function LogOut({ lang, t }: PageTexts) {
  const { pending, error, run } = useRequest();
  return (
    <div className="flex flex-col gap-3">
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button
        look="secondary"
        icon="signOut"
        className="self-start max-sm:w-full"
        disabled={pending}
        aria-describedby="log-out-text"
        onClick={() =>
          run(async () => {
            await api("POST", "/auth/sign-out");
            openFresh(`/${lang}`);
          })
        }
      >
        {t.nav.signOut}
      </Button>
      <p id="log-out-text" className="sr-only">
        {t.account.logOutText}
      </p>
    </div>
  );
}
