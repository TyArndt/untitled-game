import { parseServerMessage, type ClientMessage, type ServerMessage } from '@game/shared';

export type Status = 'connecting' | 'online' | 'offline';

export interface NetHandlers {
  onStatus(status: Status): void;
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

  constructor(
    private readonly url: string,
    private readonly handlers: NetHandlers,
  ) {
    this.open();
  }

  /** Send when connected. Returns false, and sends nothing, when offline. */
  send(msg: ClientMessage): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  private open(): void {
    this.handlers.onStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.addEventListener('message', (e: MessageEvent) => {
      const msg = parseServerMessage(e.data);
      if (!msg) return;
      if (msg.type === 'welcome') {
        this.attempt = 0;
        this.handlers.onStatus('online');
      }
      this.handlers.onMessage(msg);
    });
    // `close` always follows a failed or dropped connection, so it alone schedules the retry.
    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this.handlers.onStatus('offline');
      setTimeout(() => this.open(), backoffMs(this.attempt++));
    });
  }
}
