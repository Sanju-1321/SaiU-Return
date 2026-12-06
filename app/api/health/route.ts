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
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
