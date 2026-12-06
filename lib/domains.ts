/**
 * Who may sign in. Pure functions, no Next imports, so they can be tested
 * directly.
 *
 * ALLOWED_EMAIL_DOMAINS takes a comma-separated list:
 *   saiuniversity.edu.in        → exactly that domain
 *   *.saiuniversity.edu.in      → any subdomain: scds., sol., sob., ...
 *   gmail.com                   → an exact personal domain (temporary, if needed)
 *
 * A bare entry never matches a subdomain, and a wildcard never matches the bare
 * domain, so the list means exactly what it says.
 */
export function parseDomains(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const defaultDomains = () => parseDomains(process.env.ALLOWED_EMAIL_DOMAINS) .length
  ? parseDomains(process.env.ALLOWED_EMAIL_DOMAINS)
  : ['saiuniversity.edu.in'];

export const normaliseEmail = (email: string) => String(email ?? '').trim().toLowerCase();

export function domainOf(email: string): string {
  const at = normaliseEmail(email).lastIndexOf('@');
  return at < 0 ? '' : normaliseEmail(email).slice(at + 1);
}

export function domainAllowed(domain: string, patterns: string[]): boolean {
  const value = domain.trim().toLowerCase().replace(/\.$/, '');
  if (!value) return false;
  return patterns.some((raw) => {
    const pattern = raw.trim().toLowerCase().replace(/\.$/, '');
    if (!pattern) return false;
    if (pattern.startsWith('*.')) {
      const base = pattern.slice(1); // ".saiuniversity.edu.in"
      return value.endsWith(base) && value.length > base.length;
    }
    return value === pattern;
  });
}

export function isAllowedEmail(email: string, patterns: string[] = defaultDomains()): boolean {
  const domain = domainOf(email);
  return domain !== '' && domainAllowed(domain, patterns);
}

/** Human-readable list for the sign-in screen: "@saiuniversity.edu.in or @*.saiuniversity.edu.in" */
export function describeDomains(patterns: string[]): string[] {
  return patterns.map((d) => `@${d}`);
}
