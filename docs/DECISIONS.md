# Decisions

Short records of the choices that shape the code, so the next person does not
have to reverse-engineer them.

## SQLite through `node-sqlite3-wasm`, not `better-sqlite3`

`better-sqlite3` needs a native build. It fails on a machine without a C++
toolchain, and it failed in the environment this was built in. `node-sqlite3-wasm`
is the same SQLite engine compiled to WebAssembly: no build step, identical SQL,
a plain file on disk. Campus scale (thousands of rows, tens of writes a day) does
not need anything more. Moving to Postgres later means rewriting `src/db.js` and
nothing else.

## Server-rendered pages, no client framework

The product's core rule is that private verification data never reaches the
browser. A server-rendered page makes that true by construction: the answer is
never in the JSON, because there is no JSON. A single 4 KB script adds photo-size
feedback and input tidying; everything works with JavaScript off.

## The public projection is one hand-written function

`src/public-item.js` names every public field. No `{...row}` spread, ever: a
spread fails open the day someone adds a `phone` column. The DTO also carries
`photoAlts`, because alt text is written from the listing and carries no private
data.

## Staff access is a CLI command, not a UI toggle

`npm run promote` is the only way to become staff. Staff see verification
answers and can release items; a self-service toggle is a privilege-escalation
path. The role is also re-applied from `STAFF_EMAILS` on every sign-in.

## Claims are decided by a human

The claimant's answer is compared with the finder's by desk staff. Automatic
string matching would either reject honest claimants who phrase things
differently, or accept a guess. The answer is stored private, not hashed, for
exactly this reason — hashing would make staff review impossible.

## Handover code shown once

The code is generated at approval, shown on the claimant's own status page the
first time they open it, and stored as `handover_code_seen_at`. The desk enters
the code to confirm. A test asserts the code appears exactly once in the HTML
and never on a second view, so a screenshot or a shared page cannot leak it.

## Photos are rebuilt, not re-encoded

The sanitiser walks the container format (JPEG segments, PNG chunks, WebP RIFF
chunks) and drops metadata blocks, keeping the compressed image data byte for
byte. No image library, no quality loss, no native dependency, and the test
suite can prove a GPS block is gone.

## Events carry aggregates only

`item_reported_found`, `claim_submitted`, `claim_decided`,
`handover_confirmed` — counts, category, zone, booleans. `src/events.js` throws
if a property name looks like personal data. Search strings are never stored;
only the result count and how many filters were applied.

## Retention constants live in one file

`src/retention.js` is imported by the deletion job and by the published page,
and a test asserts the page prints the same numbers. A retention promise that
drifts from the cron job is worse than no promise.
