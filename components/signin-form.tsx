'use client';

import { useActionState } from 'react';
import { AlertCircle, ArrowRight, Mail } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SubmitButton } from '@/components/submit-button';
import { requestCodeAction } from '@/app/actions/auth';
import { emptyState } from '@/lib/action-state';

export function SignInForm({ domains, next }: { domains: string[]; next: string }) {
  const [state, action] = useActionState(requestCodeAction, emptyState);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {state.error && (
        <Alert variant="destructive"><span className="flex items-center gap-2"><AlertCircle className="size-4" /> {state.error}</span></Alert>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="email">University email</Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email ?? ''}
            placeholder={`you@${domains[0]}`}
            className="h-12 pl-10"
          />
        </div>
        <p className="text-[12px] text-muted">
          {/* A wildcard entry reads as prose, not as a glob. */}
          {domains.length
            ? `Works with ${domains.map((d) => (d.startsWith('*.') ? `any @…${d.slice(1)} school address` : `@${d}`)).join(' and ')}.`
            : 'Sign-in is not configured yet — ask the admin to set ALLOWED_EMAIL_DOMAINS.'}
          {' '}That is what keeps claims accountable.
        </p>
      </div>
      <SubmitButton size="lg" className="w-full">
        Email me a code <ArrowRight className="size-4" />
      </SubmitButton>
    </form>
  );
}
