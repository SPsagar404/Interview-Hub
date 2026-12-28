# Interview Hub

Verified technical interview questions, by company, role and round.

## Local setup

Needs Node 22+, pnpm 8 and Docker.

```sh
pnpm install
cp .env.example .env
pnpm db:up        # Postgres 16 on localhost:5433
pnpm build        # generates the Prisma client
pnpm db:migrate   # applies migrations
pnpm db:seed      # sample data, local databases only
```

## Checks

```sh
pnpm build
pnpm test         # needs `pnpm db:up`; uses its own ihub_test_* databases
pnpm lint
```

## Environment variables

| Name | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | `packages/db` | Postgres connection string |

## Migrations

- Apply existing ones: `pnpm db:migrate`. This is also the production command.
- Create one: edit `packages/db/prisma/schema.prisma`, then run
  `pnpm --filter @interview-hub/db exec prisma migrate dev --name what_changed`.
- `pnpm db:reset` drops and rebuilds the local database. It refuses any other host.
- Never use `prisma db push` outside local development.

The seed is invented sample data under real company names. It must never reach a public site.
