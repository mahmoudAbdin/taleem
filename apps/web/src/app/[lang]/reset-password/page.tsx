import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { ResetPassword } from "./reset-password";

export async function generateMetadata({ params }: PageProps<"/[lang]/reset-password">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.reset.title };
}

export default async function Page({ params }: PageProps<"/[lang]/reset-password">) {
  const { lang, t } = await getTexts(params);
  return <ResetPassword lang={lang} t={t} />;
}
