import { readFileSync } from 'node:fs';
import path from 'node:path';
import { exec } from '../lib/db';

/** Applies supabase/schema.sql. Safe to re-run: every statement is idempotent. */
async function main() {
  const sql = readFileSync(path.join(process.cwd(), 'supabase/schema.sql'), 'utf8');
  await exec(sql);
  console.log('Schema applied.');
  console.log(process.env.DATABASE_URL ? '  → Postgres' : '  → embedded PGlite (.data/pglite)');
}

main().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
