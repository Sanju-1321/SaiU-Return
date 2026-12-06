import { q } from './db';
import { retention } from './retention';

/** The deletion job the published retention page promises. Vercel Cron calls
 *  it nightly through /api/cron/retention; the admin console can run it now. */
export async function runRetention() {
  const expired = await q<{ id: string }>(
    `update items set status = 'expired'
      where status in ('available','claim_pending') and expires_at < now() returning id`,
  );
  const removed = await q<{ id: string }>(
    `delete from items where status = 'expired' and expires_at < now() - ($1 || ' days')::interval returning id`,
    [String(retention.expiredGraceDays)],
  );
  const photos = await q<{ id: string }>(
    `delete from item_photos p using items i
      where p.item_id = i.id and i.recovered_at is not null
        and i.recovered_at < now() - ($1 || ' days')::interval returning p.id`,
    [String(retention.photoAfterRecoveryDays)],
  );
  const lost = await q<{ id: string }>(
    `delete from items where type = 'lost' and status = 'available'
      and created_at < now() - ($1 || ' days')::interval returning id`,
    [String(retention.unmatchedLostReportDays)],
  );
  const sessions = await q('delete from sessions where expires_at < now() returning id');
  const codes = await q("delete from otp_codes where created_at < now() - interval '1 day' returning id");
  const events = await q("delete from events where created_at < now() - ($1 || ' days')::interval returning id", [
    String(retention.eventDays),
  ]);

  return {
    expired: expired.length,
    removed: removed.length,
    photos: photos.length,
    lostReports: lost.length,
    sessions: sessions.length,
    codes: codes.length,
    events: events.length,
  };
}
