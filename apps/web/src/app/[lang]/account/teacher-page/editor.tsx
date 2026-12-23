"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TeacherPhoto } from "@/components/teacher";
import { clock } from "@/components/course";
import { Button, ButtonLink, Field, Form, Notice, Panel, Problem, Section, Select, TextArea, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import {
  api,
  ApiError,
  errorText,
  ID_DOCUMENT_TYPES,
  type MyTeacherProfile,
  PHOTO_TYPES,
  type SampleLesson,
  sendIdDocument,
  sendPhoto,
  type Subject,
} from "@/lib/api";
import { isSignedOut, useLoad, useReady, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

const PATH = "/me/teacher-profile";

interface PartProps {
  t: Dictionary;
  profile: MyTeacherProfile;
  onSaved: (profile: MyTeacherProfile) => void;
}

export function TeacherPageEditor({ lang, t }: PageTexts) {
  return (
    <Panel title={t.teacherPage.title}>
      <TeacherPageParts lang={lang} t={t} />
    </Panel>
  );
}

/**
 * Everything a teacher edits about their page. Used by the page itself, and by the modal that
 * "Edit my page" opens on My account (`inModal`: no links back, they are already there).
 */
export function TeacherPageParts({ lang, t, inModal = false }: PageTexts & { inModal?: boolean }) {
  const router = useRouter();
  const mine = useLoad<MyTeacherProfile>(PATH);
  const subjects = useLoad<{ items: Subject[] }>("/subjects");
  const [changed, setChanged] = useState(false);
  const { result } = mine;
  const signedOut = result.state === "error" && isSignedOut(result.error);
  useEffect(() => {
    if (signedOut) router.replace(`/${lang}/sign-in`);
  }, [signedOut, router, lang]);

  if (result.state === "error" && !signedOut) {
    const student = result.error instanceof ApiError && result.error.status === 403;
    return student ? <Notice>{t.teacherPage.onlyTeachers}</Notice> : <Problem error={result.error} t={t} retry={mine.reload} />;
  }
  if (subjects.result.state === "error") {
    return <Problem error={subjects.result.error} t={t} retry={subjects.reload} />;
  }
  if (result.state !== "ready" || subjects.result.state !== "ready") return <p>{t.common.loading}</p>;

  const profile = result.data;
  const { status, rejectionReason } = profile;
  return (
    <>
      <Notice kind={status === "rejected" ? "error" : "info"}>
        {t.teacherPage.status[status]}
        {rejectionReason && (
          <span className="block">
            {t.teacherPage.reason} <bdi>{rejectionReason}</bdi>
          </span>
        )}
      </Notice>
      {status === "approved" && !inModal && <ButtonLink href={`/${lang}/teachers/${profile.id}`}>{t.teacherPage.view}</ButtonLink>}
      <Photo t={t} profile={profile} onSaved={mine.set} />
      <Details
        lang={lang}
        t={t}
        profile={profile}
        subjects={subjects.result.data.items}
        onChange={setChanged}
        onSaved={mine.set}
      />
      {(status === "draft" || status === "rejected") && <Approval lang={lang} t={t} profile={profile} changed={changed} onSaved={mine.set} />}
      {!inModal && (
        <>
          <ButtonLink look="quiet" href={`/${lang}/account/courses`}>
            {t.account.courses}
          </ButtonLink>
          <TextLink href={`/${lang}/account`}>{t.common.account}</TextLink>
        </>
      )}
    </>
  );
}

function Photo({ t, profile, onSaved }: PartProps) {
  const ready = useReady();
  const { pending, error, run } = useRequest();
  const input = useRef<HTMLInputElement>(null);
  const upload = (file: File) =>
    run(async () => {
      onSaved(await sendPhoto<MyTeacherProfile>(`${PATH}/photo`, file));
    });
  return (
    <Section title={t.teacherPage.photo}>
      <div className="flex items-center gap-4">
        <TeacherPhoto teacher={profile} size={72} />
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept={PHOTO_TYPES.join(",")}
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = ""; // the same file can be picked again after a failure
              if (file) void upload(file);
            }}
          />
          <Button look="quiet" disabled={!ready || pending} onClick={() => input.current?.click()}>
            {pending ? t.teacherPage.uploading : profile.photo ? t.teacherPage.changePhoto : t.teacherPage.choosePhoto}
          </Button>
          {profile.photo && !pending && (
            <Button look="quiet" onClick={() => run(async () => onSaved(await api<MyTeacherProfile>("DELETE", `${PATH}/photo`)))}>
              {t.teacherPage.removePhoto}
            </Button>
          )}
        </div>
      </div>
      <p className="text-small text-muted">{t.teacherPage.photoHint}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </Section>
  );
}

