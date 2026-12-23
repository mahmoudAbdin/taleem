"use client";

import { useState } from "react";
import { EntryPage, Field, Form, Notice, TextLink } from "@/components/ui";
import { api } from "@/lib/api";
import { useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function ForgotPassword({ lang, t }: PageTexts) {
  const { pending, error, run } = useRequest();
  const [sent, setSent] = useState(false);
  return (
    <EntryPage lang={lang} t={t} title={t.forgot.title}>
      {sent ? (
        <Notice>{t.forgot.sent}</Notice>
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
      <TextLink href={`/${lang}/sign-in`}>{t.common.signIn}</TextLink>
    </EntryPage>
  );
}
