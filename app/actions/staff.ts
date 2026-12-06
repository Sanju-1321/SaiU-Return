'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { randomCode } from '@/lib/codes';
import { audit } from '@/lib/audit';
import { EVENTS, emit } from '@/lib/events';
import { notifyClaimApproved, notifyClaimRejected, notifyHandover } from '@/lib/notify';
import { REASON_CODES } from '@/lib/copy';

export async function decideClaimAction(formData: FormData) {
  const user = await requireStaff();
  const ref = String(formData.get('ref') ?? '');
  const claimRef = String(formData.get('claim_ref') ?? '');
  const decision = String(formData.get('decision') ?? '');
  const reason = String(formData.get('reason') ?? 'insufficient_proof');

  const item = await one<{ id: string; ref_code: string; title: string }>('select id, ref_code, title from items where ref_code = $1', [ref]);
  if (!item) redirect('/staff?error=item_not_found');

  const claim = await one<{ id: string; status: string; claimant_id: string }>(
    'select id, status, claimant_id from claims where ref_code = $1 and item_id = $2',
    [claimRef, item.id],
  );
  if (!claim) redirect(`/staff/items/${ref}?error=claim_not_found`);
  if (!['submitted', 'under_review'].includes(claim.status)) redirect(`/staff/items/${ref}?error=claim_closed`);

  if (decision === 'approve') {
    const code = randomCode(6);
    // Conditional on the claim still being open: two staff on two tabs must not
    // both approve, and the unique index backs this up.
    const approved = await one<{ id: string }>(
      `update claims set status = 'approved', decided_at = now(), decided_by = $1, handover_code = $2
        where id = $3 and status in ('submitted','under_review') returning id`,
      [user.id, code, claim.id],
    );
    if (!approved) redirect(`/staff/items/${ref}?error=claim_closed`);
    // Close every other claim on this item with a reason, so nobody waits on an
    // item that has already gone.
    await q(
      `update claims set status = 'rejected', decided_at = now(), decided_by = $1, reason_code = 'already_claimed'
        where item_id = $2 and id <> $3 and status in ('submitted','under_review','approved')`,
      [user.id, item.id, claim.id],
    );
    await q("update items set status = 'claim_approved' where id = $1", [item.id]);
    await emit(EVENTS.claimDecided, { itemId: item.id, claimId: claim.id, actorId: user.id, props: { decision: 'approved' } });
    await audit({ actorId: user.id, actorEmail: user.email, action: 'claim_approved', target: `${ref}/${claimRef}`, detail: 'handover code issued' });
    const claimant = await one<{ email: string }>('select email from users where id = $1', [claim.claimant_id]).catch(() => null);
    await notifyClaimApproved(claimant?.email ?? null, claimRef, item.title ?? '');
    revalidatePath(`/staff/items/${ref}`);
    redirect(`/staff/items/${ref}?done=approved`);
  }

  if (decision === 'reject') {
    await q(
      "update claims set status = 'rejected', decided_at = now(), decided_by = $1, reason_code = $2 where id = $3",
      [user.id, reason, claim.id],
    );
    const others = await one<{ n: string }>(
      `select count(*)::int as n from claims where item_id = $1 and status in ('submitted','under_review','approved')`,
      [item.id],
    );
    if (Number(others?.n ?? 0) === 0) {
      await q("update items set status = 'available' where id = $1 and status = 'claim_pending'", [item.id]);
    }
    await emit(EVENTS.claimDecided, { itemId: item.id, claimId: claim.id, actorId: user.id, props: { decision: 'rejected', reason } });
    await audit({ actorId: user.id, actorEmail: user.email, action: 'claim_rejected', target: `${ref}/${claimRef}`, detail: reason });
    const claimant = await one<{ email: string }>('select email from users where id = $1', [claim.claimant_id]).catch(() => null);
    await notifyClaimRejected(claimant?.email ?? null, claimRef, item.title ?? '', REASON_CODES[reason] ?? reason);
    revalidatePath(`/staff/items/${ref}`);
    redirect(`/staff/items/${ref}?done=rejected`);
  }

  redirect(`/staff/items/${ref}?error=bad_decision`);
}

export async function confirmHandoverAction(formData: FormData) {
  const user = await requireStaff();
  const ref = String(formData.get('ref') ?? '');
  const code = String(formData.get('code') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  const item = await one<{ id: string; ref_code: string }>('select id, ref_code from items where ref_code = $1', [ref]);
  if (!item) redirect('/staff?error=item_not_found');

  const claim = await one<{ id: string; ref_code: string; handover_code: string | null }>(
    "select id, ref_code, handover_code from claims where item_id = $1 and status = 'approved' order by created_at desc limit 1",
    [item.id],
  );
  if (!claim) redirect(`/staff/items/${ref}?error=no_approved_claim`);

  if (code !== claim.handover_code) {
    await audit({ actorId: user.id, actorEmail: user.email, action: 'handover_code_mismatch', target: `${ref}/${claim.ref_code}` });
    redirect(`/staff/items/${ref}?error=code_mismatch`);
  }

  await q("update claims set status = 'handover_confirmed', recovered_at = now(), handover_code = null where id = $1", [claim.id]);
  await q("update items set status = 'recovered', recovered_at = now() where id = $1", [item.id]);
  await emit(EVENTS.handoverConfirmed, { itemId: item.id, claimId: claim.id, actorId: user.id });
  await notifyHandover(item.id, claim.id).catch(() => undefined);
  await audit({ actorId: user.id, actorEmail: user.email, action: 'handover_confirmed', target: `${ref}/${claim.ref_code}` });

  revalidatePath(`/staff/items/${ref}`);
  revalidatePath('/browse');
  redirect(`/staff/items/${ref}?done=handover`);
}
