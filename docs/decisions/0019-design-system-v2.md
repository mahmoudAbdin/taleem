# 0019. Design system v2: one look and one way of working on every screen

- **Date:** 2026-12-23
- **Status:** Accepted (amends [ADR 0007](0007-brand-and-visual-direction.md) on depth and corners; [ADR 0018](0018-modals-for-short-tasks.md) still holds for how modals are built)

## Context
The founder found the screens hard to follow and not pleasant: long pages of forms, a different way of doing things on each screen, edit and play buttons on every lesson, up and down arrows to reorder, and a design guide that was a long list of one-off rules that was hard to look things up in. They asked for a new UI and UX, followed on every screen, "like modern websites".

## Decision
- **Rewrite [DESIGN.md](../branding/DESIGN.md) as a guide in nine parts:** principles, foundations, layout, components, patterns, screens, words, a checklist and the brand. Each screen is described by the components and patterns it uses, so new screens are built the same way.
- **Keep the brand** (logo, green and gold, pyramids, IBM Plex Sans Arabic, two weights).
- **Softer, more modern foundations:** a `line` border colour, `error-soft`, corners of 6 / 10 / 16px instead of 4 / 8px, cards with a thin border, and one `raised` shadow only for things that float (modals, toasts, a dragged row). The rest stays flat.
- **An app shell for signed-in screens** (`components/shell.tsx`, applied by the `account` and `admin` layouts): a side navigation with the person and their items from 1024px, tabs under the top bar on phones. Settings get their own screen.
- **One way per task:** create from a page-head button into a modal; view a thing by clicking its row (a modal); edit inside that modal; delete through a confirm modal (no browser `confirm()`); reorder by dragging a handle (`components/sortable.tsx`, also by keyboard); success as a toast; errors next to what failed; empty states and skeletons.
- **Shared components in `components/ui.tsx`** for all of the above (Button looks and sizes, PageHead, Card, Badge, Notice, EmptyState, Skeleton, SettingRow, ProgressBar, Filters, ViewSwitch, FilePicker, Modal sizes, ModalFoot, ConfirmModal, toast).

## Alternatives
- **A component library (shadcn/ui, Radix, MUI):** faster to start, but heavier pages for students on expensive mobile data, and a look that would have to be bent to the brand and to right-to-left anyway.
- **Patching screens one by one under the old guide:** what had made the screens inconsistent.
- **Keeping fully flat with no shadow:** a modal and a dragged row need to read as floating above the page; one soft shadow does that without decoration elsewhere.
- **A drag-and-drop library (dnd-kit):** more weight than one sortable list needs; ours handles pointer, touch and keyboard in about 200 lines.

## Consequences
- Every account and admin screen renders inside the shell and starts with `PageHead`; `Panel` no longer renders `<main>` or the page width.
- Old button looks `quiet` and `quietOnDark` remain as names for `secondary` and `onDarkSecondary` until no screen uses them.
- The drag list is our own code: it needs testing on real phones.
