import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

/** OWASP minimum for argon2id: 19 MiB, 2 passes, 1 lane. */
export interface HashParams {
  memory: number;
  passes: number;
}
export const DEFAULT_PARAMS: HashParams = { memory: 19456, passes: 2 };
const TAG_LENGTH = 32;

async function derive(password: string, salt: Buffer, p: HashParams): Promise<Buffer> {
  return argon2Async('argon2id', {
    message: password,
    nonce: salt,
    parallelism: 1,
    tagLength: TAG_LENGTH,
    memory: p.memory,
    passes: p.passes,
  });
}

/** `$argon2id$m=..,t=..,p=1$<salt b64>$<hash b64>` */
export async function hashPassword(
  password: string,
  p: HashParams = DEFAULT_PARAMS,
): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, p);
  return `$argon2id$m=${p.memory},t=${p.passes},p=1$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const m = /^\$argon2id\$m=(\d+),t=(\d+),p=1\$([^$]+)\$([^$]+)$/.exec(stored);
  if (!m) return false;
  const expected = Buffer.from(m[4] as string, 'base64');
  const actual = await derive(password, Buffer.from(m[3] as string, 'base64'), {
    memory: Number(m[1]),
    passes: Number(m[2]),
  });
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
