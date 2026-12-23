import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { MyLearning } from "./my-learning";

type Props = PageProps<"/[lang]/account/learning">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.learning.title };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await getTexts(params);
  return <MyLearning lang={lang} t={t} />;
}
