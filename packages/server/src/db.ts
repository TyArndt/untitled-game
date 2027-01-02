import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export type Db = pg.Pool;

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));
/** Any fixed number: one migrator at a time, across server instances. */
const MIGRATE_LOCK = 7_441_001;

export function createPool(connectionString: string): Db {
  return new pg.Pool({ connectionString, max: 10 });
}

/**
 * Run `fn` in one transaction: commit if it resolves, roll back if it throws.
 * Anything that moves items or currency must go through this (project-context.md).
 */
export async function withTransaction<T>(
  db: Db,
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Run an action once per (account, key). Returns the stored result on a repeat, without running
 * `fn` again. `fn` runs in the same transaction as the key, so a failure leaves no key behind.
 * shortcut: keys are kept forever. Add a cleanup job when the table grows.
 */
export async function runOnce<T>(
  db: Db,
  accountId: string,
  key: string,
  fn: (client: pg.PoolClient) => Promise<T>,
): Promise<{ result: T; replayed: boolean }> {
  return withTransaction(db, async (client) => {
    const ins = await client.query(
      'INSERT INTO idempotency_keys (account_id, key) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [accountId, key],
    );
    if (ins.rowCount === 0) {
      // Lock the row so a concurrent first run has committed before we read its result.
      const prev = await client.query<{ result: T }>(
        'SELECT result FROM idempotency_keys WHERE account_id = $1 AND key = $2 FOR SHARE',
        [accountId, key],
      );
      return { result: prev.rows[0]?.result as T, replayed: true };
    }
    const result = await fn(client);
    await client.query(
      'UPDATE idempotency_keys SET result = $3 WHERE account_id = $1 AND key = $2',
      [accountId, key, JSON.stringify(result ?? null)],
    );
    return { result, replayed: false };
  });
}

/** Apply every `NNN_name.sql` in `dir` that has not run yet, in name order. Safe to call twice. */
export async function migrate(db: Db, dir: string = MIGRATIONS_DIR): Promise<string[]> {
  const client = await db.connect();
  const applied: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATE_LOCK]);
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const done = new Set(
      (await client.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map(
        (r) => r.name,
      ),
    );
    const files = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(`${dir}${file}`, 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`migration ${file} failed: ${err instanceof Error ? err.message : err}`);
      }
      applied.push(file);
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATE_LOCK]).catch(() => undefined);
    client.release();
  }
  return applied;
}
