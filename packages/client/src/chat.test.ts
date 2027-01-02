import { MAX_CHAT_LENGTH } from '@game/shared';
import { describe, expect, it } from 'vitest';
import { formatChat, parseChatInput } from './chat.js';

describe('parseChatInput', () => {
  it('sends plain text as local chat', () => {
    expect(parseChatInput('  hello  ')).toEqual({ type: 'chat', channel: 'local', text: 'hello' });
  });

  it('sends /z as zone chat and /w as a whisper', () => {
    expect(parseChatInput('/z hi all')).toEqual({ type: 'chat', channel: 'zone', text: 'hi all' });
    expect(parseChatInput('/w Guest-0001 psst there')).toEqual({
      type: 'whisper',
      to: 'Guest-0001',
      text: 'psst there',
    });
  });

  it('sends nothing for empty input, unknown commands or a whisper with no text', () => {
    expect(parseChatInput('   ')).toBeNull();
    expect(parseChatInput('/dance')).toBeNull();
    expect(parseChatInput('/w Bob')).toBeNull();
  });

  it('cuts text to the protocol limit', () => {
    const msg = parseChatInput('x'.repeat(MAX_CHAT_LENGTH + 50));
    expect(msg?.type === 'chat' && msg.text.length).toBe(MAX_CHAT_LENGTH);
  });
});

describe('formatChat', () => {
  it('labels each channel', () => {
    expect(formatChat({ type: 'chat', channel: 'local', from: 'Ann', text: 'hi' })).toBe('Ann: hi');
    expect(formatChat({ type: 'chat', channel: 'zone', from: 'Ann', text: 'hi' })).toBe(
      '[Zone] Ann: hi',
    );
    expect(
      formatChat({ type: 'chat', channel: 'whisper', from: 'Ann', to: 'Bob', text: 'hi' }),
    ).toBe('[Ann -> Bob] hi');
    expect(formatChat({ type: 'chatError', reason: 'rate_limited' })).toMatch(/too fast/);
  });
});
