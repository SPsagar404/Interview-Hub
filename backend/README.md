# Interview Hub: backend

Verified technical interview questions, by company, role and round.
This repo holds the API and database. The website is in the separate `frontend` repo.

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
frontend repo and run `pnpm api:types` there. A test fails when the file is out of date.

## Google sign-in

1. In Google Cloud Console, open Google Auth Platform and set up the consent screen. Only the `openid` and `email` scopes are used.
2. Create an OAuth client of type "Web application".
3. Add the redirect URI `http://localhost:4000/api/auth/google/callback`, and the same path on the production API address.
4. Put the client ID and secret in `.env` and restart the API.

## Sessions

The refresh token is an httpOnly cookie, so the website and the API must share a site in production, for example
`example.com` and `api.example.com`. The first address in `WEB_ORIGIN` is the one used in emails and redirects.
