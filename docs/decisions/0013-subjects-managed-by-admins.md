# 0013. Subjects are managed by admins; used ones are hidden, not deleted

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
Subjects are what teachers choose and students search by (E02). They were first a fixed list in a database migration. The founder asked for a list that the admin controls.

## Decision
- Admins add, rename, reorder, hide and delete subjects on the admin pages, with two-step login. The 10 first subjects stay as a starting list.
- A subject that a teacher has can't be deleted, only hidden. A hidden subject is not offered to teachers or in the search list. Teachers who have it keep it, and it stays on their page.
- A subject's id comes from its first English name and never changes, so links keep working after a rename.
- Every change is written to the admin record with the admin's id.
- Every admin may do this. Taleem has one admin role, with no "super admin" above it.

## Alternatives
- **Delete everywhere:** teachers would lose a subject without knowing, and a page with one subject would become incomplete.
- **A super admin role:** useful when staff with fewer rights join. The rule is in one place (`AdminPolicy`), so it can be added then.

## Consequences
- The website keeps the list for a minute, and never longer than 5, so changes take minutes to appear.
- A new subject gets a book as its drawing until one is added in `apps/web/src/components/icons.tsx`.
- The six animated examples on the start page are drawings in the code and don't follow this list.
