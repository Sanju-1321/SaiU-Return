const pad = (n: number) => String(n).padStart(2, '0');

function toDate(value?: string | null): Date | null {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** dd/mm/yyyy — this is an Indian campus. */
export function fmtDate(value?: string | null): string {
  const d = toDate(value);
  return d ? `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` : '';
}

export function fmtDateTime(value?: string | null): string {
  const d = toDate(value);
  if (!d) return '';
  return `${fmtDate(value)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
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

export const todayIso = () => new Date().toISOString().slice(0, 10);

export function pct(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`;
}
