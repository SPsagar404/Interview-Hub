# Interview Hub

A public, India-first archive of verified technical interview questions. Re-read this file before each build step.

## Rules that must hold

1. `Question.origin` is write-once at creation and may only ever be `REPORTED`.
   No code path sets it to anything else.
2. An LLM may assign `categoryId`, `roundType`, `aiPolicy` and `tags`. It may never
   write `Question.body` and may never create a Question. Classification is
   invisible to the "zero AI-generated" claim; generation destroys it.
3. No employer-facing endpoint, export or query may reach contributor identity.
   `Contributor` and `Question` join only through `Contribution`.
4. Public pages are statically generated with ISR. A client-rendered archive does
   not rank, and search is the entire acquisition strategy.
5. Page-generation thresholds are hard. Below them, return 404. A thin page damages
   ranking for every other page on the domain.
6. Never show a crawler content while showing a user a login wall.
7. Deleting a question is soft: `status = REMOVED`. Never hard-delete one with sources.

## Working rules

- Work in the build order below. Stop after each step, run the gates, commit, report.
- Gates: `pnpm build`, `pnpm test` and `pnpm lint` must all pass before a commit.
- No dependency beyond the agreed stack without saying what and why.
- Real Prisma migrations only. Never run destructive database commands against anything but local.
- Asked month, verification tier and round type appear on every question in every view.

## Decisions on top of the brief

- `fingerprint` hashes company + normalised body, so one question asked at two companies is two rows.
- Seed data is sample data: local databases only, and the UI must show a sample-data banner when it is present.
  Seeded rows have a `QuestionSource.sourceUrl` of `seed:sample`.
- Page thresholds and `coverageScore` count `LIVE` + `ARCHIVED`, so ageing never turns a ranked page into a 404.
- Approach notes are always in the page HTML. After the third in a session, show a dismissible prompt only.
- Question pages use `WebPage` + `BreadcrumbList` JSON-LD, not `QAPage`.
- Below threshold is a 404, never `noindex`.
- `VERIFIED` means a moderator saw proof (such as an interview invite), then deleted it.
- `QuestionSource.authorHandle` is always null for `CONTRIBUTED` sources; a database check enforces it.
- WhatsApp fields exist, but nothing sends WhatsApp messages.
- Several brief colours fail AA as text. Use the darker `*-text` values in `design/mockup.html`, the approved design.

## Build order

1. Monorepo, Prisma schema, migrations, seed, this file
2. NestJS public read API + tests
3. Next.js public pages, badge row and company page first
4. Home page
5. Auth, tracker, saved questions
6. Debrief submission + moderation queue, classification service
7. Freshness cron, sitemap, structured data
8. Admin area
