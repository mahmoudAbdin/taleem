"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dictionary, Locale } from "@/i18n";
import { useMe } from "@/lib/hooks";
import { Logo } from "./logo";

/** Top bar links: normal weight, bold for the current section (DESIGN.md §3 Top bar). */
const look =
  "flex min-h-12 items-center rounded-md px-1.5 text-label font-normal sm:px-2 whitespace-nowrap underline-offset-4 transition-colors duration-150 hover:underline aria-[current]:font-bold aria-[current]:underline aria-[current]:decoration-accent aria-[current]:decoration-2";
/** These pages show the logo above their form instead (see EntryPage). */
const entryPages = ["/sign-up", "/sign-in", "/verify-email", "/forgot-password", "/reset-password"];

const usePagePath = () => usePathname().replace(/^\/(ar|en)(?=\/|$)/, "");

/** The same page in the other language. */
export function LanguageLink({ lang, t }: { lang: Locale; t: Dictionary["common"] }) {
  const other = lang === "ar" ? "en" : "ar";
  return (
    <Link href={`/${other}${usePagePath()}`} lang={other} className={look}>
      {t.switchLanguage}
    </Link>
  );
}

/** On the start page it also links to the page's parts. Signed-in people get "My account", others "Sign in". */
export function Header({ lang, brand, t }: { lang: Locale; brand: string; t: Dictionary["common"] }) {
  const path = usePagePath();
  // Pages are cached for everybody, so only the browser can tell who is signed in.
  const me = useMe();
  if (entryPages.includes(path)) return null;
  const signedIn = me.result.state === "ready";
  const start = path === "" || path === "/";
  // Inside the app shell its side menu or tabs already lead around, so the button would repeat it.
  const account = path.startsWith("/account") || path.startsWith("/admin");
  // The section the page belongs to is bold, and said to screen readers.
  const current = (section: string) => (path === section || path.startsWith(`${section}/`) ? "page" : undefined);
  return (
    <header className="sticky top-0 z-20 bg-primary text-on-primary">
      <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-3 px-5 lg:px-6">
        <Logo lang={lang} brand={brand} onDark />
        <nav aria-label={brand} className="flex min-w-0 items-center gap-1 md:gap-2">
          {start && (
            <>
              <a href="#subjects" className={`${look} max-lg:hidden`}>
                {t.subjects}
              </a>
              <a href="#students" className={`${look} max-lg:hidden`}>
                {t.forStudents}
              </a>
              <a href="#teachers" className={`${look} max-lg:hidden`}>
                {t.forTeachers}
              </a>
              <a href="#questions" className={`${look} max-lg:hidden`}>
                {t.questions}
              </a>
            </>
          )}
          <Link href={`/${lang}/teachers`} aria-current={current("/teachers")} className={`${look} ${start ? "max-lg:hidden" : ""}`}>
            {t.teachers}
          </Link>
          <Link href={`/${lang}/courses`} aria-current={current("/courses")} className={`${look} max-lg:hidden`}>
            {t.courses}
          </Link>
          {!account && (
            // Kept in place but unseen until the answer comes, so nothing jumps.
            <Link
              href={`/${lang}/${signedIn ? "account" : "sign-in"}`}
              className={`flex min-h-10 items-center rounded-md border border-on-primary/50 px-2.5 text-label font-bold sm:px-3 whitespace-nowrap transition-colors duration-150 hover:bg-on-primary hover:text-primary ${me.result.state === "loading" ? "invisible" : ""}`}
            >
              {signedIn ? t.account : t.signIn}
            </Link>
          )}
          <LanguageLink lang={lang} t={t} />
        </nav>
      </div>
    </header>
  );
}
