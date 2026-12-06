
export type Db = {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
  exec(sql: string): Promise<void>;
};

declare global {
  // eslint-disable-next-line no-var
  var __saiuDb: Promise<Db> | undefined;
}

/**
 * A connection string is easy to paste wrong, and the driver only says
 * "Invalid URL". Name the actual mistake instead.
 */
export function describeUrlProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'it is empty.';
  if (/^["'`]|["'`]$/.test(value)) return 'it starts or ends with a quote. Paste the value without quotes.';
  if (/\s/.test(value)) return 'it contains a space or a line break. Paste it as one line.';
  if (!/^postgres(ql)?:\/\//i.test(value)) return 'it must start with postgresql://';
  if (/\[|\]|<|>/.test(value)) {
    return 'a placeholder is still in it — replace [YOUR-DATABASE-PASSWORD] or <password> with the real password.';
  }
  if (/%/.test(value) && /%(?![0-9A-Fa-f]{2})/.test(value)) {
    return 'it contains a % that is not valid percent-encoding (use %25 for a literal %).';
  }

  const rest = value.replace(/^postgres(ql)?:\/\//i, '');
  const ats = (rest.match(/@/g) ?? []).length;
  if (ats === 0) return 'there is no @ between the password and the host.';
  if (ats > 1) return 'the password contains a raw @ — encode it as %40.';

  if (rest.includes('#')) return 'the password contains a raw # — encode it as %23.';
  if ((rest.match(/\?/g) ?? []).length > 1) return 'the password contains a raw ? — encode it as %3F.';

  try {
    const parsed = new URL(value);
    if (!parsed.hostname) return 'the host part is empty.';
    if (!parsed.password) return 'the password part is empty.';
    if (!parsed.username) return 'the username part is empty (it should be postgres.<project-ref>).';
  } catch {
    return 'it is not a valid URL — copy it again from Supabase → Connect → Transaction pooler.';
  }
  return null;
}

async function createDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;

  if (url) {
    const problem = describeUrlProblem(url);
    if (problem) {
      throw new Error(
        `DATABASE_URL is malformed: ${problem} Fix it in Vercel → Settings → Environment Variables ` +
          '(Production), then redeploy.',
      );
    }
    const { Pool } = await import('pg');
    // node-postgres lets an explicit `ssl` option override the URL's sslmode,
    // so the parameter is stripped here and TLS is set once, deliberately.
    const needsSsl = /sslmode=require|sslmode=verify|supabase|pooler/.test(url);
    const connectionString = url.replace(/([?&])sslmode=[^&]*/i, '$1').replace(/[?&]$/, '');
    const pool = new Pool({
      connectionString,
      // One connection per function instance is what a transaction pooler
      // wants; a bigger pool multiplies the connections Vercel opens.
      max: Number(process.env.PGPOOL_MAX ?? 1),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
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
  // PGlite writes to disk; there is no writable disk on a serverless host, and a
  // deployment that silently ran on it would look fine and lose every write.
  // Setting PGLITE_DIR explicitly is a deliberate opt-in (a container with a
  // volume, or a local production build) and is allowed, with a warning.
  if (process.env.NODE_ENV === 'production' && process.env.PGLITE_DIR) {
    console.warn('[db] running on embedded PGlite in production — fine only if the directory is a real volume.');
  }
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
