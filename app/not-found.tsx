import Link from 'next/link';
import { PackageSearch } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-wash text-primary">
        <PackageSearch className="size-7" />
      </span>
      <h1 className="mt-4 text-3xl">This one is not on the board</h1>
      <p className="mt-2 text-sm text-muted">
        The listing may have been collected, expired, or the link is wrong. Search the board — or post a lost report and let the desk do the work.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild><Link href="/browse">Browse the board</Link></Button>
        <Button asChild variant="outline"><Link href="/report/lost">Post a lost report</Link></Button>
      </div>
    </div>
  );
}
