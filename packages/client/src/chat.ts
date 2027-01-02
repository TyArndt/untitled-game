import {
  MAX_CHAT_LENGTH,
  MAX_NAME_LENGTH,
  type ChatError,
  type ClientMessage,
  type ServerMessage,
} from '@game/shared';

/** Most lines kept in the chat log. Older ones are removed. */
const MAX_LINES = 100;

const ERROR_TEXT: Record<ChatError, string> = {
  rate_limited: 'You are sending messages too fast.',
  empty: 'Nothing to send.',
  no_such_player: 'No player with that name is online.',
  ambiguous_name: 'More than one player has that name.',
};

export const CHAT_HELP = 'Enter to chat. /z zone, /w name whisper, otherwise local.';

/**
 * Turn what the player typed into one client message, or null when there is nothing to send.
 * `/z text`: zone. `/w name text`: whisper. Anything else: local. The server checks it again.
 */
export function parseChatInput(input: string): ClientMessage | null {
  const line = input.trim();
  const zone = /^\/z\s+(.+)$/su.exec(line);
  if (zone?.[1]) return { type: 'chat', channel: 'zone', text: zone[1].slice(0, MAX_CHAT_LENGTH) };
  const whisper = /^\/w\s+(\S+)\s+(.+)$/su.exec(line);
  if (whisper?.[1] && whisper[2]) {
    if (whisper[1].length > MAX_NAME_LENGTH) return null;
    return { type: 'whisper', to: whisper[1], text: whisper[2].slice(0, MAX_CHAT_LENGTH) };
  }
  if (line.length === 0 || line.startsWith('/')) return null;
  return { type: 'chat', channel: 'local', text: line.slice(0, MAX_CHAT_LENGTH) };
}

/** How one server chat message reads in the log. */
export function formatChat(msg: Extract<ServerMessage, { type: 'chat' | 'chatError' }>): string {
  if (msg.type === 'chatError') return ERROR_TEXT[msg.reason];
  if (msg.channel === 'whisper') return `[${msg.from} -> ${msg.to ?? '?'}] ${msg.text}`;
  if (msg.channel === 'zone') return `[Zone] ${msg.from}: ${msg.text}`;
  return `${msg.from}: ${msg.text}`;
}

/**
 * Chat log and input box. Lines are added as text nodes, never as HTML.
 * Enter opens the box, Enter sends, Escape closes. Movement keys are ignored while typing.
 */
export class ChatBox {
  constructor(
    private readonly log: HTMLElement,
    private readonly form: HTMLFormElement,
    private readonly input: HTMLInputElement,
    send: (msg: ClientMessage) => boolean,
  ) {
    input.maxLength = MAX_CHAT_LENGTH + 8; // room for a /w name prefix; the parser trims the text
    input.placeholder = CHAT_HELP;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const msg = parseChatInput(input.value);
      if (msg && !send(msg)) this.add('Offline. Not sent.', 'error');
      input.value = '';
      input.blur();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') input.blur();
      e.stopPropagation(); // typing never moves the player
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && document.activeElement !== input) {
        e.preventDefault();
        input.focus();
      }
    });
  }

  show(msg: Extract<ServerMessage, { type: 'chat' | 'chatError' }>): void {
    this.add(formatChat(msg), msg.type === 'chatError' ? 'error' : msg.channel);
  }

  private add(text: string, kind: string): void {
    const line = document.createElement('div');
    line.className = `chat-${kind}`;
    line.textContent = text;
    this.log.appendChild(line);
    while (this.log.childElementCount > MAX_LINES) this.log.firstElementChild?.remove();
    this.log.scrollTop = this.log.scrollHeight;
  }
}
