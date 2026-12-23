"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { Badge, Button, ButtonLink, Card, EmptyState, Modal, Notice, PageHead, Problem, ProgressBar, Skeleton } from "@/components/ui";
import type { MyCourseCard, MyTeacherProfile, User } from "@/lib/api";
import { isSignedOut, useLoad, useMe } from "@/lib/hooks";
import type { PageTexts } from "@/lib/page-props";
import { CourseTile, NewCourseButton } from "./courses/my-courses";
import { LearningCard, LearningEmpty, type LearningPage, LearningSkeleton, learningGrid } from "./learning/my-learning";
import { TeacherPageParts, teacherTone } from "./teacher-page/editor";

/** The home of the signed-in area (DESIGN.md §6): what the person has and what to do next. Settings live in /account/settings. */
export function Account({ lang, t }: PageTexts) {
  const router = useRouter();
  const { result, reload } = useMe();
  const admin = result.state === "ready" && result.data.user.role === "admin";
  useEffect(() => {
    // Admins have their own home.
    if (admin) router.replace(`/${lang}/admin`);
  }, [admin, router, lang]);

  if (result.state === "error" && !isSignedOut(result.error)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHead title={t.account.title} />
        <Problem error={result.error} t={t} retry={reload} />
      </div>
    );
  }
  // The shell sends signed-out people to log in; until then, and for admins on their way, the shape of the page.
  if (result.state !== "ready" || admin) return <HomeSkeleton label={t.common.loading} />;
  const { user } = result.data;
  if (user.role === "teacher") return <TeacherHome lang={lang} t={t} user={user} />;
  return <StudentHome lang={lang} t={t} user={user} />;
}

type UserProps = PageTexts & { user: User };

const hello = (t: PageTexts["t"], user: User) => <bdi>{t.account.hello.replace("{name}", user.name)}</bdi>;

function HomeSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-64 max-w-full" />
        <Skeleton className="h-5 w-48 max-w-full" />
      </div>
      <Skeleton className="h-64 rounded-lg" />
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}

/** "Your email isn't verified", with the way to verify it. */
function VerifyEmail({ lang, t, user }: UserProps) {
  if (user.emailVerified && !user.pendingEmail) return null;
  return (
    <Notice>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p>
          {user.pendingEmail ? (
            <>
              {t.account.pending}{" "}
              <bdi dir="ltr" className="break-all">
                {user.pendingEmail}
              </bdi>
            </>
          ) : (
            t.account.unverified
          )}
        </p>
        <ButtonLink look="secondary" size="sm" href={`/${lang}/verify-email`} className="shrink-0">
          {t.account.verifyNow}
        </ButtonLink>
      </div>
    </Notice>
  );
}

/* ---------- Students ---------- */

