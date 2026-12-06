'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { audit } from '@/lib/audit';
import { randomCode } from '@/lib/codes';
import { EVENTS, emit } from '@/lib/events';
import { retention } from '@/lib/retention';
import { objectPath, storageConfigured, uploadPhoto } from '@/lib/storage';
import { absolute } from '@/lib/site';

const back = (tab: string, note?: string) => `/admin?tab=${tab}${note ? `&note=${note}` : ''}`;

function revalidateAll() {
  revalidatePath('/');
  revalidatePath('/browse');
  revalidatePath('/staff');
  revalidatePath('/admin');
}

/* ------------------------------------------------------------------ items */

export async function adminSetItemStatusAction(formData: FormData) {
  const user = await requireAdmin();
  const ref = String(formData.get('ref') ?? '');
  const status = String(formData.get('status') ?? '');
  const allowed = ['pending_moderation', 'available', 'claim_pending', 'claim_approved', 'recovered', 'expired', 'quarantined'];
  if (!allowed.includes(status)) redirect(back('items', 'bad_status'));

  const item = await one<{ id: string; status: string }>('select id, status from items where ref_code = $1', [ref]);
  if (!item) redirect(back('items', 'not_found'));

  await q('update items set status = $1 where id = $2', [status, item.id]);
  if (status === 'recovered') await q('update items set recovered_at = coalesce(recovered_at, now()) where id = $1', [item.id]);
  await audit({ actorId: user.id, actorEmail: user.email, action: 'admin_item_status', target: ref, detail: `${item.status} → ${status}` });
  revalidateAll();
  redirect(back('items', `status_${status}`));
}

export async function adminDeleteItemAction(formData: FormData) {
  const user = await requireAdmin();
  const ref = String(formData.get('ref') ?? '');
  const item = await one<{ id: string; title: string }>('select id, title from items where ref_code = $1', [ref]);
  if (!item) redirect(back('items', 'not_found'));

  // Claims cascade with the item, so record what is being destroyed first.
  const claims = await q<{ ref_code: string; status: string; claimant_email: string }>(
    `select c.ref_code, c.status, u.email as claimant_email
       from claims c join users u on u.id = c.claimant_id where c.item_id = $1`,
    [item.id],
  );
  await q('delete from items where id = $1', [item.id]);
  await audit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'admin_item_deleted',
    target: ref,
    detail: `${item.title}; claims removed: ${claims.map((c) => `${c.ref_code}:${c.status}:${c.claimant_email}`).join(', ') || 'none'}`,
  });
  revalidateAll();
  redirect(back('items', 'deleted'));
}

/* ----------------------------------------------------------------- claims */

