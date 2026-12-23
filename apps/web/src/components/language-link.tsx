"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n";

/** The same page in the other language. */
export function LanguageLink({ lang, label }: { lang: Locale; label: string }) {
  const other = lang === "ar" ? "en" : "ar";
  const rest = usePathname().replace(/^\/(ar|en)(?=\/|$)/, "");
  return (
    <Link href={`/${other}${rest}`} lang={other} className="flex min-h-12 items-center px-2 text-label underline-offset-4 hover:underline">
      {label}
    </Link>
  );
}
