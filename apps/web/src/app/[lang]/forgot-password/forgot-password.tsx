"use client";

import { useState } from "react";
import { ButtonLink, EntryPage, Field, Form, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function ForgotPassword({ lang, t }: PageTexts) {
  const { pending, error, run } = useRequest();
  const [sent, setSent] = useState(false);
  return (
    <EntryPage lang={lang} t={t} title={t.forgot.title}>
      {sent ? (
        <Notice kind="success">{t.forgot.sent}</Notice>
      ) : (
        <>
          <p>{t.forgot.text}</p>
          <Form
            t={t}
            submit={t.forgot.submit}
            pending={pending}
            error={error}
            onSubmit={(values) =>
              run(async () => {
                await api("POST", "/auth/password/forgot", values);
                setSent(true);
              })
            }
          >
            <Field t={t} name="email" type="email" label={t.fields.email} autoComplete="email" />
          </Form>
        </>
      )}
      <div className="border-t border-line pt-5">
        <ButtonLink look="secondary" icon="back" href={`/${lang}/sign-in`} className="w-full rtl:[&>svg]:-scale-x-100">
          {t.entry.backToSignIn}
        </ButtonLink>
      </div>
    </EntryPage>
  );
}
