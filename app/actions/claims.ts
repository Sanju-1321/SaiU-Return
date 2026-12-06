'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { validateClaim } from '@/lib/validate';
import { EVENTS, emit } from '@/lib/events';
import { notifyClaimReceived } from '@/lib/notify';
import type { FormState } from '@/lib/action-state';

export type RevealState = { code?: string; error?: string };

export async function submitClaimAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ref = String(formData.get('ref') ?? '');
  const user = await currentUser();
  if (!user) redirect(`/auth/signin?next=${encodeURIComponent(`/items/${ref}`)}`);

  const item = await one<{ id: string; status: string; type: string; reporter_id: string | null; title: string }>(
    'select id, status, type, reporter_id, title from items where ref_code = $1',
    [ref],
  );
  if (!item) return { error: 'That listing no longer exists.' };
  if (item.type === 'lost') {
    return { error: 'This is a lost report, not an item held at the desk. If you found it, hand it in at the desk.' };
  }
  if (item.reporter_id === user.id) return { error: 'This is your own listing, so you cannot claim it.' };
  if (item.status !== 'available') return { error: 'This item is not open for claims right now.' };

  const existing = await one(
    `select ref_code from claims where item_id = $1 and claimant_id = $2
      and status in ('submitted','under_review','approved','handover_confirmed')`,
    [item.id, user.id],
  );
  if (existing) return { error: 'You already have a claim on this item.' };

  const { values, errors, ok } = validateClaim(formData);
  if (!ok) {
    return {
      errors,
      values: { answer: values.answer, extra_proof: values.extra_proof },
      error: 'Check the highlighted field.',
    };
  }

  // Claim the item first: the conditional update is what stops two students
  // filing a claim on the same item at the same moment.
  const taken = await one<{ id: string }>(
    "update items set status = 'claim_pending' where id = $1 and status = 'available' returning id",
    [item.id],
  );
  if (!taken) return { error: 'Someone else just started a claim on this item.' };

  const claim = await one<{ id: string; ref_code: string }>(
    `insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status)
     values ('CLM-' || lpad(nextval('claim_ref_seq')::text, 4, '0'), $1, $2, $3, $4, 'submitted')
     returning id, ref_code`,
    [item.id, user.id, values.answer, values.extra_proof || null],
  );

  if (claim) {
    await emit(EVENTS.claimSubmitted, {
      itemId: item.id,
      claimId: claim.id,
      actorId: user.id,
      props: { hasExtraProof: Boolean(values.extra_proof) },
    });
  }

  await notifyClaimReceived(user.email, claim?.ref_code ?? '', item.title ?? '', ref).catch(() => undefined);

  revalidatePath(`/items/${ref}`);
  revalidatePath('/claims');
  redirect(`/claims/${claim?.ref_code}`);
}

export async function withdrawClaimAction(formData: FormData) {
  const ref = String(formData.get('ref') ?? '');
  const user = await currentUser();
  if (!user) redirect('/auth/signin');

  const claim = await one<{ id: string; item_id: string; claimant_id: string; status: string; ref_code: string }>(
    'select id, item_id, claimant_id, status, ref_code from claims where ref_code = $1',
    [ref],
  );
  if (!claim || claim.claimant_id !== user.id) redirect('/claims');

  if (['submitted', 'under_review'].includes(claim.status)) {
    await q("update claims set status = 'withdrawn', decided_at = now() where id = $1", [claim.id]);
    const others = await one<{ n: string }>(
      `select count(*)::int as n from claims where item_id = $1 and status in ('submitted','under_review','approved')`,
      [claim.item_id],
    );
    if (Number(others?.n ?? 0) === 0) {
      await q("update items set status = 'available' where id = $1 and status = 'claim_pending'", [claim.item_id]);
    }
  }

  revalidatePath('/claims');
  redirect(`/claims/${claim.ref_code}`);
}

/**
 * Release the handover code to its owner, once.
 *
 * The code is returned to the caller and painted by a client component, so a
 * page render never contains it: a prefetch, a reload, a screenshot of the
 * server HTML or a staff member opening the claim cannot leak it, and the code
 * is not written into the URL or the history.
 */
export async function revealHandoverCodeAction(_prev: RevealState, formData: FormData): Promise<RevealState> {
  const ref = String(formData.get('ref') ?? '');
  const user = await currentUser();
  if (!user) return { error: 'Sign in again to see this code.' };

  const claim = await one<{ id: string; claimant_id: string; handover_code: string | null; handover_code_seen_at: string | null; status: string }>(
    'select id, claimant_id, handover_code, handover_code_seen_at, status from claims where ref_code = $1',
    [ref],
  );
  if (!claim || claim.claimant_id !== user.id) return { error: 'That claim is not yours.' };
  if (claim.status !== 'approved' || !claim.handover_code) return { error: 'This claim has no code to show.' };
  if (claim.handover_code_seen_at) return { error: 'This code has already been shown. Ask the desk to re-issue it.' };

  const marked = await one<{ id: string }>(
    'update claims set handover_code_seen_at = now() where id = $1 and handover_code_seen_at is null returning id',
    [claim.id],
  );
  if (!marked) return { error: 'This code has already been shown. Ask the desk to re-issue it.' };

  revalidatePath(`/claims/${ref}`);
  return { code: claim.handover_code };
}
