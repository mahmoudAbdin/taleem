"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon, subjectIcon } from "@/components/icons";
import { Button, Field, Form, Notice, Panel, Problem, Section, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, errorText, type Subject } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

const PATH = "/admin/subjects";

interface ManagedSubject extends Subject {
  hidden: boolean;
  teachers: number;
}

export function AdminSubjects({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload, set } = useLoad<{ items: ManagedSubject[] }>(PATH);
  const { pending, error, run } = useRequest();
  // The admin page shows the right step: sign in, second step, or away.
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);

  const s = t.adminSubjects;
  if (result.state === "loading" || refused) return <Panel title={s.title}>{t.common.loading}</Panel>;
  if (result.state === "error") {
    return (
      <Panel title={s.title}>
        <Problem error={result.error} t={t} retry={reload} />
      </Panel>
    );
  }
  const { items } = result.data;
  // Also after a failure: somebody else may have changed the list.
  const change = (action: () => Promise<void>) => run(() => action().finally(reload));
  const move = (index: number, by: 1 | -1) => {
    const next = [...items];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    set({ items: next });
    void change(() => api("PUT", `${PATH}/order`, { ids: next.map(({ id }) => id) }));
  };
  return (
    <Panel title={s.title}>
      <p>{s.text}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      {items.length === 0 ? (
        <p>{s.none}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((subject, index) => (
            <li key={subject.id} className="rounded-md bg-surface p-4">
              <div className="flex items-center gap-3">
                <Icon name={subjectIcon(subject.id)} className="text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold break-words">
                    {subject.name[lang]}
                    {subject.hidden && <span className="ms-2 rounded-sm bg-surface-soft px-2 py-1 text-small">{s.hidden}</span>}
                  </p>
                  <p className="text-small break-words text-muted">
                    <bdi>{subject.name[lang === "ar" ? "en" : "ar"]}</bdi> · {s.teachers.replace("{n}", String(subject.teachers))}
                  </p>
                </div>
                <Move label={s.up.replace("{name}", subject.name[lang])} icon="up" disabled={pending || index === 0} onClick={() => move(index, -1)} />
                <Move
                  label={s.down.replace("{name}", subject.name[lang])}
                  icon="down"
                  disabled={pending || index === items.length - 1}
                  onClick={() => move(index, 1)}
                />
              </div>
              <details className="-mb-2 open:mb-0">
                <summary className="flex min-h-12 cursor-pointer items-center font-bold text-primary underline underline-offset-4">{s.edit}</summary>
                <div className="flex flex-col gap-4 pt-2">
                  {/* A new key fills the fields again after a change. */}
                  <Names
                    key={subject.name.ar + subject.name.en}
                    t={t}
                    subject={subject}
                    submit={t.common.save}
                    onSave={async (name) => {
                      await api("PATCH", `${PATH}/${subject.id}`, { name });
                      reload();
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      look="quiet"
                      disabled={pending}
                      onClick={() => change(() => api("PATCH", `${PATH}/${subject.id}`, { hidden: !subject.hidden }))}
                    >
                      {subject.hidden ? s.show : s.hide}
                    </Button>
                    {subject.teachers === 0 && (
                      <Button
                        look="quiet"
                        disabled={pending}
                        onClick={() => {
                          if (window.confirm(s.confirmDelete.replace("{name}", subject.name[lang]))) void change(() => api("DELETE", `${PATH}/${subject.id}`));
                        }}
                      >
                        {s.delete}
                      </Button>
                    )}
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <p className="text-small text-muted">{s.hideHint}</p>
      <Section title={s.add}>
        <Names
          t={t}
          submit={s.add}
          onSave={async (name) => {
            await api("POST", PATH, { name });
            reload();
          }}
        />
      </Section>
      <TextLink href={`/${lang}/admin`}>{t.admin.title}</TextLink>
    </Panel>
  );
}

function Move({ label, icon, ...props }: { label: string; icon: "up" | "down"; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="flex size-12 shrink-0 items-center justify-center rounded-md border border-muted text-primary transition-colors hover:border-primary hover:bg-surface-soft disabled:pointer-events-none disabled:opacity-40"
    >
      <Icon name={icon} />
    </button>
  );
}

function Names({ t, subject, submit, onSave }: { t: Dictionary; subject?: Subject; submit: string; onSave: (name: Subject["name"]) => Promise<void> }) {
  const { pending, error, run } = useRequest();
  return (
    <Form
      t={t}
      submit={submit}
      pending={pending}
      error={error}
      onSubmit={({ ar, en }, form) =>
        run(async () => {
          await onSave({ ar, en });
          if (!subject) form.reset();
        })
      }
    >
      <Field t={t} name="ar" lang="ar" dir="rtl" label={t.adminSubjects.nameAr} defaultValue={subject?.name.ar} minLength={2} maxLength={60} />
      <Field t={t} name="en" lang="en" dir="ltr" label={t.adminSubjects.nameEn} defaultValue={subject?.name.en} minLength={2} maxLength={60} />
    </Form>
  );
}
