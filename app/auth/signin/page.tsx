import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { SignInForm } from '@/components/signin-form';
import { currentUser, allowedDomains } from '@/lib/auth';
import { safeNext } from '@/lib/action-state';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in' };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const next = safeNext(Array.isArray(sp.next) ? sp.next[0] : sp.next);
  const user = await currentUser();
  if (user) redirect(next);

  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Home
      </Link>

      <div className="rounded-3xl border border-line bg-white p-6 sm:p-8">
        <h1 className="text-3xl">Sign in</h1>
        <p className="mt-2 text-sm text-ink-soft">
          We email you a six-digit code. No password to remember, none to leak.
        </p>
        <div className="mt-6">
          <SignInForm domains={allowedDomains()} next={next} />
        </div>
      </div>

      <p className="text-center text-[12px] text-muted">
        By signing in you agree to the <Link className="font-semibold text-primary hover:underline" href="/legal/privacy">privacy notice</Link>.
      </p>
    </div>
  );
}
