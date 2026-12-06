# Postman suite

`saiureturn.postman_collection.json` — 20 requests over everything SaiU Return
exposes on plain HTTP: health, pages, media, route guards, the cron endpoint and
the security headers.

## Run it

```bash
# Postman: Import → File → choose the collection, set `baseUrl`, then Run.
# Or headless:
npx newman run postman/SaiU-Return.postman_collection.json \
  --env-var baseUrl=https://saiureturn.vercel.app
```

Variables (collection → Variables):

| Variable | What to put |
| :--- | :--- |
| `baseUrl` | your deployment, no trailing slash |
| `itemRef` | a reference from `/browse`, e.g. `LF-2026-0102` |
| `mediaId` | the uuid in an item page's `<img src="/api/media/…">` |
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

## Note on redirects

The collection sets `followRedirects: false` globally so the guard tests can
assert on the 302. Requests that expect a rendered page override it back to
`true`.
