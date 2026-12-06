# Deploy on Vercel + Supabase

Fifteen minutes, start to finish. You need a Supabase account and a Vercel
account, both free tiers are enough.

## 1. Supabase project

1. <https://supabase.com/dashboard> → **New project**. Region: **Mumbai
   (ap-south-1)** for an Indian campus.
2. Save the database password somewhere safe.
3. **SQL Editor** → paste all of `supabase/schema.sql` → **Run**. It is idempotent: run it again after every update, because it also carries the upgrade statements that add new columns, indexes and the photo bucket to a database created by an older version.
4. Same again with `supabase/seed.sql` if you want the demo board. Skip it for a
   clean launch and add your own backlog from the desk screen.
5. The demo listings get their images from `npm run db:photos` (see 3b). Without
   it they show a category icon, which is a valid state.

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
| `ALLOWED_EMAIL_DOMAINS` | `saiuniversity.edu.in,*.saiuniversity.edu.in` — the wildcard covers scds., sol., sob., … |
| `STAFF_EMAILS` | desk account(s), comma separated |
| `ADMIN_EMAILS` | your own email — this is the admin console |
| `MAIL_FROM` | `SaiU Return <no-reply@saiuniversity.edu.in>` |
| `BREVO_API_KEY` | Brevo → SMTP & API → API Keys → **Transactional email** key (`xkeysib-…`) |
| `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS` | optional alternative to Brevo's HTTPS API |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` (Project Settings → API) |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API → `service_role` — server only, never in a `NEXT_PUBLIC_` variable |
| `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` |
| `CRON_SECRET` | `openssl rand -hex 24` — protects the retention job |
| `DESK_NAME` | e.g. `Main Security Desk (Student Union 104)` |

Do **not** set `DEV_OTP` in production: it prints and displays sign-in codes. `/api/health` lists it, a missing `SESSION_SECRET`, a missing mail transport and a missing `DATABASE_URL` under `problems`, so a misconfiguration is visible without reading logs.

After adding or changing any variable, **redeploy** — Vercel does not apply new values to an existing deployment.

## 3b. Photo storage bucket

`supabase/schema.sql` creates a **private** bucket called `item-photos` with a
5 MB limit and JPEG/PNG/WebP only. Uploads go there and are streamed through
`/api/media/[id]`, so nothing in the bucket is publicly reachable and a
sensitive item has no URL at all.

The app needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for this. Without
them, photos fall back to `bytea` in Postgres — fine on a laptop, not
recommended on Vercel.

To move the demo photos into the bucket once the keys are set:

```bash
SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run db:photos
```

## 4. Email — the verified sender is the part that bites

Brevo will only send from an address it has verified. `MAIL_FROM` must be **exactly** one of those addresses, or every send returns 400.

**See what is already verified on your account:**

```bash
# put BREVO_API_KEY and MAIL_FROM in .env.local, then
npm run mail:test -- your.name@example.com
```

It prints every verified sender, marks whether `MAIL_FROM` matches one, and sends one real message so you can check the inbox.

### Two ways to get an address verified

**A. One address (fastest).** Brevo → Settings → Senders, Domains, IPs → **Senders** → *Add a sender* → From name + From email → Save. Brevo emails a **6-digit code to that address**; paste it back and the sender is verified. You need access to that mailbox to read the code.

**B. The whole domain (best deliverability).** Brevo → Senders, Domains, IPs → **Domains** → add `saiuniversity.edu.in` → publish the three DNS records Brevo shows:

| Purpose | Type | Host | Value |
| :--- | :--- | :--- | :--- |
| Ownership | TXT | `@` | `brevo-code=…` (the value Brevo gives you) |
| DKIM signing | TXT | `mail._domainkey` | `v=DKIM1; k=rsa; p=…` (Brevo's value) |
| DMARC | TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |

Copy the values from Brevo verbatim — they are per-account. Propagation can take up to 24–48 hours; the Senders page shows a green DKIM and DMARC check when it is live. Once the domain is authenticated, **every** address on it is a verified sender, so `no-reply@saiuniversity.edu.in` just works.

If the university will not add DNS records, use a domain you control (a cheap one is enough) or verify a single address you can read mail at. Public Gmail/Yahoo addresses cannot be domain-authenticated — only individually verified, and they land in spam more often.

### Then

Set `BREVO_API_KEY` and `MAIL_FROM` in Vercel, redeploy, and `/api/health` should report `"mail": "brevo"`.

## 4b. Email (original notes)

Sign-in is an emailed six-digit code, so mail must work.

- **Brevo** (default): create a *Transactional email* API key, then verify
  **both** the sender address and the domain under Senders & Domains. Set
  `BREVO_API_KEY` and make `MAIL_FROM` use that address.
- **SMTP**: any relay, including Brevo's own `smtp-relay.brevo.com:587` with
  your SMTP login. Set the four `SMTP_*` variables.

All transactional mail is our own HTML, defined in `lib/email/templates.ts`:
the sign-in code, claim received, claim approved, claim not approved, handover
confirmed and a thank-you to the finder. Every link is absolute, built from
`NEXT_PUBLIC_SITE_URL`, so a tap lands on the right page and bounces through
sign-in when it has to.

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
| Sign-in says "could not send" | no mail provider configured, or Brevo rejected the sender | set `BREVO_API_KEY` and verify the sender address in Brevo |
| Admin console redirects home | your email is not in `ADMIN_EMAILS`, or you signed in before adding it | add the variable, redeploy, sign out and back in |
| Photos 404 | item is `sensitive_hidden_photo`, or the photo was purged after recovery | expected behaviour |
| Cron returns 503 | `CRON_SECRET` not set | add it and redeploy |
