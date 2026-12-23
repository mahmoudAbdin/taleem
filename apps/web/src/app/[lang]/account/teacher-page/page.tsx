import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { TeacherPageEditor } from "./editor";

type Props = PageProps<"/[lang]/account/teacher-page">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.teacherPage.title };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await getTexts(params);
  return <TeacherPageEditor lang={lang} t={t} />;
}
