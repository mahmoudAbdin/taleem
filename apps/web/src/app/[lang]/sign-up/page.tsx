import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { SignUp } from "./sign-up";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-up">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.signUp.title };
}

export default async function Page({ params }: PageProps<"/[lang]/sign-up">) {
  const { lang, t } = await getTexts(params);
  return <SignUp lang={lang} t={t} />;
}
