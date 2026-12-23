import { ButtonLink } from "@/components/ui";
import { getTexts } from "@/i18n";

/** A plain start page until teachers and courses exist (E02, E03). */
export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang, t } = await getTexts(params);
  return (
    <main className="flex-1 bg-primary text-on-primary">
      <div className="mx-auto max-w-[1160px] px-5 py-12 md:px-6">
        <h1 className="max-w-[18ch] text-[40px] leading-[1.3] font-bold md:text-[68px]">{t.home.title}</h1>
        <p className="mt-5 max-w-[48ch]">{t.home.text}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink look="onDark" href={`/${lang}/sign-up`}>
            {t.common.signUp}
          </ButtonLink>
          <ButtonLink look="quiet" href={`/${lang}/sign-in`}>
            {t.common.signIn}
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
