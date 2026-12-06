# Postman suite

`SaiU-Return.postman_collection.json` — 26 requests, 60 assertions over
everything SaiU Return exposes on plain HTTP: health, pages, media, route guards,
the cron endpoint, the sign-in surface, and the Supabase boundary (direct
PostgREST reads with the publishable key must return nothing).

Companion files:

- `SaiU-Return.postman_environment.json` — fill `anonKey` (publishable key) and
  `cronSecret` to run everything.
- `MAPPING.md` — request-by-request equivalents of the LnF collection, including
  which of its RPC calls have no counterpart here and why.

## Run it

```bash
# Postman: Import the collection + the environment, fill anonKey/cronSecret, Run.
# Or headless:
npx newman run postman/SaiU-Return.postman_collection.json \
  -e postman/SaiU-Return.postman_environment.json \
  --env-var baseUrl=https://saiureturn.vercel.app
```

Variables (collection → Variables):

| Variable | What to put |
| :--- | :--- |
| `baseUrl` | your deployment, no trailing slash |
| `itemRef` | a reference from `/browse`, e.g. `LF-2026-0102` |
| `mediaId` | a photo uuid. The default is a real photo on the production database (`d2903dc8-…`). If you reseed, open an item page and copy the uuid from its `<img src="/api/media/…">`; folder 2 also stores whatever the item page exposes |
| `cronSecret` | your `CRON_SECRET`; leave blank to skip that one request |
| `expectConfigured` | `true` against a deployment (default). Set `false` when running against a local build, which has no `DATABASE_URL` or mail provider and therefore reports problems. |

## What it checks

| Folder | Proves |
| :--- | :--- |
| 1 · Health | `ok`, row counts, `database: postgres`, `mail: brevo`, and **`problems: []`** — the fastest way to see a missing env var |
| 2 · Pages | home/browse/legal render, retention numbers match the job, an item page never leaks `verification_answer`, unknown items 404, robots keeps staff/admin/claims out |
| 3 · Photos | a photo streams as `image/*` with `max-age=300` (not the old immutable week) and `nosniff`; a non-uuid id is refused |
| 4 · Guards | `/staff`, `/admin`, `/claims`, `/report/found` redirect anonymous visitors to `/auth/signin?next=…` instead of rendering a shell |
| 5 · Cron | retention refuses anonymous and wrong-secret calls; with `cronSecret` it returns what it deleted |
| 6 · Sign-in | the form is reachable, names the allowed domains, has no password field, and `/auth/verify` without an email bounces back |
| 7 · Supabase boundary | with the publishable key, `items`, `claims` (answer + handover code), `item_photos` and `users` all come back empty, and the RPCs LnF exposes (`board_stats`, `search_items`, `staff_decide_claim`) return 404 here |

## The honest limitation

**Sign-in, reporting, claiming and the desk decisions cannot be driven from
Postman.** They are Next.js *server actions*: the browser POSTs to the current
URL with an `Next-Action` header carrying a build-specific action id and a
multipart body. That id changes on every build, so a saved request is
worthless after the next deploy.

Two options if you want them in CI:

1. **Browser automation (what this repo uses).** A headless Chromium walks the
   real flow: request a code, read it, sign in, post a found item with a photo,
   claim it, approve it, reveal the handover code, confirm the handover.
2. **Add a REST layer.** If you need scriptable endpoints, the honest way is a
   small `/api/v1/*` surface (items, claims, decisions) with a bearer token for
   staff — not a hack around server actions. Say the word and I'll add it.

## If the photo request 404s

`mediaId` points at a row that is not in *that* database. It happens when the
collection is run against a different environment than the one its default came
from (a local build, or a reseeded database). Fix: open an item page, copy the
uuid out of `<img src="/api/media/…">`, put it in `mediaId`. The test message
says this too, instead of just "expected 200".

A pre-request script cannot fix it for you: `pm.sendRequest` is asynchronous and
the URL is resolved before the callback runs, so the id has to come from a
previous request or from the variable.

## Note on redirects

The collection sets `followRedirects: false` globally so the guard tests can
assert on the 302. Requests that expect a rendered page override it back to
`true`.
