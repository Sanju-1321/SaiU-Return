import { NextResponse } from 'next/server';
import { one } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const row = await one<{ items: string; claims: string; users: string }>(
      `select (select count(*)::int from items) as items,
              (select count(*)::int from claims) as claims,
              (select count(*)::int from users) as users`,
    );
    return NextResponse.json({
      ok: true,
      items: Number(row?.items ?? 0),
      claims: Number(row?.claims ?? 0),
      users: Number(row?.users ?? 0),
      database: process.env.DATABASE_URL ? 'postgres' : 'pglite',
      build: process.env.NEXT_PUBLIC_BUILD_STAMP || 'v2.0.0',
    });
  } catch (error) {
    const message = (error as Error).message;
    const hint = message.includes('DATABASE_URL is not set')
      ? 'Set DATABASE_URL in Vercel → Settings → Environment Variables (Production), then redeploy.'
      : message.includes('password authentication failed')
        ? 'The database password in DATABASE_URL is wrong, or it needs percent-encoding (@ → %40).'
        : message.includes('ENOTFOUND')
          ? 'The pooler host in DATABASE_URL is wrong — copy it from Supabase → Connect.'
          : message.includes('ENETUNREACH') || message.includes('EHOSTUNREACH')
            ? 'Vercel cannot reach an IPv6-only host. Use the Transaction pooler string (port 6543), not the direct connection.'
            : 'Check the function log for the full stack trace.';
    return NextResponse.json({ ok: false, error: message, hint }, { status: 500 });
  }
}
