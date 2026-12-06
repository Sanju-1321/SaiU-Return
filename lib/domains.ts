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
/** One entry, normalised: no leading @, no quotes, no trailing dot, lowercase. */
export function normaliseDomainEntry(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^["']+|["']+$/g, '')
    .replace(/^@+/, '')
    .replace(/\.+$/, '');
}

export function parseDomains(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map(normaliseDomainEntry)
    .filter(Boolean);
}

/**
 * The effective allow-list. A missing or unparseable variable is a
 * configuration error, not a policy: say so loudly (the sign-in error and
 * /api/health both name it) instead of quietly refusing every school address.
 */
export function domainConfig() {
  const configured = parseDomains(process.env.ALLOWED_EMAIL_DOMAINS);
  if (configured.length) return { domains: configured, configured: true as const };
  return { domains: ['saiuniversity.edu.in'], configured: false as const };
}

export const defaultDomains = () => domainConfig().domains;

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
