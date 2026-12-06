'use client';

import { useActionState, useState } from 'react';
import { AlertCircle, ImagePlus, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert } from '@/components/ui/alert';
import { SubmitButton } from '@/components/submit-button';
import { createFoundAction } from '@/app/actions/items';
import { CATEGORIES, ZONES, site } from '@/lib/copy';
import { emptyState } from '@/lib/action-state';

export function FoundForm({ today }: { today: string }) {
  const [state, action] = useActionState(createFoundAction, emptyState);
  const [photoName, setPhotoName] = useState<string>('');
  const errors = state.errors ?? {};
  const v = state.values ?? {};

  return (
    <form action={action} className="space-y-6">
      {state.error && (
        <Alert variant="destructive"><span className="flex items-center gap-2"><AlertCircle className="size-4" /> {state.error}</span></Alert>
      )}

      <fieldset className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <legend className="px-1 text-[11px] font-bold uppercase tracking-wider text-muted">1 · What did you find?</legend>

        <div className="space-y-1.5">
          <Label htmlFor="title">Short title</Label>
          <Input id="title" name="title" required maxLength={90} defaultValue={v.title ?? ''} placeholder="Black wireless earbuds" aria-invalid={Boolean(errors.title)} />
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
            <Label htmlFor="zone">Where did you find it?</Label>
            <Select id="zone" name="zone" required defaultValue={v.zone ?? ''} aria-invalid={Boolean(errors.zone)}>
              <option value="">Choose a zone</option>
              {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </Select>
            {errors.zone && <p className="text-[13px] font-semibold text-danger">{errors.zone}</p>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="spot">Exact spot <span className="font-normal text-muted">(optional)</span></Label>
            <Input id="spot" name="spot" maxLength={80} defaultValue={v.spot ?? ''} placeholder="Quiet study desks by the north windows" />
            {errors.spot && <p className="text-[13px] font-semibold text-danger">{errors.spot}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="event_date">When did you find it?</Label>
            <Input id="event_date" name="event_date" type="date" max={today} required defaultValue={v.event_date ?? today} aria-invalid={Boolean(errors.event_date)} />
            {errors.event_date && <p className="text-[13px] font-semibold text-danger">{errors.event_date}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="public_description">Describe it</Label>
          <Textarea id="public_description" name="public_description" rows={3} required maxLength={600} defaultValue={v.public_description ?? ''} placeholder="Matte black earbuds in an open case. Small sticker on the back." />
          {errors.public_description && <p className="text-[13px] font-semibold text-danger">{errors.public_description}</p>}
          <p className="text-[12px] text-muted">Enough for the owner to recognise it. Keep serial numbers out.</p>
        </div>
      </fieldset>

      <fieldset className="space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <legend className="px-1 text-[11px] font-bold uppercase tracking-wider text-muted">2 · Photo and proof</legend>

        <div className="space-y-1.5">
          <Label htmlFor="photo">Photo <span className="font-normal text-muted">(optional, up to 4 MB)</span></Label>
          <label
            htmlFor="photo"
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong bg-canvas px-4 py-4 transition-colors hover:border-primary hover:bg-primary-wash"
          >
            <span className="grid size-10 place-items-center rounded-lg bg-primary-wash text-primary"><ImagePlus className="size-5" /></span>
            <span className="text-sm">
              <span className="font-semibold text-ink">{photoName || 'Take or choose a photo'}</span>
              <span className="block text-[12px] text-muted">JPEG, PNG or WebP · 4 MB max</span>
            </span>
          </label>
          <input
            id="photo"
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => setPhotoName(e.target.files?.[0]?.name ?? '')}
          />
          {errors.photo && <p className="text-[13px] font-semibold text-danger">{errors.photo}</p>}
          <p className="flex items-center gap-1.5 text-[12px] text-muted">
            <ShieldCheck className="size-3.5 text-mint" /> {site.photoNotice}
          </p>
        </div>

        <div className="rounded-xl border border-[#d8c9ff] bg-primary-wash p-4">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary-strong">
            <Lock className="size-3.5" /> One question only the owner could answer
          </p>
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="verification_question">The question (shown publicly)</Label>
            <Input id="verification_question" name="verification_question" required maxLength={140} defaultValue={v.verification_question ?? ''} placeholder="What is the lock screen wallpaper?" aria-invalid={Boolean(errors.verification_question)} />
            {errors.verification_question && <p className="text-[13px] font-semibold text-danger">{errors.verification_question}</p>}
          </div>
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="verification_answer">The answer (private, staff only)</Label>
            <Input id="verification_answer" name="verification_answer" required maxLength={120} defaultValue={v.verification_answer ?? ''} placeholder="A photo of a black labrador" aria-invalid={Boolean(errors.verification_answer)} />
            {errors.verification_answer && <p className="text-[13px] font-semibold text-danger">{errors.verification_answer}</p>}
          </div>
          <p className="mt-2 text-[12px] text-ink-soft">Do not use something guessable from the description, like the colour.</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="private_notes">Anything for the desk <span className="font-normal text-muted">(optional, private)</span></Label>
          <Textarea id="private_notes" name="private_notes" rows={2} maxLength={400} defaultValue={v.private_notes ?? ''} placeholder="Left with the library attendant, handed in at 4 pm…" />
        </div>
      </fieldset>

      <div className="space-y-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Checkbox id="sensitive" name="sensitive" defaultChecked={v.sensitive === 'on'} />
          <Label htmlFor="sensitive" className="font-medium leading-snug">
            Hide the photo from the public listing <span className="font-normal text-muted">(use for anything personal, or an ID card)</span>
          </Label>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox id="consent" name="consent" defaultChecked={v.consent === 'on'} />
          <div>
            <Label htmlFor="consent" className="font-medium leading-snug">
              I agree to this listing being published, with the photo&apos;s location data removed.
            </Label>
            {errors.consent && <p className="mt-1 text-[13px] font-semibold text-danger">{errors.consent}</p>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton size="lg">Publish listing</SubmitButton>
        <span className="text-[13px] text-muted">Then hand the item to the security desk — the listing is not the custody.</span>
      </div>
    </form>
  );
}
