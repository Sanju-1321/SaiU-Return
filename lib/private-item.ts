import { one, q } from './db';
import type { ItemRow } from './public-item';

/**
 * Staff and admin reads. Everything here may include the verification answer,
 * reporter contact and internal notes.
 *
 * GUARDRAIL: nothing under app/(public routes) may import this module.
 * tests/guardrails.test.ts enforces it.
 */

export type PrivateItem = ItemRow & {
  photos: { id: string; file_name: string; mime: string; alt_text: string }[];
};

export type ClaimRow = {
  id: string;
  ref_code: string;
  item_id: string;
  claimant_id: string;
  answer: string;
  extra_proof: string | null;
  status: string;
  reason_code: string | null;
  handover_code: string | null;
  handover_code_seen_at: string | null;
  created_at: string;
  decided_at: string | null;
  decided_by: string | null;
  recovered_at: string | null;
  claimant_email?: string;
  claimant_name?: string;
};

export async function getPrivateItem(refCode: string): Promise<PrivateItem | null> {
  const row = await one<ItemRow>('select * from items where ref_code = $1', [refCode]);
  if (!row) return null;
  const photos = await q<{ id: string; file_name: string; mime: string; alt_text: string }>(
    'select id, file_name, mime, alt_text from item_photos where item_id = $1 order by created_at',
    [row.id],
  );
  return { ...row, photos };
}

export async function claimsForItem(itemId: string): Promise<ClaimRow[]> {
  return q<ClaimRow>(
    `select c.*, u.email as claimant_email, u.name as claimant_name
       from claims c join users u on u.id = c.claimant_id
      where c.item_id = $1
      order by case c.status when 'submitted' then 0 when 'under_review' then 1 else 2 end,
               c.created_at`,
    [itemId],
  );
}

export async function claimByRef(refCode: string): Promise<(ClaimRow & { item_ref: string; item_title: string; item_status: string; verification_question: string | null }) | null> {
  return one(
    `select c.*, i.ref_code as item_ref, i.title as item_title, i.status as item_status,
            i.verification_question, u.email as claimant_email, u.name as claimant_name
       from claims c
       join items i on i.id = c.item_id
       join users u on u.id = c.claimant_id
      where c.ref_code = $1`,
    [refCode],
  );
}
