'use client';

import { useActionState } from 'react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SubmitButton } from '@/components/submit-button';
import { verifyCodeAction } from '@/app/actions/auth';
import { emptyState } from '@/lib/action-state';

export function VerifyForm({ email, next }: { email: string; next: string }) {
  const [state, action] = useActionState(verifyCodeAction, emptyState);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />
      {state.error && (
        <Alert variant="destructive"><span className="flex items-center gap-2"><AlertCircle className="size-4" /> {state.error}</span></Alert>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="code">Six-digit code</Label>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          required
          autoFocus
          placeholder="••••••"
          className="h-14 text-center font-mono text-2xl tracking-[0.4em]"
        />
      </div>
      <SubmitButton size="lg" className="w-full">
        Sign in <ArrowRight className="size-4" />
      </SubmitButton>
    </form>
  );
}
