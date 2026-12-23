# 0018. Modals for short tasks, with the browser's own dialog

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
The founder found the website hard to follow: every task either opened a new page or put a form inside the page (for example "New course" under the list of courses, email and password as fold-out blocks). They asked for an easy-to-follow, modern design where not everything opens a new page, with "New course" as a button at the top that opens a popup.

## Decision
- **Short tasks open a modal** over the page: creating something with a few fields (a new course) and changing one setting (email, password). Long tasks with uploads or many parts (a course's lessons, the teacher page, an admin review) stay pages, so they keep their own address and can be shared, bookmarked and reloaded.
- **One `Modal` component** in `apps/web/src/components/ui.tsx`, built on the HTML `<dialog>` element opened with `showModal()`. The browser keeps the keyboard inside, closes it with Escape, makes the page behind it inert for screen readers and returns focus to the opening button. A press on the dimmed area closes it too. Its content exists only while open, so each opening starts with an empty form.
- **Looks** are in [DESIGN.md](../branding/DESIGN.md): centred, at most 560px, a sheet from the bottom on phones; a 0.2 second CSS rise that "reduce motion" turns off.

## Alternatives
- **A dialog library (Radix, Headless UI):** handles the same things, but adds code every student downloads, and the browser's dialog now works in every browser we support.
- **Our own `div` overlay:** focus trapping, Escape, inert background and focus return would all be ours to get right and keep right.
- **Modal routes in Next.js (intercepting routes):** give each modal an address, which suits shareable content (a lesson, a photo), not a one-off form; more files and harder rules for little gain here.

## Consequences
- A task in a modal has no address of its own; that is why long tasks stay pages.
- Next.js keeps a page alive behind the next one, so after creating a course the modal closes itself shortly after the course page opens.
- New short tasks (admin decisions, renaming a lesson) can move into modals the same way.
- **Exception, asked by the founder the same day:** the teacher page editor, though long, opens in a wide modal (`wide`, 840px) from My account, so teachers never leave their home. Its page `/account/teacher-page` stays for direct links; both use `TeacherPageParts`. Signed-in devices also moved into a modal, to keep the settings column short.
