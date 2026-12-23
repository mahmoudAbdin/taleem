# 0011. Website languages: one address per language, texts in the code

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
Every screen exists in Arabic and English. The first screens (E01) needed a way to choose the language and store the texts.

## Decision
- Each language has its own address: `/ar/...` and `/en/...`. The home address goes to Arabic. A link in the header switches.
- Texts are two typed files, `apps/web/src/i18n/ar.ts` and `en.ts`. Arabic sets the shape, so a text missing in English stops the build.
- No translation library.

## Alternatives
- **One address, language kept in a cookie:** search engines and shared links would see only one language, and pages could not be prepared in advance.
- **A library such as next-intl:** useful for plurals and many languages, but more code for the student to download. Two files are enough for now.
- **Choosing by the browser's language:** many phones in Sudan are set to English while their owners read Arabic.

## Consequences
- Every page is ready-made HTML in both languages, which is fast on weak connections.
- Every new page goes under `apps/web/src/app/[lang]/` and takes its texts from these files.
- Arabic plurals ("3 دقيقة") are simplified. Reconsider a library if this becomes a problem.
