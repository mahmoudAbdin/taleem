import type { Metadata } from "next";
import { Suspense } from "react";
import { getTexts } from "@/i18n";
import { TeacherReview } from "./review";

type Props = PageProps<"/[lang]/admin/teachers/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.adminTeachers.title };
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<main aria-busy="true" className="flex-1" />}>
      <Review params={params} />
    </Suspense>
  );
}

async function Review({ params }: Pick<Props, "params">) {
  const [{ lang, t }, { id }] = await Promise.all([getTexts(params), params]);
  return <TeacherReview key={id} lang={lang} t={t} id={id} />;
}
