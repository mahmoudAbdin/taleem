import type { Metadata } from "next";
import { getTexts } from "@/i18n";
import { Settings } from "./settings";

type Props = PageProps<"/[lang]/account/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.nav.settings };
}

export default async function Page({ params }: Props) {
  const { lang, t } = await getTexts(params);
  return <Settings lang={lang} t={t} />;
}
