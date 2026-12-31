# Interview Hub: frontend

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

- Frontend and backend are two folders, `backend` and `frontend`, of one git repo since 2027-01-01, when the user put it on GitHub. They stay separate
  projects: no Turborepo, no workspace and no shared package. Commits have no co-author line. `PROJECT_GUIDE.md` at the top lists all features: keep it up to date.
- The API contract is the backend's OpenAPI document. The frontend commits a copy and generates its types from it.
  Neither project imports code from the other.
- `pnpm build` needs the API running: home and index pages, and every company, role and topic page, are rendered at build.
  Question pages render on first visit. A failed API call throws, so ISR keeps the last good page.
- `fingerprint` hashes company + normalised body, so one question asked at two companies is two rows.
- Seed data is sample data: local databases only, and the UI must show a sample-data banner when it is present.
  Seeded rows have a `QuestionSource.sourceUrl` of `seed:sample`.
- Page thresholds and `coverageScore` count `LIVE` + `ARCHIVED`, so ageing never turns a ranked page into a 404.
- Approach notes are always in the page HTML. After the third in a session, show a dismissible prompt only.
- Question pages use `WebPage` + `BreadcrumbList` JSON-LD, not `QAPage`.
- Below threshold is a 404, never `noindex`.
- Sign-in is email + password or Google. Google links to an existing account only when Google runs the mailbox
  (gmail.com or Workspace). Linking to an unconfirmed account drops its password and ends its sessions.
- Access tokens live in browser memory for 15 minutes. Refresh tokens are httpOnly cookies, end 30 days after sign-in,
  and work once.
- `/me/*` and the auth pages are client-rendered and noindex. Everything public stays static, and only the header,
  save buttons and prompts react to being signed in.
- `VERIFIED` means a moderator saw proof (such as an interview invite), then deleted it.
- A debrief holds each question separately. Moderators choose which to publish and cannot change the wording. A database
  trigger keeps debrief text write-once.
- Moderators see a sender's accepted and rejected counts, never their identity. Contributed sources store the day only.
- `ClassificationService` is the only writer of labels after creation, and fills blanks only. Moderators choose labels today.
- Admins use the normal sign-in. `isAdmin` is only written by `pnpm admin:grant`, which needs a confirmed email.
  Admin routes answer 404 to everyone else.
- Review is due within 48 hours of sending.
- Hiding a question sets `HELD` and can be undone. Every hide and restore is logged in `QuestionAction` with a reason.
- Full answers with code are allowed. The user decided this on 2026-12-31, replacing the brief's "approach notes only". An `Answer`
  belongs to a wording, not a company. An answer nobody has checked says so on the page; saving it in the admin area marks it as checked.
  Rules 1 and 2 still hold for questions: none is invented outside the sample data. Answers are original, never copied from other sites.
- Topics where at least half of the questions have answers are study pages: each question once, numbered, with every company that asked it. Answers start open and the home page is an index of questions: the user asked for the layout of javaconceptoftheday.com (its structure, never its text). Sample ones are in `backend/seed/topics`.
- Practice pages are grouped by `topic:`. A page with code needs a `checked:` line that says truthfully how the code was tested. Questions collected from LinkedIn are never published from a file: they need a company, role, round, month and the author's permission first. The private review sheet is never committed.
- Practice (`frontend/content/practice`, `/practice`) is study material we wrote: questions, programs, comparisons, cheat sheets, quizzes. The user asked for
  it on 2026-12-31. It never goes in the database, never names a company or a month, and says on the page that it was not reported. Rule 2 still covers `Question`.
  Quizzes keep no score. Run every code example before adding it: each `println` carries its expected output as a comment.
- A question can have several roles (`QuestionRole`). Search recognises role names and their variants (`backend/src/roles/match.ts`),
  so a new nickname such as "SDE" is added to the role in `/admin/catalog`, not in code.
- Merging works within one company and cannot be undone. The merged question becomes `REMOVED` with `mergedIntoId`, which
  redirects its page and any later report of its wording.
- Admins manage questions, companies, roles, topics and accounts, but have no way to change a question's wording. The account
  list never says what a person sent. Slugs never change. Questions added by an admin need a public link and are never `VERIFIED`.
- `/api/docs` is for admins only, through a 30-minute cookie from `POST /api/admin/docs-session`. Admin figures are counts,
  never about one person.
- After a publish, edit, merge, hide, restore or nightly run, the API calls the website's `/api/revalidate`. If that fails, pages catch up within an hour.
  It asks again after 2 and 10 seconds, because a page being built during the change would otherwise keep the old content for an hour.
- The nightly freshness job runs inside the API, once per India day from 02:00, claimed in `JobRun`. It catches up after downtime.
- Structured data must go through `toScript`, because question text is written by the public.
- The sitemap is empty while sample data is present.
- `/admin` hides itself from non-admins, but the API is what enforces access.
- `QuestionSource.authorHandle` is always null for `CONTRIBUTED` sources; a database check enforces it.
- WhatsApp fields exist, but nothing sends WhatsApp messages.
- Several brief colours fail AA as text. Use the darker `*-text` values in `design/mockup.html`, the approved design.

## Build order

1. (backend) Prisma schema, migrations, seed, this file
2. (backend) NestJS public read API + tests
3. (frontend) Next.js public pages, badge row and company page first
4. (frontend) Home page
5. (both) Auth, tracker, saved questions
6. (both) Debrief submission + moderation queue, classification service
7. (both) Freshness cron, sitemap, structured data
8. (both) Admin area

In steps that touch both, finish and commit the backend first.
