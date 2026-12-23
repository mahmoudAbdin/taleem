import type { Metadata } from "next";
import Link from "next/link";
import { SearchPage } from "@/components/search";
import { TeacherPhoto, yearsText } from "@/components/teacher";
import { getTexts } from "@/i18n";
import type { TeacherCard } from "@/lib/api";
import type { PageTexts } from "@/lib/page-props";
import { searchTeachers } from "@/lib/public-api";

type Props = PageProps<"/[lang]/teachers">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getTexts(params);
  return { title: t.teachers.title, description: t.teachers.text };
}

export default async function Page({ params, searchParams }: Props) {
  const texts = await getTexts(params);
  return (
    <SearchPage
      {...texts}
      kind="teachers"
      searchParams={searchParams}
      load={async (search) => {
        const { items, nextCursor } = await searchTeachers(search);
        return { items: items.map((teacher) => <Card key={teacher.id} {...texts} teacher={teacher} />), nextCursor };
      }}
    />
  );
}

function Card({ lang, t, teacher }: PageTexts & { teacher: TeacherCard }) {
  const { id, name, subjects, school, yearsExperience } = teacher;
  return (
    <li className="relative flex gap-4 rounded-md border border-transparent bg-surface p-4 transition-colors hover:border-primary">
      <TeacherPhoto teacher={teacher} size={72} />
      <div className="min-w-0">
        <h2 className="text-title font-bold break-words">
          {/* The whole card is the link. */}
          <Link href={`/${lang}/teachers/${id}`} className="after:absolute after:inset-0 after:rounded-md">
            <bdi>{name}</bdi>
          </Link>
        </h2>
        <p className="text-label">{subjects.map((subject) => subject.name[lang]).join(lang === "ar" ? "، " : ", ")}</p>
        {yearsExperience !== null && <p className="text-small text-muted">{yearsText(yearsExperience, lang, t.teachers)}</p>}
        {school && (
          <p className="text-small break-words text-muted">
            <bdi>{school}</bdi>
          </p>
        )}
      </div>
    </li>
  );
}
