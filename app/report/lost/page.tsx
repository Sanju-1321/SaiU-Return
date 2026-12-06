import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';
import { LostForm } from '@/components/lost-form';
import { requireUser } from '@/lib/auth';
import { todayIso } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Post a lost report' };

export default async function ReportLostPage() {
  await requireUser('/report/lost');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Home
      </Link>

      <header>
        <span className="grid size-11 place-items-center rounded-xl bg-sky-wash text-sky"><Search className="size-5" /></span>
        <h1 className="mt-3 text-3xl sm:text-4xl">Lost it? <span className="gradient-text">Post it.</span></h1>
        <p className="mt-2 text-sm text-ink-soft">
          Most items come back because a finder searched for a lost report. Thirty seconds now, and the desk does the matching.
        </p>
      </header>

      <LostForm today={todayIso()} />
    </div>
  );
}
