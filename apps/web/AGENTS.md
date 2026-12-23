<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## This app

- Every page is in `src/app/[lang]/` and gets its language and texts from `getTexts(params)`. Add texts to both `src/i18n/ar.ts` and `en.ts`. The start page's texts are in `src/i18n/home.ts`, so form pages don't download them.
- Use the pieces in `src/components/ui.tsx` and the colour names in `src/app/globals.css`, which follow `docs/branding/DESIGN.md`. Other Tailwind colours are switched off.
- Account and admin screens are wrapped by `AppShell` (`src/components/shell.tsx`, through the `account` and `admin` layouts): they start with `PageHead` and never render their own `<main>` or page width. Creating, viewing, editing and deleting follow DESIGN.md §5 (modals, `ConfirmModal`, `toast`); ordered lists use `SortableList` (`src/components/sortable.tsx`). Check new screens against DESIGN.md §8.
- Use `start`/`end` spacing (`ps-`, `me-`, `border-s-`), never `left`/`right`, so Arabic and English both work.
- Animations are the classes at the end of `src/app/globals.css`. Inside an animated block use `overflow-clip`, not `overflow-hidden`, or scroll animations stop.
- Call the API only through `src/lib/api.ts` in the browser and `src/lib/public-api.ts` on the server (public data only). No business rules here: the API decides.
- `src/components/player.tsx` plays lessons and loads hls.js only when one opens. `src/lib/playback.ts` keeps and saves the student's place. `src/lib/uploads.ts` sends lesson files and keeps going while the teacher moves between pages.
- Next.js keeps earlier pages alive in the background. When the signed-in person changes, use `openFresh()`, not the router.
