import Link from 'next/link';
import { ArrowLeft, PackageSearch } from 'lucide-react';
import { FoundForm } from '@/components/found-form';
import { requireUser } from '@/lib/auth';
import { todayIso } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Hand in a found item' };

export default async function ReportFoundPage() {
  await requireUser('/report/found');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Home
      </Link>

      <header>
        <span className="grid size-11 place-items-center rounded-xl bg-mint-wash text-mint"><PackageSearch className="size-5" /></span>
        <h1 className="mt-3 text-3xl sm:text-4xl">You found something. <span className="gradient-text">Nice.</span></h1>
        <p className="mt-2 text-sm text-ink-soft">
          Two minutes now saves the owner a week. Photo it, say where, and ask one question only the owner could answer.
        </p>
      </header>

      <FoundForm today={todayIso()} />
    </div>
  );
}
