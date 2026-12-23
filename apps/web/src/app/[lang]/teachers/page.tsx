import type { Metadata } from "next";
import Link from "next/link";
import { Icon, subjectIcon } from "@/components/icons";
import { SearchPage } from "@/components/search";
import { Badge } from "@/components/ui";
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

/** A teacher in the grid of cards: photo, name, subjects, experience and school. The whole card is the link. */
function Card({ lang, t, teacher }: PageTexts & { teacher: TeacherCard }) {
  const { id, name, subjects, school, yearsExperience } = teacher;
  return (
    <li className="group relative flex gap-4 rounded-lg border border-line bg-surface p-4 transition-colors duration-150 hover:border-primary has-[a:focus-visible]:border-primary sm:p-5">
      <TeacherPhoto teacher={teacher} size={72} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-title font-bold break-words underline-offset-4 group-hover:underline">
          <Link href={`/${lang}/teachers/${id}`} className="after:absolute after:inset-0 after:rounded-lg">
            <bdi>{name}</bdi>
          </Link>
        </h2>
        {subjects.length > 0 && (
          <ul className="flex flex-wrap gap-1">
            {subjects.map((subject) => (
              <li key={subject.id}>
                <Badge tone="neutral">
                  <Icon name={subjectIcon(subject.id)} size={20} />
                  {subject.name[lang]}
                </Badge>
              </li>
            ))}
          </ul>
        )}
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
