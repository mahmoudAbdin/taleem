"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, subjectIcon } from "@/components/icons";
import { SortableList } from "@/components/sortable";
import { Badge, Button, Card, ConfirmModal, EmptyState, Field, Form, Modal, ModalFoot, Notice, PageHead, Problem, SkeletonRows, toast } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, errorText, type Subject } from "@/lib/api";
import { useLoad, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

const PATH = "/admin/subjects";

interface ManagedSubject extends Subject {
  hidden: boolean;
  teachers: number;
  courses: number;
}

export function AdminSubjects({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload, set } = useLoad<{ items: ManagedSubject[] }>(PATH);
  const ordering = useRequest();
  const removing = useRequest();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ManagedSubject | null>(null);
  // The admin page shows the right step: sign in, second step, or away.
  const refused = result.state === "error" && result.error instanceof ApiError && [401, 403].includes(result.error.status);
  useEffect(() => {
    if (refused) router.replace(`/${lang}/admin`);
  }, [refused, router, lang]);

  const s = t.adminSubjects;
  const add = (
    <Button icon="plus" onClick={() => setAdding(true)}>
      {s.add}
    </Button>
  );
  const head = (
    <PageHead title={s.title} text={s.text}>
      {result.state === "ready" && add}
    </PageHead>
  );
  if (result.state === "loading" || refused)
    return (
      <div className="flex flex-col gap-6">
        {head}
        <Card>
          <SkeletonRows rows={5} label={t.common.loading} />
        </Card>
      </div>
    );
  if (result.state === "error")
    return (
      <div className="flex flex-col gap-6">
        {head}
        <Problem error={result.error} t={t} retry={reload} />
      </div>
    );

  const { items } = result.data;
  const subject = items.find(({ id }) => id === editing);
  // Saved at once; a failure puts the old order back (DESIGN.md §5 Reorder).
  const reorder = (next: ManagedSubject[]) => {
    const before = items;
    set({ items: next });
    void ordering.run(async () => {
      try {
        await api("PUT", `${PATH}/order`, { ids: next.map(({ id }) => id) });
      } catch (problem) {
        set({ items: before });
        // Somebody else may have changed the list.
        reload();
        throw problem;
      }
    });
  };
  return (
    <div className="flex flex-col gap-6">
      {head}
      {ordering.error !== null && <Notice kind="error">{errorText(ordering.error, t.errors)}</Notice>}
      <Card>
        {items.length === 0 ? (
          <EmptyState icon="book" title={s.none}>
            {add}
          </EmptyState>
        ) : (
          <>
            <div className="-mx-4 -mt-4 sm:-mx-5 sm:-mt-5">
              <SortableList
                items={items}
                onReorder={reorder}
                disabled={ordering.pending}
                handleLabel={(one) => t.sort.move.replace("{name}", one.name[lang])}
                hint={t.sort.hint}
                moved={(one, position, total) => t.sort.moved.replace("{name}", one.name[lang]).replace("{n}", String(position)).replace("{all}", String(total))}
              >
                {(one, _index, handle) => (
                  <div className="flex min-h-16 items-center gap-1 border-b border-line ps-2 sm:ps-3">
                    {handle}
                    <button
                      type="button"
                      onClick={() => setEditing(one.id)}
                      className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3 pe-4 text-start transition-colors hover:bg-background sm:pe-5"
                    >
                      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-soft text-primary">
                        <Icon name={subjectIcon(one.id)} size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold break-words">
                          <bdi lang="ar">{one.name.ar}</bdi>
                          <span className="font-normal text-muted"> · </span>
                          <bdi lang="en">{one.name.en}</bdi>
                        </span>
                        <span className="block text-small text-muted">
                          {s.teachers.replace("{n}", String(one.teachers))} · {s.courses.replace("{n}", String(one.courses))}
                        </span>
                      </span>
                      {one.hidden && (
                        <Badge tone="neutral">
                          <Icon name="hidden" size={16} />
                          {s.hidden}
                        </Badge>
                      )}
                      <Icon name="forward" size={20} className="text-muted rtl:-scale-x-100" />
                    </button>
                  </div>
                )}
              </SortableList>
            </div>
            <p className="text-small text-muted">{s.hideHint}</p>
          </>
        )}
      </Card>
      <Modal open={adding} onClose={() => setAdding(false)} title={s.add} closeLabel={t.common.close}>
        <Names
          t={t}
          submit={s.add}
          onSave={async (name) => {
            await api("POST", PATH, { name });
            setAdding(false);
            toast(s.added);
            reload();
          }}
        />
      </Modal>
      <Modal open={subject !== undefined} onClose={() => setEditing(null)} title={subject ? <bdi>{subject.name[lang]}</bdi> : ""} closeLabel={t.common.close}>
        {subject && (
          <Edit
            t={t}
            subject={subject}
            onDone={(message) => {
              setEditing(null);
              toast(message);
              reload();
            }}
            onDelete={() => {
              setEditing(null);
              setDeleting(subject);
            }}
          />
        )}
      </Modal>
      <ConfirmModal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={s.deleteTitle.replace("{name}", deleting?.name[lang] ?? "")}
        text={s.deleteText}
        confirm={s.deleteSubject}
        pending={removing.pending}
        error={removing.error}
        t={t}
        onConfirm={() =>
          deleting &&
          removing.run(async () => {
            await api("DELETE", `${PATH}/${deleting.id}`);
            setDeleting(null);
            toast(s.deleted);
            reload();
          })
        }
      />
    </div>
  );
}

/** A subject's names, and hiding or deleting it. */
function Edit({ t, subject, onDone, onDelete }: { t: Dictionary; subject: ManagedSubject; onDone: (message: string) => void; onDelete: () => void }) {
  const { pending, error, run } = useRequest();
  const s = t.adminSubjects;
  return (
    <>
      <Names
        t={t}
        subject={subject}
        submit={t.common.save}
        onSave={async (name) => {
          await api("PATCH", `${PATH}/${subject.id}`, { name });
          onDone(t.common.saved);
        }}
      />
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <ModalFoot
        start={
          // Only a subject no teacher or course has can be deleted.
          subject.teachers + subject.courses === 0 && (
            <Button look="dangerGhost" icon="trash" onClick={onDelete}>
              {s.delete}
            </Button>
          )
        }
      >
        <Button
          look="secondary"
          icon={subject.hidden ? "shown" : "hidden"}
          disabled={pending}
          onClick={() =>
            run(async () => {
              await api("PATCH", `${PATH}/${subject.id}`, { hidden: !subject.hidden });
              onDone(subject.hidden ? s.shownDone : s.hiddenDone);
            })
          }
        >
          {pending ? t.common.loading : subject.hidden ? s.show : s.hide}
        </Button>
      </ModalFoot>
    </>
  );
}

function Names({ t, subject, submit, onSave }: { t: Dictionary; subject?: Subject; submit: string; onSave: (name: Subject["name"]) => Promise<void> }) {
  const { pending, error, run } = useRequest();
  return (
    <Form t={t} submit={submit} pending={pending} error={error} onSubmit={({ ar, en }) => run(() => onSave({ ar, en }))}>
      <Field t={t} name="ar" lang="ar" dir="rtl" label={t.adminSubjects.nameAr} defaultValue={subject?.name.ar} minLength={2} maxLength={60} />
      <Field t={t} name="en" lang="en" dir="ltr" label={t.adminSubjects.nameEn} defaultValue={subject?.name.en} minLength={2} maxLength={60} />
    </Form>
  );
}
