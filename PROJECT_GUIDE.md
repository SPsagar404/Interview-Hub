# Interview Hub: project guide

Interview Hub is a public website, made for India first, that collects technical interview questions by **company, role and round**. Recent reports count more than old ones. It also has study material with full answers and code.

Last updated: 1 January 2027

- [What is on the site today](#what-is-on-the-site-today)
- [Features for visitors](#features-for-visitors)
- [Features for signed-in people](#features-for-signed-in-people)
- [Features for admins](#features-for-admins)
- [What happens automatically](#what-happens-automatically)
- [Rules the project keeps](#rules-the-project-keeps)
- [How it is built](#how-it-is-built)
- [Run it on your computer](#run-it-on-your-computer)
- [Everyday tasks](#everyday-tasks)
- [Tests](#tests)
- [Before going live](#before-going-live)
- [Not built yet](#not-built-yet)

## What is on the site today

There are two kinds of content, and they are never mixed.

| | Reported questions | Practice |
|---|---|---|
| What | Questions that candidates were really asked | Study material written for this site |
| Names a company and month | Yes | Never |
| Stored in | The database | Files in `frontend/content/practice` |
| Today | None yet. The sample data was removed | 213 items in 11 topics |

Company, role and topic pages appear by themselves when there are enough reported questions.

## Features for visitors

No account is needed for any of these.

| Page | Address | What it does |
|---|---|---|
| Home | `/` | Search, an index of questions with answers, Practice, rounds and companies |
| Companies | `/companies` | All companies that have enough questions |
| Company | `/company/<name>` | Its questions, with rounds, topics and months |
| Company and role | `/company/<name>/<role>` | The same for one role |
| Roles | `/roles`, `/role/<name>` | Questions for a role, from every company |
| Topics | `/topics`, `/topic/<name>` | Questions on one subject. With enough answers it becomes a study page |
| Rounds | `/rounds` | Questions by type of round |
| Question | `/question/<id>` | The question, who asked it, approach notes and the answer |
| Search | `/search` | Words and filters. Understands role nicknames such as "SDE" |
| Practice | `/practice` | Study material by topic |
| Contribute | `/contribute` | How to send in your own interview |
| How we verify | `/how-we-verify` | What each label means |

**On every question** you see the type of round, the month it was asked, and how sure we are:

- **Verified:** a moderator saw proof of the interview, then deleted it.
- **Reported:** a candidate told us, or it was in a public post.
- **Unconfirmed:** one report with little detail.

**When a page appears:** pages with too few questions show "not found", because thin pages help nobody.

| Page | Questions needed |
|---|---|
| Company | 5 |
| Company and role | 5 |
| Topic | 15 |
| Role | 20 |

### Practice

- **Topics:** Java, Spring Boot, SQL, React, Python, Node.js, System design, AI engineering, Data engineering, DevOps and networking, Testing.
- **Kinds of page:** questions with answers, programs with solutions, comparisons, a cheat sheet and a quiz. The quiz keeps no score.
- **Reading:** all answers start open. You can search within a page, close or open all answers, jump from the contents list and copy code.
- **Honest labels:** each page says that the answers were drafted with AI and not yet checked by a person, and how the code was tested.

### Design

It works on phones and computers and with a keyboard, has readable contrast, and respects the "reduce motion" setting.

## Features for signed-in people

**Accounts**

- Sign in with email and password, or with Google when it is set up.
- Confirm your email, ask for a new link, or reset a forgotten password.
- Choose a handle, see your ways to sign in, and sign out.

**Your area (`/me`)**

| Page | What it does |
|---|---|
| My interviews | Add coming interviews, see what that company asked, record how it went, or mark it cancelled |
| Saved questions | Keep questions with the bookmark button |
| My debriefs | Send in what you were asked, and see whether it was accepted |
| Account | Handle and sign-in methods |

**Sending a debrief:** give the company, role, round, month and 1 to 10 questions. The name of the sender is never shown. You need a confirmed email, and can send 10 a day.

## Features for admins

Admins use the normal sign-in page and then see `/admin`. Everyone else gets "not found" from the admin API.

| Page | What it does |
|---|---|
| Review, `/admin` | Read debriefs, oldest first, and choose which questions to publish. The target is 48 hours |
| Questions, `/admin/questions` | Search, add and edit labels, write notes and answers, merge duplicates, hide |
| Hidden, `/admin/hidden` | See hidden questions with the reason, and restore them |
| Companies, roles and topics, `/admin/catalog` | Add, rename and remove them. Add nicknames to a role |
| People, `/admin/people` | See accounts, and block one from sending debriefs |
| Numbers, `/admin/numbers` | Totals, waiting reviews, the last 12 weeks, and companies that nearly have a page |
| API documentation, `/api/docs` | Opened from the Numbers page |

**What an admin cannot do**

- Change the wording of a question.
- See who sent a debrief.
- Undo a merge.

A question added by an admin needs a public link and is never marked Verified. Saving an answer marks it as checked by a person.

## What happens automatically

- **Ageing:** every night after 02:00 India time, old questions lose weight. Take-home and AI-assisted rounds age fastest. Very old ones are marked Archived: they keep their page but leave the normal results.
- **Duplicates:** the same question from the same company is stored once, with every report counted.
- **Fast pages:** public pages are prepared in advance. After an admin change or the nightly run, the API tells the website to refresh them.
- **Search engines:** a sitemap, page descriptions and structured data. While sample data is present, the site asks not to be listed.
- **Protection:** limits on requests, sign-in attempts, emails and debriefs.

## Rules the project keeps

1. Questions are only ever reported by people. Software never invents or rewrites one.
2. AI may sort a question into a round or topic, and nothing more.
3. No employer can find out who sent a question.
4. Public pages are complete in the HTML, for people and search engines alike. No sign-in wall.
5. Pages below the minimum do not exist.
6. Questions are hidden, not deleted.
7. Practice never claims to come from a real interview.
8. Text is never copied from other sites. Posts found on LinkedIn need the author's permission first.

The full list, with the reasons, is in [`backend/CLAUDE.md`](backend/CLAUDE.md) and [`frontend/CLAUDE.md`](frontend/CLAUDE.md).

## How it is built

```text
Browser  ->  frontend (Next.js, port 3000)  ->  backend (NestJS, port 4000)  ->  PostgreSQL (port 5433)
```

| Part | Tools |
|---|---|
| Website | Next.js 15, React 19, Tailwind CSS 4, TypeScript |
| API | NestJS 11, Prisma 6, TypeScript |
| Database | PostgreSQL 16 in Docker |
| Tests | Vitest and Playwright |

| Folder | What is inside |
|---|---|
| `backend/src` | The API, one folder for each area |
| `backend/prisma` | Database structure and its changes |
| `backend/seed` | Invented sample data, for local use only |
| `backend/test` | API tests |
| `frontend/src/app` | Pages |
| `frontend/src/components` | Parts used by several pages |
| `frontend/content/practice` | Practice text |
| `frontend/e2e` | Browser tests |
| `frontend/design` | The approved design |

The API describes itself in `backend/openapi.json`. The website keeps a copy and makes its types from it.

## Run it on your computer

You need **Node.js 22 or newer, pnpm 8, Docker and Git**.

```sh
git clone https://github.com/SPsagar404/Interview-Hub.git
cd Interview-Hub
```

**1. Start the API**

```sh
cd backend
pnpm install
cp .env.example .env
pnpm db:up
pnpm build
pnpm db:migrate
pnpm dev
```

**2. Start the website, in a second terminal**

```sh
cd frontend
pnpm install
cp .env.example .env
pnpm build
pnpm start
```

Open http://localhost:3000. Use `pnpm dev` instead of the last two lines while you change the website.

**A new database is empty**, so only Practice has content. To see the other pages, run `pnpm db:seed` in `backend`. It adds invented questions, and the site shows a notice. `pnpm db:clear-sample` removes those questions again and keeps the companies, roles and topics. Both work on a local database only.

**On Windows,** if Git says "Filename too long", run `git config --global core.longpaths true`.

### Settings

Each folder has an `.env.example` that explains every setting. **Never commit an `.env` file.** For Google sign-in, follow the steps in [`backend/README.md`](backend/README.md#google-sign-in).

## Everyday tasks

| I want to | Do this |
|---|---|
| Become an admin | Sign in once on the site, then run `pnpm admin:grant you@example.com` in `backend` |
| Remove an admin | `pnpm admin:revoke you@example.com` |
| Add a real question | `/admin/questions`, then Add. You need a public link |
| Add a nickname for a role | `/admin/catalog` |
| Add a Practice question | Edit or add a file in `frontend/content/practice`, then build |
| Change the database | Edit `backend/prisma/schema.prisma`, then `pnpm exec prisma migrate dev --name what_changed` |
| Change the API | Run `pnpm openapi` in `backend`, copy `openapi.json` to `frontend`, run `pnpm api:types` there |

### Format of a Practice file

````md
# Title of the page
topic: Java
kind: Questions
about: One sentence about the page.
checked: The code was run on Java 21.

### The question

The answer, with **bold**, `code`, lists and tables.

```java
System.out.println(1 + 1); // 2
```
````

A page needs at least five items. If it has code, it needs a true `checked:` line. Run each example before you add it.

## Tests

Run these in both `backend` and `frontend` before each commit:

```sh
pnpm build
pnpm test
pnpm lint
```

The backend tests need the database (`pnpm db:up`) and use their own test databases, not yours.

**Browser tests:** stop the API, run `pnpm e2e:api` in `backend`, then run `pnpm build` and `pnpm e2e` in `frontend`. They need Google Chrome. Build the website again before you go back to your own data.

## Before going live

To put the site online for free, follow the [deployment guide](DEPLOYMENT.md) step by step.

- [ ] New, long values for `JWT_SECRET` and `INTERNAL_API_KEY`. The ones in `.env.example` are public.
- [ ] A new database password.
- [ ] Real addresses in `WEB_ORIGIN`, `API_PUBLIC_URL`, `SITE_URL`, `API_URL` and `NEXT_PUBLIC_API_URL`.
- [ ] The website and API on the same main domain, for example `example.com` and `api.example.com`, or the API behind the website as in the deployment guide. Sign-in needs this.
- [ ] `TRUST_PROXY` set to the number of proxies in front of the API.
- [ ] `SMTP_URL` and `MAIL_FROM`, so that emails are sent.
- [ ] The production address added in Google Cloud Console.
- [ ] `pnpm db:migrate` run on the production database. Never seed it.
- [ ] Database backups.
- [ ] Practice answers read by somebody who knows the subject.
- [ ] The sitemap sent to Google Search Console.

## Not built yet

- Import of reviewed questions from an Excel sheet.
- Automatic sorting of questions by AI. The place for it exists, but moderators choose the labels today.
- WhatsApp messages. The database has fields for them, but nothing is sent.
- Hosting. The site runs only on a local computer.

**Left out on purpose:** points and streaks, a chatbot, a code runner, questions written by AI, ads and subscriptions.
