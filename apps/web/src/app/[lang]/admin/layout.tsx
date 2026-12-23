import { Suspense } from "react";
import { AppShell } from "@/components/shell";
import { getTexts } from "@/i18n";

/** Every screen here sits in the app shell (DESIGN.md §3). */
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang, t } = await getTexts(params);
  return (
    // The shell reads the address, which some pages only know at the visit.
    <Suspense>
      <AppShell lang={lang} t={t}>
        {children}
      </AppShell>
    </Suspense>
  );
}
