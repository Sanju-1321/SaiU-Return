import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { VerifyForm } from '@/components/verify-form';
import { DEV_CODE_COOKIE, safeNext } from '@/lib/action-state';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Enter your code' };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function VerifyPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const email = String(Array.isArray(sp.email) ? sp.email[0] : sp.email ?? '');
  const next = safeNext(Array.isArray(sp.next) ? sp.next[0] : sp.next);
  if (!email) redirect('/auth/signin');

  const devCode = (await cookies()).get(DEV_CODE_COOKIE)?.value ?? null;

  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <Link href="/auth/signin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Use a different address
      </Link>

      <div className="rounded-3xl border border-line bg-white p-6 sm:p-8">
        <span className="grid size-11 place-items-center rounded-xl bg-primary-wash text-primary"><KeyRound className="size-5" /></span>
        <h1 className="mt-3 text-3xl">Check your inbox</h1>
        <p className="mt-2 text-sm text-ink-soft">
          We sent a six-digit code to <strong className="text-ink">{email}</strong>. It works once and expires in 10 minutes.
        </p>

        {devCode && (
          <Alert variant="dev" className="mt-4">
            Local demo only — your code is <strong className="font-mono tracking-widest">{devCode}</strong>. This never appears on the live site.
          </Alert>
        )}

        <div className="mt-6">
          <VerifyForm email={email} next={next} />
        </div>

        <p className="mt-4 text-center text-[12px] text-muted">
          Nothing arrived?{' '}
          <Link
            className="font-semibold text-primary hover:underline"
            href={`/auth/signin?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`}
          >
            Send a new code
          </Link>
        </p>
      </div>
    </div>
  );
}
