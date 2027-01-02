import { createHash, randomBytes } from 'node:crypto';
import type { Direction } from '@game/shared';
import type { Db } from './db.js';
import { withTransaction } from './db.js';
import { hashPassword, verifyPassword } from './password.js';

/** The one zone until Task 8. */
export const START_ZONE = 'start';

export interface StoredCharacter {
  id: string;
  accountId: string;
  name: string;
  hair: number;
  clothing: number;
  zoneId: string;
  x: number;
  y: number;
  facing: Direction;
}

export interface SavedPosition {
  id: string;
  x: number;
  y: number;
  facing: Direction;
}

export type StoreError = 'username_taken' | 'name_taken' | 'has_character' | 'bad_login';

/** A refused request, with a code the API turns into a status. Never carries secrets. */
export class StoreRefusal extends Error {
  constructor(readonly code: StoreError) {
    super(code);
  }
}

const sha256 = (s: string): Buffer => createHash('sha256').update(s).digest();
const isUnique = (e: unknown, constraint: string): boolean =>
  typeof e === 'object' &&
  e !== null &&
  (e as { code?: string }).code === '23505' &&
  (e as { constraint?: string }).constraint === constraint;

interface CharacterRow {
  id: string;
  account_id: string;
  name: string;
  hair: number;
  clothing: number;
  zone_id: string;
  x: number;
  y: number;
  facing: Direction;
}
const toCharacter = (r: CharacterRow): StoredCharacter => ({
  id: r.id,
  accountId: r.account_id,
  name: r.name,
  hair: r.hair,
  clothing: r.clothing,
  zoneId: r.zone_id,
  x: r.x,
  y: r.y,
  facing: r.facing,
});

/** All SQL for accounts, sessions and characters. Every query is parameterised. */
export class Store {
  constructor(
    private readonly db: Db,
    private readonly sessionTtlMs: number,
    /** Fixed work for a login with an unknown name, so timing does not reveal which names exist. */
    private readonly dummyHash: Promise<string> = hashPassword('not-a-real-password'),
  ) {}

  async register(username: string, email: string, password: string): Promise<string> {
    const hash = await hashPassword(password);
    try {
      const r = await this.db.query<{ id: string }>(
        'INSERT INTO accounts (username, email, password_hash, age_confirmed) VALUES ($1, $2, $3, true) RETURNING id',
        [username, email, hash],
      );
      return (r.rows[0] as { id: string }).id;
    } catch (e) {
      if (isUnique(e, 'accounts_username_lower')) throw new StoreRefusal('username_taken');
      throw e;
    }
  }

  /** Account id when the password matches, else a `bad_login` refusal (same for unknown names). */
  async checkLogin(username: string, password: string): Promise<string> {
    const r = await this.db.query<{ id: string; password_hash: string }>(
      'SELECT id, password_hash FROM accounts WHERE lower(username) = lower($1)',
      [username],
    );
    const row = r.rows[0];
    const ok = await verifyPassword(password, row?.password_hash ?? (await this.dummyHash));
    if (!row || !ok) throw new StoreRefusal('bad_login');
    return row.id;
  }

  /** A new random token. Only its hash is stored. */
  async createSession(accountId: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    await this.db.query(
      "INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1, $2, now() + ($3 || ' milliseconds')::interval)",
      [sha256(token), accountId, String(this.sessionTtlMs)],
    );
    // Housekeeping on the way: drop this server's expired sessions.
    void this.db.query('DELETE FROM sessions WHERE expires_at < now()').catch(() => undefined);
    return token;
  }

  async accountForToken(token: string): Promise<string | null> {
    const r = await this.db.query<{ account_id: string }>(
      'SELECT account_id FROM sessions WHERE token_hash = $1 AND expires_at > now()',
      [sha256(token)],
    );
    return r.rows[0]?.account_id ?? null;
  }

  async revoke(token: string): Promise<void> {
    await this.db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
  }

  async characterOf(accountId: string): Promise<StoredCharacter | null> {
    const r = await this.db.query<CharacterRow>('SELECT * FROM characters WHERE account_id = $1', [
      accountId,
    ]);
    return r.rows[0] ? toCharacter(r.rows[0]) : null;
  }

  /** The one character of an account. The spawn tile comes from the caller (the map). */
  async createCharacter(
    accountId: string,
    c: { name: string; hair: number; clothing: number },
    spawn: { x: number; y: number },
  ): Promise<StoredCharacter> {
    try {
      return await withTransaction(this.db, async (client) => {
        const r = await client.query<CharacterRow>(
          'INSERT INTO characters (account_id, name, hair, clothing, zone_id, x, y) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
          [accountId, c.name, c.hair, c.clothing, START_ZONE, spawn.x, spawn.y],
        );
        return toCharacter(r.rows[0] as CharacterRow);
      });
    } catch (e) {
      if (isUnique(e, 'characters_account_id_key')) throw new StoreRefusal('has_character');
      if (isUnique(e, 'characters_name_lower')) throw new StoreRefusal('name_taken');
      throw e;
    }
  }

  /** Save many positions in one statement. */
  async savePositions(rows: SavedPosition[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.query(
      `UPDATE characters c SET x = v.x, y = v.y, facing = v.facing, updated_at = now()
       FROM unnest($1::uuid[], $2::int[], $3::int[], $4::text[]) AS v(id, x, y, facing)
       WHERE c.id = v.id`,
      [
        rows.map((r) => r.id),
        rows.map((r) => r.x),
        rows.map((r) => r.y),
        rows.map((r) => r.facing),
      ],
    );
  }
}
