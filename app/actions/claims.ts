'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { validateClaim } from '@/lib/validate';
import { EVENTS, emit } from '@/lib/events';
import type { FormState } from '@/lib/action-state';

export async function submitClaimAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ref = String(formData.get('ref') ?? '');
  const user = await currentUser();
  if (!user) redirect(`/auth/signin?next=${encodeURIComponent(`/items/${ref}`)}`);

  const item = await one<{ id: string; status: string; reporter_id: string | null }>(
    'select id, status, reporter_id from items where ref_code = $1',
    [ref],
  );
  if (!item) return { error: 'That listing no longer exists.' };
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

  const claim = await one<{ id: string; ref_code: string }>(
    `insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status)
     values ('CLM-' || lpad(nextval('claim_ref_seq')::text, 4, '0'), $1, $2, $3, $4, 'submitted')
     returning id, ref_code`,
    [item.id, user.id, values.answer, values.extra_proof || null],
  );
  await q("update items set status = 'claim_pending' where id = $1 and status = 'available'", [item.id]);

  if (claim) {
    await emit(EVENTS.claimSubmitted, {
      itemId: item.id,
      claimId: claim.id,
      actorId: user.id,
      props: { hasExtraProof: Boolean(values.extra_proof) },
    });
  }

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
