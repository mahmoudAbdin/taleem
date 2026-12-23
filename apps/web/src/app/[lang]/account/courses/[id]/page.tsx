import type { Metadata } from "next";
import { Suspense } from "react";
import { getTexts } from "@/i18n";
import { CourseEditor } from "./editor";

type Props = PageProps<"/[lang]/account/courses/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getTexts(params)).t.myCourses.title };
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<main aria-busy="true" className="flex-1" />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: Pick<Props, "params">) {
  const [{ lang, t }, { id }] = await Promise.all([getTexts(params), params]);
  return <CourseEditor key={id} lang={lang} t={t} id={id} />;
}
