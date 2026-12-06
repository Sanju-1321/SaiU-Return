import { NextResponse } from 'next/server';
import { one } from '@/lib/db';
import { downloadPhoto } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Photos live in Postgres as bytea and are streamed from here, so the storage
 * bucket never has to be public and a hidden-photo item has no reachable URL.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse('Not found', { status: 404 });

  const row = await one<{ mime: string; data: Buffer | null; storage_path: string | null }>(
    `select p.mime, p.data, p.storage_path from item_photos p
       join items i on i.id = p.item_id
      where p.id = $1
        and i.status in ('available','claim_pending','claim_approved','recovered','expired')
        and i.sensitive_hidden_photo = false`,
    [id],
  );
  if (!row) return new NextResponse('Not found', { status: 404 });

  const headers = {
    'Content-Type': row.mime,
    'Cache-Control': 'public, max-age=604800, immutable',
    'X-Content-Type-Options': 'nosniff',
  };

  // Stored in Supabase Storage: stream it through so the bucket stays private
  // and the sensitive-photo check above still applies.
  if (row.storage_path) {
    const stored = await downloadPhoto(row.storage_path);
    if (!stored) return new NextResponse('Not found', { status: 404 });
    return new NextResponse(stored.body, { headers });
  }

  if (!row.data) return new NextResponse('Not found', { status: 404 });
  const body = new Uint8Array(row.data);
  return new NextResponse(body, {
    headers: { ...headers, 'Content-Length': String(body.byteLength) },
  });
}
