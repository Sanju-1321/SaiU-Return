'use client';

import { useActionState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { revealHandoverCodeAction, type RevealState } from '@/app/actions/claims';

/**
 * The code is fetched on demand and painted here, so it never appears in the
 * server-rendered HTML, the URL or the browser history. Once the action has
 * marked it seen, a reload shows the masked panel instead.
 */
export function RevealCode({ refCode, once }: { refCode: string; once: string }) {
  const [state, action, pending] = useActionState<RevealState, FormData>(revealHandoverCodeAction, {});

  if (state.code) {
    return (
      <div>
        <p className="mt-2 font-mono text-4xl font-extrabold tracking-[0.2em] text-[#0b5a45]">{state.code}</p>
        <p className="mt-2 text-sm font-semibold text-[#0b6b52]">{once}</p>
        <p className="mt-1 text-[13px] text-[#0b6b52]/80">
          Bring your student ID. The desk types this code to confirm the handover. It will not be shown again.
        </p>
      </div>
    );
  }

  return (
    <div>
      <p className="mt-2 font-mono text-4xl font-extrabold tracking-[0.2em] text-[#0b5a45]/40">••••••</p>
      <p className="mt-2 text-sm text-[#0b6b52]">
        Your claim is approved. Show the six-character code once — note it down, or keep this page open.
      </p>
      {state.error && <p className="mt-2 text-[13px] font-semibold text-danger">{state.error}</p>}
      <form action={action} className="mt-3">
        <input type="hidden" name="ref" value={refCode} />
        <Button type="submit" variant="mint" size="sm" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
          {pending ? 'Opening…' : 'Show my handover code'}
        </Button>
      </form>
    </div>
  );
}
