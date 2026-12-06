# From the LnF collection to this one — exact equivalents

Their repo (`chandrasekharreddy-basireddy/LnF`) tests two surfaces: the Next app
(`{{baseUrl}}/api/*`) and **Supabase directly** through PostgREST
(`{{supabaseUrl}}/rest/v1/...`) with the publishable key, using RPC functions
(`search_items`, `board_stats`, `get_public_item`, `staff_decide_claim`, …).

SaiU Return is deliberately different: RLS is on for every table with **no
policies**, and there are **no RPC functions**. So their RPC requests have no
equivalent — and the boundary ones become stronger here, because the answer is
"nothing at all".

## Variables

| LnF variable | Here | Value |
| :--- | :--- | :--- |
| `baseUrl` | same | `https://saiureturn.vercel.app` |
| `supabaseUrl` | same | `https://eyuedurzdrgnyjzukulj.supabase.co` |
| `anonKey` | same | Supabase → Project Settings → API → **publishable / anon** key |
| `cronSecret` | same | your `CRON_SECRET` |
| `itemRef` | same | a reference from `/browse`, e.g. `LF-2026-0102` |
| — | `mediaId` | the uuid in an item page's `<img src="/api/media/…">` |
| — | `expectConfigured` | `true` on a deployment, `false` locally |

Environment file: `SaiU-Return.postman_environment.json`.

## Request by request

| LnF request | Here | Exact thing to send |
| :--- | :--- | :--- |
| `GET {{baseUrl}}/api/health` | **same URL, different shape** | assert `ok`, `items/claims/users` are numbers, `database: "postgres"`, `mail: "brevo"`, `problems: []` |
| `GET {{baseUrl}}/api/push/config` | **no equivalent** | no push notifications in this build |
| `GET {{baseUrl}}/api/cron/housekeeping` | `GET {{baseUrl}}/api/cron/retention` | no bearer → 401; wrong bearer → 401; real bearer → 200 with `{expired, removed, photos, lostReports, …}` |
| `GET {{baseUrl}}/api/cron/push` | **no equivalent** | no push dispatcher |
| `POST {{supabaseUrl}}/rest/v1/rpc/board_stats` | **no equivalent** — assert 404 | we publish no RPCs; counts come from `/api/health` |
| `POST …/rpc/search_items` `{ "p": {} }` | **no equivalent** — assert 404 | search runs in the app: `GET {{baseUrl}}/browse?q=airpods` |
| `POST …/rpc/get_public_item` | **no equivalent** | `GET {{baseUrl}}/items/{{itemRef}}` (HTML, not JSON) |
| `POST …/rpc/staff_decide_claim` | **no equivalent** — assert 404 | a staff **server action**, not a callable function |
| `GET {{supabaseUrl}}/rest/v1/items?select=id&limit=1` | **same request, stronger result** | with `apikey` + `Authorization: Bearer {{anonKey}}` → 200 `[]` (RLS deny-all) |
| `GET …/rest/v1/push_subscriptions` | `GET …/rest/v1/claims?select=answer,handover_code` | must be `[]` — the answer and code must never come back this way |
| `GET …/rest/v1/items` (photos) | `GET …/rest/v1/item_photos?select=id` | must be `[]` |
| `POST …/rpc/create_found_item_anonymous` | **no equivalent** | hand-ins require a signed-in university mailbox |
| `POST …/rpc/admin_erase_user_data` | **no equivalent** — assert 404 | deletion is an admin server action |
| `GET {{baseUrl}}/robots.txt` | **same** | disallows `/admin`, `/staff`, `/claims` |
| `GET {{baseUrl}}/sitemap.xml` | **no equivalent** | not generated (nothing worth indexing yet) |
| `GET {{baseUrl}}/manifest.webmanifest` | **no equivalent** | no PWA manifest yet |
| `GET {{baseUrl}}/sw.js`, `/offline.html` | **no equivalent** | no service worker |
| `GET {{baseUrl}}/items/{{itemRef}}` | **same** | 200 and no `verification_answer` in the HTML |
| `GET {{baseUrl}}/this-route-does-not-exist` | **same** | 404 |

## What their collection has that ours cannot have

Anything that POSTs to `…/rest/v1/rpc/*`. Those work in LnF because it ships
Postgres functions and permissive read policies. Here the same request must
return 404 — folder 7 asserts exactly that, so the difference is proven rather
than assumed.

If you ever want the LnF shape (JSON search, JSON item detail, callable staff
decisions), the honest way is a small `/api/v1/*` REST surface with a
token-protected staff scope. Say so and I'll add it; faking RPCs on top of a
deny-all database would give up the property that makes this build safe.
