"use client";

import { Field, Form, Notice, Panel } from "@/components/ui";
import { api } from "@/lib/api";
import { openFresh, useLinkToken, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

export function JoinAdmin({ lang, t }: PageTexts) {
  const token = useLinkToken();
  const { pending, error, run } = useRequest();
  return (
    <Panel title={t.admin.joinTitle}>
      {token === null ? (
        <Notice kind="error">{t.reset.noToken}</Notice>
      ) : (
        <div className="rounded-md bg-surface p-5">
          <Form
            t={t}
            submit={t.admin.joinSubmit}
            pending={pending}
            error={error}
            onSubmit={(values) =>
              run(async () => {
                await api("POST", "/admin/invitations/accept", { token, ...values });
                openFresh(`/${lang}/admin`);
              })
            }
          >
            <Field t={t} name="name" label={t.fields.name} autoComplete="name" minLength={2} maxLength={80} />
            <Field t={t} name="password" type="password" label={t.fields.password} hint={t.fields.adminPasswordHint} autoComplete="new-password" />
          </Form>
        </div>
      )}
    </Panel>
  );
}
