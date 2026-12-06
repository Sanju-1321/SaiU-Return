import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, KeyRound, ShieldCheck } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ClaimStatusBadge } from '@/components/status-badge';
import { Timeline, type TimelineStep } from '@/components/timeline';
import { SafetyPanel } from '@/components/safety-panel';
import { requireUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { fmtDate } from '@/lib/format';
import { REASON_CODES, site } from '@/lib/copy';
import { withdrawClaimAction } from '@/app/actions/claims';

export const dynamic = 'force-dynamic';

type Params = Promise<{ ref: string }>;

type ClaimRow = {
  id: string; ref_code: string; item_id: string; claimant_id: string; answer: string;
  extra_proof: string | null; status: string; reason_code: string | null;
  handover_code: string | null; handover_code_seen_at: string | null;
  created_at: string; decided_at: string | null; recovered_at: string | null;
  item_ref: string; item_title: string; item_status: string; verification_question: string | null;
  claimant_email: string;
};

export async function generateMetadata({ params }: { params: Params }) {
  const { ref } = await params;
  return { title: `Claim ${decodeURIComponent(ref)}` };
}

function timeline(claim: ClaimRow): TimelineStep[] {
  const order = ['submitted', 'under_review', 'approved', 'handover_confirmed'];
  const current = order.indexOf(claim.status);
  const rejected = claim.status === 'rejected';
  const withdrawn = claim.status === 'withdrawn';

  return [
    { key: 'submitted', label: 'Claim submitted', at: claim.created_at, state: 'done', text: 'We have your answer. Keep the claim reference handy.' },
    {
      key: 'review',
      label: 'Checked at the desk',
      at: claim.decided_at,
      state: rejected || withdrawn ? 'done' : current >= 1 ? 'done' : 'current',
      text: 'Desk staff compare your answer with what the finder told us.',
    },
    {
      key: 'decision',
      label: withdrawn ? 'Withdrawn' : rejected ? 'Not approved' : 'Approved',
      at: claim.decided_at,
      state: rejected || withdrawn ? 'done' : current >= 2 ? 'done' : 'todo',
      text: withdrawn
        ? 'You withdrew this claim. The item went back on the board.'
        : rejected
          ? 'This claim was not approved. You can start a new claim from the item page if you have more proof.'
          : 'Bring your student ID to the desk. The handover code appears on this page, once.',
    },
    {
      key: 'handover',
      label: 'Handed over',
      at: claim.recovered_at,
      state: claim.status === 'handover_confirmed' ? 'done' : current >= 2 && !rejected && !withdrawn ? 'current' : 'todo',
      text: 'Show the code at the desk. Staff confirm it and the item is marked recovered.',
    },
  ];
}

export default async function ClaimPage({ params }: { params: Params }) {
  const { ref } = await params;
  const refCode = decodeURIComponent(ref);
  const user = await requireUser(`/claims/${refCode}`);

  const claim = await one<ClaimRow>(
    `select c.*, i.ref_code as item_ref, i.title as item_title, i.status as item_status,
            i.verification_question, u.email as claimant_email
       from claims c join items i on i.id = c.item_id join users u on u.id = c.claimant_id
      where c.ref_code = $1`,
    [refCode],
  );
  if (!claim) notFound();
  if (claim.claimant_id !== user.id && user.role === 'student') notFound();

  // The code is shown once, on the claimant's own screen, and then masked.
  let handoverCode: string | null = null;
  if (claim.status === 'approved' && claim.handover_code && !claim.handover_code_seen_at) {
    handoverCode = claim.handover_code;
    await q('update claims set handover_code_seen_at = now() where id = $1', [claim.id]);
  }

  const canWithdraw = ['submitted', 'under_review'].includes(claim.status) && claim.claimant_id === user.id;
  const steps = timeline(claim);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/claims" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Your claims
      </Link>

      <header className="rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          <ClaimStatusBadge status={claim.status} />
          <Badge variant="muted">Claim {claim.ref_code}</Badge>
          <span className="text-[12px] text-muted">opened {fmtDate(claim.created_at)}</span>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl">{claim.item_title}</h1>
        <p className="mt-1 text-sm text-muted">
          Item <Link className="font-semibold text-primary hover:underline" href={`/items/${claim.item_ref}`}>{claim.item_ref}</Link>
          {claim.verification_question ? ` · proof question: “${claim.verification_question}”` : ''}
        </p>
      </header>

      {claim.status === 'rejected' && (
        <Alert variant="destructive">
          Reason: {claim.reason_code ? REASON_CODES[claim.reason_code] ?? claim.reason_code : 'not approved'}. More proof? Start a new claim from the item page.
        </Alert>
      )}

      {claim.status === 'approved' && (
        <section className="rounded-2xl border border-[#a7e3cd] bg-mint-wash p-5">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#0b6b52]">
            <KeyRound className="size-3.5" /> Your handover code
          </p>
          {handoverCode ? (
            <>
              <p className="mt-2 font-mono text-4xl font-extrabold tracking-[0.2em] text-[#0b5a45]">{handoverCode}</p>
              <p className="mt-2 text-sm font-semibold text-[#0b6b52]">{site.handoverOnce}</p>
              <p className="mt-1 text-[13px] text-[#0b6b52]/80">Bring your student ID. The desk types this code to confirm the handover.</p>
            </>
          ) : (
            <>
              <p className="mt-2 font-mono text-4xl font-extrabold tracking-[0.2em] text-[#0b5a45]/40">••••••</p>
              <p className="mt-2 text-sm text-[#0b6b52]">
                This code was shown once, when your claim was approved. If you did not note it down, ask the desk to look up claim <strong>{claim.ref_code}</strong>.
              </p>
            </>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">What happens next</h2>
        <div className="mt-4">
          <Timeline steps={steps} />
        </div>
      </section>

      {canWithdraw && (
        <form action={withdrawClaimAction}>
          <input type="hidden" name="ref" value={claim.ref_code} />
          <Button type="submit" variant="ghost" size="sm">Withdraw this claim</Button>
        </form>
      )}

      <SafetyPanel />
    </div>
  );
}
