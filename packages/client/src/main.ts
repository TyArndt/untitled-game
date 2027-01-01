import { startGame } from './game.js';

const host = document.getElementById('app');
if (!host) throw new Error('missing #app');
startGame(host, document.getElementById('pad')).catch((err: unknown) => {
  console.error(err);
  host.textContent = `Could not start the game: ${err instanceof Error ? err.message : String(err)}`;
});
