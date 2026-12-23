import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { ar } from "@/i18n/ar";
import { en } from "@/i18n/en";

/** The page's language is not known here, so it speaks both: Arabic first. */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-10">
      <div className="flex w-full max-w-[480px] flex-col items-center gap-3 rounded-lg border border-line bg-surface px-5 py-10 text-center">
        <span className="flex size-16 items-center justify-center rounded-lg bg-surface-soft text-primary">
          <Icon name="search" size={32} />
        </span>
        <h1 className="text-title font-bold">
          {ar.notFound.title}
          <span lang="en" dir="ltr" className="block">
            {en.notFound.title}
          </span>
        </h1>
        <p className="text-muted">
          {ar.notFound.text}
          <span lang="en" dir="ltr" className="block">
            {en.notFound.text}
          </span>
        </p>
        <ButtonLink href="/" className="mt-2">
          {ar.notFound.back} · <span lang="en">{en.notFound.back}</span>
        </ButtonLink>
      </div>
    </main>
  );
}
