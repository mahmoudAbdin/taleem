import type { Dictionary, Locale } from "@/i18n";
import type { TeacherCard } from "@/lib/api";

const photoSizes = {
  40: { box: "size-10", letter: "text-title" },
  72: { box: "size-18", letter: "text-heading" },
  144: { box: "size-36", letter: "text-[64px]" },
};

/** The photo, or the first letter of the name on gold (DESIGN.md §4 Small parts). `size` is its width on the page. */
export function TeacherPhoto({ teacher, size, className = "" }: { teacher: Pick<TeacherCard, "name" | "photo">; size: keyof typeof photoSizes; className?: string }) {
  const { photo, name } = teacher;
  const shape = `shrink-0 rounded-sm ${photoSizes[size].box} ${className}`;
  if (!photo) {
    return (
      <span aria-hidden="true" className={`flex items-center justify-center bg-accent leading-none font-bold text-ink ${photoSizes[size].letter} ${shape}`}>
        {[...name][0]}
      </span>
    );
  }
  return (
    // The API already made small copies, so Next.js has nothing left to do.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={size === 144 ? photo.medium : photo.small}
      srcSet={`${photo.small} 96w, ${photo.medium} 256w, ${photo.large} 512w`}
      sizes={`${size}px`}
      width={size}
      height={size}
      loading={size === 144 ? undefined : "lazy"}
      alt=""
      className={`bg-surface-soft object-cover ${shape}`}
    />
  );
}

export function yearsText(years: number, lang: Locale, t: Dictionary["teachers"]): string {
  const form = years === 0 ? "zero" : new Intl.PluralRules(lang).select(years);
  return t.years[form].replace("{n}", String(years));
}
