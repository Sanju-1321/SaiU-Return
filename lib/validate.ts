import { CATEGORIES, ZONES } from './copy';

const CATEGORY_VALUES: string[] = CATEGORIES.map((c) => c.value);
const ZONE_VALUES: readonly string[] = ZONES;

export type FieldErrors = Record<string, string>;

const text = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
/** Today in India — a report filed at 1 am IST is not "tomorrow". */
export const todayIso = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function len(errors: FieldErrors, key: string, value: string, o: { min?: number; max: number; label: string; hint?: string }) {
  if (o.min && value.length < o.min) {
    errors[key] = o.hint ?? `${o.label} needs at least ${o.min} characters.`;
    return false;
  }
  if (value.length > o.max) {
    errors[key] = `${o.label} is too long — keep it under ${o.max} characters.`;
    return false;
  }
  return true;
}

export type FoundValues = {
  title: string; category: string; zone: string; spot: string; event_date: string;
  public_description: string; verification_question: string; verification_answer: string;
  private_notes: string; sensitive: boolean; consent: boolean;
};

export function validateFound(form: FormData | Record<string, unknown>) {
  const get = (k: string) => (form instanceof FormData ? form.get(k) : form[k]);
  const values: FoundValues = {
    title: text(get('title')),
    category: text(get('category')),
    zone: text(get('zone')),
    spot: text(get('spot')),
    event_date: text(get('event_date')),
    public_description: text(get('public_description')),
    verification_question: text(get('verification_question')),
    verification_answer: text(get('verification_answer')),
    private_notes: text(get('private_notes')),
    sensitive: get('sensitive') === 'on' || get('sensitive') === 'true',
    consent: get('consent') === 'on' || get('consent') === 'true',
  };
  const errors: FieldErrors = {};

  len(errors, 'title', values.title, { min: 3, max: 90, label: 'A short title', hint: 'Give it a short title, like "Black wireless earbuds".' });
  if (!CATEGORY_VALUES.includes(values.category)) errors.category = 'Choose a category.';
  if (!ZONE_VALUES.includes(values.zone)) errors.zone = 'Choose where you found it.';
  len(errors, 'spot', values.spot, { max: 80, label: 'The exact spot' });
  if (!isDate(values.event_date)) errors.event_date = 'Pick a date, or type it as dd/mm/yyyy.';
  else if (values.event_date > todayIso()) errors.event_date = 'That date is in the future — use today or earlier.';
  len(errors, 'public_description', values.public_description, {
    min: 10, max: 600, label: 'The description',
    hint: 'Describe it in a line or two — colour, size, anything on it. Keep serial numbers out.',
  });
  len(errors, 'verification_question', values.verification_question, {
    min: 8, max: 140, label: 'The verification question',
    hint: 'Ask one question only the owner could answer, like "What is the lock screen photo?".',
  });
  len(errors, 'verification_answer', values.verification_answer, {
    min: 2, max: 120, label: 'The answer', hint: 'Add the answer. Only staff will see it.',
  });
  len(errors, 'private_notes', values.private_notes, { max: 400, label: 'Notes for staff' });
  if (!values.consent) errors.consent = 'Tick the box so we know you agree to the listing being published.';

  return { values, errors, ok: Object.keys(errors).length === 0 };
}

export type LostValues = {
  title: string; category: string; zone: string; event_date: string;
  public_description: string; contact: string; alerts_opt_in: boolean; consent: boolean;
};

export function validateLost(form: FormData | Record<string, unknown>) {
  const get = (k: string) => (form instanceof FormData ? form.get(k) : form[k]);
  const values: LostValues = {
    title: text(get('title')),
    category: text(get('category')),
    zone: text(get('zone')),
    event_date: text(get('event_date')),
    public_description: text(get('public_description')),
    contact: text(get('contact')),
    alerts_opt_in: get('alerts_opt_in') === 'on' || get('alerts_opt_in') === 'true',
    consent: get('consent') === 'on' || get('consent') === 'true',
  };
  const errors: FieldErrors = {};

  len(errors, 'title', values.title, { min: 3, max: 90, label: 'A short title', hint: 'Give it a short title, like "Blue steel water bottle".' });
  if (!CATEGORY_VALUES.includes(values.category)) errors.category = 'Choose a category.';
  if (!ZONE_VALUES.includes(values.zone)) errors.zone = 'Choose where you last had it.';
  if (!isDate(values.event_date)) errors.event_date = 'Pick a date, or type it as dd/mm/yyyy.';
  else if (values.event_date > todayIso()) errors.event_date = 'That date is in the future — use today or earlier.';
  len(errors, 'public_description', values.public_description, {
    min: 10, max: 600, label: 'The description',
    hint: 'Describe it so a finder recognises it. Leave out serial numbers and ID details.',
  });
  len(errors, 'contact', values.contact, { max: 120, label: 'How to reach you' });
  if (!values.consent) errors.consent = 'Tick the box to publish the lost report without your contact details.';

  return { values, errors, ok: Object.keys(errors).length === 0 };
}

export function validateClaim(form: FormData | Record<string, unknown>) {
  const get = (k: string) => (form instanceof FormData ? form.get(k) : form[k]);
  const values = {
    answer: text(get('answer')),
    extra_proof: text(get('extra_proof')),
    consent: get('consent') === 'on' || get('consent') === 'true',
  };
  const errors: FieldErrors = {};
  len(errors, 'answer', values.answer, {
    min: 2, max: 300, label: 'Your answer', hint: 'Answer the question above so staff can check it.',
  });
  len(errors, 'extra_proof', values.extra_proof, { max: 500, label: 'Extra proof' });
  if (!values.consent) errors.consent = 'Confirm the item is yours and you know a false claim can suspend your account.';
  return { values, errors, ok: Object.keys(errors).length === 0 };
}
