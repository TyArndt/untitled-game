import { parseServerMessage, type ClientMessage, type ServerMessage } from '@game/shared';

export type Status = 'connecting' | 'online' | 'offline';

export interface NetHandlers {
  onStatus(status: Status): void;
  /** The server will not take this login: the token is no good, or another login replaced it. */
  onRejected(reason: 'unauthorized' | 'replaced'): void;
  /** Only messages that passed the shared schema. Anything else is dropped. */
  onMessage(msg: ServerMessage): void;
}

const BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 10_000;

/** Reconnect delay: doubles each failed attempt up to 10 s, with jitter so clients spread out. */
export function backoffMs(attempt: number, random: () => number = Math.random): number {
  const capped = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** attempt);
  return Math.round(capped * (0.5 + random() / 2));
}

/** One WebSocket that reconnects by itself. Status is `online` after the server's welcome. */
export class Connection {
  private ws: WebSocket | null = null;
  private attempt = 0;
  /** True after the server's welcome. Nothing but uth may be sent before that. */
  private ready = false;

  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly handlers: NetHandlers,
  ) {
    this.open();
  }

  /** Send when connected. Returns false, and sends nothing, when offline. */
  send(msg: ClientMessage): boolean {
    if (!this.ready || this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  private open(): void {
    this.handlers.onStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    this.ready = false;
    // The token goes in the first message, never in the URL.
    ws.addEventListener('open', () =>
      ws.send(JSON.stringify({ type: 'auth', token: this.token } satisfies ClientMessage)),
    );
    ws.addEventListener('message', (e: MessageEvent) => {
      const msg = parseServerMessage(e.data);
      if (!msg) return;
      if (msg.type === 'welcome') {
        this.attempt = 0;
        this.ready = true;
        this.handlers.onStatus('online');
      }
      this.handlers.onMessage(msg);
    });
    // `close` always follows a failed or dropped connection, so it alone schedules the retry.
    ws.addEventListener('close', (e: CloseEvent) => {
      if (this.ws !== ws) return;
      this.ready = false;
      if (e.code === 4401 || e.code === 4409) {
        this.ws = null; // no retry: it would be refused the same way
        this.handlers.onRejected(e.code === 4401 ? 'unauthorized' : 'replaced');
        return;
      }
      this.handlers.onStatus('offline');
      setTimeout(() => this.open(), backoffMs(this.attempt++));
    });
  }
}
