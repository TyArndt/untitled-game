import { describe, expect, it } from 'vitest';
import { MAX_CHAT_LENGTH, MAX_NAME_LENGTH, MAX_VISIBLE_PLAYERS } from './appearance.js';
import { parseClientMessage, parseServerMessage } from './protocol.js';

const ok = (m: unknown): unknown => parseClientMessage(JSON.stringify(m));

describe('client messages', () => {
  it('accepts step, hold and moveTo', () => {
    expect(ok({ type: 'step', dir: 'left' })).toEqual({ type: 'step', dir: 'left' });
    expect(ok({ type: 'hold', dir: 'up' })).toEqual({ type: 'hold', dir: 'up' });
    expect(ok({ type: 'hold', dir: null })).toEqual({ type: 'hold', dir: null });
    expect(ok({ type: 'moveTo', x: 3, y: 4 })).toEqual({ type: 'moveTo', x: 3, y: 4 });
  });

  it.each([
    ['unknown type', { type: 'teleport', x: 1, y: 1 }],
    ['bad direction', { type: 'hold', dir: 'north' }],
    ['missing direction', { type: 'hold' }],
    ['step without direction', { type: 'step', dir: null }],
    ['step with bad direction', { type: 'step', dir: 'north' }],
    ['extra field', { type: 'moveTo', x: 1, y: 1, speed: 9 }],
    ['fraction', { type: 'moveTo', x: 1.5, y: 1 }],
    ['negative', { type: 'moveTo', x: -1, y: 1 }],
    ['too large', { type: 'moveTo', x: 1, y: 99999 }],
    ['NaN as string', { type: 'moveTo', x: '1', y: 1 }],
    ['array', []],
    ['null', null],
  ])('rejects %s', (_name, msg) => {
    expect(ok(msg)).toBeNull();
  });

  it('accepts auth with a 64-hex token only', () => {
    const auth = { type: 'auth', token: 'ab'.repeat(32) };
    expect(ok(auth)).toEqual(auth);
    expect(ok({ type: 'auth', token: 'short' })).toBeNull();
    expect(ok({ type: 'auth', token: 'AB'.repeat(32) })).toBeNull();
    expect(ok({ type: 'auth' })).toBeNull();
  });

  it('accepts chat and whisper', () => {
    const chat = { type: 'chat', channel: 'zone', text: 'hi' };
    const whisper = { type: 'whisper', to: 'Guest-0001', text: 'hi' };
    expect(ok(chat)).toEqual(chat);
    expect(ok(whisper)).toEqual(whisper);
  });

  it.each([
    ['empty chat', { type: 'chat', channel: 'local', text: '' }],
    ['chat too long', { type: 'chat', channel: 'local', text: 'x'.repeat(MAX_CHAT_LENGTH + 1) }],
    ['client-sent whisper channel', { type: 'chat', channel: 'whisper', text: 'hi' }],
    ['chat with a sender', { type: 'chat', channel: 'local', text: 'hi', from: 'Admin' }],
    ['whisper without target', { type: 'whisper', text: 'hi' }],
    ['whisper name too long', { type: 'whisper', to: 'x'.repeat(MAX_NAME_LENGTH + 1), text: 'hi' }],
    ['chat text not a string', { type: 'chat', channel: 'local', text: 5 }],
  ])('rejects %s', (_name, msg) => {
    expect(ok(msg)).toBeNull();
  });

  it('rejects text that is not JSON and payloads that are not text', () => {
    expect(parseClientMessage('{nope')).toBeNull();
    expect(parseClientMessage('')).toBeNull();
    expect(parseClientMessage(Buffer.from('{"type":"hold","dir":null}'))).toBeNull();
    expect(parseClientMessage(undefined)).toBeNull();
  });
});

describe('server messages', () => {
  const state = {
    type: 'state',
    tick: 7,
    x: 1,
    y: 2,
    facing: 'left',
    moved: true,
    path: [{ x: 0, y: 2 }],
    dest: { x: 0, y: 2 },
  };

  it('accepts welcome and state', () => {
    const welcome = {
      type: 'welcome',
      playerId: 'p1',
      tickRate: 5,
      holdDelayMs: 250,
      name: 'Guest-1234',
      hair: 0xd9a441,
      clothing: 0x4f9fe8,
      x: 1,
      y: 1,
      facing: 'down',
    };
    expect(parseServerMessage(JSON.stringify(welcome))).toEqual(welcome);
    expect(parseServerMessage(JSON.stringify(state))).toEqual(state);
  });

  it('rejects a state with a bad path or tick', () => {
    expect(parseServerMessage(JSON.stringify({ ...state, path: [{ x: 1 }] }))).toBeNull();
    expect(parseServerMessage(JSON.stringify({ ...state, tick: -1 }))).toBeNull();
    expect(
      parseServerMessage(JSON.stringify({ ...state, path: Array(300).fill(state.dest) })),
    ).toBeNull();
  });
});

describe('delta message', () => {
  const delta = {
    type: 'delta',
    tick: 9,
    spawn: [
      { id: 2, name: 'Guest-0002', hair: 0x7e542b, clothing: 0x4f9fe8, x: 3, y: 4, facing: 'up' },
    ],
    move: [{ id: 3, x: 5, y: 6, facing: 'left' }],
    despawn: [4],
  };
  const parse = (m: unknown): unknown => parseServerMessage(JSON.stringify(m));

  it('accepts spawn, move and despawn lists', () => {
    expect(parse(delta)).toEqual(delta);
    expect(parse({ ...delta, spawn: [], move: [], despawn: [] })).not.toBeNull();
  });

  it.each([
    ['too many spawns', { spawn: Array(MAX_VISIBLE_PLAYERS + 1).fill(delta.spawn[0]) }],
    ['too many moves', { move: Array(MAX_VISIBLE_PLAYERS + 1).fill(delta.move[0]) }],
    ['too many despawns', { despawn: Array(MAX_VISIBLE_PLAYERS + 1).fill(4) }],
    ['long name', { spawn: [{ ...delta.spawn[0], name: 'x'.repeat(MAX_NAME_LENGTH + 1) }] }],
    ['empty name', { spawn: [{ ...delta.spawn[0], name: '' }] }],
    ['clothing out of range', { spawn: [{ ...delta.spawn[0], clothing: 0x1000000 }] }],
    ['hair out of range', { spawn: [{ ...delta.spawn[0], hair: 0x1000000 }] }],
    ['extra field', { move: [{ ...delta.move[0], hp: 5 }] }],
    ['negative id', { despawn: [-1] }],
    ['missing list', { despawn: undefined }],
  ])('rejects %s', (_name, patch) => {
    expect(parse({ ...delta, ...patch })).toBeNull();
  });
});
