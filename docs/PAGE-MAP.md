# Page map

Eight routes that each do one job, plus the legal pair. Kept small on purpose.

| Route | Who | Shows | Guardrails |
| :--- | :--- | :--- | :--- |
| `/` | anyone | Search box, the two primary actions, six recent items, confirmed-recovery count | No private fields; no count that reveals hidden items |
| `/browse` | anyone | Filterable cards, paginated 12 at a time | Hides `pending_moderation`, `quarantined`, `expired`; `limit` fixed server-side |
| `/items/:ref` | anyone | Photo (unless hidden), facts, description, proof question, claim entry | No answer, notes, contact or reporter identity in the payload |
| `/report/found` | signed-in | Finder intake with photo, zone, spot, date, proof question + private answer | Date capped at today; photo notice before upload |
| `/report/lost` | signed-in | Owner report; contact private; match alerts as a separate opt-in | Contact never rendered publicly |
| `/claims`, `/claims/:ref` | signed-in owner of the claim | Status list, vertical timeline, one-time handover code | Code shown once, own claim only; other users get 404 |
| `/staff/desk`, `/staff/desk/:ref` | staff | Queue oldest-first, private detail, claims side by side, approve/reject, handover code entry | Redirects anonymous, 403 for students, every action audited |
| `/staff/metrics` | staff | Recovery rate, median days, funnel, board health | Aggregate only |
| `/legal/privacy`, `/legal/retention` | anyone | Plain-language notice and the retention table | Retention numbers read from `src/retention.js`, asserted by a test |

## States each screen must handle

| Screen | Loading | Empty | No results | Error | Offline | Other |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Home | server-rendered | "Nothing is on the board yet" + action | — | error page | browser | — |
| Browse | server-rendered | empty-board copy | widen filters + post a lost report | error page | browser | pagination |
| Item | server-rendered | no-photo block | — | 404 page | browser | recovered, expired, already-claimed, own listing, not-open |
| Report forms | — | — | — | field errors with values kept | browser | upload too large, wrong type |
| Claim status | — | — | — | — | browser | rejected with reason, code shown once, withdrawn |
| Staff desk | — | "queue is clear" | — | redirects with `?error=` | browser | wrong code, no approved claim |

Offline handling is left to the browser because every page is a full server
render with no client-side data fetching: a stale tab shows a real error page
rather than a blank shell.
