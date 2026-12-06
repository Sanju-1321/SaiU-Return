import { q } from './db';

/** Every staff and admin action lands here. It is the only record of who
 *  released an item, so it is written even when the action is reversible. */
export async function audit(entry: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  target: string;
  detail?: string;
}) {
  await q(
    'insert into audit_log (actor_id, actor_email, action, target, detail) values ($1, $2, $3, $4, $5)',
    [entry.actorId ?? null, entry.actorEmail ?? null, entry.action, entry.target, entry.detail ?? ''],
  );
}
