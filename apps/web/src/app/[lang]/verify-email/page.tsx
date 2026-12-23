import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { VerifyEmail } from "./verify-email";

export async function generateMetadata({ params }: PageProps<"/[lang]/verify-email">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.verify.title };
}

export default async function Page({ params }: PageProps<"/[lang]/verify-email">) {
  const { lang, t } = await getTexts(params);
  return <VerifyEmail lang={lang} t={t} />;
}
