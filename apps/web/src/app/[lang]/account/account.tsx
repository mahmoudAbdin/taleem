"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { TeacherPhoto } from "@/components/teacher";
import { Button, ButtonLink, Field, Form, Modal, Notice, Panel, Problem, Section, pageWidth as wide } from "@/components/ui";
import { api, errorText, type MyCourseCard, type MyTeacherProfile, type TeacherStatus, type User } from "@/lib/api";
import { isSignedOut, openFresh, useLoad, useMe, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { CourseTile, NewCourseButton } from "./courses/my-courses";
import { TeacherPageParts } from "./teacher-page/editor";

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
  const settings = (
    <>
      <Profile lang={lang} t={t} user={user} onSaved={(saved) => set({ user: saved })} />
      <Security
        lang={lang}
        t={t}
        user={user}
        onEmailChanged={(changed) => {
          set({ user: changed });
          router.push(`/${lang}/verify-email`);
        }}
      />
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
    </>
  );
  if (user.role === "teacher") return <TeacherHome lang={lang} t={t} user={user} settings={settings} />;
  return <Layout lang={lang} t={t} user={user} top={<Top lang={lang} t={t} user={user} />} main={<Shortcuts lang={lang} t={t} user={user} />} settings={settings} />;
}

type UserProps = PageTexts & { user: User };

/** The whole page: the green top, then the person's work beside their settings (one column on phones). */
function Layout({ lang, t, user, top, main, settings }: UserProps & { top: React.ReactNode; main: React.ReactNode; settings: React.ReactNode }) {
  return (
    <main className="flex-1">
      {top}
      <div className={`${wide} grid items-start gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:py-10`}>
        <div className="flex min-w-0 flex-col gap-6">
          <VerifyEmail lang={lang} t={t} user={user} />
          {main}
        </div>
        <aside aria-labelledby="settings" className="flex flex-col gap-5">
          <h2 id="settings" className="text-title font-bold text-primary">
            {t.account.settings}
          </h2>
          {settings}
        </aside>
      </div>
    </main>
  );
}

/** The dark green area on top, across the whole page (as on the search and teacher pages). */
function Top({ t, user, photo, badge, children }: UserProps & { photo?: React.ReactNode; badge?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="bg-primary text-on-primary">
      <div className={`${wide} flex flex-col gap-6 py-8 lg:flex-row lg:items-center lg:justify-between lg:py-12`}>
        <div className="flex min-w-0 items-center gap-5">
          {photo}
          <div className="min-w-0">
            <p className="text-label text-surface-soft">{t.account.title}</p>
            <h1 className="text-heading font-bold break-words">
              <bdi>{t.account.hello.replace("{name}", user.name)}</bdi>
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-surface-soft">
              <span>{t.account[user.role]}</span>
              <bdi dir="ltr" className="break-all">
                {user.email}
              </bdi>
              {badge}
            </p>
          </div>
        </div>
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </div>
  );
}

function VerifyEmail({ lang, t, user }: UserProps) {
  if (user.emailVerified && !user.pendingEmail) return null;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Notice>
        {user.pendingEmail ? (
          <>
            {t.account.pending} <bdi dir="ltr" className="break-all">{user.pendingEmail}</bdi>
          </>
        ) : (
          t.account.unverified
        )}
      </Notice>
      <ButtonLink href={`/${lang}/verify-email`} className="shrink-0">
        {t.account.verifyNow}
      </ButtonLink>
    </div>
  );
}

/** Students and admins: where they go from here. */
function Shortcuts({ lang, t, user }: UserProps) {
  const links: [href: string, label: string, look: "primary" | "quiet"][] =
    user.role === "admin"
      ? [[`/${lang}/admin`, t.account.adminPages, "primary"]]
      : [
          [`/${lang}/account/learning`, t.learning.title, "primary"],
          [`/${lang}/teachers`, t.account.findTeacher, "quiet"],
        ];
  return (
    <Section title={t.account.shortcuts}>
      <div className="flex flex-wrap gap-3">
        {links.map(([href, label, look]) => (
          <ButtonLink key={href} href={href} look={look}>
            {label}
          </ButtonLink>
        ))}
      </div>
    </Section>
  );
}

const badgeLook: Record<TeacherStatus, string> = {
  draft: "bg-surface-soft text-primary",
  pending: "bg-accent text-ink",
  approved: "bg-leaf text-on-primary",
  rejected: "bg-surface text-error",
};

type CoursePage = { items: MyCourseCard[]; nextCursor: string | null };

