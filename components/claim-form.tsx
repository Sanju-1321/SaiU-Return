'use client';

import { useActionState } from 'react';
import { AlertCircle, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert } from '@/components/ui/alert';
import { SubmitButton } from '@/components/submit-button';
import { submitClaimAction } from '@/app/actions/claims';
import { emptyState } from '@/lib/action-state';

export function ClaimForm({ refCode }: { refCode: string }) {
  const [state, action] = useActionState(submitClaimAction, emptyState);
  const errors = state.errors ?? {};

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="ref" value={refCode} />

      {state.error && (
        <Alert variant="destructive">
          <span className="flex items-center gap-2"><AlertCircle className="size-4" /> {state.error}</span>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="answer">Your answer to the proof question</Label>
        <Textarea
          id="answer"
          name="answer"
          rows={3}
          required
          defaultValue={state.values?.answer ?? ''}
          aria-invalid={Boolean(errors.answer)}
          aria-describedby="answer-help"
          placeholder="Write what you know about the item…"
        />
        {errors.answer && <p className="text-[13px] font-semibold text-danger">{errors.answer}</p>}
        <p id="answer-help" className="text-[12px] text-muted">
          Staff compare this with the answer the finder gave. Be specific, not clever.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="extra_proof">Anything else that proves it is yours <span className="font-normal text-muted">(optional)</span></Label>
        <Textarea
          id="extra_proof"
          name="extra_proof"
          rows={2}
          defaultValue={state.values?.extra_proof ?? ''}
          placeholder="A photo of you with it, the receipt, a detail only you know…"
        />
        {errors.extra_proof && <p className="text-[13px] font-semibold text-danger">{errors.extra_proof}</p>}
        <p className="text-[12px] text-muted">Do not paste ID numbers or your address.</p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3">
        <Checkbox id="claim-consent" name="consent" />
        <div>
          <Label htmlFor="claim-consent" className="font-medium leading-snug">
            This item is mine, and I know a false claim can suspend my account.
          </Label>
          {errors.consent && <p className="mt-1 text-[13px] font-semibold text-danger">{errors.consent}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Submit claim</SubmitButton>
        <span className="flex items-center gap-1.5 text-[12px] text-muted">
          <Lock className="size-3.5" /> Only desk staff see your answer.
        </span>
      </div>
    </form>
  );
}
