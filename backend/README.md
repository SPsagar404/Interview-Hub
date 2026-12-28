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
