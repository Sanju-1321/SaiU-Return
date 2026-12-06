/**
 * Attach the demo listing images to the seeded items.
 *
 *   npm run db:photos
 *
 * With Supabase Storage configured the files are uploaded to the bucket; with
 * no bucket (a laptop, CI) they are written into Postgres as bytea. Same rows
 * either way, so /api/media/[id] works in both setups.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { one, q } from '../lib/db';
import { objectPath, storageConfigured, uploadPhoto } from '../lib/storage';

const DIR = path.join(process.cwd(), 'public', 'seed-photos');

const ALT: Record<string, string> = {
  'lf-0001': 'Black wireless earbuds in a charging case',
  'lf-0002': 'Blue steel water bottle with a dented base',
  'lf-0003': 'Grey hoodie, size M',
  'lf-0004': 'Black Samsung phone with a cracked corner',
  'lf-0005': 'Bunch of keys with a red tag',
  'lf-0006': 'Brown leather wallet',
  'lf-0007': 'Prescription glasses in a hard case',
  'lf-0008': 'Casio digital watch with a black strap',
  'lf-0009': 'Physics notebook with handwritten notes',
  'lf-0010': 'Navy blue backpack with a broken zip pull',
  'lf-0011': 'Badminton racket in a black cover',
  'lf-0012': 'White USB-C charger with a frayed cable',
  'lf-0013': 'Steel tiffin box, three tiers',
  'lf-0014': 'Blue flip-flops, size 8',
  'lf-0015': 'Scientific calculator, Casio fx-991',
  'lf-0017': 'Black folding umbrella',
  'lf-0018': 'Blue sports jersey, number 7',
};

async function main() {
  const bucket = storageConfigured();
  console.log(bucket ? 'Storage: Supabase bucket' : 'Storage: Postgres bytea (no bucket configured)');
  let added = 0;

  for (const [slug, alt] of Object.entries(ALT)) {
    const ref = `LF-2026-${slug.split('-')[1]}`;
    const item = await one<{ id: string }>('select id from items where ref_code = $1', [ref]);
    if (!item) {
      console.log(`  skip ${ref} — not in the database`);
      continue;
    }
    const existing = await one('select id from item_photos where item_id = $1', [item.id]);
    if (existing) {
      console.log(`  skip ${ref} — already has a photo`);
      continue;
    }

    const data = readFileSync(path.join(DIR, `${slug}.jpg`));
    const fileName = `${slug}-1.jpg`;
    if (bucket) {
      const storagePath = objectPath(ref, fileName);
      await uploadPhoto(storagePath, data, 'image/jpeg');
      await q(
        `insert into item_photos (item_id, file_name, mime, alt_text, storage_path)
         values ($1, $2, 'image/jpeg', $3, $4)`,
        [item.id, fileName, `Demo image: ${alt}`, storagePath],
      );
    } else {
      await q(
        `insert into item_photos (item_id, file_name, mime, alt_text, data)
         values ($1, $2, 'image/jpeg', $3, $4)`,
        [item.id, fileName, `Demo image: ${alt}`, data],
      );
    }
    added += 1;
  }

  console.log(`Attached ${added} photos.`);
}

main().catch((error) => {
  console.error('Photo seed failed:', error);
  process.exit(1);
});
