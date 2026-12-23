"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TeacherPhoto } from "@/components/teacher";
import { Button, ButtonLink, Field, Form, Notice, Panel, Problem, Section, TextArea, TextLink } from "@/components/ui";
import type { Dictionary } from "@/i18n";
import { api, ApiError, errorText, type MyTeacherProfile, sendFile, type Subject } from "@/lib/api";
import { isSignedOut, useLoad, useReady, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

const PATH = "/me/teacher-profile";
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

interface PartProps {
  t: Dictionary;
  profile: MyTeacherProfile;
  onSaved: (profile: MyTeacherProfile) => void;
}

export function TeacherPageEditor({ lang, t }: PageTexts) {
  const router = useRouter();
  const mine = useLoad<MyTeacherProfile>(PATH);
  const subjects = useLoad<{ items: Subject[] }>("/subjects");
  const [changed, setChanged] = useState(false);
  const { result } = mine;
  const signedOut = result.state === "error" && isSignedOut(result.error);
  useEffect(() => {
    if (signedOut) router.replace(`/${lang}/sign-in`);
  }, [signedOut, router, lang]);

  const title = t.teacherPage.title;
  if (result.state === "error" && !signedOut) {
    const student = result.error instanceof ApiError && result.error.status === 403;
    return (
      <Panel title={title}>
        {student ? <Notice>{t.teacherPage.onlyTeachers}</Notice> : <Problem error={result.error} t={t} retry={mine.reload} />}
      </Panel>
    );
  }
  if (subjects.result.state === "error") {
    return (
      <Panel title={title}>
        <Problem error={subjects.result.error} t={t} retry={subjects.reload} />
      </Panel>
    );
  }
  if (result.state !== "ready" || subjects.result.state !== "ready") return <Panel title={title}>{t.common.loading}</Panel>;

  const profile = result.data;
  const { status, rejectionReason } = profile;
  return (
    <Panel title={title}>
      <Notice kind={status === "rejected" ? "error" : "info"}>
        {t.teacherPage.status[status]}
        {rejectionReason && (
          <span className="block">
            {t.teacherPage.reason} <bdi>{rejectionReason}</bdi>
          </span>
        )}
      </Notice>
      {status === "approved" && <ButtonLink href={`/${lang}/teachers/${profile.id}`}>{t.teacherPage.view}</ButtonLink>}
      <Photo t={t} profile={profile} onSaved={mine.set} />
      <Details
        lang={lang}
        t={t}
        profile={profile}
        subjects={subjects.result.data.items}
        onChange={setChanged}
        onSaved={mine.set}
      />
      {(status === "draft" || status === "rejected") && <Approval t={t} profile={profile} changed={changed} onSaved={mine.set} />}
      <TextLink href={`/${lang}/account`}>{t.common.account}</TextLink>
    </Panel>
  );
}

function Photo({ t, profile, onSaved }: PartProps) {
  const ready = useReady();
  const { pending, error, run } = useRequest();
  const input = useRef<HTMLInputElement>(null);
  const upload = (file: File) =>
    run(async () => {
      if (!PHOTO_TYPES.includes(file.type)) throw new ApiError(400, "invalid_photo");
      if (file.size > MAX_PHOTO_BYTES) throw new ApiError(400, "photo_too_large");
      const link = await api<{ key: string; url: string; method: string; headers: Record<string, string> }>("POST", `${PATH}/photo/uploads`, {
        contentType: file.type,
        size: file.size,
      });
      await sendFile(link, file);
      onSaved(await api<MyTeacherProfile>("PUT", `${PATH}/photo`, { key: link.key }));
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

function Approval({ t, profile, changed, onSaved }: PartProps & { changed: boolean }) {
  const { pending, error, run } = useRequest();
  const complete = profile.missing.length === 0;
  return (
    <Section title={t.teacherPage.approval}>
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
