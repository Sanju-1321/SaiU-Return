/**
 * Transactional notifications.
 *
 * Every one of these is best-effort: a mail outage must never fail a claim, a
 * decision or a handover. Failures are logged and nothing else.
 */
import { sendMail } from './mail';
import {
  claimApprovedEmail, claimReceivedEmail, claimRejectedEmail, finderThanksEmail, handoverConfirmedEmail,
  signInCodeEmail, type Email,
} from './email/templates';
import { one } from './db';

async function deliver(to: string | null | undefined, email: Email, label: string) {
  if (!to) return;
  try {
    await sendMail({ to, ...email });
  } catch (error) {
    console.error(`[notify:${label}] ${(error as Error).message}`);
  }
}

export const sendSignInCode = (to: string, code: string, minutes: number) =>
  deliver(to, signInCodeEmail(code, minutes), 'signin');

export const notifyClaimReceived = (to: string | null, claimRef: string, itemTitle: string, itemRef: string) =>
  deliver(to, claimReceivedEmail({ claimRef, itemTitle, itemRef }), 'claim-received');

export const notifyClaimApproved = (to: string | null, claimRef: string, itemTitle: string) =>
  deliver(to, claimApprovedEmail({ claimRef, itemTitle }), 'claim-approved');

export const notifyClaimRejected = (to: string | null, claimRef: string, itemTitle: string, reason: string) =>
  deliver(to, claimRejectedEmail({ claimRef, itemTitle, reason }), 'claim-rejected');

/** Claimant gets "it is yours", the finder gets a thank-you. */
export async function notifyHandover(itemId: string, claimId: string) {
  const rows = await one<{
    item_title: string; item_ref: string; claim_ref: string;
    claimant_email: string; finder_email: string | null;
  }>(
    `select i.title as item_title, i.ref_code as item_ref, c.ref_code as claim_ref,
            cu.email as claimant_email, fu.email as finder_email
       from claims c
       join items i on i.id = c.item_id
       join users cu on cu.id = c.claimant_id
       left join users fu on fu.id = i.reporter_id
      where c.id = $1 and i.id = $2`,
    [claimId, itemId],
  ).catch(() => null);
  if (!rows) return;

  await deliver(rows.claimant_email, handoverConfirmedEmail({
    itemTitle: rows.item_title, itemRef: rows.item_ref, claimRef: rows.claim_ref,
  }), 'handover-claimant');

  if (rows.finder_email && rows.finder_email !== rows.claimant_email) {
    await deliver(rows.finder_email, finderThanksEmail({
      itemTitle: rows.item_title, itemRef: rows.item_ref,
    }), 'handover-finder');
  }
}
