import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check, KeyRound, ShieldAlert, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { ClaimStatusBadge, StatusBadge } from '@/components/status-badge';
import { requireStaff } from '@/lib/auth';
import { getPrivateItem, claimsForItem } from '@/lib/private-item';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { REASON_CODES } from '@/lib/copy';
import { decideClaimAction, confirmHandoverAction } from '@/app/actions/staff';

export const dynamic = 'force-dynamic';

type Params = Promise<{ ref: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }) {
  const { ref } = await params;
  return { title: `Desk · ${decodeURIComponent(ref)}`, robots: { index: false, follow: false } };
}

export default async function StaffItemPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await requireStaff();
  const { ref } = await params;
  const sp = await searchParams;
  const refCode = decodeURIComponent(ref).toUpperCase();

  const item = await getPrivateItem(refCode);
  if (!item) notFound();
  const claims = await claimsForItem(item.id);
  const approved = claims.find((c) => c.status === 'approved') ?? null;

  const done = String(Array.isArray(sp.done) ? sp.done[0] : sp.done ?? '');
  const error = String(Array.isArray(sp.error) ? sp.error[0] : sp.error ?? '');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/staff" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Desk queue
      </Link>

      {done === 'approved' && (
        <Alert variant="success"><span className="flex items-center gap-2"><Check className="size-4" /> Claim approved. A handover code went to the claimant — ask for it at the counter.</span></Alert>
      )}
      {done === 'rejected' && (
        <Alert variant="warning">Claim rejected with a reason the claimant can read. The item is back on the board if nothing else is pending.</Alert>
      )}
      {done === 'handover' && (
        <Alert variant="success"><span className="flex items-center gap-2"><Check className="size-4" /> Handover confirmed. The item is marked recovered and counts towards the recovery rate.</span></Alert>
      )}
      {error === 'code_mismatch' && (
        <Alert variant="destructive"><span className="flex items-center gap-2"><X className="size-4" /> That code does not match the approved claim. Check the six characters with the claimant.</span></Alert>
      )}
      {error === 'no_approved_claim' && <Alert variant="destructive">There is no approved claim on this item yet.</Alert>}
      {error === 'claim_not_found' && <Alert variant="destructive">That claim is not on this item.</Alert>}
      {error === 'claim_closed' && <Alert variant="destructive">That claim is already closed.</Alert>}

      <header className="sticky top-16 z-20 rounded-2xl border border-line bg-white/95 p-4 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-lg font-extrabold text-ink">{item.ref_code}</span>
          <Badge variant={item.type === 'found' ? 'found' : 'lost'}>{item.type === 'found' ? 'Found' : 'Lost report'}</Badge>
          <StatusBadge status={item.status} />
          {item.sensitive_hidden_photo && <Badge variant="danger">Photo hidden</Badge>}
        </div>
        <h1 className="mt-1.5 text-2xl">{item.title}</h1>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#f3b6b6] bg-danger-wash/40 p-4">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-danger">
            <ShieldAlert className="size-3.5" /> Private — never shown to the public
          </p>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              ['Verification question', item.verification_question ?? '—'],
              ['Expected answer', item.verification_answer ?? '—'],
              ['Reporter contact', item.reporter_contact ?? '—'],
              ['Notes', item.private_notes ?? '—'],
              ['Category / zone', `${item.category} · ${item.zone}${item.spot ? ` · ${item.spot}` : ''}`],
              ['Event date', fmtDate(item.event_date)],
              ['Expires', fmtDate(item.expires_at)],
            ].map(([label, value]) => (
              <div key={label} className="grid grid-cols-[8.5rem_1fr] gap-2 border-b border-[#f3d6d6] pb-1.5 last:border-0">
                <dt className="text-[12px] text-muted">{label}</dt>
                <dd className="break-words font-medium text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border border-line bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Photos</p>
          {item.photos.length ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {item.photos.map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={photo.id} src={`/api/media/${photo.id}`} alt={photo.alt_text} className="aspect-square w-full rounded-xl object-cover" />
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted">No photo on this listing.</p>
          )}
        </section>
      </div>

      <section>
        <h2 className="text-xl">Claims ({claims.length})</h2>
        {claims.length ? (
          <div className="mt-3 space-y-3">
            {claims.map((claim) => (
              <article key={claim.id} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ClaimStatusBadge status={claim.status} />
                  <span className="text-[12px] text-muted">{claim.ref_code} · {fmtDateTime(claim.created_at)}</span>
                  <span className="text-[12px] font-medium text-ink-soft">{claim.claimant_email}</span>
                </div>

                <dl className="mt-2 space-y-1.5 text-sm">
                  <div className="grid grid-cols-[7rem_1fr] gap-2">
                    <dt className="text-[12px] text-muted">Their answer</dt>
                    <dd className="font-semibold text-ink">{claim.answer}</dd>
                  </div>
                  {claim.extra_proof && (
                    <div className="grid grid-cols-[7rem_1fr] gap-2">
                      <dt className="text-[12px] text-muted">Extra proof</dt>
                      <dd className="text-ink-soft">{claim.extra_proof}</dd>
                    </div>
                  )}
                  {claim.reason_code && (
                    <div className="grid grid-cols-[7rem_1fr] gap-2">
                      <dt className="text-[12px] text-muted">Reason</dt>
                      <dd className="text-ink-soft">{REASON_CODES[claim.reason_code] ?? claim.reason_code}</dd>
                    </div>
                  )}
                </dl>

                {['submitted', 'under_review'].includes(claim.status) ? (
                  <form action={decideClaimAction} className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="ref" value={item.ref_code} />
                    <input type="hidden" name="claim_ref" value={claim.ref_code} />
                    <Button type="submit" name="decision" value="approve" size="sm"><Check className="size-4" /> Approve &amp; issue code</Button>
                    <div className="flex items-end gap-2">
                      <div className="space-y-1">
                        <Label htmlFor={`reason-${claim.ref_code}`} className="text-[11px]">Reject reason</Label>
                        <Select id={`reason-${claim.ref_code}`} name="reason" className="h-9 w-52 text-[13px]">
                          {Object.entries(REASON_CODES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                        </Select>
                      </div>
                      <Button type="submit" name="decision" value="reject" size="sm" variant="outline"><X className="size-4" /> Reject</Button>
                    </div>
                  </form>
                ) : claim.status === 'approved' ? (
                  <p className="mt-2 text-[13px] text-muted">Code issued. Confirm the handover below with the code the claimant shows you.</p>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-line-strong bg-white/60 p-5 text-sm text-muted">No claims on this item yet.</p>
        )}
      </section>

      {approved && (
        <section className="rounded-2xl border border-[#a7e3cd] bg-mint-wash p-5">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#0b6b52]">
            <KeyRound className="size-3.5" /> Confirm the handover
          </p>
          <p className="mt-2 text-sm text-[#0b6b52]">
            Approved claim <strong>{approved.ref_code}</strong>. Type the six characters from the claimant&apos;s phone. Do not read it out.
          </p>
          <form action={confirmHandoverAction} className="mt-3 flex flex-wrap gap-2">
            <input type="hidden" name="ref" value={item.ref_code} />
            <Input
              name="code"
              maxLength={12}
              required
              placeholder="ABC123"
              aria-label="Handover code"
              className="w-40 font-mono text-lg uppercase tracking-widest"
              autoComplete="off"
            />
            <Button type="submit">Confirm handover</Button>
          </form>
        </section>
      )}
    </div>
  );
}
