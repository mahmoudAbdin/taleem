import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Icon, subjectIcon } from "@/components/icons";
import { CourseItem } from "@/components/course";
import { TeacherPhoto, yearsText } from "@/components/teacher";
import { TextLink } from "@/components/ui";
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

const wide = "mx-auto w-full max-w-[1160px] px-5 md:px-6";

async function TeacherPage({ params }: Pick<Props, "params">) {
  const { lang, t, teacher } = await load(params);
  const { name, bio, school, yearsExperience, subjects } = teacher;
  const courses = await getTeacherCourses(teacher.id);
  return (
    <>
      <div className="bg-primary text-on-primary">
        <div className={`${wide} flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:gap-8 md:py-12`}>
          <TeacherPhoto teacher={teacher} size={144} />
          <div className="min-w-0">
            <h1 className="text-heading font-bold break-words md:text-[44px] md:leading-[1.35]">
              <bdi>{name}</bdi>
            </h1>
            <ul className="mt-2 flex flex-col gap-1">
              {school && (
                <Fact icon="school">
                  <bdi>{school}</bdi>
                </Fact>
              )}
              {yearsExperience !== null && <Fact icon="progress">{yearsText(yearsExperience, lang, t.teachers)}</Fact>}
              <Fact icon="verified">{t.teachers.approved}</Fact>
            </ul>
          </div>
        </div>
      </div>
      <div className={`${wide} grid gap-8 py-8 lg:grid-cols-[2fr_1fr] lg:gap-12 lg:py-12`}>
        <div className="flex flex-col gap-8">
          <section>
            <h2 className="text-title font-bold">{t.teachers.about}</h2>
            <p dir="auto" className="mt-2 max-w-[65ch] break-words whitespace-pre-line">
              {bio}
            </p>
          </section>
          <section>
            <h2 className="text-title font-bold">{t.teachers.courses}</h2>
            {courses.length === 0 ? (
              <p className="mt-2 text-muted">{t.teachers.noCourses}</p>
            ) : (
              <ul className="mt-3 grid gap-3 md:grid-cols-2 md:gap-4">
                {courses.map((course) => (
                  <CourseItem key={course.id} lang={lang} t={t} course={course} heading="h3" />
                ))}
              </ul>
            )}
          </section>
        </div>
        <section>
          <h2 className="text-title font-bold">{t.common.subjects}</h2>
          <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col">
            {subjects.map((subject) => (
              <li key={subject.id}>
                <Link
                  href={`/${lang}/teachers?subject=${subject.id}`}
                  className="flex min-h-12 items-center gap-2 rounded-md bg-surface px-4 text-label font-bold transition-colors hover:bg-surface-soft"
                >
                  <Icon name={subjectIcon(subject.id)} className="text-primary" />
                  {subject.name[lang]}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4">
            <TextLink href={`/${lang}/teachers`}>{t.teachers.all}</TextLink>
          </p>
        </section>
      </div>
    </>
  );
}

function Fact({ icon, children }: { icon: "school" | "progress" | "verified"; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name={icon} className="mt-0.5 text-accent" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}
