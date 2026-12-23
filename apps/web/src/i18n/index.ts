import { notFound } from "next/navigation";
import { ar, type Dictionary } from "./ar";
import { en } from "./en";

export type { Dictionary };
export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];

/** The page's language and its texts. Any other first part of the address is "not found". */
export async function getTexts(params: Promise<{ lang: string }>): Promise<{ lang: Locale; t: Dictionary }> {
  const { lang } = await params;
  if (lang !== "ar" && lang !== "en") notFound();
  return { lang, t: lang === "ar" ? ar : en };
}
