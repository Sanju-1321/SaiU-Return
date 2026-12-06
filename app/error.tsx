'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[app error]', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-danger-wash text-danger">
        <AlertTriangle className="size-7" />
      </span>
      <h1 className="mt-4 text-3xl">That did not load</h1>
      <p className="mt-2 text-sm text-muted">
        Something broke on our side — nothing you entered was lost. Try again, and if it keeps happening tell the desk.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/">Home</Link></Button>
      </div>
      {error.digest && <p className="mt-4 font-mono text-[11px] text-muted">ref {error.digest}</p>}
    </div>
  );
}
