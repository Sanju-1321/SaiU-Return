import Link from 'next/link';
import { ArrowLeft, Clock, HandHeart, PackageSearch, Percent } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { StatCard } from '@/components/stat-card';
import { requireStaff } from '@/lib/auth';
import { recoveryMetrics } from '@/lib/metrics';
import { pct } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recovery metrics', robots: { index: false, follow: false } };

export default async function MetricsPage() {
  await requireStaff('/staff/metrics');
  const m = await recoveryMetrics(60);
  const top = Math.max(1, ...m.funnel.map((f) => f.value));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/staff" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Desk queue
      </Link>

      <header>
        <Badge variant="default" className="mb-2">Last {m.windowDays} days</Badge>
        <h1 className="text-3xl sm:text-4xl">Recovery <span className="gradient-text">metrics</span></h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Recovery rate is confirmed handovers ÷ items handed in. Nothing here is a self-report — a staff member confirmed every one.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Recovery rate" value={pct(m.recoveryRate)} icon={Percent} tone="primary" hint={`${m.recovered} of ${m.handedIn} returned`} />
        <StatCard label="Median days" value={m.medianDays === null ? '—' : m.medianDays.toFixed(1)} icon={Clock} tone="accent" hint="From hand-in to handover" />
        <StatCard label="Items handed in" value={m.handedIn} icon={PackageSearch} tone="mint" hint="This window" />
        <StatCard label="Confirmed handovers" value={m.handovers} icon={HandHeart} tone="amber" hint="Staff verified" />
      </div>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">The funnel</h2>
        <p className="mt-1 text-sm text-muted">Where it narrows tells you what to fix.</p>
        <ul className="mt-4 space-y-4">
          {m.funnel.map((step) => (
            <li key={step.label}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-ink">{step.label}</span>
                <span className="font-mono font-bold text-ink-soft">{step.value}</span>
              </div>
              <Progress className="mt-1.5" value={(step.value / top) * 100} />
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[12px] text-muted">
          Few hand-ins means cold start. Hand-ins but no claims means owners cannot find their item. Approved but never collected means the desk or the code flow.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">Board health</h2>
        <dl className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {[
            ['Lost reports in window', m.lostReports],
            ['Claims started', m.claims],
            ['Claims approved', m.approved],
            ['Claims rejected', m.rejected],
            ['Claims open now', m.openClaims],
            ['Items available', m.available],
            ['Awaiting decision', m.claimPending],
            ['Approved, not collected', m.claimApproved],
            ['Expired listings', m.expired],
            ['Quarantined', m.quarantined],
            ['Total items', m.totalItems],
            ['Registered students', m.users],
            ['Searches (aggregate only)', m.searches],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex items-center justify-between border-b border-line py-1.5 text-sm last:border-0">
              <dt className="text-muted">{label}</dt>
              <dd className="font-mono font-bold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12px] text-muted">Search strings are never stored — people type their phone numbers into search boxes.</p>
      </section>
    </div>
  );
}
