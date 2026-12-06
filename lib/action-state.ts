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

/** Only same-site paths: an open redirect on a sign-in screen is a phishing tool. */
export function safeNext(value: unknown): string {
  const next = String(value ?? '/');
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}
