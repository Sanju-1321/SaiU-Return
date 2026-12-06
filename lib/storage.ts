/**
 * Supabase Storage for listing photos.
 *
 * The bucket is private: nothing is served from it directly. `/api/media/[id]`
 * checks the item in SQL (including the sensitive-photo rule) and then streams
 * the object through the server, so a hidden photo has no reachable URL.
 *
 * When the bucket is not configured — a laptop, the test suite, CI — uploads
 * fall back to bytea in Postgres and every route keeps working unchanged.
 */

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'item-photos';

const url = () => (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';

export function storageConfigured(): boolean {
  return Boolean(url() && key());
}

export function storageBucket(): string {
  return BUCKET;
}

/** Where a photo lives inside the bucket: <item ref>/<random>.<ext> */
export function objectPath(refCode: string, fileName: string): string {
  return `${refCode.toLowerCase()}/${fileName}`;
}

export async function uploadPhoto(path: string, data: Buffer, mime: string): Promise<void> {
  if (!storageConfigured()) throw new Error('Supabase Storage is not configured');
  const res = await fetch(`${url()}/storage/v1/object/${BUCKET}/${encodeURI(path)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key()}`,
      'Content-Type': mime,
      'cache-control': 'max-age=31536000',
      'x-upsert': 'true',
    },
    body: new Uint8Array(data),
  });
  if (!res.ok) {
    throw new Error(`Storage upload failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
}

export async function downloadPhoto(path: string): Promise<Response | null> {
  if (!storageConfigured()) return null;
  const res = await fetch(`${url()}/storage/v1/object/${BUCKET}/${encodeURI(path)}`, {
    headers: { Authorization: `Bearer ${key()}` },
    cache: 'no-store',
  });
  return res.ok ? res : null;
}

export async function removePhoto(path: string): Promise<void> {
  if (!storageConfigured()) return;
  await fetch(`${url()}/storage/v1/object/${BUCKET}/${encodeURI(path)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${key()}` },
  }).catch(() => undefined);
}
