import Link from "next/link";
import type { Locale } from "@/i18n";

/** docs/branding/logos/taleem-mark.svg and taleem-mark-on-dark.svg. Never mirrored or recoloured. */
function LogoMark({ size, onDark }: { size: number; onDark: boolean }) {
  const main = onDark ? "#FFFFFF" : "#0D3B2E";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M30 37C24 29 14 26 2 26V49C14 49 24 52 30 59Z" fill={main} />
      <path d="M34 37C40 29 50 26 62 26V49C50 49 40 52 34 59Z" fill={main} />
      <path d="M24.5 6L32 13.5L24.5 21L17 13.5Z" fill={main} />
      <path d="M39.5 6L47 13.5L39.5 21L32 13.5Z" fill={onDark ? "#F6C02D" : "#D79A00"} />
    </svg>
  );
}

/** The mark and the name, linking to the start page. */
export function Logo({ lang, brand, onDark = false }: { lang: Locale; brand: string; onDark?: boolean }) {
  return (
    <Link
      href={`/${lang}`}
      className={`flex min-h-12 items-center font-bold ${onDark ? "gap-2 text-title" : "gap-3 text-heading text-ink"}`}
    >
      <LogoMark size={onDark ? 32 : 48} onDark={onDark} />
      {brand}
    </Link>
  );
}
