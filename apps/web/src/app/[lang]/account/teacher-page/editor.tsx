"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TeacherPhoto } from "@/components/teacher";
import { clock } from "@/components/course";
import {
  Badge,
  type BadgeTone,
  Button,
  ButtonLink,
  Card,
  ConfirmModal,
  Field,
  FilePicker,
  Form,
  Notice,
  PageHead,
  Problem,
  Select,
  Skeleton,
  TextArea,
  toast,
} from "@/components/ui";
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
  type TeacherStatus,
} from "@/lib/api";
import { isSignedOut, useLoad, useReady, useRequest } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";

const PATH = "/me/teacher-profile";

/** The tone of the teacher page state (DESIGN.md §4 Badge). */
export const teacherTone: Record<TeacherStatus, BadgeTone> = { draft: "neutral", pending: "waiting", approved: "success", rejected: "danger" };

interface PartProps {
  t: Dictionary;
  profile: MyTeacherProfile;
  onSaved: (profile: MyTeacherProfile) => void;
}

/** My teacher page (`/account/teacher-page`): the page head, then the same parts as the home modal. */
export function TeacherPageEditor({ lang, t }: PageTexts) {
  return <TeacherPageParts lang={lang} t={t} />;
}

/**
 * Everything a teacher edits about their page (DESIGN.md §6 Teacher, My teacher page): a state notice,
 * then cards. Used by the page itself, and by the modal that "Edit my page" opens on the home
 * (`inModal`: no page head, the person stays where they are).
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
  const p = t.teacherPage;
  const profile = result.state === "ready" ? result.data : null;

  let body;
  if (result.state === "error" && !signedOut) {
    const student = result.error instanceof ApiError && result.error.status === 403;
    body = student ? <Notice>{p.onlyTeachers}</Notice> : <Problem error={result.error} t={t} retry={mine.reload} />;
  } else if (subjects.result.state === "error") {
    body = <Problem error={subjects.result.error} t={t} retry={subjects.reload} />;
  } else if (!profile || subjects.result.state !== "ready") {
    body = (
      <div role="status" aria-label={t.common.loading} className="flex flex-col gap-6">
        <Skeleton className="h-14" />
        <Skeleton className="h-40 rounded-lg" />
        <Skeleton className="h-96 rounded-lg" />
      </div>
    );
  } else {
    const { status, rejectionReason } = profile;
    body = (
      <>
        <Notice kind={status === "rejected" ? "error" : status === "approved" ? "success" : "info"}>
          {p.status[status]}
          {rejectionReason && (
            <span className="block">
              {p.reason} <bdi>{rejectionReason}</bdi>
            </span>
          )}
        </Notice>
        <Photo t={t} profile={profile} onSaved={mine.set} />
        <Details lang={lang} t={t} profile={profile} subjects={subjects.result.data.items} onChange={setChanged} onSaved={mine.set} />
        {(status === "draft" || status === "rejected") && (
          <>
            <IdDocument lang={lang} t={t} profile={profile} onSaved={mine.set} />
            <Sample lang={lang} t={t} profile={profile} onSaved={mine.set} />
            <Send t={t} profile={profile} changed={changed} onSaved={mine.set} inModal={inModal} />
          </>
        )}
      </>
    );
  }

  if (inModal) return body;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={p.title} badge={profile && <Badge tone={teacherTone[profile.status]}>{t.teacherHome.badge[profile.status]}</Badge>}>
        {profile?.status === "approved" && (
          <ButtonLink look="secondary" href={`/${lang}/teachers/${profile.id}`}>
            {p.view}
          </ButtonLink>
        )}
      </PageHead>
      {body}
    </div>
  );
}

function Photo({ t, profile, onSaved }: PartProps) {
  const ready = useReady();
  const upload = useRequest();
  const removal = useRequest();
  const [confirming, setConfirming] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const p = t.teacherPage;
  return (
    <Card title={p.photo}>
      <div className="flex flex-wrap items-center gap-4">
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
              if (file)
                void upload.run(async () => {
                  onSaved(await sendPhoto<MyTeacherProfile>(`${PATH}/photo`, file));
                  toast(p.photoSaved);
                });
            }}
          />
          <Button look="secondary" icon="upload" disabled={!ready || upload.pending} onClick={() => input.current?.click()}>
            {upload.pending ? p.uploading : profile.photo ? p.changePhoto : p.choosePhoto}
          </Button>
          {profile.photo && !upload.pending && (
            <Button look="dangerGhost" icon="trash" onClick={() => setConfirming(true)}>
              {p.removePhoto}
            </Button>
          )}
        </div>
      </div>
      <p className="text-small text-muted">{p.photoHint}</p>
      {upload.error !== null && <Notice kind="error">{errorText(upload.error, t.errors)}</Notice>}
      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={p.removePhotoTitle}
        text={p.removePhotoText}
        confirm={p.removePhoto}
        pending={removal.pending}
        error={removal.error}
        t={t}
        onConfirm={() =>
          removal.run(async () => {
            onSaved(await api<MyTeacherProfile>("DELETE", `${PATH}/photo`));
            setConfirming(false);
            toast(p.photoRemoved);
          })
        }
      />
    </Card>
  );
}

/** Arabic and Persian digits become 0-9. */
const toDigits = (text: string) => text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));

