'use client';

import { useActionState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert } from '@/components/ui/alert';
import { SubmitButton } from '@/components/submit-button';
import { createLostAction } from '@/app/actions/items';
import { CATEGORIES, ZONES } from '@/lib/copy';
import { emptyState } from '@/lib/action-state';

export function LostForm({ today }: { today: string }) {
  const [state, action] = useActionState(createLostAction, emptyState);
  const errors = state.errors ?? {};
  const v = state.values ?? {};

  return (
    <form action={action} className="space-y-5">
      {state.error && (
        <Alert variant="destructive"><span className="flex items-center gap-2"><AlertCircle className="size-4" /> {state.error}</span></Alert>
      )}

      <div className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <div className="space-y-1.5">
          <Label htmlFor="title">What did you lose? Short title</Label>
          <Input id="title" name="title" required maxLength={90} defaultValue={v.title ?? ''} placeholder="Blue steel water bottle" aria-invalid={Boolean(errors.title)} />
          {errors.title && <p className="text-[13px] font-semibold text-danger">{errors.title}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
            <Select id="category" name="category" required defaultValue={v.category ?? ''} aria-invalid={Boolean(errors.category)}>
              <option value="">Choose one</option>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.emoji} {c.label}</option>)}
            </Select>
            {errors.category && <p className="text-[13px] font-semibold text-danger">{errors.category}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="zone">Where did you last have it?</Label>
            <Select id="zone" name="zone" required defaultValue={v.zone ?? ''} aria-invalid={Boolean(errors.zone)}>
              <option value="">Choose a zone</option>
              {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </Select>
            {errors.zone && <p className="text-[13px] font-semibold text-danger">{errors.zone}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="event_date">When did you lose it?</Label>
          <Input id="event_date" name="event_date" type="date" max={today} required defaultValue={v.event_date ?? today} aria-invalid={Boolean(errors.event_date)} />
          {errors.event_date && <p className="text-[13px] font-semibold text-danger">{errors.event_date}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="public_description">Describe it</Label>
          <Textarea id="public_description" name="public_description" rows={3} required maxLength={600} defaultValue={v.public_description ?? ''} placeholder="Blue steel bottle, one litre, dented base, chess club sticker." />
          {errors.public_description && <p className="text-[13px] font-semibold text-danger">{errors.public_description}</p>}
          <p className="text-[12px] text-muted">Enough for a finder to recognise it. Leave out serial numbers, ID numbers and your address.</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contact">How should the desk reach you? <span className="font-normal text-muted">(optional, private)</span></Label>
          <Input id="contact" name="contact" inputMode="tel" maxLength={120} defaultValue={v.contact ?? ''} placeholder="+91 98765 43210" autoComplete="tel" />
          {errors.contact && <p className="text-[13px] font-semibold text-danger">{errors.contact}</p>}
          <p className="text-[12px] text-muted">Never shown publicly. Your sign-in email is used if you leave this blank.</p>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Checkbox id="alerts_opt_in" name="alerts_opt_in" defaultChecked={v.alerts_opt_in === 'on'} />
          <Label htmlFor="alerts_opt_in" className="font-medium leading-snug">
            Email me when something similar is handed in <span className="font-normal text-muted">(separate opt-in)</span>
          </Label>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox id="consent" name="consent" defaultChecked={v.consent === 'on'} />
          <div>
            <Label htmlFor="consent" className="font-medium leading-snug">
              I agree to this lost report being published without my contact details.
            </Label>
            {errors.consent && <p className="mt-1 text-[13px] font-semibold text-danger">{errors.consent}</p>}
          </div>
        </div>
      </div>

      <SubmitButton size="lg">Publish lost report</SubmitButton>
    </form>
  );
}
