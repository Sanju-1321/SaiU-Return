import { q } from './db';
import { retention } from './retention';
import { removePhoto } from './storage';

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
  // Collect the object paths first: the bucket has to be emptied too, or the
  // "photos are deleted after N days" promise is only true for the database.
  const photoRows = await q<{ id: string; storage_path: string | null }>(
    `select p.id, p.storage_path from item_photos p join items i on i.id = p.item_id
      where i.recovered_at is not null and i.recovered_at < now() - ($1 || ' days')::interval`,
    [String(retention.photoAfterRecoveryDays)],
  );
  for (const photo of photoRows) {
    if (photo.storage_path) await removePhoto(photo.storage_path).catch(() => undefined);
  }
  const photos = photoRows.length
    ? await q<{ id: string }>(
        `delete from item_photos where id = any($1::uuid[]) returning id`,
        [photoRows.map((p) => p.id)],
      )
    : [];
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
