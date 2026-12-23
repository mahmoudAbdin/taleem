# 0009. PostgreSQL as the database, with Drizzle

- **Date:** 2026-12-23
- **Status:** Accepted

## Context
Taleem stores accounts, teacher profiles, courses, plans, subscriptions, payments and payouts. These are closely linked, and the money records must never be half-saved. Students also search by teacher, course and subject, in Arabic and English.

## Decision
Use **PostgreSQL 18** as the only main database, in development and production. The API and its background worker (same codebase) are the only applications that connect to it.

The code talks to it through **Drizzle**, using the official `@nestjs/drizzle` package. Tables are defined in TypeScript, and Drizzle generates the SQL migration files, which are read before they are committed.

Rules:

- **Files stay out.** Video, audio, photos and ID documents are in file storage ([ADR 0008](0008-media-storage-and-streaming.md)); the database keeps only their location and state.
- **Money** is a whole number in the smallest unit plus a currency code, never a decimal fraction. A payment, the access it unlocks and the teacher's 70% are saved in **one transaction**: all or nothing.
- **Payment and balance entries are never edited or deleted.** A correction is a new entry.
- **IDs** are UUID version 7: hard to guess in links, and still quick to index.
- **Times** are saved in UTC.
- **Changes to the structure** are migration files in git, run as a separate step before a new version starts. Never automatic syncing from code.
- **Search** starts in PostgreSQL, treating Arabic spelling variants as equal (أ إ آ as ا, ة as ه, ى as ي, and without diacritics). A separate search service is added only if this proves too slow.

## Alternatives
- **MySQL:** also capable; PostgreSQL has stronger built-in search and data checks.
- **MongoDB:** flexible documents, but this data is linked records and money, which suit a relational database better.
- **TypeORM or Prisma** instead of Drizzle: both work with NestJS; Drizzle stays closer to SQL, which suits the payment transactions and Arabic search.

## Consequences
- PostgreSQL is added to both Docker Compose files, with a saved volume, when E01 starts. The connection comes from `DATABASE_URL`, and tests run against a real PostgreSQL.
- Redis is still planned for the queue and caching. It never holds the only copy of anything important.

**Still open**

| Question | Recommendation | Needed by |
|---|---|---|
| Where it runs in production | A managed service with daily backups and restore to a point in time, in the same region as the API | Before launch |