export async function adminDecideClaimAction(formData: FormData) {
  const user = await requireAdmin();
  const claimRef = String(formData.get('claim_ref') ?? '');
  const decision = String(formData.get('decision') ?? '');

  const claim = await one<{ id: string; item_id: string; status: string }>(
    'select id, item_id, status from claims where ref_code = $1',
    [claimRef],
  );
  if (!claim) redirect(back('claims', 'not_found'));

  // Each decision only makes sense from certain states; without this an admin
  // could "confirm a handover" on a claim that was never approved.
  const allowedFrom: Record<string, string[]> = {
    approve: ['submitted', 'under_review'],
    reject: ['submitted', 'under_review', 'approved'],
    handover: ['approved'],
    reissue: ['approved'],
  };
  if (allowedFrom[decision] && !allowedFrom[decision].includes(claim.status)) {
    redirect(back('claims', `cannot_${decision}_from_${claim.status}`));
  }

  if (decision === 'approve') {
    const code = randomCode(6);
    await q(
      "update claims set status = 'approved', decided_at = now(), decided_by = $1, handover_code = coalesce(handover_code, $2) where id = $3",
      [user.id, code, claim.id],
    );
    await q("update items set status = 'claim_approved' where id = $1", [claim.item_id]);
    await emit(EVENTS.claimDecided, { itemId: claim.item_id, claimId: claim.id, actorId: user.id, props: { decision: 'approved', by: 'admin' } });
  } else if (decision === 'reject') {
    await q(
      "update claims set status = 'rejected', decided_at = now(), decided_by = $1, reason_code = 'insufficient_proof' where id = $2",
      [user.id, claim.id],
    );
    // Put the item back on the board unless something else is still live on it.
    const others = await one<{ n: string }>(
      `select count(*)::int as n from claims where item_id = $1 and status in ('submitted','under_review','approved')`,
      [claim.item_id],
    );
    if (Number(others?.n ?? 0) === 0) {
      await q("update items set status = 'available' where id = $1 and status in ('claim_pending','claim_approved')", [claim.item_id]);
    }
    await emit(EVENTS.claimDecided, { itemId: claim.item_id, claimId: claim.id, actorId: user.id, props: { decision: 'rejected', by: 'admin' } });
  } else if (decision === 'handover') {
    await q("update claims set status = 'handover_confirmed', recovered_at = now() where id = $1", [claim.id]);
    await q("update items set status = 'recovered', recovered_at = now() where id = $1", [claim.item_id]);
    await emit(EVENTS.handoverConfirmed, { itemId: claim.item_id, claimId: claim.id, actorId: user.id });
  } else if (decision === 'reissue') {
    await q('update claims set handover_code = $1, handover_code_seen_at = null where id = $2', [randomCode(6), claim.id]);
  } else {
    redirect(back('claims', 'bad_decision'));
  }

  await audit({ actorId: user.id, actorEmail: user.email, action: `admin_claim_${decision}`, target: claimRef, detail: claim.status });
  revalidateAll();
  redirect(back('claims', `claim_${decision}`));
}

/* ------------------------------------------------------------------ users */

export async function adminSetRoleAction(formData: FormData) {
  const user = await requireAdmin();
  const userId = String(formData.get('user_id') ?? '');
  const role = String(formData.get('role') ?? '');
  if (!['student', 'staff', 'admin'].includes(role)) redirect(back('users', 'bad_role'));
  if (userId === user.id) redirect(back('users', 'cannot_change_self'));

  const target = await one<{ email: string; role: string }>('select email, role from users where id = $1', [userId]);
  if (!target) redirect(back('users', 'not_found'));

  // role_override wins over the env lists on the next sign-in, so an admin's
  // decision is not silently undone by ADMIN_EMAILS/STAFF_EMAILS.
  await q('update users set role = $1, role_override = $1 where id = $2', [role, userId]);
  await audit({ actorId: user.id, actorEmail: user.email, action: 'admin_set_role', target: target.email, detail: `${target.role} → ${role}` });
  revalidatePath('/admin');
  redirect(back('users', 'role_updated'));
}

export async function adminToggleSuspendAction(formData: FormData) {
  const user = await requireAdmin();
  const userId = String(formData.get('user_id') ?? '');
  if (userId === user.id) redirect(back('users', 'cannot_change_self'));

  const target = await one<{ email: string; suspended_at: string | null }>(
    'select email, suspended_at from users where id = $1',
    [userId],
  );
  if (!target) redirect(back('users', 'not_found'));

  const suspend = !target.suspended_at;
  await q('update users set suspended_at = case when $1 then now() else null end where id = $2', [suspend, userId]);
  if (suspend) await q('delete from sessions where user_id = $1', [userId]);
  await audit({ actorId: user.id, actorEmail: user.email, action: suspend ? 'admin_user_suspended' : 'admin_user_restored', target: target.email });
  revalidatePath('/admin');
  redirect(back('users', suspend ? 'suspended' : 'restored'));
}

export async function adminDeleteUserAction(formData: FormData) {
  const user = await requireAdmin();
  const userId = String(formData.get('user_id') ?? '');
  if (userId === user.id) redirect(back('users', 'cannot_change_self'));

  const target = await one<{ email: string }>('select email from users where id = $1', [userId]);
  if (!target) redirect(back('users', 'not_found'));

  await q('delete from users where id = $1', [userId]);
  await audit({ actorId: user.id, actorEmail: user.email, action: 'admin_user_deleted', target: target.email });
  revalidatePath('/admin');
  redirect(back('users', 'user_deleted'));
}

