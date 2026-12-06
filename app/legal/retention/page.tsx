import { Clock } from 'lucide-react';
import { RETENTION_ROWS, retention } from '@/lib/retention';

export const metadata = { title: 'What we keep, and for how long' };

export default function RetentionPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <span className="grid size-11 place-items-center rounded-xl bg-primary-wash text-primary"><Clock className="size-5" /></span>
        <h1 className="mt-3 text-3xl sm:text-4xl">What we keep, <span className="gradient-text">and for how long</span></h1>
        <p className="mt-2 text-sm text-ink-soft">
          These numbers come from the same file the deletion job reads. If they drift apart, the test suite fails.
        </p>
      </header>

      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#f7f4ff] text-[11px] uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3 text-left">Record</th><th className="px-4 py-3 text-left">Kept for</th></tr>
          </thead>
          <tbody>
            {RETENTION_ROWS.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="px-4 py-3 text-left font-semibold text-ink">{row.label}</th>
                <td className="px-4 py-3 text-ink-soft">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-muted">
        The deletion job runs nightly on Vercel Cron and can be run by hand from the admin console. Ask the desk if you want a record removed sooner.
      </p>
      <p className="text-[12px] text-muted">
        Listing window: {retention.listingDays} days · grace: {retention.expiredGraceDays} days · photos after recovery: {retention.photoAfterRecoveryDays} days.
      </p>
    </div>
  );
}
