import { NextResponse } from 'next/server';
import { one } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Public callers get a yes/no and the counts. The raw error — which can name
 * hosts and databases — is only returned to a caller holding CRON_SECRET, so the
 * operator can still diagnose without publishing internals.
 */
export async function GET(request: Request) {
  const detailed = Boolean(process.env.CRON_SECRET) &&
    request.headers.get('authorization') === `Bearer ${process.env.CRON_SECRET}`;
  try {
    const row = await one<{ items: string; claims: string; users: string }>(
      `select (select count(*)::int from items) as items,
              (select count(*)::int from claims) as claims,
              (select count(*)::int from users) as users`,
    );
    const problems: string[] = [];
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) problems.push('SESSION_SECRET missing or short');
    if (!process.env.DATABASE_URL) problems.push('DATABASE_URL missing');
    if (!process.env.BREVO_API_KEY && !process.env.SMTP_HOST) problems.push('no mail provider (BREVO_API_KEY or SMTP_*)');
    if (process.env.DEV_OTP === '1' && process.env.NODE_ENV === 'production') problems.push('DEV_OTP set in production');
    if (!process.env.ALLOWED_EMAIL_DOMAINS) problems.push('ALLOWED_EMAIL_DOMAINS missing');

    return NextResponse.json({
      ok: problems.length === 0,
      items: Number(row?.items ?? 0),
      claims: Number(row?.claims ?? 0),
      users: Number(row?.users ?? 0),
      database: process.env.DATABASE_URL ? 'postgres' : 'pglite',
      build: process.env.NEXT_PUBLIC_BUILD_STAMP || 'v2.1.0',
      mail: process.env.BREVO_API_KEY ? 'brevo' : process.env.SMTP_HOST ? 'smtp' : 'none',
      problems,
    });
  } catch (error) {
    const message = (error as Error).message;
    console.error('[health]', message);
    const hint = message.includes('DATABASE_URL is not set')
      ? 'Set DATABASE_URL in Vercel → Settings → Environment Variables (Production), then redeploy.'
      : message.includes('password authentication failed')
        ? 'The database password in DATABASE_URL is wrong, or it needs percent-encoding (@ → %40).'
        : message.includes('ENOTFOUND')
          ? 'The pooler host in DATABASE_URL is wrong — copy it from Supabase → Connect.'
          : message.includes('ENETUNREACH') || message.includes('EHOSTUNREACH')
            ? 'Vercel cannot reach an IPv6-only host. Use the Transaction pooler string (port 6543), not the direct connection.'
            : 'Check the function log for the full stack trace.';
    return NextResponse.json(
      detailed ? { ok: false, error: message, hint } : { ok: false, error: 'Database unavailable', hint },
      { status: 500 },
    );
  }
}
