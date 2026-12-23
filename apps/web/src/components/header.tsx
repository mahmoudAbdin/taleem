"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dictionary, Locale } from "@/i18n";
import { useMe } from "@/lib/hooks";
import { Logo } from "./logo";

const look = "flex min-h-12 items-center px-2 text-label underline-offset-4 hover:underline";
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
  const account = path.startsWith("/account");
  return (
    <header className="sticky top-0 z-20 bg-primary text-on-primary">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between px-5 py-2 md:px-6">
        <Logo lang={lang} brand={brand} onDark />
        <nav className="flex items-center gap-1 md:gap-3">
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
          <Link href={`/${lang}/teachers`} className={`${look} ${start ? "max-lg:hidden" : ""}`}>
            {t.teachers}
          </Link>
          <Link href={`/${lang}/courses`} className={`${look} max-lg:hidden`}>
            {t.courses}
          </Link>
          {!account && (
            // Kept in place but unseen until the answer comes, so nothing jumps.
            <Link
              href={`/${lang}/${signedIn ? "account" : "sign-in"}`}
              className={`${look} ${me.result.state === "loading" ? "invisible" : ""}`}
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
