# Put Interview Hub online for free

This guide puts the site on the internet for **₹0**, for a test with 20 to 30 people. Do the steps in order: each one needs something from the step before.

```text
Visitor  ->  Vercel (website)  ->  Render (API)  ->  Neon (database)
                                        |
                                        +->  Brevo (email)
```

| Service | Used for | Free limits (checked January 2027) |
|---|---|---|
| [Neon](https://neon.com) | Database | 1 GB and 100 compute hours a month |
| [Render](https://render.com) | API | Sleeps after 15 quiet minutes. Waking takes up to a minute |
| [Vercel](https://vercel.com) | Website | Non-commercial use only |
| [Brevo](https://www.brevo.com) | Email | About 300 emails a day |

Free plans change, so check each service's own page before you start.

**What was tested:** the settings, commands and sign-in were rehearsed on a computer in production mode, with everything behind one address. The four services themselves were not used, so their screens may look a little different from this guide.

## Keep these safe

- Type passwords and keys only into these four websites, Google Cloud, and your own terminal. Never put them in GitHub, a chat or a screenshot.
- Never run `pnpm db:seed` or `pnpm db:reset` for the online database. Both refuse to, so do not work around it.
- Keep your notes from the steps below in a password manager.

## Step 1. Get ready

You need:

- The project on your computer, working, with Docker running.
- The latest code on GitHub.
- Accounts on Neon, Render, Vercel and Brevo. You can sign in to the first three with GitHub.

Choose a name for the site, for example `interview-hub-india`. Your address will then be `https://interview-hub-india.vercel.app`, if nobody has it. This guide writes it as **`https://YOUR-SITE.vercel.app`**.

Make two secret keys. Run this **twice**, and save the results as `JWT_SECRET` and `INTERNAL_API_KEY`:

```powershell
node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"
```

## Step 2. Create the database on Neon

1. Create a project. Choose **PostgreSQL 16** and the region **Singapore**. The region cannot be changed later.
2. Open **Connect**. Turn **Connection pooling off**.
3. Copy the connection string. It starts with `postgresql://`. Save it as `DATABASE_URL`.

Open PowerShell in the project's `backend` folder and run these. Put your own string between the quotes:

```powershell
$env:DATABASE_URL = "postgresql://..."
pnpm db:migrate
```

**Check before you go on:** the output names a host that ends in `neon.tech`, and says that all migrations were applied. If it says `127.0.0.1`, the first line did not work.

Now copy the lists of companies, roles and topics from your computer. No accounts or questions are copied. Run it **once**, in the same window:

```powershell
docker exec -e "TARGET=$env:DATABASE_URL" interview-hub-db-1 sh -c 'pg_dump -U interview_hub -d interview_hub --data-only -t ?ompany -t ?ole -t ?ategory | psql -q -v ON_ERROR_STOP=1 $TARGET'
```

Then forget the string in this window:

```powershell
Remove-Item Env:DATABASE_URL
```

## Step 3. Set up email on Brevo

1. Add and confirm a sender address.
2. Open **SMTP & API** and create an **SMTP key**.
3. Note the **login** shown there. It looks like an email address.

Build the setting `SMTP_URL` like this. Write `%40` instead of `@` in the login:

```text
smtp://LOGIN:SMTP-KEY@smtp-relay.brevo.com:2525
```

Port **2525** matters: Render's free plan blocks the usual ports 25, 465 and 587.

**If Brevo asks for your own domain,** skip this step for now and use `smtp://localhost:2525` as `SMTP_URL`. The site works, but it sends no email. Testers then sign in with Google (step 6).

## Step 4. Start the API on Render

1. Choose **New**, then **Web Service**, and connect the `Interview-Hub` repository.
2. Fill in:

| Field | Value |
|---|---|
| Name | For example `interview-hub-api` |
| Region | Singapore |
| Branch | `main` |
| Root Directory | `backend` |
| Build Command | `pnpm install --frozen-lockfile --prod=false && pnpm build` |
| Start Command | `node dist/main.js` |
| Instance Type | Free |
| Health Check Path | Leave empty. A check would use up the database's free hours |

3. Add these environment variables:

| Name | Value |
|---|---|
| `NODE_VERSION` | `24` |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | From step 2 |
| `JWT_SECRET` | From step 1 |
| `INTERNAL_API_KEY` | From step 1 |
| `WEB_ORIGIN` | `https://YOUR-SITE.vercel.app` |
| `API_PUBLIC_URL` | `https://YOUR-SITE.vercel.app/api` |
| `SMTP_URL` | From step 3 |
| `MAIL_FROM` | `Interview Hub <your-confirmed-sender>` |
| `TRUST_PROXY` | `2`. Step 7 checks it |

`API_PUBLIC_URL` is the address of the **website**, not of Render. This is on purpose: it is what makes sign-in work.

4. Create the service and wait for the build.

**Check:** open `https://YOUR-API.onrender.com/api/health`. It must show `{"status":"ok"}`.

## Step 5. Start the website on Vercel

**First open the health address again,** so that the API is awake. The website reads from it while it is being built.

1. Choose **Add New**, then **Project**, and import `Interview-Hub`.
2. Set the **project name** to the name you chose, and **Root Directory** to `frontend`. Leave the build settings as they are.
3. Add these environment variables:

| Name | Value |
|---|---|
| `API_URL` | `https://YOUR-API.onrender.com/api` |
| `NEXT_PUBLIC_API_URL` | `https://YOUR-SITE.vercel.app/api` |
| `SITE_URL` | `https://YOUR-SITE.vercel.app` |
| `INTERNAL_API_KEY` | The same as on Render |

No address ends with `/`. The second and third must have exactly the same beginning, or sign-in will not work.

4. Choose **Deploy**.

**If Vercel gives you another address,** correct it in `NEXT_PUBLIC_API_URL` and `SITE_URL` on Vercel, and in `WEB_ORIGIN` and `API_PUBLIC_URL` on Render. Then deploy both again. Changing a setting alone does not change a finished website.

**To make it faster for India,** choose Singapore as the function region in the project settings, then deploy again.

## Step 6. Turn on Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com), open your OAuth client.
2. Under **Authorised redirect URIs**, add `https://YOUR-SITE.vercel.app/api/auth/google/callback`.
3. While the app is in testing mode, add each tester's address under **Test users**.
4. On Render, add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Both are needed. Render restarts by itself.

## Step 7. Make yourself an admin, and check everything

Sign in once on the new site. Then, in the `backend` folder:

```powershell
$env:DATABASE_URL = "postgresql://..."
pnpm admin:grant you@example.com
Remove-Item Env:DATABASE_URL
```

It must name a host that ends in `neon.tech`.

**Go through this list on a computer and on a phone:**

- [ ] The home page and Practice open.
- [ ] You can sign in, and you are **still signed in after you reload the page**.
- [ ] Sign-up sends an email, and its link works. Look in the spam folder too.
- [ ] Search answers.
- [ ] A test debrief appears at `/admin`. Reject it afterwards.
- [ ] `/admin/numbers` opens.
- [ ] No notice about sample data is shown.

**Check the request limit.** On your computer, run this three times:

```powershell
curl.exe -s -D - -o NUL https://YOUR-SITE.vercel.app/api/auth/providers | findstr /i ratelimit-remaining
```

The number goes down each time. Now open the same address on a phone **with mobile data**, a few times, and run the command again. The phone must not lower your computer's number. If it does, all visitors share one limit: raise `TRUST_PROXY` on Render to `3` and test again. Use the smallest number that works.

## Updating the site

```sh
git push
```

Render and Vercel both notice and publish the new version.

- **If the database structure changed,** run `pnpm db:migrate` for Neon first, as in step 2.
- **If the API changed,** wait until Render has finished, then deploy the website again from Vercel.
- **To go back,** choose the earlier deployment in Vercel or Render. This does not undo database changes.

## Backups

Free plans keep little history, so make your own copy every week. In PowerShell, in the project folder:

```powershell
$env:DATABASE_URL = "postgresql://..."
docker exec -e "TARGET=$env:DATABASE_URL" interview-hub-db-1 sh -c 'pg_dump -Fc -f /tmp/online.dump $TARGET'
docker cp interview-hub-db-1:/tmp/online.dump "backups/online-$(Get-Date -Format yyyy-MM-dd).dump"
docker exec interview-hub-db-1 rm /tmp/online.dump
Remove-Item Env:DATABASE_URL
```

This needs PostgreSQL 16 on Neon, the same version as on your computer. The file contains email addresses. The `backups` folder is not sent to GitHub: keep it that way.

## When something is wrong

| What you see | Usual cause and fix |
|---|---|
| Vercel build fails with `fetch failed` or `API 5xx` | The API was asleep or down. Open the health address, wait for `ok`, deploy again |
| Render stops with `JWT_SECRET must be...` or `SMTP_URL is required` | That setting is missing or too short |
| Signed out after every reload | `NEXT_PUBLIC_API_URL` is not exactly `SITE_URL` followed by `/api`. Correct it and deploy the website again |
| "Something went wrong" on sign-in | `WEB_ORIGIN` on Render differs from the site's address |
| Google shows `redirect_uri_mismatch` | The address in Google is not exactly the one in step 6 |
| No email arrives | Check the port (2525), `%40` in the login, the confirmed sender, and the Render log |
| An admin change does not show | `INTERNAL_API_KEY` differs between Render and Vercel. Pages still update within an hour |
| The first search takes a minute | The API was asleep. This is normal on the free plan |
| The site stops near the end of the month | A free limit was reached. Look at the usage page of each service |

**Do not use a service that keeps the API awake.** It can also keep the database awake and use up its free hours.

## Before you open it to everyone

The free setup is for testing. These are still missing for a public launch:

- [ ] Privacy policy, terms and a contact page
- [ ] A way for people to delete their account
- [ ] A way to report a problem with a question
- [ ] Your own domain, so that emails arrive reliably
- [ ] An alert when the site breaks
- [ ] Practice answers read by somebody who knows the subject

With your own domain, change the same four addresses as in step 5, and the redirect address in Google.

**If the site will earn money,** Vercel's free plan is not allowed. Move to a paid plan or another host first.
