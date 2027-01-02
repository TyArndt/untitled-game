import { CollisionGrid, MAX_CHAT_LENGTH, type ServerMessage } from '@game/shared';
import { describe, expect, it } from 'vitest';
import { cleanChatText } from './chat.js';
import { World } from './world.js';

describe('cleanChatText', () => {
  it('trims and folds whitespace', () => {
    expect(cleanChatText('  hello \t\n  there  ')).toBe('hello there');
  });

  it('drops control, bidi and zero-width characters', () => {
    expect(cleanChatText('a\u0000b\u202Ec\u200Bd\u0007')).toBe('abcd');
  });

  it('returns null when nothing readable is left', () => {
    expect(cleanChatText('   ')).toBeNull();
    expect(cleanChatText('\u200B\u202E')).toBeNull();
  });

  it('never returns more than the protocol limit', () => {
    expect(cleanChatText('x'.repeat(MAX_CHAT_LENGTH))).toHaveLength(MAX_CHAT_LENGTH);
  });
});

type Chat = Extract<ServerMessage, { type: 'chat' | 'chatError' }>;

/** 40x5 open map. Everyone spawns at the same tile; `at` moves a player for the test. */
function setup(localRadius = 3) {
  let now = 0;
  const world = new World(
    new CollisionGrid(40, 5),
    5,
    250,
    undefined,
    { localRadius, ratePerSec: 1, burst: 2 },
    () => now,
  );
  const join = (id: string, name = id) => {
    const got: ServerMessage[] = [];
    const player = world.add(id, { name, hair: 0, clothing: 0x4f9fe8 }, (m) => got.push(m));
    return {
      player,
      chat: () => got.filter((m): m is Chat => m.type === 'chat' || m.type === 'chatError'),
      at: (x: number) => {
        player.state = { ...player.state, x };
      },
    };
  };
  return { world, join, advance: (ms: number) => (now += ms) };
}

describe('World chat', () => {
  it('delivers local chat to players in the radius and the sender, not beyond', () => {
    const { world, join } = setup(3);
    const a = join('a', 'Ann');
    const near = join('b');
    const far = join('c');
    a.at(10);
    near.at(13);
    far.at(14);
    world.handle(a.player, { type: 'chat', channel: 'local', text: '  hi  all ' });
    const line = { type: 'chat', channel: 'local', from: 'Ann', text: 'hi all' };
    expect(a.chat()).toEqual([line]);
    expect(near.chat()).toEqual([line]);
    expect(far.chat()).toEqual([]);
  });

  it('delivers zone chat to everyone in the zone', () => {
    const { world, join } = setup(1);
    const a = join('a');
    const far = join('b');
    far.at(39);
    world.handle(a.player, { type: 'chat', channel: 'zone', text: 'hello' });
    expect(far.chat()).toEqual([{ type: 'chat', channel: 'zone', from: 'a', text: 'hello' }]);
  });

  it('whispers one player by name, case-insensitive, and echoes to the sender', () => {
    const { world, join } = setup();
    const a = join('a', 'Ann');
    const b = join('b', 'Bob');
    const c = join('c', 'Cat');
    world.handle(a.player, { type: 'whisper', to: 'bob', text: 'psst' });
    const line = { type: 'chat', channel: 'whisper', from: 'Ann', to: 'Bob', text: 'psst' };
    expect(b.chat()).toEqual([line]);
    expect(a.chat()).toEqual([line]);
    expect(c.chat()).toEqual([]);
  });

  it('refuses a whisper to an unknown or ambiguous name', () => {
    const { world, join } = setup();
    const a = join('a', 'Ann');
    join('b', 'Twin');
    join('c', 'twin');
    world.handle(a.player, { type: 'whisper', to: 'Nobody', text: 'x' });
    world.handle(a.player, { type: 'whisper', to: 'Twin', text: 'x' });
    expect(a.chat()).toEqual([
      { type: 'chatError', reason: 'no_such_player' },
      { type: 'chatError', reason: 'ambiguous_name' },
    ]);
  });

  it('refuses a message with nothing readable in it', () => {
    const { world, join } = setup();
    const a = join('a');
    const b = join('b');
    world.handle(a.player, { type: 'chat', channel: 'local', text: ' \u200B ' });
    expect(a.chat()).toEqual([{ type: 'chatError', reason: 'empty' }]);
    expect(b.chat()).toEqual([]);
  });

  it('rate limits chat per player, and refills over time', () => {
    const { world, join, advance } = setup();
    const a = join('a');
    const b = join('b');
    const say = (): void => world.handle(a.player, { type: 'chat', channel: 'local', text: 'x' });
    say();
    say();
    say(); // burst is 2
    expect(b.chat()).toHaveLength(2);
    expect(a.chat().at(-1)).toEqual({ type: 'chatError', reason: 'rate_limited' });
    advance(1000);
    say();
    expect(b.chat()).toHaveLength(3);
  });
});
