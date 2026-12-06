const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Everything the campus reads is India time. Dates are formatted in IST rather
 * than UTC, or a 2 am listing shows yesterday's date.
 */
const TZ = 'Asia/Kolkata';

function istParts(value: string | Date) {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute') };
}

function toDate(value?: string | null): Date | null {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** dd/mm/yyyy — this is an Indian campus. */
export function fmtDate(value?: string | null): string {
  if (!value) return '';
  // A date-only value is already a calendar day; formatting it in a timezone
  // would shift it backwards.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  const p = istParts(value);
  return p ? `${p.day}/${p.month}/${p.year}` : '';
}

export function fmtDateTime(value?: string | null): string {
  if (!value) return '';
  const p = istParts(value);
  if (!p) return '';
  return `${p.day}/${p.month}/${p.year}, ${p.hour}:${p.minute} IST`;
}

export function relativeDays(value?: string | null): string {
  const d = toDate(value);
  if (!d) return '';
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? 'a month ago' : `${months} months ago`;
}

/** Today's calendar date in India, as yyyy-mm-dd. */
export const todayIso = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function pct(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`;
}
