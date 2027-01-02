/** Apply pending SQL migrations: `pnpm migrate` (needs DATABASE_URL). The server also does this at start. */
import { createPool, migrate } from '../src/db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const db = createPool(url);
const applied = await migrate(db);
console.log(applied.length ? `applied: ${applied.join(', ')}` : 'up to date');
await db.end();
