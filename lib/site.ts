/** Absolute URLs for anything that leaves the app: email links, OG tags. */
export function siteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
  if (!raw) return 'http://localhost:3000';
  return raw.includes('://') ? raw : `https://${raw}`;
}

/** Build an absolute link. Paths always start with "/", so joins are trivial. */
export function absolute(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}
