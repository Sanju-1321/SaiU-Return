# Launching at Sai University

An empty board fails no matter how good the site is. The backlog already exists
in a cardboard box behind the security desk.

## Before day one

1. **Confirm the email domain** and put it in `ALLOWED_EMAIL_DOMAINS`. If
   students use a subdomain (e.g. `students.saiuniversity.edu.in`), add both.
2. **Create the desk account** with `npm run promote -- <desk email>` and add it
   to `STAFF_EMAILS`.
3. **Configure SMTP** and send one test code to a real mailbox. Until this is
   done, codes only print in the server console.
4. **Photograph and list the drawer.** Twenty to forty items from the existing
   backlog, with a proof question each. This is the single highest-value hour of
   the launch.
5. **Push the lost side harder than the found side.** Most recoveries happen
   because a finder searched for a lost post, not because an owner found a
   listing.
6. **Set the retention cron:** `0 3 * * * cd /srv/saiu-return && npm run retention`.
7. **Print the physical layer:** one A4 poster per zone with a QR to
   `/browse?zone=<zone>`, and an A6 card at the counter with the four-line desk
   script.

## The 90-second desk script

> "Hand it in and I will photograph it now. Anything you want kept private —
> keys, a wallet, an ID card — goes in the drawer, not the photo. Give me one
> question only the owner could answer, and the answer. If someone claims it,
> we check that answer and you get a message when it is collected."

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
| Items handed in | funnel row 1 | If flat, the problem is awareness, not the site |
| Claims started | funnel row 2 | If hand-ins rise but claims do not, owners cannot find their item — fix search and posters |
| Claims approved | funnel row 3 | If many claims are rejected, finders are writing weak proof questions |
| Handovers confirmed | funnel row 4 | If approved claims are never collected, the desk or the code flow is the bottleneck |
| Median days to recovery | `/staff/metrics` | Above ~10 days means the desk is slow to decide |

## After the first month

- Add match alerts (the opt-in flag and events already exist).
- Add a weekly digest to finders whose items were collected.
- Review rejected claims for patterns before adding any fraud scoring.
- Re-read the retention page against the cron output once.
