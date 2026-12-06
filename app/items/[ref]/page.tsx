import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, Info, MapPin, PackageSearch, ShieldCheck, Ticket } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { ClaimForm } from '@/components/claim-form';
import { CategoryIcon } from '@/components/category-icon';
import { SafetyPanel } from '@/components/safety-panel';
import { StatusBadge, ClaimStatusBadge } from '@/components/status-badge';
import { getPublicItem, viewerState } from '@/lib/public-item';
import { currentUser } from '@/lib/auth';
import { fmtDate } from '@/lib/format';
import { site } from '@/lib/copy';

export const dynamic = 'force-dynamic';

type Params = Promise<{ ref: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }) {
  const { ref } = await params;
  const item = await getPublicItem(decodeURIComponent(ref));
  return { title: item ? item.title : 'Listing not found' };
}

export default async function ItemPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { ref } = await params;
  const sp = await searchParams;
  const refCode = decodeURIComponent(ref);
  const item = await getPublicItem(refCode);
  if (!item || item.status === 'pending_moderation' || item.status === 'quarantined') notFound();

  const user = await currentUser();
  const state = await viewerState(refCode, user?.id ?? null);
  const posted = sp.posted === '1';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/browse" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Back to the board
      </Link>

      {posted && (
        <Alert variant="success">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4" /> Saved. Your listing is live — reference <strong>{item.refCode}</strong>.
          </span>
        </Alert>
      )}

      <article className="overflow-hidden rounded-3xl border border-line bg-white">
        {item.photoIds.length ? (
          <div className="relative aspect-[16/10] w-full bg-gradient-to-br from-primary-wash via-[#f8f4ff] to-accent-wash">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/media/${item.photoIds[0]}`} alt={item.photoAlts[0] || `Photo of ${item.title}`} className="size-full object-cover" />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              <Badge variant={item.type === 'found' ? 'found' : 'lost'}>{item.type === 'found' ? 'Found' : 'Lost report'}</Badge>
              <StatusBadge status={item.status} />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4 border-b border-line bg-gradient-to-r from-primary-wash via-[#f8f4ff] to-accent-wash px-5 py-5">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white bg-white/80 text-primary shadow-sm">
              <CategoryIcon category={item.category} />
            </span>
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={item.type === 'found' ? 'found' : 'lost'}>{item.type === 'found' ? 'Found' : 'Lost report'}</Badge>
                <StatusBadge status={item.status} />
              </div>
              <p className="mt-1.5 text-[12px] text-ink-soft">No photo on this listing — the description below is what the finder gave us.</p>
            </div>
          </div>
        )}

        <div className="space-y-6 p-5 sm:p-7">
          <header>
            <h1 className="text-2xl sm:text-3xl">{item.title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
              <span className="flex items-center gap-1.5"><MapPin className="size-3.5" /> {item.zoneLabel}{item.spot ? ` · ${item.spot}` : ''}</span>
              <span className="flex items-center gap-1.5"><CalendarDays className="size-3.5" /> {fmtDate(item.eventDate)}</span>
              <span className="flex items-center gap-1.5"><Clock className="size-3.5" /> listed {fmtDate(item.createdAt)}</span>
            </p>
          </header>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-canvas p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Reference</p>
              <p className="mt-1 font-mono text-sm font-bold text-ink">{item.refCode}</p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Where it is now</p>
              <p className="mt-1 text-sm font-semibold text-ink">{item.custodyLabel}</p>
            </div>
          </div>

          <section>
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted">Description</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{item.publicDescription}</p>
          </section>

          {item.verificationQuestion && (
            <section className="rounded-2xl border border-[#d8c9ff] bg-primary-wash p-4">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary-strong">
                <ShieldCheck className="size-3.5" /> Proof question
              </p>
              <p className="mt-1.5 font-[family-name:var(--font-display)] text-lg font-bold text-ink">{item.verificationQuestion}</p>
              <p className="mt-1 text-[12px] text-ink-soft">This question is public. The answer is not — only desk staff see it.</p>
            </section>
          )}

          <section className="border-t border-line pt-5">
            <h2 className="text-xl">Claim this item</h2>

            {item.status === 'recovered' ? (
              <Alert variant="success" className="mt-3">
                This item is back with its owner. If you think that is a mistake, report it at the desk with the reference code.
              </Alert>
            ) : item.status === 'expired' ? (
              <Alert variant="warning" className="mt-3">{site.expired}</Alert>
            ) : state.existingClaim ? (
              <div className="mt-3 space-y-3">
                <Alert variant="info">
                  <span className="flex flex-wrap items-center gap-2">
                    You have an open claim — <strong>{state.existingClaim.refCode}</strong>
                    <ClaimStatusBadge status={state.existingClaim.status} />
                  </span>
                </Alert>
                <Button asChild>
                  <Link href={`/claims/${state.existingClaim.refCode}`}><Ticket className="size-4" /> Follow your claim</Link>
                </Button>
              </div>
            ) : state.isOwn ? (
              <Alert className="mt-3">
                <span className="flex items-center gap-2"><Info className="size-4" /> This is your own listing. Staff and claimants take it from here.</span>
              </Alert>
            ) : !user ? (
              <div className="mt-3 space-y-3">
                <p className="text-sm text-ink-soft">Sign in with your university mailbox to claim it. That is what keeps claims accountable.</p>
                <Button asChild size="lg">
                  <Link href={`/auth/signin?next=${encodeURIComponent(`/items/${item.refCode}`)}`}>Sign in to claim</Link>
                </Button>
              </div>
            ) : !state.canClaim ? (
              <Alert variant="warning" className="mt-3">
                This item is not open for new claims right now — status: {item.status === 'claim_pending' ? 'another claim is under review' : item.status}.
              </Alert>
            ) : (
              <div className="mt-3">
                <p className="mb-4 text-sm text-ink-soft">
                  Answer the proof question above. Staff check it against what the finder told us before anything leaves the desk.
                </p>
                <ClaimForm refCode={item.refCode} />
              </div>
            )}
          </section>

          <SafetyPanel />
        </div>
      </article>

      <p className="flex items-center justify-center gap-1.5 text-[13px] text-muted">
        <PackageSearch className="size-3.5" /> Listing expires automatically after 60 days — collect it before then.
      </p>
    </div>
  );
}
