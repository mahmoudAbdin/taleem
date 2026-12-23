"use client";

import { Choice, Field, Form, Panel, TextLink } from "@/components/ui";
import { api } from "@/lib/api";
import { openFresh, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function SignUp({ lang, t }: PageTexts) {
  const { pending, error, run } = useRequest();
  return (
    <Panel title={t.signUp.title}>
      <Form
        t={t}
        submit={t.signUp.submit}
        pending={pending}
        error={error}
        onSubmit={(values) =>
          run(async () => {
            await api("POST", "/auth/sign-up", { ...values, locale: lang });
            openFresh(`/${lang}/verify-email`);
          })
        }
      >
        <Choice
          legend={t.signUp.role}
          name="role"
          value="student"
          options={[
            ["student", t.signUp.student],
            ["teacher", t.signUp.teacher],
          ]}
        />
        <Field t={t} name="name" label={t.fields.name} autoComplete="name" minLength={2} maxLength={80} />
        <Field t={t} name="email" type="email" label={t.fields.email} autoComplete="email" />
        <Field t={t} name="password" type="password" label={t.fields.password} hint={t.fields.passwordHint} autoComplete="new-password" />
      </Form>
      <p>
        {t.signUp.haveAccount} <TextLink href={`/${lang}/sign-in`}>{t.common.signIn}</TextLink>
      </p>
    </Panel>
  );
}
