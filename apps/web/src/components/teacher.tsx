import type { Dictionary, Locale } from "@/i18n";
import type { TeacherCard } from "@/lib/api";

/** The photo, or the first letter of the name. `size` is its width on the page. */
export function TeacherPhoto({ teacher, size, className = "" }: { teacher: Pick<TeacherCard, "name" | "photo">; size: 72 | 144; className?: string }) {
  const { photo, name } = teacher;
  const shape = `shrink-0 rounded-sm ${size === 72 ? "size-18" : "size-36"} ${className}`;
  if (!photo) {
    return (
      <span aria-hidden="true" className={`flex items-center justify-center bg-accent font-bold text-ink ${size === 72 ? "text-heading" : "text-[64px]"} ${shape}`}>
        {[...name][0]}
      </span>
    );
  }
  return (
    // The API already made small copies, so Next.js has nothing left to do.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.medium}
      srcSet={`${photo.small} 96w, ${photo.medium} 256w, ${photo.large} 512w`}
      sizes={`${size}px`}
      width={size}
      height={size}
      loading={size === 72 ? "lazy" : undefined}
      alt=""
      className={`bg-surface-soft object-cover ${shape}`}
    />
  );
}

export function yearsText(years: number, lang: Locale, t: Dictionary["teachers"]): string {
  const form = years === 0 ? "zero" : new Intl.PluralRules(lang).select(years);
  return t.years[form].replace("{n}", String(years));
}
