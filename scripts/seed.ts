import { readFileSync } from 'node:fs';
import path from 'node:path';
import { exec } from '../lib/db';

/** Loads supabase/seed.sql — realistic demo content so the board is never
 *  empty on day one. Idempotent: re-running does not duplicate rows. */
async function main() {
  const sql = readFileSync(path.join(process.cwd(), 'supabase/seed.sql'), 'utf8');
  await exec(sql);
  console.log('Demo data loaded: 24 listings, 5 claims, 5 accounts.');
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
