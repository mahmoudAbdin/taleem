import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { MyCourses } from "./my-courses";

type Props = PageProps<"/[lang]/account/courses">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.myCourses.title };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await getTexts(params);
  return <MyCourses lang={lang} t={t} />;
}
