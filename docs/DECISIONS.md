# Decisions

## Next.js on Vercel, Postgres on Supabase

The first version was Express + SQLite on a single box. Vercel has no writable
disk, so the database had to move; Supabase Postgres is the natural partner.
Server Components keep the privacy rule structural: the browser is never sent a
row, only the projection the server chose to build.

## Direct Postgres (`pg`), not `@supabase/supabase-js`

The app needs joins, `count(*)`, conditional updates and transactions. Those are
one SQL statement each with `pg`, and awkward chains of REST calls with the JS
client. It also means the same code runs against embedded PGlite locally, so the
test suite exercises the real schema instead of a mock.

RLS is enabled on every table with no policies, so the direct connection (table
owner) works while Supabase's public REST API sees nothing.

## Photos in Postgres, not Storage

`bytea` keeps one system of record, one backup, and one access rule: the
`/api/media/[id]` route applies the sensitive-photo check in SQL. A public
bucket would need a second permission model, and a hidden photo would still have
a guessable URL. Trade-off: 5 MB per photo and a 500 MB free database — fine for
a campus, and documented if it ever needs to move.

## One-time email code, our own table

Supabase Auth would work, but restricting sign-in to a university domain,
attaching a role from an env allowlist, and showing the code on screen in demo
mode are all easier to own than to configure. Six digits, ten minutes, five
attempts, rate-limited per address and per IP.

## Roles: student, staff, admin

`ADMIN_EMAILS` and `STAFF_EMAILS` set the floor on every sign-in, and an admin
can raise anyone's role in the console. Roles only ever go up automatically — a
student sign-in cannot demote a staff account.

## The admin console is a page, not a separate app

"Supreme authority everywhere" is one route with tabs over the same tables the
public site uses: change any item status, force any claim decision, re-issue a
handover code, change roles, suspend or delete accounts, read every event and
audit line, run retention by hand. Every action writes to `audit_log` with the
admin's email.

## No AI features

Deliberately none: no chat assistant, no auto-categorising, no generated copy at
runtime. The product is a custody system; a wrong guess about whose bag it is is
worse than no guess.

## Fonts are self-hosted, not fetched at build time

`next/font/google` downloads the font from Google while the site builds. That
worked locally and failed on Vercel with `Cannot read properties of null` inside
the font loader — a build that depends on someone else's CDN is a build that
breaks for reasons unrelated to the code. The two latin variable woff2 files
(77 KB and 27 KB) are committed to `app/fonts/` and loaded with
`next/font/local`: deterministic builds, no third-party request, same design.

## Retention constants in one file

`lib/retention.ts` is imported by the cron route and by the published page, and a
test asserts the numbers appear on the page. A retention promise that drifts
from the job is worse than no promise.
