# Launching at Sai University

An empty board fails no matter how good the site is. The backlog already exists
in a cardboard box behind the security desk.

## Before day one

1. Confirm the student email domain and put it in `ALLOWED_EMAIL_DOMAINS`.
2. Sign in with the admin address, then promote the desk account to **Desk
   staff** in `/admin?tab=users`.
3. Configure mail and send one real code to a student inbox.
4. **Photograph and list the drawer** — 20–40 items with a proof question each.
5. Push the lost side harder than the found side: most recoveries happen because
   a finder searched for a lost report.
6. Print one A4 poster per zone with a QR to `/browse?zone=<zone>`, and an A6
   card at the counter with the desk script.

## The 90-second desk script

> "Hand it in and I will photograph it now. Anything private — keys, a wallet, an
> ID card — goes in the drawer, not the photo. Give me one question only the
> owner could answer, and the answer. If someone claims it, we check that answer
> and you get a message when it is collected."

## Channels, by yield

1. Desk QR card and counter card.
2. One poster per zone, deep-linking to a filtered browse page.
3. WhatsApp group digests — one line, one link, once a week.
4. One all-hands line.

Skip SEO in month one; there is nothing to index yet.

## What to watch in the first 30 days

| Number | Where | What it tells you |
| :--- | :--- | :--- |
| Recovery rate | `/staff/metrics` | The only headline number |
| Items handed in | funnel row 1 | Flat? The problem is awareness, not the site |
| Claims started | funnel row 2 | Hand-ins but no claims means owners cannot find their item |
| Claims approved | funnel row 3 | Many rejections means finders write weak proof questions |
| Handovers confirmed | funnel row 4 | Approved but never collected means the desk or the code flow |
| Median days | `/staff/metrics` | Above ~10 days means decisions are slow |

## After the first month

- Add match-alert emails (the opt-in flag and events already exist).
- Send finders a closing note when their item is collected.
- Review rejected claims for patterns before adding any fraud scoring.
- Re-read the retention page against the cron output once.
