import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CourseCover } from "@/components/course";
import { Icon, subjectIcon } from "@/components/icons";
import { TextLink } from "@/components/ui";
import { getTexts } from "@/i18n";
import { getCourse } from "@/lib/public-api";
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

const wide = "mx-auto w-full max-w-[1160px] px-5 md:px-6";

async function CoursePage({ params }: Pick<Props, "params">) {
  const { lang, t, course } = await load(params);
  const { title, subject, teacher, description, lessons, freeLessons } = course;
  return (
    <>
      <div className="bg-primary text-on-primary">
        <div className={`${wide} grid items-center gap-6 py-8 md:grid-cols-[1fr_minmax(0,400px)] md:gap-12 md:py-12`}>
          <div className="min-w-0 max-md:order-last">
            <h1 className="text-heading font-bold break-words md:text-[44px] md:leading-[1.35]">
              <bdi>{title}</bdi>
            </h1>
            <p className="mt-2 flex items-center gap-2">
              <Icon name={subjectIcon(subject.id)} className="text-accent" />
              {subject.name[lang]}
            </p>
            <p className="flex items-center gap-2">
              <Icon name="teacher" className="text-accent" />
              <Link href={`/${lang}/teachers/${teacher.id}`} className="flex min-h-12 min-w-0 items-center break-words underline underline-offset-4">
                <bdi>{teacher.name}</bdi>
              </Link>
            </p>
            <p className="flex items-center gap-2">
              <Icon name="play" className="text-accent" />
              {t.courses.lessonCount.replace("{n}", String(lessons.length))}
              {freeLessons > 0 && ` · ${t.courses.freeCount.replace("{n}", String(freeLessons))}`}
            </p>
          </div>
          <CourseCover course={course} eager sizes="(min-width: 768px) 400px, 100vw" className="rounded-md" />
        </div>
      </div>
      <div className={`${wide} grid gap-8 py-8 lg:grid-cols-[1fr_1fr] lg:gap-12 lg:py-12`}>
        <section>
          <h2 className="text-title font-bold">{t.courses.about}</h2>
          <p dir="auto" className="mt-2 max-w-[65ch] break-words whitespace-pre-line">
            {description}
          </p>
        </section>
        <section>
          <h2 className="mb-3 text-title font-bold">{t.courses.lessons}</h2>
          <Lessons key={course.id} lang={lang} t={t} courseId={course.id} teacher={teacher.name} lessons={lessons} />
          <p className="mt-4">
            <TextLink href={`/${lang}/courses`}>{t.courses.all}</TextLink>
          </p>
        </section>
      </div>
    </>
  );
}
