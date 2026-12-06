# SaiU Return

Lost and found for Sai University. A custody and proof system: it moves a
physical object from a stranger to its owner without handing it to the wrong
person.

- **Students** sign in with a `@saiuniversity.edu.in` mailbox, hand in what they
  found, post what they lost, and claim what is theirs with proof.
- **Security desk staff** review claims against the finder's private answer,
  issue a one-time handover code, and confirm the handover.
- **Success is one number:** recovery rate — confirmed handovers ÷ items handed
  in. The desk screen computes it; nothing on it is a self-report.

## Quick start

```bash
npm install
cp .env.example .env      # optional; sensible defaults are built in
npm run seed              # 21 realistic listings, 5 claims, 2 confirmed handovers
npm start                 # http://localhost:3000
```

With no `SMTP_URL` set, sign-in codes print in the terminal — no mail account
needed. `DEV_OTP=1` also shows the code on the verify screen; it is forced off
when `NODE_ENV=production`.

Demo accounts created by the seed:

| Email | Role |
| :--- | :--- |
| `aarav.menon@saiuniversity.edu.in` | student |
| `priya.rao@saiuniversity.edu.in` | student |
| `security.desk@saiuniversity.edu.in` | staff (desk screens) |

Any address on an allowed domain can sign in; the code is what proves the
mailbox.

## Stack, and why

| Layer | Choice | Reason |
| :--- | :--- | :--- |
| Server | Node 20 + Express + EJS | Pages render on the server, so private fields never reach the browser |
| Database | SQLite through `node-sqlite3-wasm` | Real SQL and a real audit trail with no native build step — installs anywhere, including a laptop with no toolchain |
| Auth | Email one-time code, domain allowlist | No passwords to leak; only university mailboxes can claim |
| Photos | Pure-JS metadata stripper | GPS, camera serial and capture time are removed before the bytes are stored |
| Events | Server-side rows, aggregate only | Recovery rate is computable; no contact details, no search strings |

`better-sqlite3` is the usual pick here but needs a native build; this sandbox
has no toolchain for it, and a project that will not install is not a project.
Swapping to Postgres later means changing `src/db.js` only — every query is
plain SQL.

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Search, two actions, recent items, recovered count |
| `/browse` | Filters in the URL: `q`, `type`, `category`, `zone`, `from`, `to`, `sort`, `page` |
| `/items/:ref` | One item, proof question, claim entry |
| `/report/found` | Finder intake: photo, zone, date, proof question + private answer |
| `/report/lost` | Owner report: contact stored privately, match alerts as a separate opt-in |
| `/claims`, `/claims/:ref` | Your claims, timeline, one-time handover code |
| `/staff/desk`, `/staff/desk/:ref` | Queue, private detail, approve/reject, confirm handover |
| `/staff/metrics` | Recovery rate, median days, funnel, board health |
| `/legal/privacy`, `/legal/retention` | Consent notice and the retention table the job enforces |
| `/healthz` | Liveness plus item count |

## Scripts

| Command | What it does |
| :--- | :--- |
| `npm start` | Run the server |
| `npm run dev` | Same, restarting on file change |
| `npm test` | 19 tests: privacy guardrails, the full claim flow, photo stripping, validation |
| `npm run seed` | Fill an empty board (`-- --force` wipes and reseeds) |
| `npm run retention` | Expire listings, delete old photos, purge expired records — run daily |
| `npm run promote -- someone@saiuniversity.edu.in` | Make an account desk staff |

## Configuration

Everything is environment variables; see `.env.example`.

| Variable | Default | Notes |
| :--- | :--- | :--- |
| `PORT` | `3000` | |
| `DB_PATH` | `./data/saiu-return.db` | |
| `UPLOAD_DIR` | `./data/uploads` | Photos are written here after stripping |
| `ALLOWED_EMAIL_DOMAINS` | `saiuniversity.edu.in` | Comma separated. **Set this to the real student domain before launch** |
| `STAFF_EMAILS` | — | Accounts that get the staff role on sign-in |
| `SMTP_URL` | — | Any SMTP relay. Blank = codes print to the console |
| `DESK_NAME` | `Main Security Desk (Student Union 104)` | Shown on every listing |

## Deploy

```bash
docker build -t saiu-return .
docker run -p 3000:3000 -v saiu-data:/app/data \
  -e NODE_ENV=production -e BASE_URL=https://return.example.edu \
  -e ALLOWED_EMAIL_DOMAINS=saiuniversity.edu.in \
  -e STAFF_EMAILS=security.desk@saiuniversity.edu.in \
  -e SMTP_URL=smtps://user:pass@smtp.provider:465 \
  saiu-return
```

Or run it under any Node 20 process manager. Two things matter more than the
host: the `data/` volume must persist (SQLite file + uploads), and
`npm run retention` must be in cron.

## What this build deliberately does not do

- **No smart matching yet.** Search is synonym-aware, but there is no scoring
  engine. Ship browse → claim → handover first; a board that lists and claims
  well already recovers items.
- **No automatic answer checking.** Staff compare the claimant's answer with the
  finder's. An auto-check invites guessing and gives a wrong "approved".
- **No email/SMS notifications beyond the sign-in code.** The event rows and
  opt-in flag are in place for them.
- **No photo upload from the desk screen**, no QR custody tags, no dispute
  drawer. The audit log records every staff action, which is the hook they need.

## Privacy boundaries worth knowing before you edit

- `src/public-item.js` is the only place a database row becomes something a
  browser sees. It lists every field by hand and never spreads the row. Add a
  column and it stays private until you expose it deliberately.
- `src/private-item.js` must never be required from a public route. A test
  enforces it.
- A sensitive item (`sensitive_hidden_photo`) renders no photo anywhere —
  cards, detail page or share preview.
- The handover code appears once, on the claimant's own screen. A test asserts
  it appears exactly once and never on a second view.
- Search strings are never stored: people type their phone number into search
  boxes.

## Tests

```bash
npm test
```

Covers: public projection field-by-field and a scan for forbidden keys;
sensitive items carrying no photo; quarantined items absent from browse and
404 on detail; the proof answer absent from every public page; staff routes
redirecting anonymous visitors and refusing students; the retention page
matching `src/retention.js`; the import boundary; the handover code shown once;
the full report → claim → approve → handover flow; domain restriction; future
dates rejected with the typed values preserved; lost-report contact details
staying private; OTP single use; JPEG/PNG/WebP metadata stripping.

## License

Internal project for Sai University. Confirm with the institution before a
public launch; the privacy and retention copy is practical guidance, not legal
advice.