/** Arabic and Persian digits become 0-9. */
const toDigits = (text: string) => text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));

function Details({ lang, t, profile, subjects, onChange, onSaved }: PartProps & PageTexts & { subjects: Subject[]; onChange: (changed: boolean) => void }) {
  const { pending, error, run } = useRequest();
  const [saved, setSaved] = useState(false);
  const [picked, setPicked] = useState(() => profile.subjects.map(({ id }) => id));
  // A subject that admins have hidden stays available to a teacher who has it.
  const options = [...subjects, ...profile.subjects.filter(({ id }) => !subjects.some((subject) => subject.id === id))];
  const live = profile.status === "approved";
  return (
    <Section title={t.teacherPage.details}>
      {live && <p className="text-small text-muted">{t.teacherPage.liveChanges}</p>}
      <div
        onChange={() => {
          setSaved(false);
          onChange(true);
        }}
      >
        <Form
          t={t}
          submit={t.common.save}
          pending={pending}
          error={error}
          onSubmit={({ bio, school, years }) =>
            run(async () => {
              const yearsExperience = years.trim() ? Number(toDigits(years.trim())) : null;
              onSaved(await api<MyTeacherProfile>("PATCH", PATH, { bio, school, yearsExperience, subjects: picked }));
              onChange(false);
              setSaved(true);
            })
          }
        >
          <TextArea name="bio" label={t.teacherPage.bio} hint={t.teacherPage.bioHint} defaultValue={profile.bio} maxLength={1500} />
          <Field t={t} name="school" label={t.teacherPage.school} defaultValue={profile.school} required={false} maxLength={120} />
          <Field
            t={t}
            name="years"
            label={t.teacherPage.yearsExperience}
            defaultValue={profile.yearsExperience ?? ""}
            required={false}
            inputMode="numeric"
            pattern="\s*[0-9٠-٩۰-۹]{1,2}\s*"
            className="max-w-24"
          />
          <fieldset>
            <legend className="text-label font-bold">{t.teacherPage.subjects}</legend>
            <p className="mb-2 text-small text-muted">{t.teacherPage.subjectsHint}</p>
            <div className="grid grid-cols-2 gap-2">
              {options.map(({ id, name }) => (
                <label
                  key={id}
                  className="flex min-h-12 items-center gap-2 rounded-md border border-muted px-3 py-2 text-label has-checked:border-primary has-checked:bg-surface-soft has-checked:font-bold has-disabled:opacity-60"
                >
                  <input
                    type="checkbox"
                    checked={picked.includes(id)}
                    disabled={picked.length >= 5 && !picked.includes(id)}
                    onChange={(event) => setPicked(event.target.checked ? [...picked, id] : picked.filter((other) => other !== id))}
                    className="size-5 shrink-0 accent-primary"
                  />
                  {name[lang]}
                </label>
              ))}
            </div>
          </fieldset>
          {saved && <Notice>{t.common.saved}</Notice>}
        </Form>
      </div>
    </Section>
  );
}

