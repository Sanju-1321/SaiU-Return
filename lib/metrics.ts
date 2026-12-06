import { one, q } from './db';
import { EVENTS } from './events';

export type Metrics = Awaited<ReturnType<typeof recoveryMetrics>>;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Recovery rate is the only headline number: items with a confirmed handover
 * divided by items handed in, inside a fixed window. Everything else explains
 * why it is what it is.
 */
export async function recoveryMetrics(windowDays = 60) {
  const since = new Date(Date.now() - windowDays * 86_400_000);

  const handedIn = await one<{ n: string }>(
    `select count(*)::int as n from items where type = 'found' and created_at >= $1`,
    [since.toISOString()],
  );
  const recoveredRows = await q<{ created_at: string; recovered_at: string }>(
    `select created_at, recovered_at from items
      where type = 'found' and recovered_at is not null and created_at >= $1`,
    [since.toISOString()],
  );

  const counts = await one<{
    lost_reports: string; claims: string; approved: string; rejected: string; open_claims: string;
    handovers: string; available: string; claim_pending: string; claim_approved: string;
    expired: string; quarantined: string; total_items: string; users: string;
  }>(
    `select
       (select count(*)::int from items where type = 'lost' and created_at >= $1) as lost_reports,
       (select count(*)::int from claims where created_at >= $1) as claims,
       (select count(*)::int from claims where status in ('approved','handover_confirmed') and created_at >= $1) as approved,
       (select count(*)::int from claims where status = 'rejected' and created_at >= $1) as rejected,
       (select count(*)::int from claims where status in ('submitted','under_review')) as open_claims,
       (select count(*)::int from claims where status = 'handover_confirmed' and recovered_at >= $1) as handovers,
       (select count(*)::int from items where status = 'available') as available,
       (select count(*)::int from items where status = 'claim_pending') as claim_pending,
       (select count(*)::int from items where status = 'claim_approved') as claim_approved,
       (select count(*)::int from items where status = 'expired') as expired,
       (select count(*)::int from items where status = 'quarantined') as quarantined,
       (select count(*)::int from items) as total_items,
       (select count(*)::int from users) as users`,
    [since.toISOString()],
  );

  const searches = await one<{ n: string }>(
    `select count(*)::int as n from events where name = $1 and created_at >= $2`,
    [EVENTS.searchPerformed, since.toISOString()],
  );

  const days = recoveredRows.map(
    (r) => (new Date(r.recovered_at).getTime() - new Date(r.created_at).getTime()) / 86_400_000,
  );
  const total = Number(handedIn?.n ?? 0);
  const recovered = recoveredRows.length;

  return {
    windowDays,
    handedIn: total,
    recovered,
    recoveryRate: total ? recovered / total : null,
    medianDays: median(days),
    lostReports: Number(counts?.lost_reports ?? 0),
    claims: Number(counts?.claims ?? 0),
    approved: Number(counts?.approved ?? 0),
    rejected: Number(counts?.rejected ?? 0),
    openClaims: Number(counts?.open_claims ?? 0),
    handovers: Number(counts?.handovers ?? 0),
    available: Number(counts?.available ?? 0),
    claimPending: Number(counts?.claim_pending ?? 0),
    claimApproved: Number(counts?.claim_approved ?? 0),
    expired: Number(counts?.expired ?? 0),
    quarantined: Number(counts?.quarantined ?? 0),
    totalItems: Number(counts?.total_items ?? 0),
    users: Number(counts?.users ?? 0),
    searches: Number(searches?.n ?? 0),
    funnel: [
      { label: 'Items handed in', value: total },
      { label: 'Claims started', value: Number(counts?.claims ?? 0) },
      { label: 'Claims approved', value: Number(counts?.approved ?? 0) },
      { label: 'Handovers confirmed', value: Number(counts?.handovers ?? 0) },
    ],
  };
}
