# Page map

| Route | Who | Shows | Guardrails |
| :--- | :--- | :--- | :--- |
| `/` | anyone | Hero, search, two actions, six recent listings, live counts | No private fields, no count that reveals hidden items |
| `/browse` | anyone | Filterable cards, 12 per page | Hides `pending_moderation`, `quarantined`, `expired`; page size fixed server-side |
| `/items/[ref]` | anyone | Photo or icon, facts, description, proof question, claim entry | No answer, notes, contact or reporter identity in the payload; 404 for quarantined |
| `/report/found` | signed in | Photo, zone, spot, date, proof question + private answer, consent | Date capped at today; photo notice; hidden-photo option |
| `/report/lost` | signed in | Report with private contact and a separate alert opt-in | Contact never rendered publicly |
| `/claims`, `/claims/[ref]` | owner | Status list, timeline, one-time handover code | Code shown once; other users get 404 |
| `/staff` | staff, admin | Queue, counts, reference lookup | Redirects anonymous, refuses students |
| `/staff/items/[ref]` | staff, admin | Private detail, claims side by side, approve/reject, handover code entry | Reference code in a sticky header; every action audited |
| `/staff/metrics` | staff, admin | Recovery rate, median days, funnel, board health | Aggregate only |
| `/admin` | admin | Overview, items, claims, users, events, audit, maintenance | `requireAdmin` on the page and on all 12 actions |
| `/legal/privacy`, `/legal/retention` | anyone | Notice and retention table | Numbers read from `lib/retention.ts`, asserted by a test |

## States every screen handles

| Screen | Empty | No results | Error | Other |
| :--- | :--- | :--- | :--- | :--- |
| Home | "board is quiet" + both actions | — | error boundary | — |
| Browse | empty-board copy | widen filters + post a lost report | error boundary | pagination |
| Item | no-photo strip | — | 404 page | recovered, expired, already-claimed, own listing, not-open |
| Report forms | — | — | field errors with values preserved | upload too large, wrong type |
| Claim status | — | — | error boundary | rejected with reason, code shown once, withdrawn |
| Staff desk | "queue is clear" | — | `?error=` banners | wrong code, no approved claim |
| Admin | "no items match" | — | redirect with `?note=` | every action reports back |
