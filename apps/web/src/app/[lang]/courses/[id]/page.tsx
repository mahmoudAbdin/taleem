import type { Metadata } from "next";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { clock, CourseCover } from "@/components/course";
import { Icon, subjectIcon } from "@/components/icons";
import { TeacherPhoto } from "@/components/teacher";
import { Card } from "@/components/ui";
import { getTexts } from "@/i18n";
import { getCourse, getTeacher } from "@/lib/public-api";
import { Lessons } from "./lessons";

type Props = PageProps<"/[lang]/courses/[id]">;

async function load(params: Props["params"]) {
  const [texts, { id }] = await Promise.all([getTexts(params), params]);
  const course = await getCourse(id);
  // Also for drafts and teachers who are not approved: nothing says that they exist.
  if (!course) notFound();
  return { ...texts, course };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course } = await load(params);
  return { title: course.title, description: course.description.slice(0, 160) };
}

export default function Page({ params }: Props) {
  return (
    <main className="flex-1">
      <Suspense fallback={<div aria-busy="true" className="h-64 bg-primary" />}>
        <CoursePage params={params} />
      </Suspense>
    </main>
  );
}

/** The content width (DESIGN.md §3), as `pageWidth` in ui.tsx. */
const wide = "mx-auto w-full max-w-[1160px] px-5 lg:px-6";

/** A course (DESIGN.md §6 Public): dark green top with picture, title, teacher, subject and counts; then the lessons, and the description beside them. */
async function CoursePage({ params }: Pick<Props, "params">) {
  const { lang, t, course } = await load(params);
  const { title, subject, teacher, description, lessons, freeLessons, durationSeconds } = course;
  // Only for the teacher's photo: the course page still shows without it.
  const profile = await getTeacher(teacher.id).catch((error: unknown) => {
    unstable_rethrow(error);
    if (error instanceof Error && error.name === "AbortError") throw error;
    return null;
  });
  return (
    <>
      <div className="bg-primary text-on-primary">
        <div className={`${wide} pt-4 pb-8 md:pt-6 md:pb-12`}>
          <nav aria-label={t.courses.all} className="text-small">
            <Link href={`/${lang}/courses`} className="inline-flex min-h-11 items-center gap-1 font-bold underline-offset-4 hover:underline">
              <Icon name="back" size={20} className="rtl:-scale-x-100" />
              {t.courses.all}
            </Link>
          </nav>
          <div className="mt-2 grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,400px)] md:gap-12">
            <div className="min-w-0 max-md:order-last">
              <p className="inline-flex items-center gap-2 rounded-sm bg-on-primary/10 px-2 py-0.5 text-small font-bold">
                <Icon name={subjectIcon(subject.id)} size={20} className="text-accent" />
                {subject.name[lang]}
              </p>
              <h1 className="mt-3 text-[26px] leading-[1.4] font-bold break-words sm:text-heading md:text-[44px] md:leading-[1.35]">
                <bdi>{title}</bdi>
              </h1>
              <Link
                href={`/${lang}/teachers/${teacher.id}`}
                className="group mt-4 inline-flex min-h-12 max-w-full items-center gap-3 rounded-md underline-offset-4"
              >
                <TeacherPhoto teacher={{ name: teacher.name, photo: profile?.photo ?? null }} size={40} />
                <span className="min-w-0">
                  <span className="block text-small text-on-primary/80">{t.courses.by}</span>
                  <bdi className="block font-bold break-words group-hover:underline">{teacher.name}</bdi>
                </span>
              </Link>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-small">
                <li className="flex items-center gap-2">
                  <Icon name="play" size={20} className="text-accent" />
                  {t.courses.lessonCount.replace("{n}", String(lessons.length))}
                </li>
                {freeLessons > 0 && (
                  <li className="flex items-center gap-2">
                    <Icon name="check" size={20} className="text-accent" />
                    {t.courses.freeCount.replace("{n}", String(freeLessons))}
                  </li>
                )}
                {durationSeconds > 0 && (
                  <li className="flex items-center gap-2">
                    <Icon name="plan" size={20} className="text-accent" />
                    <span>
                      {t.courses.length.split("{time}")[0]}
                      <bdi dir="ltr">{clock(durationSeconds)}</bdi>
                      {t.courses.length.split("{time}")[1]}
                    </span>
                  </li>
                )}
              </ul>
            </div>
            <CourseCover course={course} eager sizes="(min-width: 768px) 400px, 100vw" className="rounded-lg" />
          </div>
        </div>
      </div>
      <div className={`${wide} grid items-start gap-6 py-6 md:py-10 lg:grid-cols-[minmax(0,1fr)_360px]`}>
        <Lessons key={course.id} lang={lang} t={t} courseId={course.id} teacher={teacher.name} lessons={lessons} />
        <Card title={t.courses.about}>
          <p dir="auto" className="break-words whitespace-pre-line">
            {description}
          </p>
        </Card>
      </div>
    </>
  );
}
