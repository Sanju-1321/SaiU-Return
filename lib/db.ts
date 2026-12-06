
export type Db = {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
  exec(sql: string): Promise<void>;
};

declare global {
  // eslint-disable-next-line no-var
  var __saiuDb: Promise<Db> | undefined;
}

async function createDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;

  if (url) {
    const { Pool } = await import('pg');
    const needsSsl = /sslmode=require|supabase/.test(url);
    const pool = new Pool({
      connectionString: url,
      max: Number(process.env.PGPOOL_MAX ?? 4),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    pool.on('error', (err) => console.error('[db] pool error', err.message));
    return {
      query: (sql, params = []) => pool.query(sql, params as any[]),
      exec: async (sql) => {
        await pool.query(sql);
      },
    };
  }

  // No DATABASE_URL. On a laptop or in tests that is fine: an embedded Postgres
  // (WASM) runs in .data/. On a serverless host there is no writable disk, so
  // fail with a message that says what to do instead of an EROFS from PGlite.
  if (process.env.NODE_ENV === 'production' && !process.env.PGLITE_DIR) {
    throw new Error(
      'DATABASE_URL is not set for this deployment. Vercel has no writable disk, so the embedded ' +
        'database cannot run here. Add DATABASE_URL (Supabase → Connect → Transaction pooler, port ' +
        '6543, with your database password) in Vercel → Settings → Environment Variables for the ' +
        'Production environment, then redeploy.',
    );
  }

  // Otherwise: embedded Postgres (WASM) so the app works on a laptop and in
  // tests with no service to provision. Same SQL either way.
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PGLITE_DIR || '.data/pglite';
  if (dir !== 'memory') {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(dir, { recursive: true });
  }
  const pg = dir === 'memory' ? new PGlite() : new PGlite(dir);
  await pg.waitReady;
  return {
    query: async (sql, params = []) => pg.query(sql, params as any[]),
    exec: async (sql) => {
      await pg.exec(sql);
    },
  };
}

export function db(): Promise<Db> {
  if (!globalThis.__saiuDb) globalThis.__saiuDb = createDb();
  return globalThis.__saiuDb;
}

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const handle = await db();
  const res = await handle.query(sql, params);
  return res.rows as T[];
}

export async function one<T = any>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}

export async function exec(sql: string): Promise<void> {
  const handle = await db();
  await handle.exec(sql);
}
