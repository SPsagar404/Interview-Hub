# Interview Hub: backend

Verified technical interview questions, by company, role and round.
This folder holds the API and database. The website is in [`frontend`](../frontend/README.md). Features are in the [project guide](../PROJECT_GUIDE.md).

## Local setup

Needs Node 22+, pnpm 8 and Docker.

```sh
pnpm install
cp .env.example .env
pnpm db:up        # Postgres 16 on localhost:5433
pnpm build        # generates the Prisma client
pnpm db:migrate   # applies migrations
pnpm db:seed      # sample data, local databases only
pnpm dev          # API on http://localhost:4000/api
```

## Checks

```sh
pnpm build
pnpm test         # needs `pnpm db:up`; uses its own ihub_test_* databases
pnpm lint
```

## Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `PORT` | API port, default 4000 |
| `WEB_ORIGIN` | Sites allowed to call the API from a browser, comma separated |
| `TRUST_PROXY` | Number of reverse proxies in front of the API. Rate limits need this to be right |
| `RATE_LIMIT_PER_MINUTE` | Requests per IP per minute, default 120 |
| `INTERNAL_API_KEY` | Shared with the web server so page rendering is not rate limited. 24+ characters |
| `JWT_SECRET` | Signs access tokens. 32+ characters |
| `API_PUBLIC_URL` | Public address of this API, used for the Google redirect |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in. The button is hidden while empty |
| `SMTP_URL`, `MAIL_FROM` | Outgoing email. Printed to the console while empty; required in production |

## Migrations

- Apply existing ones: `pnpm db:migrate`. This is also the production command.
- Create one: edit `prisma/schema.prisma`, then run
  `pnpm exec prisma migrate dev --name what_changed`.
- `pnpm db:reset` drops and rebuilds the local database. It refuses any other host.
- Never use `prisma db push` outside local development.

The seed is invented sample data under real company names. It must never reach a public site.

## API contract

`pnpm openapi` writes `openapi.json`. After changing an endpoint, run it, commit it, copy the file to the
`frontend` folder and run `pnpm api:types` there. A test fails when the file is out of date.

## Google sign-in

1. In Google Cloud Console, open Google Auth Platform and set up the consent screen. Only the `openid` and `email` scopes are used.
2. Create an OAuth client of type "Web application".
3. Add the redirect URI `http://localhost:4000/api/auth/google/callback`, and the same path on the production API address.
4. Put the client ID and secret in `.env` and restart the API.

## Admins

Admins use the normal sign-in page. To make one, sign in on the website once so the account exists and its email is
confirmed (Google does this for you), then run:

```sh
pnpm admin:grant you@example.com
pnpm admin:revoke you@example.com
```

The command changes the database in `DATABASE_URL` and prints which one that was. No API request can grant it.

## Debriefs and review

Debriefs wait at `/admin` on the website, oldest first, with a decision due in 48 hours. A moderator picks which questions
to publish. The wording cannot be changed: a question that names a person is left out. Moderators do not see who sent it.

On a question's own page an admin can correct its labels, merge it into another question from the same company, or hide it.
Hidden questions are restored at `/admin/hidden`. A merge cannot be undone. `/admin/numbers` shows activity, and links to the
API documentation at `/api/docs`.

## Nightly update

The API lowers each question's freshness once a day after 02:00 India time, and archives those that have faded. It checks
every hour, so it catches up if the server was off. Nothing needs to be scheduled outside the API.

The API refreshes the website's cached pages through the first address in `WEB_ORIGIN`, using `INTERNAL_API_KEY`.

## Sessions

The refresh token is an httpOnly cookie, so the website and the API must share a site in production, for example
`example.com` and `api.example.com`. If they cannot, let the website pass API calls on: see the
[deployment guide](../DEPLOYMENT.md). The first address in `WEB_ORIGIN` is the one used in emails and redirects.