/** A teacher's home: who they are and how far their page is, their way to students, and their courses. */
function TeacherHome({ lang, t, user, settings }: UserProps & { settings: React.ReactNode }) {
  const mine = useLoad<MyTeacherProfile>("/me/teacher-profile");
  const courses = useLoad<CoursePage>("/me/courses");
  const profile = mine.result.state === "ready" ? mine.result.data : null;
  const [editing, setEditing] = useState(false);
  const edit = () => setEditing(true);
  const h = t.teacherHome;
  const top = (
    <Top
      lang={lang}
      t={t}
      user={user}
      photo={profile && <TeacherPhoto teacher={profile} size={72} />}
      badge={profile && <span className={`rounded-sm px-2 py-0.5 text-small font-bold ${badgeLook[profile.status]}`}>{h.badge[profile.status]}</span>}
    >
      <NewCourseButton lang={lang} t={t} look="onDark" />
      <Button look="quietOnDark" onClick={edit}>
        {h.editPage}
      </Button>
      {profile?.status === "approved" && (
        <ButtonLink look="quietOnDark" href={`/${lang}/teachers/${profile.id}`}>
          {t.teacherPage.view}
        </ButtonLink>
      )}
    </Top>
  );
  const main = (
    <>
      {mine.result.state === "error" && <Problem error={mine.result.error} t={t} retry={mine.reload} />}
      {profile && <Steps lang={lang} t={t} user={user} profile={profile} courses={courses.result.state === "ready" ? courses.result.data.items : []} onEdit={edit} />}
      <Courses lang={lang} t={t} result={courses.result} retry={courses.reload} />
      <Modal
        open={editing}
        wide
        title={t.teacherPage.title}
        closeLabel={t.common.close}
        onClose={() => {
          setEditing(false);
          // The steps and the state on top follow what was saved in the modal.
          mine.reload();
        }}
      >
        <TeacherPageParts lang={lang} t={t} inModal />
      </Modal>
    </>
  );
  return <Layout lang={lang} t={t} user={user} top={top} main={main} settings={settings} />;
}

