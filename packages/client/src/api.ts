import type {
  CreateCharacterRequest,
  LoginRequest,
  RegisterRequest,
  SessionResponse,
} from '@game/shared';

const TOKEN_KEY = 'untitled-game.token';

/**
 * The login token lives in localStorage so a reload keeps you signed in.
 * shortcut: a script on this page could read it. The page loads no third-party script, and the
 * token only opens a session (never the password). Move to an httpOnly cookie if that changes.
 */
export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (t: string): void => localStorage.setItem(TOKEN_KEY, t),
  clear: (): void => localStorage.removeItem(TOKEN_KEY),
};

export type Look = SessionResponse['character'];

/** A refused request. `code` is the server's short error name (for example `username_taken`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const json = text ? (JSON.parse(text) as { error?: string }) : {};
  if (!res.ok) throw new ApiError(res.status, json.error ?? 'server_error');
  return json as T;
}

export const api = {
  register: (r: RegisterRequest) => request<SessionResponse>('POST', '/api/register', r),
  login: (r: LoginRequest) => request<SessionResponse>('POST', '/api/login', r),
  me: (token: string) => request<{ character: Look }>('GET', '/api/me', undefined, token),
  createCharacter: (c: CreateCharacterRequest, token: string) =>
    request<{ character: Look }>('POST', '/api/character', c, token),
  logout: (token: string) => request<undefined>('POST', '/api/logout', undefined, token),
};

/** Words for the server's error codes. Anything unknown gets the generic line. */
export function errorText(e: unknown): string {
  const code = e instanceof ApiError ? e.code : '';
  const text: Record<string, string> = {
    username_taken: 'That username is taken.',
    name_taken: 'That character name is taken.',
    has_character: 'This account already has a character.',
    bad_login: 'Wrong username or password.',
    invalid_request: 'Please check the fields and try again.',
    rate_limited: 'Too many tries. Wait a minute and try again.',
    unauthorized: 'Please sign in again.',
  };
  return text[code] ?? 'Something went wrong. Try again.';
}
