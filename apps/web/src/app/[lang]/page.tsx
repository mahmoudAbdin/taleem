import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Scenery } from "@/components/scenery";
import { ButtonLink } from "@/components/ui";
import { getTexts } from "@/i18n";
import { home, type HomeTexts } from "@/i18n/home";
import { Calculator } from "./_start/calculator";
import { Features } from "./_start/features";
import { HeroDrawing } from "./_start/hero";
import { Steps } from "./_start/steps";
import { Subjects } from "./_start/subjects";

const wide = "mx-auto w-full max-w-[1160px] px-5 md:px-6";

/** The start page: everything Taleem v1 offers. Drawings are part of the page, with no pictures to download. */
export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang, t } = await getTexts(params);
  const h = home[lang];
  const signUp = `/${lang}/sign-up`;
  const teach = `${signUp}#role=teacher`;
  return (
    <>
      <main className="flex-1 overflow-x-clip">
        <section className="relative overflow-hidden bg-primary text-on-primary">
          <Scenery sun={false} className="absolute inset-x-0 bottom-0 h-28 md:h-44" />
          <div className={`${wide} relative grid lg:grid-cols-[1.1fr_1fr] lg:gap-8`}>
            <div className="pt-10 lg:pt-24 lg:pb-52">
              <h1 className="max-w-[16ch] text-[42px] leading-[1.3] font-bold text-balance md:text-[64px]">{h.title}</h1>
              <p className="mt-5 max-w-[46ch] md:text-[20px]">{h.text}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink look="onDark" href={signUp}>
                  {h.startStudent}
                </ButtonLink>
                <ButtonLink look="onDarkSecondary" href={teach}>
                  {h.startTeacher}
                </ButtonLink>
              </div>
            </div>
            <div className="mt-8 flex lg:mt-0">
              <HeroDrawing h={h} />
            </div>
          </div>
        </section>

        <section id="subjects" className="bg-surface py-14 md:py-24">
          <div className={wide}>
            <Heading>{h.subjects.title}</Heading>
            <p className="mt-3">{h.subjects.text}</p>
            <Subjects h={h.subjects} />
            <p className="mt-3 text-small text-muted">{h.subjects.note}</p>
            <ButtonLink href={`/${lang}/teachers`} className="mt-6">
              {t.account.findTeacher}
            </ButtonLink>
          </div>
        </section>

        <section id="students" className="py-14 md:py-24">
          <div className={wide}>
            <Heading>{h.students.title}</Heading>
            <Features h={h.students} example={h.example} />
          </div>
        </section>

        <section id="teachers" className="bg-primary py-14 text-on-primary md:py-24">
          <div className={wide}>
            <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
              <div>
                <Heading>{h.teachers.title}</Heading>
                <p className="mt-4 max-w-[52ch]">{h.teachers.text}</p>
                <Profile h={h} />
              </div>
              <div className="reveal">
                <Calculator h={h.teachers.calculator} />
                <ButtonLink look="onDark" href={teach} className="mt-4 w-full">
                  {h.startTeacher}
                </ButtonLink>
              </div>
            </div>
            <ul className="mt-12 grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
              {h.teachers.items.map(([title, text]) => (
                <li key={title} className="reveal border-t-4 border-leaf pt-4">
                  <h3 className="text-title font-bold">{title}</h3>
                  <p className="mt-1">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-surface py-14 md:py-24">
          <div className={wide}>
            <Heading>{h.steps.title}</Heading>
            <Steps h={h.steps} />
          </div>
        </section>

        <section className="bg-surface-soft py-14 md:py-20">
          <div className={wide}>
            <Heading>{h.promises.title}</Heading>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(h.promises.items).map(([icon, [title, text]]) => (
                <li key={icon} className="reveal">
                  <span className="flex size-14 items-center justify-center rounded-md bg-primary text-accent">
                    <Icon name={icon as IconName} size={32} />
                  </span>
                  <h3 className="mt-4 text-title font-bold">{title}</h3>
                  <p className="mt-1">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="questions" className="py-14 md:py-24">
          <div className={`${wide} grid gap-10 lg:grid-cols-[3fr_2fr] lg:gap-16`}>
            <div>
              <Heading>{h.questions.title}</Heading>
              <div className="mt-6 flex flex-col gap-2">
                {h.questions.items.map(([question, answer]) => (
                  <details key={question} className="group rounded-md bg-surface">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md px-5 py-3 font-bold [&::-webkit-details-marker]:hidden">
                      {question}
                      <span aria-hidden="true" className="text-heading leading-none text-primary transition-transform group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="px-5 pb-5">{answer}</p>
                  </details>
                ))}
              </div>
            </div>
            <div className="reveal self-start rounded-md bg-accent p-6">
              <h2 className="text-heading font-bold">{h.later.title}</h2>
              <p>{h.later.text}</p>
              <ul className="mt-5 flex flex-col gap-4">
                {Object.entries(h.later.items).map(([icon, text]) => (
                  <li key={icon} className="flex items-center gap-4 font-bold">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary">
                      <Icon name={icon as IconName} size={28} />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-primary text-on-primary">
          <div className={`${wide} pt-14 text-center md:pt-24`}>
            <h2 className="text-[38px] leading-[1.3] font-bold text-balance md:text-[56px]">{h.end.title}</h2>
            <p className="mt-2">{h.end.text}</p>
            <ButtonLink look="onDark" href={signUp} className="mt-6">
              {h.startStudent}
            </ButtonLink>
          </div>
          <Scenery className="mt-10 h-32 md:h-48" />
        </section>
      </main>
      <footer className="bg-ink text-on-primary">
        <div className={`${wide} flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-6`}>
          <div>
            <Logo lang={lang} brand={t.brand} onDark />
            <p className="text-small">{h.footer}</p>
          </div>
          <nav className="flex flex-wrap gap-x-6 text-label [&_a]:flex [&_a]:min-h-12 [&_a]:items-center [&_a]:underline-offset-4 [&_a:hover]:underline">
            <a href="#subjects">{t.common.subjects}</a>
            <a href="#students">{t.common.forStudents}</a>
            <a href="#teachers">{t.common.forTeachers}</a>
            <a href="#questions">{t.common.questions}</a>
            <Link href={`/${lang}/teachers`}>{t.common.teachers}</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="max-w-[24ch] text-heading font-bold text-balance md:text-[44px] md:leading-[1.35]">{children}</h2>;
}

/** A drawing of a teacher's public page. */
function Profile({ h }: { h: HomeTexts }) {
  const { profile } = h.teachers;
  return (
    <div aria-hidden="true" className="reveal mt-8 rounded-md bg-pine p-5">
      <p className="text-small">{h.example}</p>
      <div className="mt-2 flex items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-sm bg-accent text-heading font-bold text-ink">
          {h.students.search.results[0][0]}
        </span>
        <div>
          <p className="text-title font-bold">{profile.name}</p>
          <p>{profile.job}</p>
        </div>
        <span className="ms-auto flex items-center gap-2 text-small font-bold text-accent max-sm:hidden">
          <Icon name="verified" />
          {profile.approved}
        </span>
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-2 text-small font-bold">
        {profile.courses.map((course) => (
          <li key={course} className="rounded-md bg-primary px-3 py-4">
            <Icon name="play" className="mb-2 text-accent" />
            {course}
          </li>
        ))}
      </ul>
    </div>
  );
}
