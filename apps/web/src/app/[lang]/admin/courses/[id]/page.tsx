import type { Metadata } from "next";
import { Suspense } from "react";
import { getTexts } from "@/i18n";
import { AdminCourse } from "./course";

type Props = PageProps<"/[lang]/admin/courses/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.adminCourses.title };
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<main aria-busy="true" className="flex-1" />}>
      <Course params={params} />
    </Suspense>
  );
}

async function Course({ params }: Pick<Props, "params">) {
  const [{ lang, t }, { id }] = await Promise.all([getTexts(params), params]);
  return <AdminCourse key={id} lang={lang} t={t} id={id} />;
}
