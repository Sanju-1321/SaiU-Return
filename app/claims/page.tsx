import Link from 'next/link';
import { ArrowRight, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ClaimStatusBadge } from '@/components/status-badge';
import { EmptyState } from '@/components/empty-state';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { fmtDate } from '@/lib/format';
import { site } from '@/lib/copy';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Your claims', robots: { index: false, follow: false } };

export default async function ClaimsPage() {
  const user = await requireUser('/claims');
  const claims = await q<{
    ref_code: string; status: string; created_at: string; item_ref: string; item_title: string;
  }>(
    `select c.ref_code, c.status, c.created_at, i.ref_code as item_ref, i.title as item_title
       from claims c join items i on i.id = c.item_id
      where c.claimant_id = $1
      order by c.created_at desc`,
    [user.id],
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl sm:text-4xl">Your <span className="gradient-text">claims</span></h1>
        <p className="mt-2 text-sm text-muted">Every claim you have started, and exactly where each one stands.</p>
      </header>

      {claims.length ? (
        <ul className="space-y-3">
          {claims.map((c) => (
            <li key={c.ref_code}>
              <Link
                href={`/claims/${c.ref_code}`}
                className="card-lift flex items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClaimStatusBadge status={c.status} />
                    <span className="text-[12px] text-muted">opened {fmtDate(c.created_at)}</span>
                  </div>
                  <p className="mt-1.5 truncate font-[family-name:var(--font-display)] text-base font-bold text-ink">{c.item_title}</p>
                  <p className="text-[12px] text-muted">Claim {c.ref_code} · item {c.item_ref}</p>
                </div>
                <ArrowRight className="size-5 shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Ticket} title="No claims yet" body={site.emptyClaims}>
          <Button asChild><Link href="/browse">Browse the board</Link></Button>
        </EmptyState>
      )}
    </div>
  );
}
