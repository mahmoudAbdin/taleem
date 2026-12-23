import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { SignIn } from "./sign-in";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-in">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.signIn.title };
}

export default async function Page({ params }: PageProps<"/[lang]/sign-in">) {
  const { lang, t } = await getTexts(params);
  return <SignIn lang={lang} t={t} />;
}
