import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { JoinAdmin } from "./join";

export async function generateMetadata({ params }: PageProps<"/[lang]/admin/join">): Promise<Metadata> {
  return { title: (await getTexts(params)).t.admin.joinTitle };
}

export default async function Page({ params }: PageProps<"/[lang]/admin/join">) {
  const { lang, t } = await getTexts(params);
  return <JoinAdmin lang={lang} t={t} />;
}
