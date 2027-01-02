import pg from 'pg';
import { createPool, migrate, type Db } from './db.js';

/**
 * A fresh, migrated database for tests, separate from the dev one. Uses the compose Postgres:
 * TEST_DATABASE_URL, else DATABASE_URL with the database name `game_test`, else localhost.
 * Every call drops and recreates the tables, so tests start empty.
 */
function testUrls(): { admin: string; test: string } {
  const base =
    process.env.TEST_DATABASE_URL ??
    process.env.DATABASE_URL ??
    'postgres://game:change-me-dev-only@localhost:5432/game';
  const u = new URL(base);
  const name = process.env.TEST_DATABASE_URL ? u.pathname.slice(1) : 'game_test';
  const admin = new URL(base);
  admin.pathname = '/postgres';
  u.pathname = `/${name}`;
  return { admin: admin.toString(), test: u.toString() };
}

export async function freshTestDb(): Promise<Db> {
  const { admin, test } = testUrls();
  const name = new URL(test).pathname.slice(1);
  if (!/^[a-z0-9_]*test[a-z0-9_]*$/.test(name))
    throw new Error(`refusing to reset database "${name}"`);
  const a = new pg.Client({ connectionString: admin });
  await a.connect();
  try {
    const { rowCount } = await a.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (!rowCount) await a.query(`CREATE DATABASE "${name}"`); // name checked above
  } finally {
    await a.end();
  }
  const db = createPool(test);
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  return db;
}
