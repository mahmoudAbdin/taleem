import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import Link from "next/link";
import { LanguageLink } from "@/components/language-link";
import { LogoMark } from "@/components/logo";
import { getTexts, locales } from "@/i18n";
import "../globals.css";

// Served from our own site. Two weights only: each one is data the student pays for.
const plex = IBM_Plex_Sans_Arabic({
  variable: "--font-plex",
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
});

export const generateStaticParams = () => locales.map((lang) => ({ lang }));

export const viewport: Viewport = { themeColor: "#0D3B2E" };

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { t } = await getTexts(params);
  return { title: { default: t.brand, template: `%s | ${t.brand}` }, description: t.home.text };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang, t } = await getTexts(params);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={plex.variable}>
      <body className="flex min-h-dvh flex-col">
        <header className="bg-primary text-on-primary">
          <div className="mx-auto flex max-w-[1160px] items-center justify-between px-5 py-2 md:px-6">
            <Link href={`/${lang}`} className="flex min-h-12 items-center gap-2 text-title font-bold">
              <LogoMark />
              {t.brand}
            </Link>
            <LanguageLink lang={lang} label={t.common.switchLanguage} />
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
