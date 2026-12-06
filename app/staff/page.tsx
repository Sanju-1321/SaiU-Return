import Link from 'next/link';
import { ArrowRight, BarChart3, ClipboardList, PackageSearch, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/stat-card';
import { EmptyState } from '@/components/empty-state';
import { requireStaff } from '@/lib/auth';
import { q } from '@/lib/db';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Desk queue', robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function StaffPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireStaff('/staff');
  const sp = await searchParams;
  const ref = String(Array.isArray(sp.ref) ? sp.ref[0] : sp.ref ?? '').trim().toUpperCase();
  const error = String(Array.isArray(sp.error) ? sp.error[0] : sp.error ?? '');

  const [counts, openClaims] = await Promise.all([
    q<{ available: string; pending: string; approved: string; recovered: string }>(
      `select
         (select count(*)::int from items where status = 'available') as available,
         (select count(*)::int from items where status = 'claim_pending') as pending,
         (select count(*)::int from items where status = 'claim_approved') as approved,
         (select count(*)::int from items where status = 'recovered') as recovered`,
    ),
    q<{ ref_code: string; status: string; created_at: string; item_ref: string; item_title: string; zone: string }>(
      `select c.ref_code, c.status, c.created_at, i.ref_code as item_ref, i.title as item_title, i.zone
         from claims c join items i on i.id = c.item_id
        where c.status in ('submitted','under_review')
        order by c.created_at asc limit 30`,
    ),
  ]);

  const c = counts[0];

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="default" className="mb-2">Desk · {user.email}</Badge>
          <h1 className="text-3xl sm:text-4xl">The <span className="gradient-text">desk queue</span></h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Find the item, read the claims, decide, confirm the handover. Every action here is written to the audit log.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/staff/metrics"><BarChart3 className="size-4" /> Recovery metrics</Link>
        </Button>
      </header>

      {error === 'item_not_found' && <Alert variant="destructive">No item with that reference code.</Alert>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available" value={c?.available ?? 0} icon={PackageSearch} tone="mint" hint="On the board, waiting" />
        <StatCard label="Awaiting decision" value={c?.pending ?? 0} icon={ClipboardList} tone="amber" hint="Claims to review" />
        <StatCard label="Approved" value={c?.approved ?? 0} icon={ScanLine} tone="primary" hint="Not collected yet" />
        <StatCard label="Recovered" value={c?.recovered ?? 0} icon={PackageSearch} tone="accent" hint="Confirmed handovers" />
      </div>

      <form action="/staff" method="get" className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:flex-row">
        <Input name="ref" defaultValue={ref} placeholder="Paste or scan a reference code, e.g. LF-2026-0012" aria-label="Reference code" className="font-mono" autoComplete="off" />
        <Button type="submit">Open item</Button>
      </form>

      {ref && (
        <Alert variant="info">
          <span className="flex flex-wrap items-center gap-2">
            Looking for <strong className="font-mono">{ref}</strong>
            <Button asChild size="sm" variant="secondary"><Link href={`/staff/items/${ref}`}>Open <ArrowRight className="size-3.5" /></Link></Button>
          </span>
        </Alert>
      )}

      <section>
        <h2 className="text-xl">Open claims, oldest first</h2>
        <p className="mt-1 text-sm text-muted">Nothing here is visible to claimants until you decide.</p>

        {openClaims.length ? (
          <ul className="mt-4 space-y-3">
            {openClaims.map((claim) => (
              <li key={claim.ref_code}>
                <Link
                  href={`/staff/items/${claim.item_ref}`}
                  className="card-lift flex items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warn">{claim.status === 'under_review' ? 'Under review' : 'Submitted'}</Badge>
                      <span className="text-[12px] text-muted">waiting since {fmtDate(claim.created_at)}</span>
                    </div>
                    <p className="mt-1.5 truncate font-[family-name:var(--font-display)] text-base font-bold text-ink">{claim.item_title}</p>
                    <p className="text-[12px] text-muted">Claim {claim.ref_code} · item {claim.item_ref} · {claim.zone}</p>
                  </div>
                  <ArrowRight className="size-5 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4">
            <EmptyState icon={ClipboardList} title="Queue is clear" body="No claims waiting. Nice work — go check the drawer for anything not listed yet." />
          </div>
        )}
      </section>
    </div>
  );
}
