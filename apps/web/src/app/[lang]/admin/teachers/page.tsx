import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { AdminTeachers } from "./teachers";

type Props = PageProps<"/[lang]/admin/teachers">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.adminTeachers.heading };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await getTexts(params);
  return <AdminTeachers lang={lang} t={t} />;
}
