import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { AdminSubjects } from "./subjects";

type Props = PageProps<"/[lang]/admin/subjects">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.adminSubjects.title };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await getTexts(params);
  return <AdminSubjects lang={lang} t={t} />;
}
