import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { Suspense } from "react";
import { Header } from "@/components/header";
import { Toaster } from "@/components/ui";
import { getTexts, locales } from "@/i18n";
import { home } from "@/i18n/home";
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
  const { lang, t } = await getTexts(params);
  return { title: { default: t.brand, template: `%s | ${t.brand}` }, description: home[lang].text };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang, t } = await getTexts(params);
  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={plex.variable}>
      <body className="flex min-h-dvh flex-col">
        {/* The header reads the address. On teacher pages that is only known at the visit, so it follows the bar. */}
        <Suspense fallback={<div className="h-16 bg-primary" />}>
          <Header lang={lang} brand={t.brand} t={t.common} />
        </Suspense>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
