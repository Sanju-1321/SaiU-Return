import { q } from './db';

export const EVENTS = {
  itemReportedFound: 'item_reported_found',
  itemReportedLost: 'item_reported_lost',
  searchPerformed: 'search_performed',
  itemViewed: 'item_viewed',
  claimSubmitted: 'claim_submitted',
  claimDecided: 'claim_decided',
  handoverConfirmed: 'handover_confirmed',
  itemExpired: 'item_expired',
  otpRequested: 'otp_requested',
  listingFlagged: 'listing_flagged',
} as const;

const PII_KEY = /email|phone|contact|answer|address|name|serial|token/i;

/** Server-side events only: aggregate counts, never personal data, never a
 *  search string (people type their phone number into search boxes). */
export async function emit(
  name: string,
  opts: { itemId?: string | null; claimId?: string | null; actorId?: string | null; props?: Record<string, unknown> } = {},
) {
  const props = opts.props ?? {};
  for (const key of Object.keys(props)) {
    if (PII_KEY.test(key)) throw new Error(`event prop "${key}" looks like personal data`);
  }
  await q(
    'insert into events (name, item_id, claim_id, actor_id, props) values ($1, $2, $3, $4, $5)',
    [name, opts.itemId ?? null, opts.claimId ?? null, opts.actorId ?? null, JSON.stringify(props)],
  );
}

export async function countEvent(name: string, since: Date) {
  const row = await q<{ n: string }>('select count(*)::int as n from events where name = $1 and created_at >= $2', [
    name,
    since.toISOString(),
  ]);
  return Number(row[0]?.n ?? 0);
}
