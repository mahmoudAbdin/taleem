import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { Account } from "./account";

export async function generateMetadata({ params }: PageProps<"/[lang]/account">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.account.title };
}

export default async function Page({ params }: PageProps<"/[lang]/account">) {
  const { lang, t } = await getTexts(params);
  return <Account lang={lang} t={t} />;
}
