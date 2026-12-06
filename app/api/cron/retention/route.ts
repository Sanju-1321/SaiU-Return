import { NextResponse } from 'next/server';
import { runRetention } from '@/lib/retention-job';
import { audit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/**
 * Vercel Cron calls this nightly with `Authorization: Bearer $CRON_SECRET`
 * when CRON_SECRET is set in the project. Without the secret configured the
 * route refuses to run, so a public URL cannot be used to purge the board.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'CRON_SECRET is not configured' }, { status: 503 });
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const result = await runRetention();
  await audit({
    actorEmail: 'cron',
    action: 'retention_run',
    target: 'cron',
    detail: JSON.stringify(result),
  });
  return NextResponse.json({ ok: true, ...result });
}
