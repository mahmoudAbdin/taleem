"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import type { Dictionary, Locale } from "@/i18n";
import { api, type User } from "@/lib/api";
import { isSignedOut, openFresh, useMe, useRequest } from "@/lib/hooks";
import { Icon, type IconName } from "./icons";
import { pageWidth, Skeleton } from "./ui";

/** `also`: other pages this item is current for, such as a course reached from Teachers. */
type Item = [path: string, label: string, icon: IconName, also?: string[]];

function items(role: User["role"], n: Dictionary["nav"]): Item[] {
  if (role === "teacher")
    return [
      ["/account", n.home, "home"],
      ["/account/courses", n.courses, "book"],
      ["/account/teacher-page", n.teacherPage, "teacher"],
      ["/account/settings", n.settings, "settings"],
    ];
  if (role === "admin")
    return [
      ["/admin", n.home, "home"],
      ["/admin/teachers", n.teachers, "users", ["/admin/courses"]],
      ["/admin/subjects", n.subjects, "book"],
      ["/account/settings", n.settings, "settings"],
    ];
  return [
    ["/account", n.home, "home"],
    ["/account/learning", n.learning, "student"],
    ["/teachers", n.findTeacher, "search"],
    ["/account/settings", n.settings, "settings"],
  ];
}

/** Pages a signed-out person may open inside these areas. */
const open = ["/admin/join"];

/**
 * Every account and admin screen sits in this (DESIGN.md §3 App shell): a side navigation from
 * 1024px, a row of tabs on phones. It sends signed-out people to log in.
 */
export function AppShell({ lang, t, children }: { lang: Locale; t: Dictionary; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname().replace(/^\/(ar|en)(?=\/|$)/, "");
  const free = open.some((page) => path.startsWith(page));
  const me = useMe();
  const signedOut = me.result.state === "error" && isSignedOut(me.result.error);
  useEffect(() => {
    if (signedOut && !free) router.replace(`/${lang}/sign-in`);
  }, [signedOut, free, router, lang]);
  if (free) return <>{children}</>;

  const user = me.result.state === "ready" ? me.result.data.user : null;
  const links = user ? items(user.role, t.nav) : [];
  // The longest matching item is the current one ("/account/courses" over "/account").
  const under = (base: string) => path === base || path.startsWith(`${base}/`);
  const current =
    links.find(([, , , also]) => also?.some(under))?.[0] ??
    links.reduce<string | null>((best, [href]) => (under(href) && href.length > (best?.length ?? 0) ? href : best), null);

  return (
    <>
      <Tabs lang={lang} t={t} links={links} current={current} loading={!user} />
      <div className={`${pageWidth} flex flex-1 flex-col py-6 lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:py-8`}>
        <aside className="sticky top-24 hidden flex-col gap-1 rounded-lg border border-line bg-surface p-3 lg:flex">
          {user ? (
            <>
              <div className="mb-2 flex items-center gap-3 border-b border-line px-2 pb-4">
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-accent font-bold text-ink">
                  {[...user.name][0]}
                </span>
                <span className="min-w-0">
                  <bdi className="block truncate font-bold">{user.name}</bdi>
                  <span className="block text-small text-muted">{t.account[user.role]}</span>
                </span>
              </div>
              <nav aria-label={t.nav.label} className="flex flex-col gap-1">
                {links.map(([href, label, icon]) => (
                  <NavLink key={href} href={`/${lang}${href}`} label={label} icon={icon} current={href === current} />
                ))}
              </nav>
              <SignOut lang={lang} t={t} />
            </>
          ) : (
            <div className="flex flex-col gap-3 p-2">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          )}
        </aside>
        <main className="flex min-w-0 flex-col gap-6">{children}</main>
      </div>
    </>
  );
}

function NavLink({ href, label, icon, current }: { href: string; label: string; icon: IconName; current: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-md px-3 text-label transition-colors ${
        current ? "bg-surface-soft font-bold text-primary before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-primary" : "font-normal hover:bg-background"
      }`}
    >
      <Icon name={icon} size={20} className={current ? "text-primary" : "text-muted"} />
      {label}
    </Link>
  );
}

/** Phones and tablets: the same items as tabs under the top bar. */
function Tabs({ lang, t, links, current, loading }: { lang: Locale; t: Dictionary; links: Item[]; current: string | null; loading: boolean }) {
  const marked = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    marked.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current]);
  return (
    <nav aria-label={t.nav.label} className="sticky top-16 z-10 border-b border-line bg-surface lg:hidden">
      <div className="mx-auto flex max-w-[1160px] gap-1 overflow-x-auto px-3">
        {loading && <Skeleton className="my-2 h-9 w-64" />}
        {links.map(([href, label, icon]) => (
          <Link
            key={href}
            ref={href === current ? marked : undefined}
            href={`/${lang}${href}`}
            aria-current={href === current ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 border-b-[3px] px-3 text-label whitespace-nowrap ${
              href === current ? "border-primary font-bold text-primary" : "border-transparent font-normal text-muted"
            }`}
          >
            <Icon name={icon} size={20} />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

function SignOut({ lang, t }: { lang: Locale; t: Dictionary }) {
  const { pending, run } = useRequest();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        run(async () => {
          await api("POST", "/auth/sign-out");
          openFresh(`/${lang}`);
        })
      }
      className="mt-2 flex min-h-11 items-center gap-3 rounded-md border-t border-line px-3 pt-2 text-label font-normal text-muted transition-colors hover:bg-background hover:text-primary disabled:opacity-50"
    >
      <Icon name="signOut" size={20} />
      {t.nav.signOut}
    </button>
  );
}
