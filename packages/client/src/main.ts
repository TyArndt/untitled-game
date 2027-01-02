import { ApiError, api, tokenStore } from './api.js';
import { startGame } from './game.js';
import { authScreen, characterScreen, noticeScreen } from './screens.js';

const host = document.getElementById('app');
const screen = document.getElementById('screen');
if (!host || !screen) throw new Error('missing #app or #screen');

/** A valid token for an account that has a character, asking the player for whatever is missing. */
async function signIn(): Promise<string> {
  let token = tokenStore.get();
  let character: { name: string } | null = null;
  if (token) {
    try {
      character = (await api.me(token)).character;
    } catch (err) {
      // Only a refused token means sign in again. A network error should not throw the token away.
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      tokenStore.clear();
      token = null;
    }
  }
  if (!token) {
    token = await authScreen(screen as HTMLElement);
    character = (await api.me(token)).character;
  }
  if (!character) await characterScreen(screen as HTMLElement, token);
  return token;
}

async function main(): Promise<void> {
  const token = await signIn();
  document.body.classList.add('playing');
  await startGame(host as HTMLElement, document.getElementById('pad'), token, (reason) => {
    document.body.classList.remove('playing');
    if (reason === 'unauthorized') tokenStore.clear();
    noticeScreen(
      screen as HTMLElement,
      reason === 'replaced' ? 'This character logged in somewhere else.' : 'Your session ended.',
      reason === 'replaced' ? 'Play here instead' : 'Sign in',
      () => location.reload(),
    );
  });
}

main().catch((err: unknown) => {
  console.error(err);
  (host as HTMLElement).textContent =
    `Could not start the game: ${err instanceof Error ? err.message : String(err)}`;
});
