# SaiU Return — Sai University lost and found

A custody and proof system for campus lost property. Students hand in what they
found, post what they lost, and claim what is theirs with proof. The security
desk decides claims and confirms handovers. An admin console sees and controls
everything.

Built with **Next.js 15 (App Router) · TypeScript · Tailwind v4 · shadcn-style
components · Postgres (Supabase)**, deployable on **Vercel** in about five
minutes.

![stack](https://img.shields.io/badge/next.js-15-black) ![db](https://img.shields.io/badge/postgres-supabase-3ecf8e) ![host](https://img.shields.io/badge/deploy-vercel-black)

## What it does

| Who | What they get |
| :--- | :--- |
| **Students** | Search the board, post a lost report, hand in a found item with a photo and one proof question, claim an item, follow the claim, get a one-time handover code |
| **Desk staff** | A queue of claims, private detail (the answer the finder gave), approve/reject with a reason, confirm handover by code, recovery metrics |
| **Admin** | Every item, claim, account, event and audit line; change any status, force any claim decision, re-issue codes, change roles, suspend or delete accounts, run retention by hand |

The one number that matters is the **recovery rate** — confirmed handovers ÷
items handed in, inside a 60-day window. Nothing counts unless a staff member
confirmed the handover.

## Quick start

```bash
npm install
cp .env.example .env        # DATABASE_URL optional — see below
npm run db:migrate          # creates the schema
npm run db:seed             # 24 realistic listings, 5 claims, 5 accounts
npm run db:photos           # the listing images (bucket if configured, else bytea)
npm run dev                 # http://localhost:3000
```

With no `DATABASE_URL`, the app runs on an embedded Postgres (PGlite) in
`.data/` — same SQL, nothing to install. With `DATABASE_URL` set it uses your
Supabase Postgres.

Sign-in codes print in the terminal, and `DEV_OTP=1` also shows the code on the
verify screen (demo mode banner). **Unset `DEV_OTP` in production.**

### Demo accounts (from the seed)

| Email | Role |
| :--- | :--- |
| `aarav.menon@saiuniversity.edu.in` | student |
| `priya.rao@saiuniversity.edu.in` | student |
| `security.desk@saiuniversity.edu.in` | desk staff |
| `admin@saiuniversity.edu.in` | admin console |

Any address on an allowed domain can sign in — the emailed code is what proves
the mailbox.

## Deploy to Vercel

Full walkthrough in [DEPLOY.md](DEPLOY.md). The short version:

1. Create a Supabase project (or use the one already provisioned).
2. Run `supabase/schema.sql`, then `supabase/seed.sql` in the Supabase SQL editor.
3. Push this repo to GitHub and import it in Vercel.
4. Add the environment variables from `.env.example` (`DATABASE_URL` from
   Supabase → Project Settings → Database → Connection pooling, plus
   `SESSION_SECRET`, `ALLOWED_EMAIL_DOMAINS`, `ADMIN_EMAILS`, mail settings).
5. Deploy. Vercel Cron runs `/api/cron/retention` nightly.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Hero, search, the two actions, fresh listings, how it works |
| `/browse` | Filters in the URL: `q`, `type`, `category`, `zone`, `from`, `to`, `page` |
| `/items/[ref]` | One item, proof question, claim form |
| `/report/found`, `/report/lost` | Intake forms with full validation states |
| `/claims`, `/claims/[ref]` | Your claims, timeline, one-time handover code |
| `/staff`, `/staff/items/[ref]`, `/staff/metrics` | Desk queue, decision screen, recovery metrics |
| `/admin` | Everything: overview, items, claims, users, events, audit, maintenance |
| `/auth/signin`, `/auth/verify` | Email one-time code, university domains only |
| `/legal/privacy`, `/legal/retention` | Notice and the retention table the cron enforces |
| `/api/health` | Liveness plus row counts |
| `/api/cron/retention` | Nightly deletion job, `CRON_SECRET` required |

## Scripts

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm test` | 55 tests: public projection, photo stripping, validation, retention, import guards, real SQL against the schema |
| `npm run db:migrate` | Apply `supabase/schema.sql` |
| `npm run db:seed` | Load `supabase/seed.sql` (idempotent) |
| `npm run typecheck` | `tsc --noEmit` |

## Design

- **Type:** Bricolage Grotesque for headings, Plus Jakarta Sans for text. Both
  woff2 files live in `app/fonts/` and load through `next/font/local`, so the
  build never calls Google and the browser makes no third-party request.
- **Colour:** violet → magenta gradient on a warm off-white canvas, with mint,
  amber and sky for status. Every text/background pair clears WCAG AA.
- **Components:** shadcn-style primitives on Radix (`button`, `card`, `input`,
  `select`, `dialog`, `dropdown-menu`, `tabs`, `badge`, `alert`, `table`,
  `progress`, `checkbox`, `separator`) — hand-written into `components/ui`, no
  CLI dependency, no AI/chat widgets anywhere.
- **Mobile first:** single column, 44 px targets, native selects (they behave on
  a mid-range Android phone), sticky header, bottom-safe forms.

## Privacy boundaries worth knowing before you edit

- `lib/public-item.ts` is the only place a row becomes something a browser sees.
  Fields are listed by hand, never spread; a new column stays private.
- `lib/private-item.ts` is staff/admin only — a test fails if a public route
  imports it.
- A sensitive item renders no photo anywhere; `/api/media/[id]` refuses it at
  the SQL level, so there is no reachable URL.
- The handover code is never in server-rendered HTML. It is released by a POST
  from the claimant's own screen, painted client-side, and marked seen in the
  same statement — so a prefetch, a reload, a staff member opening the claim or
  a screenshot of the page cannot leak or burn it.
- Photos are rebuilt without EXIF/GPS/XMP before they are stored (pure
  TypeScript, tested on JPEG, PNG and WebP), then uploaded to a private
  Supabase Storage bucket (`item-photos`) and streamed through
  `/api/media/[id]`, which applies the sensitive-photo rule in SQL. With no
  bucket configured they fall back to bytea in Postgres.
- Sign-in accepts the bare domain and any subdomain:
  `ALLOWED_EMAIL_DOMAINS=saiuniversity.edu.in,*.saiuniversity.edu.in` covers
  `scds.`, `sol.`, `sob.` and the rest.
- Search strings are never stored — only the result count.
- RLS is enabled on every table with **no policies**: the app uses a direct
  Postgres connection, so Supabase's public REST API can read nothing.

## Repo layout

```
app/                 routes, server actions, API handlers
  actions/           auth, items, claims, staff, admin server actions
  admin/             the admin console
  staff/             desk queue, decision screen, metrics
components/          site chrome, item card, forms, ui primitives
lib/                 db, auth, public/private projections, validation,
                     photo sanitiser, metrics, retention, copy
supabase/            schema.sql + seed.sql (run these in Supabase)
scripts/             migrate, seed
tests/               node:test suites
docs/                decisions, page map, launch plan
```

## Not built, on purpose

- No smart match scoring yet — search is synonym-aware, nothing more.
- No automatic answer checking: a human compares the answers.
- No match-alert emails (the opt-in flag and events are in place).
- No QR custody tags, no dispute drawer.

The privacy and retention copy is practical guidance, not legal advice — have
the university confirm it before a public launch.
