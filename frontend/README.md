# Interview Hub: frontend

The website. The API and database are in [`backend`](../backend/README.md). Features are in the [project guide](../PROJECT_GUIDE.md).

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
| `NEXT_PUBLIC_API_URL` | API address used by the browser, fixed at build time. If it is `SITE_URL` + `/api`, the website passes these calls on to `API_URL` |
| `SITE_URL` | Public address of the site, for canonical links |
| `INTERNAL_API_KEY` | Same value as in the backend, so rendering is not rate limited |

## Search engines

`/sitemap.xml` lists every page above its threshold, and is empty while sample data is loaded. `SITE_URL` must be the real
public address at build time. After launch, submit the sitemap in Google Search Console.

`POST /api/revalidate` clears cached pages. Only the API calls it, with `INTERNAL_API_KEY`.

## API types

`openapi.json` is a copy of the file in the `backend` folder. When it changes, copy it here and run `pnpm api:types`.

`design/mockup.html` is the approved design.

## Admin area

Admins (`pnpm admin:grant` in the `backend` folder) get `/admin`: review debriefs, search, add, edit, merge and hide questions,
manage companies, roles and topics, block accounts from sending debriefs, and see activity at `/admin/numbers`.
