import Link from "next/link";
import { ar } from "@/i18n/ar";
import { en } from "@/i18n/en";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-[480px] flex-1 px-5 py-8 text-center">
      <h1 className="text-title font-bold">
        {ar.notFound.title}
        <span lang="en" dir="ltr" className="block">
          {en.notFound.title}
        </span>
      </h1>
      <Link href="/" className="inline-block py-3 font-bold text-primary underline underline-offset-4">
        {ar.notFound.back} · {en.notFound.back}
      </Link>
    </main>
  );
}
