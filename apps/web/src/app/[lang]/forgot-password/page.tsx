import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { ForgotPassword } from "./forgot-password";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot-password">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.forgot.title };
}

export default async function Page({ params }: PageProps<"/[lang]/forgot-password">) {
  const { lang, t } = await getTexts(params);
  return <ForgotPassword lang={lang} t={t} />;
}
