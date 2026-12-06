# Deploy on Vercel + Supabase

Fifteen minutes, start to finish. You need a Supabase account and a Vercel
account, both free tiers are enough.

## 1. Supabase project

1. <https://supabase.com/dashboard> → **New project**. Region: **Mumbai
   (ap-south-1)** for an Indian campus.
2. Save the database password somewhere safe.
3. **SQL Editor** → paste all of `supabase/schema.sql` → **Run**.
4. Same again with `supabase/seed.sql` if you want the demo board. Skip it for a
   clean launch and add your own backlog from the desk screen.

> A project named `saiu-return` has already been created for this repo. Use it,
> or make your own — the schema is identical either way.

## 2. Connection string

Supabase → **Project Settings → Database → Connection string → Connection
pooling** (the transaction pooler, port **6543**). It looks like:

```
postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require
```

Use the pooler, not the direct 5432 connection: Vercel functions are short-lived
and the pooler keeps connections sane. The app already caps its pool at 4.

## 3. Environment variables

In Vercel → your project → **Settings → Environment Variables**, add:

| Variable | Value |
| :--- | :--- |
| `DATABASE_URL` | the pooled connection string above |
| `SESSION_SECRET` | `openssl rand -base64 32` |
| `ALLOWED_EMAIL_DOMAINS` | `saiuniversity.edu.in` (add the student subdomain too if there is one) |
| `STAFF_EMAILS` | desk account(s), comma separated |
| `ADMIN_EMAILS` | your own email — this is the admin console |
| `MAIL_FROM` | `SaiU Return <no-reply@saiuniversity.edu.in>` |
| `RESEND_API_KEY` **or** `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS` | so sign-in codes actually arrive |
| `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` |
| `CRON_SECRET` | `openssl rand -hex 24` — protects the retention job |
| `DESK_NAME` | e.g. `Main Security Desk (Student Union 104)` |

Do **not** set `DEV_OTP` in production: it prints and displays sign-in codes.

## 4. Email

Sign-in is an emailed six-digit code, so mail must work.

- **Resend** (easiest): create an API key, verify your domain, set
  `RESEND_API_KEY`. Free tier covers a campus easily.
- **SMTP**: any relay — Google Workspace, Zoho, SES, Postmark. Set the four
  `SMTP_*` variables.

Until one of these is set, codes only print in the Vercel function log, which
means students cannot sign in. Test one code to a real inbox before launch.

## 5. Vercel

1. Push the repo to GitHub (this one is already there).
2. Vercel → **Add New → Project** → import the repo. Framework is detected as
   Next.js; no build settings to change.
3. Add the environment variables, then **Deploy**.
4. After the first deploy, open `/api/health` — it should return
   `{"ok":true,...}` with your row counts.
5. `vercel.json` already registers the nightly cron for
   `/api/cron/retention`. Vercel sends `Authorization: Bearer $CRON_SECRET`
   automatically.

## 6. First-run checklist

1. Sign in with the address in `ADMIN_EMAILS` → the avatar menu shows
   **Admin console**.
2. `/admin?tab=users` → promote the security desk account to **Desk staff**.
3. Delete the demo accounts (`aarav.menon@`, `priya.rao@`, `karan.iyer@`) if you
   loaded the seed.
4. List the drawer: photograph the items already held at the desk. Twenty to
   forty listings is the single highest-value hour of the launch.
5. Print one A4 poster per zone with a QR to `/browse?zone=<zone>`.
6. Run `/admin?tab=maintenance` → **Run retention now** once, to confirm the job
   works with your data.

## Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `password authentication failed` | pooler string copied with the wrong password | reset the DB password in Supabase and re-copy |
| `too many connections` | direct 5432 string in a serverless app | use the pooler (6543) |
| Sign-in says "could not send" | no mail transport configured | set `RESEND_API_KEY` or `SMTP_*` |
| Admin console redirects home | your email is not in `ADMIN_EMAILS`, or you signed in before adding it | add the variable, redeploy, sign out and back in |
| Photos 404 | item is `sensitive_hidden_photo`, or the photo was purged after recovery | expected behaviour |
| Cron returns 503 | `CRON_SECRET` not set | add it and redeploy |
| Site loads but every page shows "That did not load" | the database query is failing | open `/api/health` — it returns the exact error and a hint |
| `ENETUNREACH` in the log | `DATABASE_URL` is the direct connection, which is IPv6-only on the free plan and Vercel is IPv4 | use the **Transaction pooler** string (port 6543) |
| `password authentication failed` | wrong password, or an unencoded `@`/`#` in it | reset the password, use letters and digits only |
