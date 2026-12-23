"use client";

import { useState } from "react";
import { Button, CodeField, EntryPage, Field, Form, OtherWay, TextLink } from "@/components/ui";
import { api, type User } from "@/lib/api";
import { openFresh, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function SignIn({ lang, t }: PageTexts) {
  const { pending, error, run } = useRequest();
  const [step, setStep] = useState<"password" | "app" | "recovery">("password");

  const enter = (user: User) =>
    openFresh(`/${lang}/${user.role === "admin" ? "admin" : user.emailVerified ? "account" : "verify-email"}`);

  if (step !== "password") {
    return (
      <EntryPage lang={lang} t={t} title={t.signIn.secondTitle}>
        {step === "app" && <p>{t.signIn.secondText}</p>}
        <Form
          key={step}
          t={t}
          submit={t.common.continue}
          pending={pending}
          error={error}
          onSubmit={(values) => run(async () => enter((await api<{ user: User }>("POST", "/auth/second-step/verify", values)).user))}
        >
          {step === "app" ? <CodeField t={t} /> : <Field t={t} name="recoveryCode" label={t.fields.recoveryCode} dir="ltr" autoComplete="off" />}
        </Form>
        <Button look="secondary" onClick={() => setStep(step === "app" ? "recovery" : "app")}>
          {step === "app" ? t.signIn.useRecovery : t.signIn.useApp}
        </Button>
      </EntryPage>
    );
  }
  return (
    <EntryPage lang={lang} t={t} title={t.signIn.title} text={t.signIn.text}>
      <Form
        t={t}
        submit={t.common.signIn}
        pending={pending}
        error={error}
        onSubmit={(values) =>
          run(async () => {
            const { user } = await api<{ user: User | null }>("POST", "/auth/sign-in", values);
            if (user) enter(user);
            else setStep("app");
          })
        }
      >
        <Field t={t} name="email" type="email" label={t.fields.email} autoComplete="email" />
        <Field t={t} name="password" type="password" label={t.fields.password} autoComplete="current-password" />
      </Form>
      <div className="-mt-3 flex justify-center">
        <TextLink href={`/${lang}/forgot-password`}>{t.signIn.forgot}</TextLink>
      </div>
      <OtherWay question={t.signIn.noAccount} href={`/${lang}/sign-up`} label={t.common.signUp} />
    </EntryPage>
  );
}
