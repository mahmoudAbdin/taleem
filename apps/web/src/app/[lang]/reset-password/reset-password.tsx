"use client";

import { useState } from "react";
import { ButtonLink, Field, Form, Notice, Panel, TextLink } from "@/components/ui";
import { api } from "@/lib/api";
import { useLinkToken, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function ResetPassword({ lang, t }: PageTexts) {
  const token = useLinkToken();
  const { pending, error, run } = useRequest();
  const [done, setDone] = useState(false);
  if (done) {
    return (
      <Panel title={t.reset.title}>
        <Notice>{t.reset.done}</Notice>
        <ButtonLink href={`/${lang}/sign-in`}>{t.common.signIn}</ButtonLink>
      </Panel>
    );
  }
  return (
    <Panel title={t.reset.title}>
      {token === null ? (
        <Notice kind="error">{t.reset.noToken}</Notice>
      ) : (
        <>
          <p>{t.reset.text}</p>
          <Form
            t={t}
            submit={t.reset.submit}
            pending={pending}
            error={error}
            onSubmit={({ password }) =>
              run(async () => {
                await api("POST", "/auth/password/reset", { token, password });
                setDone(true);
              })
            }
          >
            <Field t={t} name="password" type="password" label={t.fields.newPassword} hint={t.fields.passwordHint} autoComplete="new-password" />
          </Form>
        </>
      )}
      <TextLink href={`/${lang}/forgot-password`}>{t.reset.askAgain}</TextLink>
    </Panel>
  );
}
