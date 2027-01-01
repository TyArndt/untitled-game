import { describe, expect, it } from 'vitest';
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