function Details({ lang, t, profile, subjects, onChange, onSaved }: PartProps & PageTexts & { subjects: Subject[]; onChange: (changed: boolean) => void }) {
  const { pending, error, run } = useRequest();
  const [picked, setPicked] = useState(() => profile.subjects.map(({ id }) => id));
  // A subject that admins have hidden stays available to a teacher who has it.
  const options = [...subjects, ...profile.subjects.filter(({ id }) => !subjects.some((subject) => subject.id === id))];
  const p = t.teacherPage;
  return (
    <Card title={p.details}>
      {profile.status === "approved" && <p className="text-small text-muted">{p.liveChanges}</p>}
      <div onChange={() => onChange(true)}>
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
              toast(t.common.saved);
            })
          }
        >
          <TextArea name="bio" label={p.bio} hint={p.bioHint} defaultValue={profile.bio} maxLength={1500} />
          <Field t={t} name="school" label={p.school} defaultValue={profile.school} required={false} maxLength={120} />
          <Field
            t={t}
            name="years"
            label={p.yearsExperience}
            defaultValue={profile.yearsExperience ?? ""}
            required={false}
            inputMode="numeric"
            pattern="\s*[0-9٠-٩۰-۹]{1,2}\s*"
            className="max-w-24"
          />
          <fieldset>
            <legend className="text-label font-bold">{p.subjects}</legend>
            <p className="mb-2 text-small text-muted">{p.subjectsHint}</p>
            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
              {options.map(({ id, name }) => (
                <label
                  key={id}
                  className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-2 text-label font-normal transition-colors hover:border-primary has-checked:border-primary has-checked:bg-surface-soft has-checked:font-bold has-disabled:cursor-default has-disabled:opacity-60"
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
        </Form>
      </div>
    </Card>
  );
}

/** The file goes to private storage. The teacher can replace it, never see it again. */
function IdDocument({ lang, t, profile, onSaved }: PartProps & PageTexts) {
  const { pending, error, run } = useRequest();
  // A new picker after every try, so the same file can be picked again after a failure.
  const [attempt, setAttempt] = useState(0);
  const { idDocument } = profile;
  const p = t.teacherPage;
  const date = (iso: string) => new Intl.DateTimeFormat(lang === "ar" ? "ar-SD" : "en-GB", { dateStyle: "medium" }).format(new Date(iso));
  return (
    <Card title={p.idDocument}>
      <p>{p.idDocumentText}</p>
      {idDocument && <Notice kind="success">{p.idDocumentSent.replace("{date}", date(idDocument.uploadedAt))}</Notice>}
      {pending ? (
        <div role="status" className="flex flex-col gap-2 rounded-md border-2 border-dashed border-primary bg-surface-soft px-4 py-6 text-center font-bold text-primary">
          {p.uploadingFile}
        </div>
      ) : (
        <FilePicker
          key={attempt}
          label={idDocument ? p.replaceIdDocument : p.chooseIdDocument}
          choose={p.chooseIdDocument}
          hint={p.idDocumentHint}
          accept={[...ID_DOCUMENT_TYPES, ".heic", ".heif"].join(",")}
          name="idDocument"
          onPick={(file) => {
            if (!file) return;
            void run(async () => {
              try {
                onSaved(await sendIdDocument(file));
                toast(p.fileSaved);
              } finally {
                setAttempt((n) => n + 1);
              }
            });
          }}
        />
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </Card>
  );
}

const SAMPLES = `${PATH}/sample-lessons?limit=50`;
type SamplePage = { items: SampleLesson[]; nextCursor: string | null };

/** One of the teacher's own ready lessons: the Taleem team plays it instead of a separate upload. */
function Sample({ lang, t, profile, onSaved }: PartProps & PageTexts) {
  const choices = useLoad<SamplePage>(SAMPLES);
  const [more, setMore] = useState<SamplePage | null>(null);
  const { pending, error, run } = useRequest();
  const [picked, setPicked] = useState(profile.sampleLesson?.id ?? "");
  const { sampleLesson } = profile;
  const p = t.teacherPage;
  let body;
  if (choices.result.state === "loading") body = <Skeleton className="h-[52px]" />;
  else if (choices.result.state === "error") body = <Problem error={choices.result.error} t={t} retry={choices.reload} />;
  else {
    const items = [...choices.result.data.items, ...(more?.items ?? [])];
    const cursor = more ? more.nextCursor : choices.result.data.nextCursor;
    // The saved sample may no longer be among the ready lessons: then the first one is shown, and chosen.
    const current = items.some(({ id }) => id === picked) ? picked : (items[0]?.id ?? "");
    const label = (lesson: SampleLesson) => `${lesson.title} · ${lesson.courseTitle}${lesson.durationSeconds ? ` · ${clock(lesson.durationSeconds)}` : ""}`;
    body =
      items.length === 0 ? (
        <>
          <p className="text-muted">{p.sampleNone}</p>
          <ButtonLink look="secondary" icon="plus" className="self-start" href={`/${lang}/account/courses`}>
            {p.addLesson}
          </ButtonLink>
        </>
      ) : (
        <div className="flex max-w-[640px] flex-col gap-3">
          <Select label={p.samplePick} value={current} onChange={(event) => setPicked(event.target.value)} options={items.map((lesson) => [lesson.id, label(lesson)])} />
          <div className="flex flex-wrap gap-2">
            <Button
              look="secondary"
              disabled={pending || current === sampleLesson?.id}
              onClick={() =>
                run(async () => {
                  onSaved(await api<MyTeacherProfile>("PUT", `${PATH}/sample-lesson`, { lessonId: current }));
                  toast(p.sampleSaved);
                })
              }
            >
              {pending ? t.common.loading : p.sampleChoose}
            </Button>
            {cursor && (
              <Button
                look="ghost"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const page = await api<SamplePage>("GET", `${SAMPLES}&cursor=${cursor}`);
                    setMore({ items: [...(more?.items ?? []), ...page.items], nextCursor: page.nextCursor });
                  })
                }
              >
                {p.moreLessons}
              </Button>
            )}
          </div>
        </div>
      );
  }
  return (
    <Card title={p.sampleLesson}>
      <p>{p.sampleText}</p>
      {sampleLesson && (
        <Notice kind="success">
          <bdi>{p.sampleChosen.replace("{title}", sampleLesson.title).replace("{course}", sampleLesson.courseTitle)}</bdi>
        </Notice>
      )}
      {body}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
    </Card>
  );
}

/** What is still missing, then the one button that sends the page to the Taleem team. */
function Send({ t, profile, changed, onSaved, inModal }: PartProps & { changed: boolean; inModal: boolean }) {
  const { pending, error, run } = useRequest();
  const complete = profile.missing.length === 0;
  const p = t.teacherPage;
  return (
    <Card title={p.sendTitle}>
      {complete ? (
        <p>{changed ? p.saveFirst : p.ready}</p>
      ) : (
        <div>
          <p>{p.missingTitle}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {profile.missing.map((part) => (
              <li key={part} className="flex items-start gap-2">
                <span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-muted" />
                {p.missing[part]}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error !== null && <Notice kind="error">{errorText(error, t.errors)}</Notice>}
      <Button
        className="self-start max-sm:w-full"
        disabled={!complete || changed || pending}
        onClick={() =>
          run(async () => {
            onSaved(await api<MyTeacherProfile>("POST", `${PATH}/submit`));
            toast(p.sent);
            if (!inModal) window.scrollTo({ top: 0 }); // to the new state
          })
        }
      >
        {pending ? t.common.loading : p.submit}
      </Button>
    </Card>
  );
}