function Approval({ lang, t, profile, changed, onSaved }: PartProps & PageTexts & { changed: boolean }) {
  const { pending, error, run } = useRequest();
  const complete = profile.missing.length === 0;
  return (
    <Section title={t.teacherPage.approval}>
      <IdDocument lang={lang} t={t} profile={profile} onSaved={onSaved} />
      <Sample lang={lang} t={t} profile={profile} onSaved={onSaved} />
      {complete ? (
        <p>{changed ? t.teacherPage.saveFirst : t.teacherPage.ready}</p>
      ) : (
        <div>
          <p>{t.teacherPage.missingTitle}</p>
          <ul className="mt-1 list-disc ps-6">
            {profile.missing.map((part) => (
              <li key={part}>{t.teacherPage.missing[part]}</li>
            ))}
          </ul>
        </div>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button
        disabled={!complete || changed || pending}
        onClick={() =>
          run(async () => {
            onSaved(await api<MyTeacherProfile>("POST", `${PATH}/submit`));
            window.scrollTo({ top: 0 }); // to the new status
          })
        }
      >
        {pending ? t.common.loading : t.teacherPage.submit}
      </Button>
    </Section>
  );
}

/** The file goes to private storage. The teacher can replace it, never see it again. */
function IdDocument({ lang, t, profile, onSaved }: PartProps & PageTexts) {
  const ready = useReady();
  const { pending, error, run } = useRequest();
  const input = useRef<HTMLInputElement>(null);
  const { idDocument } = profile;
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium" }).format(new Date(iso));
  return (
    <div className="flex flex-col gap-2 border-s-4 border-surface-soft ps-4">
      <h3 className="text-label font-bold">{t.teacherPage.idDocument}</h3>
      <p className="text-small">{t.teacherPage.idDocumentText}</p>
      {idDocument && <p className="text-small font-bold">{t.teacherPage.idDocumentSent.replace("{date}", date(idDocument.uploadedAt))}</p>}
      <input
        ref={input}
        type="file"
        accept={[...ID_DOCUMENT_TYPES, ".heic", ".heif"].join(",")}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // the same file can be picked again after a failure
          if (file) void run(async () => onSaved(await sendIdDocument(file)));
        }}
      />
      <Button look="quiet" className="self-start" disabled={!ready || pending} onClick={() => input.current?.click()}>
        {pending ? t.teacherPage.uploadingFile : idDocument ? t.teacherPage.replaceIdDocument : t.teacherPage.chooseIdDocument}
      </Button>
      <p className="text-small text-muted">{t.teacherPage.idDocumentHint}</p>
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </div>
  );
}

const SAMPLES = `${PATH}/sample-lessons?limit=50`;

/** One of the teacher's own ready lessons: the Taleem team plays it instead of a separate upload. */
function Sample({ lang, t, profile, onSaved }: PartProps & PageTexts) {
  const choices = useLoad<{ items: SampleLesson[]; nextCursor: string | null }>(SAMPLES);
  const [more, setMore] = useState<{ items: SampleLesson[]; nextCursor: string | null } | null>(null);
  const { pending, error, run } = useRequest();
  const [picked, setPicked] = useState(profile.sampleLesson?.id ?? "");
  const { sampleLesson } = profile;
  const p = t.teacherPage;
  let body;
  if (choices.result.state === "loading") body = <p>{t.common.loading}</p>;
  else if (choices.result.state === "error") body = <Problem error={choices.result.error} t={t} retry={choices.reload} />;
  else {
    const items = [...choices.result.data.items, ...(more?.items ?? [])];
    const cursor = more ? more.nextCursor : choices.result.data.nextCursor;
    // The saved sample may no longer be among the ready lessons: then the first one is shown, and chosen.
    const current = items.some(({ id }) => id === picked) ? picked : (items[0]?.id ?? "");
    const label = (lesson: SampleLesson) =>
      `${lesson.title} · ${lesson.courseTitle}${lesson.durationSeconds ? ` · ${clock(lesson.durationSeconds)}` : ""}`;
    body =
      items.length === 0 ? (
        <>
          <p className="text-small">{p.sampleNone}</p>
          <ButtonLink look="quiet" className="self-start" href={`/${lang}/account/courses`}>
            {p.addLesson}
          </ButtonLink>
        </>
      ) : (
        <>
          <Select
            label={p.samplePick}
            value={current}
            onChange={(event) => setPicked(event.target.value)}
            options={items.map((lesson) => [lesson.id, label(lesson)])}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              look="quiet"
              disabled={pending || current === sampleLesson?.id}
              onClick={() =>
                run(async () => onSaved(await api<MyTeacherProfile>("PUT", `${PATH}/sample-lesson`, { lessonId: current })))
              }
            >
              {pending ? t.common.loading : p.sampleChoose}
            </Button>
            {cursor && (
              <Button
                look="quiet"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const page = await api<{ items: SampleLesson[]; nextCursor: string | null }>("GET", `${SAMPLES}&cursor=${cursor}`);
                    setMore({ items: [...(more?.items ?? []), ...page.items], nextCursor: page.nextCursor });
                  })
                }
              >
                {p.moreLessons}
              </Button>
            )}
          </div>
        </>
      );
  }
  return (
    <div className="flex flex-col gap-2 border-s-4 border-surface-soft ps-4">
      <h3 className="text-label font-bold">{p.sampleLesson}</h3>
      <p className="text-small">{p.sampleText}</p>
      {sampleLesson && (
        <p className="text-small font-bold">
          {p.sampleChosen.replace("{title}", sampleLesson.title).replace("{course}", sampleLesson.courseTitle)}
        </p>
      )}
      {body}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </div>
  );
}
