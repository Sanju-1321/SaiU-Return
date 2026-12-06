export type FormState = {
  ok?: boolean;
  error?: string;
  errors?: Record<string, string>;
  values?: Record<string, string>;
  message?: string;
};

export const emptyState: FormState = {};

/** Dev-only cookie holding the sign-in code so the verify screen can show it. */
export const DEV_CODE_COOKIE = 'saiu_dev_code';

/**
 * Only a same-site path may be redirected to. `//evil.com` and `/\evil.com` are
 * both treated as absolute URLs by browsers, so a single leading slash is not
 * enough — the path is resolved and the origin compared.
 */
export function safeNext(value: unknown): string {
  const next = String(value ?? '/').trim();
  if (!next || next.length > 512) return '/';
  if (/[\u0000-\u001f\\]/.test(next)) return '/';
  if (!next.startsWith('/') || next.startsWith('//')) return '/';
  try {
    const base = 'https://saiu.invalid';
    const resolved = new URL(next, base);
    if (resolved.origin !== base) return '/';
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return '/';
  }
}
