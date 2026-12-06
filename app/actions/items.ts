'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/auth';
import { q, one } from '@/lib/db';
import { validateFound, validateLost } from '@/lib/validate';
import { sanitizePhoto, MAX_PHOTO_BYTES, SUPPORTED_MIME } from '@/lib/sanitize-photo';
import { storageConfigured, uploadPhoto, objectPath } from '@/lib/storage';
import { retention } from '@/lib/retention';
import { EVENTS, emit } from '@/lib/events';
import type { FormState } from '@/lib/action-state';

const DESK = () => process.env.DESK_NAME || 'Main Security Desk (Student Union 104)';

function flatten(values: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'string') out[key] = value;
    else if (typeof value === 'boolean' && value) out[key] = 'on';
  }
  return out;
}

export async function createFoundAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect('/auth/signin?next=/report/found');

  const { values, errors, ok } = validateFound(formData);
  if (!ok) return { errors, values: flatten(values), error: 'Some fields need fixing.' };

  let photo: { buffer: Buffer; mime: string; extension: string } | null = null;
  const file = formData.get('photo');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PHOTO_BYTES) {
      return { errors: { photo: 'That photo is larger than 4 MB. Use a smaller one.' }, values: flatten(values) };
    }
    if (!SUPPORTED_MIME.includes(file.type)) {
      return { errors: { photo: 'Use a JPEG, PNG or WebP photo.' }, values: flatten(values) };
    }
    try {
      photo = sanitizePhoto(Buffer.from(await file.arrayBuffer()), file.type);
    } catch {
      return { errors: { photo: 'That photo could not be read. Try another one.' }, values: flatten(values) };
    }
  }

  const row = await one<{ id: string; ref_code: string }>(
    `insert into items (
       ref_code, type, status, title, category, zone, spot, event_date, public_description,
       verification_question, verification_answer, private_notes, sensitive_hidden_photo,
       custody_label, reporter_id, reporter_contact, created_at, expires_at)
     values (
       'LF-' || extract(year from now())::int || '-' || lpad(nextval('item_ref_seq')::text, 4, '0'),
       'found', 'available', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now(),
       now() + ($14 || ' days')::interval)
     returning id, ref_code`,
    [
      values.title, values.category, values.zone, values.spot || null, values.event_date,
      values.public_description, values.verification_question, values.verification_answer,
      values.private_notes || null, values.sensitive, DESK(), user.id, user.email,
      String(retention.listingDays),
    ],
  );
  if (!row) return { error: 'Could not save the listing. Try again.' };

  if (photo) {
    const fileName = `${row.ref_code}-1.${photo.extension}`;
    const alt = `Photo of ${values.title}`;
    try {
      if (storageConfigured()) {
        // Bucket first: keeps the database small and the photo off the function.
        const path = objectPath(row.ref_code, fileName);
        await uploadPhoto(path, photo.buffer, photo.mime);
        await q(
          `insert into item_photos (item_id, file_name, mime, alt_text, storage_path)
           values ($1, $2, $3, $4, $5)`,
          [row.id, fileName, photo.mime, alt, path],
        );
      } else {
        await q(
          `insert into item_photos (item_id, file_name, mime, alt_text, data)
           values ($1, $2, $3, $4, $5)`,
          [row.id, fileName, photo.mime, alt, photo.buffer],
        );
      }
    } catch (error) {
      // Do not leave a listing behind with no photo and no explanation.
      console.error('[photo] store failed:', (error as Error).message);
      await q('delete from items where id = $1', [row.id]).catch(() => undefined);
      return {
        errors: { photo: 'The photo could not be saved, so nothing was published. Try again with a smaller photo, or publish without one.' },
        values: flatten(values),
        error: 'Photo upload failed.',
      };
    }
  }

  await emit(EVENTS.itemReportedFound, {
    itemId: row.id,
    actorId: user.id,
    props: { category: values.category, zone: values.zone, hasPhoto: Boolean(photo) },
  });

  revalidatePath('/');
  revalidatePath('/browse');
  redirect(`/items/${row.ref_code}?posted=1`);
}

export async function createLostAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect('/auth/signin?next=/report/lost');

  const { values, errors, ok } = validateLost(formData);
  if (!ok) return { errors, values: flatten(values), error: 'Some fields need fixing.' };

  const row = await one<{ id: string; ref_code: string }>(
    `insert into items (
       ref_code, type, status, title, category, zone, event_date, public_description,
       custody_label, reporter_id, reporter_contact, alerts_opt_in, created_at, expires_at)
     values (
       'LF-' || extract(year from now())::int || '-' || lpad(nextval('item_ref_seq')::text, 4, '0'),
       'lost', 'available', $1, $2, $3, $4, $5, $6, $7, $8, $9, now(),
       now() + ($10 || ' days')::interval)
     returning id, ref_code`,
    [
      values.title, values.category, values.zone, values.event_date, values.public_description,
      'Reported lost — not held at a desk', user.id, values.contact || user.email,
      values.alerts_opt_in, String(retention.listingDays),
    ],
  );
  if (!row) return { error: 'Could not save the report. Try again.' };

  await emit(EVENTS.itemReportedLost, {
    itemId: row.id,
    actorId: user.id,
    props: { category: values.category, zone: values.zone, alertsOptIn: values.alerts_opt_in },
  });

  revalidatePath('/');
  revalidatePath('/browse');
  redirect(`/items/${row.ref_code}?posted=1`);
}
