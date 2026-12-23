"use client";

import { Icon } from "@/components/icons";
import { Field, Form, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { openFresh, useLinkToken, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

/** Accepting an admin invitation, signed out: outside the app shell, a centred card like the entry pages. */
export function JoinAdmin({ lang, t }: PageTexts) {
  const token = useLinkToken();
  const { pending, error, run } = useRequest();
  return (
    <main className="flex flex-1 justify-center px-5 py-8 sm:py-14">
      <div className="flex w-full max-w-[480px] flex-col gap-5 self-start rounded-lg border border-line bg-surface p-5 sm:p-8">
        <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-md bg-surface-soft text-primary">
          <Icon name="verified" />
        </span>
        <div>
          <h1 className="text-[26px] leading-[1.4] font-bold text-primary sm:text-heading">{t.admin.joinTitle}</h1>
          <p className="mt-1 text-muted">{t.admin.joinText}</p>
        </div>
        {token === null ? (
          <Notice kind="error">{t.reset.noToken}</Notice>
        ) : (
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
        )}
      </div>
    </main>
  );
}
