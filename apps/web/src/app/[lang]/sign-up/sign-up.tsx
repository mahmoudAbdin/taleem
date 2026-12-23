"use client";

import { Choice, EntryPage, Field, Form, OtherWay } from "@/components/ui";
import { api } from "@/lib/api";
import { openFresh, useLinkValue, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function SignUp({ lang, t }: PageTexts) {
  const { pending, error, run } = useRequest();
  // The start page's "for teachers" button opens this page with the teacher already picked.
  const role = useLinkValue("role") === "teacher" ? "teacher" : "student";
  return (
    <EntryPage lang={lang} t={t} title={t.signUp.title} text={t.signUp.text}>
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
          key={role}
          legend={t.signUp.role}
          name="role"
          value={role}
          options={[
            ["student", t.signUp.student, { icon: "student", text: t.signUp.studentText }],
            ["teacher", t.signUp.teacher, { icon: "teacher", text: t.signUp.teacherText }],
          ]}
        />
        <Field t={t} name="name" label={t.fields.name} autoComplete="name" minLength={2} maxLength={80} />
        <Field t={t} name="email" type="email" label={t.fields.email} autoComplete="email" />
        <Field t={t} name="password" type="password" label={t.fields.password} hint={t.fields.passwordHint} autoComplete="new-password" />
      </Form>
      <OtherWay question={t.signUp.haveAccount} href={`/${lang}/sign-in`} label={t.common.signIn} />
    </EntryPage>
  );
}