function StudentHome({ lang, t, user }: UserProps) {
  const learning = useLoad<LearningPage>("/me/learning");
  const m = t.learning;
  const items = learning.result.state === "ready" ? learning.result.data.items : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={hello(t, user)}>
        <ButtonLink look="secondary" icon="search" href={`/${lang}/teachers`}>
          {t.nav.findTeacher}
        </ButtonLink>
      </PageHead>
      <VerifyEmail lang={lang} t={t} user={user} />
      <Card
        title={m.continueTitle}
        actions={
          items && items.length > 3 && (
            <ButtonLink look="secondary" size="sm" href={`/${lang}/account/learning`}>
              {m.seeAll}
            </ButtonLink>
          )
        }
      >
        {learning.result.state === "loading" && <LearningSkeleton label={t.common.loading} />}
        {learning.result.state === "error" && <Problem error={learning.result.error} t={t} retry={learning.reload} />}
        {items && items.length === 0 && <LearningEmpty lang={lang} t={t} />}
        {items && items.length > 0 && (
          <ul className={learningGrid}>
            {items.slice(0, 3).map((item) => (
              <LearningCard key={item.course.id} lang={lang} t={t} item={item} heading="h3" />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------- Teachers ---------- */

type CoursePage = { items: MyCourseCard[]; nextCursor: string | null };

/** A teacher's home: page state, the next step to approval, and their courses (DESIGN.md §6 Teacher, Home). */
function TeacherHome({ lang, t, user }: UserProps) {
  const mine = useLoad<MyTeacherProfile>("/me/teacher-profile");
  const courses = useLoad<CoursePage>("/me/courses");
  const profile = mine.result.state === "ready" ? mine.result.data : null;
  const [editing, setEditing] = useState(false);
  const edit = () => setEditing(true);
  const h = t.teacherHome;
  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={hello(t, user)}
        badge={profile && <Badge tone={teacherTone[profile.status]}>{h.badge[profile.status]}</Badge>}
        text={
          <bdi dir="ltr" className="break-all">
            {user.email}
          </bdi>
        }
      >
        <NewCourseButton lang={lang} t={t} />
        <Button look="secondary" icon="edit" onClick={edit}>
          {h.editPage}
        </Button>
      </PageHead>
      <VerifyEmail lang={lang} t={t} user={user} />
      {mine.result.state === "loading" && <Skeleton className="h-64 rounded-lg" />}
      {mine.result.state === "error" && !isSignedOut(mine.result.error) && <Problem error={mine.result.error} t={t} retry={mine.reload} />}
      {profile && (
        <Steps lang={lang} t={t} user={user} profile={profile} courses={courses.result.state === "ready" ? courses.result.data.items : []} onEdit={edit} />
      )}
      <Courses lang={lang} t={t} result={courses.result} retry={courses.reload} />
      <Modal
        open={editing}
        size="lg"
        title={t.teacherPage.title}
        closeLabel={t.common.close}
        onClose={() => {
          setEditing(false);
          // The steps and the state badge follow what was saved in the modal.
          mine.reload();
        }}
      >
        <TeacherPageParts lang={lang} t={t} inModal />
      </Modal>
    </div>
  );
}

/** What is left before students can see the teacher, each step with the place to do it (DESIGN.md §4 Steps). */
function Steps({ lang, t, user, profile, courses, onEdit }: UserProps & { profile: MyTeacherProfile; courses: MyCourseCard[]; onEdit: () => void }) {
  const h = t.teacherHome;
  if (profile.status === "approved") {
    return (
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-leaf">
              <Icon name="verified" size={32} />
            </span>
            <div>
              <h2 className="text-title font-bold">{h.live}</h2>
              <p className="text-muted">{h.liveText}</p>
            </div>
          </div>
          <ButtonLink look="secondary" href={`/${lang}/teachers/${profile.id}`} className="shrink-0">
            {t.teacherPage.view}
          </ButtonLink>
        </div>
      </Card>
    );
  }
  // Steps done in the teacher page open it in the modal (href null); the others go to their screen.
  const sent = profile.status === "pending";
  const lacks = (part: MyTeacherProfile["missing"][number]) => profile.missing.includes(part);
  const steps: { label: string; done: boolean; href: string | null }[] = [
    { label: h.step.email, done: user.emailVerified, href: `/${lang}/verify-email` },
    { label: h.step.page, done: sent || !(lacks("bio") || lacks("yearsExperience") || lacks("subjects")), href: null },
    { label: h.step.lesson, done: sent || profile.sampleLesson !== null || courses.some((course) => course.lessons > 0), href: `/${lang}/account/courses` },
    { label: h.step.idDocument, done: sent || !lacks("idDocument"), href: null },
    { label: h.step.sample, done: sent || !lacks("sampleLesson"), href: null },
    { label: h.step.send, done: sent, href: null },
    { label: h.step.approved, done: false, href: null },
  ];
  const done = steps.filter((step) => step.done).length;
  const next = steps.findIndex((step) => !step.done);
  const number = (n: number) => n.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB");
  const doneText = h.stepsDone.replace("{done}", number(done)).replace("{all}", number(steps.length));
  return (
    <Card title={h.steps}>
      <ProgressBar value={(done / steps.length) * 100} label={doneText} text={doneText} />
      {profile.status === "rejected" && (
        <Notice kind="error">
          {t.teacherPage.status.rejected}
          {profile.rejectionReason && (
            <>
              {" "}
              {t.teacherPage.reason} <bdi>{profile.rejectionReason}</bdi>
            </>
          )}
        </Notice>
      )}
      {sent && <Notice>{h.waiting}</Notice>}
      <ol className="flex flex-col divide-y divide-line">
        {steps.map((step, index) => {
          const isNext = index === next;
          return (
            <li key={step.label} className="flex min-h-16 flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <span className={`flex min-w-0 flex-1 items-center gap-3 ${step.done ? "text-muted" : isNext ? "font-bold" : ""}`}>
                <span
                  aria-hidden="true"
                  className={`flex size-8 shrink-0 items-center justify-center rounded-sm text-small font-bold ${
                    step.done ? "bg-leaf text-on-primary" : isNext ? "bg-primary text-on-primary" : "bg-surface-soft text-primary"
                  }`}
                >
                  {step.done ? <Icon name="check" size={20} /> : number(index + 1)}
                </span>
                <span className="min-w-0">
                  {step.label}
                  {step.done && <span className="sr-only"> ({t.learning.finished})</span>}
                </span>
              </span>
              {isNext &&
                !sent &&
                (step.href ? (
                  <ButtonLink size="sm" href={step.href} className="shrink-0 max-sm:w-full">
                    {h.go}
                  </ButtonLink>
                ) : (
                  <Button size="sm" onClick={onEdit} className="shrink-0 max-sm:w-full">
                    {h.go}
                  </Button>
                ))}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const courseGrid = "grid gap-5 sm:grid-cols-2 lg:grid-cols-3";

/** The first six courses as cards, with the way to all of them. */
function Courses({ lang, t, result, retry }: PageTexts & { result: ReturnType<typeof useLoad<CoursePage>>["result"]; retry: () => void }) {
  const h = t.teacherHome;
  const items = result.state === "ready" ? result.data.items : [];
  const published = items.filter((course) => course.status === "published").length;
  const number = (n: number) => n.toLocaleString(lang === "ar" ? "ar-SD" : "en-GB");
  return (
    <Card
      title={t.myCourses.title}
      actions={
        items.length > 0 && (
          <ButtonLink look="secondary" size="sm" href={`/${lang}/account/courses`}>
            {h.allCourses}
          </ButtonLink>
        )
      }
    >
      {items.length > 0 && (
        <p className="-mt-2 text-small text-muted">
          {h.published.replace("{n}", number(published))} · {h.notPublished.replace("{n}", number(items.length - published))}
        </p>
      )}
      {result.state === "loading" && (
        <div role="status" aria-label={t.common.loading} className={courseGrid}>
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex flex-col gap-3">
              <Skeleton className="aspect-video rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      )}
      {result.state === "error" && !isSignedOut(result.error) && <Problem error={result.error} t={t} retry={retry} />}
      {result.state === "ready" && items.length === 0 && (
        <EmptyState icon="book" title={h.emptyTitle} text={h.noCourses}>
          <NewCourseButton lang={lang} t={t} />
        </EmptyState>
      )}
      {items.length > 0 && (
        <ul className={courseGrid}>
          {items.slice(0, 6).map((course) => (
            <CourseTile key={course.id} lang={lang} t={t} course={course} heading="h3" />
          ))}
        </ul>
      )}
    </Card>
  );
}
