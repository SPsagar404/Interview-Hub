# Interview Hub: frontend

The website. The API and database are in the separate `backend` repo.

## Local setup

Needs Node 22+ and pnpm 8. Start the backend first (`pnpm dev` there), because pages are rendered from its data.

```sh
pnpm install
cp .env.example .env
pnpm dev                    # http://localhost:3000
pnpm build && pnpm start    # the real thing, with static pages
```

## Checks

```sh
pnpm build
pnpm test
pnpm lint
pnpm e2e    # real browser tests; needs Chrome, a build, and `pnpm e2e:api` running in the backend
```

## Environment variables

| Name | Purpose |
|---|---|
| `API_URL` | API address used by the web server |
| `NEXT_PUBLIC_API_URL` | API address used by the browser, fixed at build time |
| `SITE_URL` | Public address of the site, for canonical links |
| `INTERNAL_API_KEY` | Same value as in the backend, so rendering is not rate limited |

## API types

`openapi.json` is a copy of the file in the backend repo. When it changes, copy it here and run `pnpm api:types`.

`design/mockup.html` is the approved design.