/* --------------------------------------------------------------- housekeeping */

export async function adminRunRetentionAction() {
  const user = await requireAdmin();

  const expired = await q<{ id: string }>(
    `update items set status = 'expired'
      where status in ('available','claim_pending') and expires_at < now() returning id`,
  );
  const deleted = await q<{ id: string }>(
    `delete from items where status = 'expired' and expires_at < now() - ($1 || ' days')::interval returning id`,
    [String(retention.expiredGraceDays)],
  );
  await q(
    `delete from item_photos p using items i
      where p.item_id = i.id and i.recovered_at is not null
        and i.recovered_at < now() - ($1 || ' days')::interval`,
    [String(retention.photoAfterRecoveryDays)],
  );
  const lost = await q<{ id: string }>(
    `delete from items where type = 'lost' and status = 'available'
      and created_at < now() - ($1 || ' days')::interval returning id`,
    [String(retention.unmatchedLostReportDays)],
  );
  await q('delete from sessions where expires_at < now()');
  await q("delete from otp_codes where created_at < now() - interval '1 day'");
  await q("delete from events where created_at < now() - ($1 || ' days')::interval", [String(retention.eventDays)]);

  await audit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'admin_retention_run',
    target: 'retention',
    detail: `expired ${expired.length}, removed ${deleted.length}, lost reports ${lost.length}`,
  });
  revalidateAll();
  redirect(back('maintenance', `retention_expired_${expired.length}_removed_${deleted.length}`));
}

/** Flip the "hide the photo" flag; the media route honours it immediately. */
export async function adminToggleSensitiveAction(formData: FormData) {
  const user = await requireAdmin();
  const ref = String(formData.get('ref') ?? '');
  const item = await one<{ id: string; sensitive_hidden_photo: boolean }>(
    'select id, sensitive_hidden_photo from items where ref_code = $1',
    [ref],
  );
  if (!item) redirect(back('items', 'not_found'));

  const next = !item.sensitive_hidden_photo;
  await q('update items set sensitive_hidden_photo = $1 where id = $2', [next, item.id]);
  await audit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'admin_photo_visibility',
    target: ref,
    detail: next ? 'photo hidden' : 'photo visible',
  });
  revalidateAll();
  redirect(back('items', next ? 'photo_hidden' : 'photo_visible'));
}

/**
 * Move the demo photos out of Postgres and into the Supabase Storage bucket.
 *
 * The seed images are served from the deployment's own /seed-photos/*, so this
 * works with nothing but the app's own environment — no local tooling, no
 * copying files around. Idempotent: rows already in the bucket are skipped.
 */
export async function adminMovePhotosToBucketAction() {
  const user = await requireAdmin();
  if (!storageConfigured()) redirect(back('maintenance', 'storage_not_configured'));

  const rows = await q<{ id: string; file_name: string; ref_code: string }>(
    `select p.id, p.file_name, i.ref_code
       from item_photos p join items i on i.id = p.item_id
      where p.storage_path is null`,
  );

  let moved = 0;
  let failed = 0;
  for (const row of rows) {
    // lf-0001-1.jpg -> the seed file is /seed-photos/lf-0001.jpg
    const slug = row.file_name.replace(/-\d+\.[a-z]+$/i, '');
    const res = await fetch(absolute(`/seed-photos/${slug}.jpg`), { cache: 'no-store' }).catch(() => null);
    if (!res || !res.ok) {
      failed += 1;
      continue;
    }
    try {
      const buffer = Buffer.from(await res.arrayBuffer());
      const path = objectPath(row.ref_code, row.file_name);
      await uploadPhoto(path, buffer, 'image/jpeg');
      await q('update item_photos set storage_path = $1, data = null where id = $2', [path, row.id]);
      moved += 1;
    } catch (error) {
      console.error('[admin] bucket move failed:', (error as Error).message);
      failed += 1;
    }
  }

  await audit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'admin_photos_to_bucket',
    target: 'item-photos',
    detail: `moved ${moved}, failed ${failed}`,
  });
  revalidatePath('/admin');
  redirect(back('maintenance', `photos_moved_${moved}_failed_${failed}`));
}
