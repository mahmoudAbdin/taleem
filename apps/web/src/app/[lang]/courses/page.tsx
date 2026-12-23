import type { Metadata } from "next";
import { CourseItem } from "@/components/course";
import { SearchPage } from "@/components/search";
import { getTexts } from "@/i18n";
import { searchCourses } from "@/lib/public-api";

type Props = PageProps<"/[lang]/courses">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getTexts(params);
  return { title: t.courses.title, description: t.courses.text };
}

export default async function Page({ params, searchParams }: Props) {
  const texts = await getTexts(params);
  return (
    <SearchPage
      {...texts}
      kind="courses"
      searchParams={searchParams}
      load={async (search) => {
        const { items, nextCursor } = await searchCourses(search);
        return { items: items.map((course) => <CourseItem key={course.id} {...texts} course={course} />), nextCursor };
      }}
    />
  );
}