/** What is left before students can see the teacher, each step with the place to do it. */
function Steps({ lang, t, user, profile, courses, onEdit }: UserProps & { profile: MyTeacherProfile; courses: MyCourseCard[]; onEdit: () => void }) {
  const h = t.teacherHome;
  if (profile.status === "approved") {
    return (
      <section className="flex flex-col gap-4 rounded-md bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-sm bg-surface-soft text-primary">
            <Icon name="verified" size={32} />
          </span>
          <div>
            <h2 className="text-title font-bold">{h.live}</h2>
            <p className="text-muted">{h.liveText}</p>
          </div>
        </div>
        <Button look="quiet" onClick={onEdit} className="shrink-0">
          {h.editPage}
        </Button>
      </section>
    );
  }
  // Steps done in the teacher page open it in the modal; the others go to their page.
  const page = null;
  const sent = profile.status === "pending";
  const lacks = (part: MyTeacherProfile["missing"][number]) => profile.missing.includes(part);
  const steps: { label: string; done: boolean; href: string | null }[] = [
    { label: h.step.email, done: user.emailVerified, href: `/${lang}/verify-email` },
    { label: h.step.page, done: sent || !(lacks("bio") || lacks("yearsExperience") || lacks("subjects")), href: page },
    { label: h.step.lesson, done: sent || profile.sampleLesson !== null || courses.some((course) => course.lessons > 0), href: `/${lang}/account/courses` },
    { label: h.step.idDocument, done: sent || !lacks("idDocument"), href: page },
    { label: h.step.sample, done: sent || !lacks("sampleLesson"), href: page },
    { label: h.step.send, done: sent, href: page },
    { label: h.step.approved, done: false, href: page },
  ];
  const done = steps.filter((step) => step.done).length;
  const next = steps.findIndex((step) => !step.done);
  return (
    <section aria-labelledby="steps" className="flex flex-col gap-4 rounded-md bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="steps" className="text-title font-bold">
          {h.steps}
        </h2>
        <span className="text-small text-muted">{h.stepsDone.replace("{done}", String(done)).replace("{all}", String(steps.length))}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-sm bg-surface-soft" aria-hidden="true">
        <div className="h-full bg-leaf" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      {profile.status === "rejected" && (
        <Notice kind="error">
          {t.teacherPage.status.rejected}
          {profile.rejectionReason && (
            <>
              {" "}
              {t.teacherPage.reason} <bdi>{profile.rejectionReason}</bdi>
            </>
          )}
        </Notice>
      )}
      {sent && <Notice>{h.waiting}</Notice>}
      <ol className="flex flex-col divide-y divide-surface-soft">
        {steps.map((step, index) => (
          <li key={step.label} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <span className={`flex items-center gap-3 ${step.done ? "text-muted" : index === next ? "font-bold" : ""}`}>
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-sm text-small font-bold ${
                  step.done ? "bg-leaf text-on-primary" : index === next ? "bg-primary text-on-primary" : "bg-surface-soft text-primary"
                }`}
              >
                {step.done ? <Icon name="check" size={20} /> : (index + 1).toLocaleString(lang === "ar" ? "ar-SD" : "en-GB")}
              </span>
              {step.label}
            </span>
            {index === next && !sent && (
              step.href ? (
                <ButtonLink href={step.href} className="shrink-0">
                  {h.go}
                </ButtonLink>
              ) : (
                <Button onClick={onEdit} className="shrink-0">
                  {h.go}
                </Button>
              )
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}


function Courses({ lang, t, result, retry }: PageTexts & { result: ReturnType<typeof useLoad<CoursePage>>["result"]; retry: () => void }) {
  const h = t.teacherHome;
  const items = result.state === "ready" ? result.data.items : [];
  const published = items.filter((course) => course.status === "published").length;
  return (
    <section aria-labelledby="my-courses" className="flex flex-col gap-4 rounded-md bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="my-courses" className="text-title font-bold">
            {t.myCourses.title}
          </h2>
          {items.length > 0 && (
            <p className="text-small text-muted">
              {h.published.replace("{n}", String(published))} · {h.notPublished.replace("{n}", String(items.length - published))}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          {items.length > 0 && (
            <ButtonLink look="quiet" href={`/${lang}/account/courses`}>
              {h.allCourses}
            </ButtonLink>
          )}
          <NewCourseButton lang={lang} t={t} />
        </div>
      </div>
      {result.state === "loading" && <p>{t.common.loading}</p>}
      {result.state === "error" && <Problem error={result.error} t={t} retry={retry} />}
      {result.state === "ready" && items.length === 0 && <p className="text-muted">{h.noCourses}</p>}
      {items.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.slice(0, 6).map((course) => (
            <CourseTile key={course.id} lang={lang} t={t} course={course} heading="h3" />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Emails follow the language the person uses Taleem in: saving here sets it to this page's language. */
function Profile({ lang, t, user, onSaved }: PageTexts & { user: User; onSaved: (user: User) => void }) {
  const { pending, error, run } = useRequest();
  const [saved, setSaved] = useState(false);
  return (
    <Section title={t.account.profile}>
      <Form
        t={t}
        submit={t.common.save}
        pending={pending}
        error={error}
        onSubmit={({ name, share }) => {
          setSaved(false);
          return run(async () => {
            const shareProfileViews = user.role === "student" ? share === "on" : undefined;
            onSaved((await api<{ user: User }>("PATCH", "/me", { name, locale: lang, shareProfileViews })).user);
            setSaved(true);
          });
        }}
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
        {saved && <Notice>{t.common.saved}</Notice>}
      </Form>
    </Section>
  );
}

/** Email and password, each a line with its "Change" button; the change itself happens in a modal. */
function Security({ lang, t, user, onEmailChanged }: PageTexts & { user: User; onEmailChanged: (user: User) => void }) {
  const [open, setOpen] = useState<"email" | "password" | "devices" | null>(null);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const email = useRequest();
  const password = useRequest();
  const close = () => setOpen(null);
  return (
    <Section title={t.account.security}>
      {passwordChanged && <Notice>{t.account.passwordChanged}</Notice>}
      <dl className="flex flex-col divide-y divide-surface-soft">
        <div className="flex items-center justify-between gap-3 pb-3">
          <div className="min-w-0">
            <dt className="text-small text-muted">{t.fields.email}</dt>
            <dd>
              <bdi dir="ltr" className="break-all">
                {user.email}
              </bdi>
            </dd>
          </div>
          <Button look="quiet" onClick={() => setOpen("email")} aria-label={t.account.changeEmail}>
            {t.account.change}
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 py-3">
          <div>
            <dt className="text-small text-muted">{t.account.password}</dt>
            <dd aria-hidden="true">••••••••••</dd>
          </div>
          <Button look="quiet" onClick={() => setOpen("password")} aria-label={t.account.changePassword}>
            {t.account.change}
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3 pt-3">
          <div>
            <dt className="text-small text-muted">{t.account.devices}</dt>
            <dd>{t.account.devicesText}</dd>
          </div>
          <Button look="quiet" onClick={() => setOpen("devices")} aria-label={t.account.devices}>
            {t.account.manage}
          </Button>
        </div>
      </dl>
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
          onSubmit={(values) => {
            setPasswordChanged(false);
            return password.run(async () => {
              await api("PUT", "/me/password", values);
              close();
              setPasswordChanged(true);
            });
          }}
        >
          <Field t={t} name="currentPassword" type="password" label={t.fields.currentPassword} autoComplete="current-password" />
          <Field t={t} name="newPassword" type="password" label={t.fields.newPassword} hint={t.fields.passwordHint} autoComplete="new-password" />
        </Form>
      </Modal>
    </Section>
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
    <div className="flex flex-col gap-4">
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
    </div>
  );
}
