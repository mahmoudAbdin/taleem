import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, type IconName, subjectIcon } from "@/components/icons";
import { CourseItem } from "@/components/course";
import { TeacherPhoto, yearsText } from "@/components/teacher";
import { ButtonLink, Card, EmptyState } from "@/components/ui";
import { getTexts } from "@/i18n";
import { getTeacher, getTeacherCourses } from "@/lib/public-api";

type Props = PageProps<"/[lang]/teachers/[id]">;

async function load(params: Props["params"]) {
  const [texts, { id }] = await Promise.all([getTexts(params), params]);
  const teacher = await getTeacher(id);
  // Also for teachers who are not approved: nothing says that they exist.
  if (!teacher) notFound();
  return { ...texts, teacher };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { teacher } = await load(params);
  return { title: teacher.name, description: teacher.bio.slice(0, 160) };
}

export default function Page({ params }: Props) {
  return (
    <main className="flex-1">
      <Suspense fallback={<div aria-busy="true" className="h-64 bg-primary" />}>
        <TeacherPage params={params} />
      </Suspense>
    </main>
  );
}

/** The content width (DESIGN.md §3), as `pageWidth` in ui.tsx. */
const wide = "mx-auto w-full max-w-[1160px] px-5 lg:px-6";

/** A teacher (DESIGN.md §6 Public): dark green top with photo and facts, the bio in a card, their courses as a grid of cards. */
async function TeacherPage({ params }: Pick<Props, "params">) {
  const { lang, t, teacher } = await load(params);
  const { name, bio, school, yearsExperience, subjects } = teacher;
  const courses = await getTeacherCourses(teacher.id);
  return (
    <>
      <div className="bg-primary text-on-primary">
        <div className={`${wide} pt-4 pb-8 md:pt-6 md:pb-12`}>
          <nav aria-label={t.teachers.all} className="text-small">
            <Link href={`/${lang}/teachers`} className="inline-flex min-h-11 items-center gap-1 font-bold underline-offset-4 hover:underline">
              <Icon name="back" size={20} className="rtl:-scale-x-100" />
              {t.teachers.all}
            </Link>
          </nav>
          <div className="mt-2 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
            <TeacherPhoto teacher={teacher} size={144} className="ring-4 ring-on-primary/15" />
            <div className="min-w-0">
              <h1 className="text-[26px] leading-[1.4] font-bold break-words sm:text-heading md:text-[44px] md:leading-[1.35]">
                <bdi>{name}</bdi>
              </h1>
              <ul className="mt-2 flex flex-col gap-1">
                {yearsExperience !== null && <Fact icon="progress">{yearsText(yearsExperience, lang, t.teachers)}</Fact>}
                {school && (
                  <Fact icon="school">
                    <bdi>{school}</bdi>
                  </Fact>
                )}
                <Fact icon="verified">{t.teachers.approved}</Fact>
              </ul>
              {subjects.length > 0 && (
                <ul aria-label={t.common.subjects} className="mt-4 flex flex-wrap gap-2">
                  {subjects.map((subject) => (
                    <li key={subject.id}>
                      <Link
                        href={`/${lang}/teachers?subject=${subject.id}`}
                        className="flex min-h-10 items-center gap-2 rounded-md bg-on-primary/10 px-3 text-label transition-colors duration-150 hover:bg-on-primary/20"
                      >
                        <Icon name={subjectIcon(subject.id)} size={20} className="text-accent" />
                        {subject.name[lang]}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className={`${wide} flex flex-col gap-8 py-6 md:py-10`}>
        <Card title={t.teachers.about}>
          <p dir="auto" className="max-w-[65ch] break-words whitespace-pre-line">
            {bio}
          </p>
        </Card>
        <section aria-labelledby="teacher-courses" className="flex flex-col gap-4">
          <h2 id="teacher-courses" className="text-title font-bold">
            {t.teachers.courses}
            {courses.length > 0 && <span className="ms-2 text-small font-normal text-muted">({courses.length})</span>}
          </h2>
          {courses.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface">
              <EmptyState icon="book" title={t.teachers.noCourses}>
                <ButtonLink look="secondary" href={`/${lang}/teachers`}>
                  {t.teachers.all}
                </ButtonLink>
              </EmptyState>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {courses.map((course) => (
                <CourseItem key={course.id} lang={lang} t={t} course={course} heading="h3" />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name={icon} className="mt-0.5 text-accent" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}
