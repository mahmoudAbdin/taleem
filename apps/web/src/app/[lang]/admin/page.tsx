import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { Admin } from "./admin";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.admin.title };
}

export default async function Page({ params }: PageProps<"/[lang]/admin">) {
  const { lang, t } = await getTexts(params);
  return <Admin lang={lang} t={t} />;
}
