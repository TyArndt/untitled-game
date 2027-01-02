import { CollisionGrid, type ClientMessage, type ServerMessage } from '@game/shared';
import { describe, expect, it } from 'vitest';
import { MAX_QUEUED_STEPS, World } from './world.js';

/** 7x7 map, walls on row 0 and the tile right of the spawn. Spawn is the center, (3,3). */
function setup() {
  const grid = new CollisionGrid(7, 7);
  for (let x = 0; x < 7; x++) grid.setBlocked(x, 0);
  grid.setBlocked(4, 3);
  const world = new World(grid, 5, 250);
  const sent: ServerMessage[] = [];
  const player = world.add('p1', { name: 'Guest-0001', hair: 0x7e542b, clothing: 0x4f9fe8 }, (m) =>
    sent.push(m),
  );
  const send = (m: ClientMessage): void => world.handle(player, m);
  const last = (): Extract<ServerMessage, { type: 'state' }> => {
    const m = sent.at(-1);
    if (m?.type !== 'state') throw new Error('no state sent');
    return m;
  };
  return { world, player, sent, send, last };
}

describe('World', () => {
  it('welcomes the player at the spawn with the tick rate', () => {
    const { sent } = setup();
    expect(sent).toEqual([
      {
        type: 'welcome',
        playerId: 'p1',
        tickRate: 5,
        holdDelayMs: 250,
        name: 'Guest-0001',
        hair: 0x7e542b,
        clothing: 0x4f9fe8,
        x: 3,
        y: 3,
        facing: 'down',
      },
    ]);
  });

  it('moves one tile per tick while a direction is held, and stops on release', () => {
    const { world, send, last, sent } = setup();
    send({ type: 'hold', dir: 'up' });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 2, facing: 'up', moved: true });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 1, moved: true });
    send({ type: 'hold', dir: null });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 1, moved: false }); // one last update: stopped
    const count = sent.length;
    world.tick();
    expect(sent.length).toBe(count); // idle: nothing sent
  });

  it('moves exactly one tile for a tap, however many ticks pass before anything else arrives', () => {
    const { world, send, last, sent } = setup();
    send({ type: 'step', dir: 'down' });
    for (let i = 0; i < 6; i++) world.tick(); // a late or lost release changes nothing: a tap sends no hold
    expect(last()).toMatchObject({ x: 3, y: 4, moved: false });
    expect(sent.filter((m) => m.type === 'state' && m.moved)).toHaveLength(1);
  });

  it('keeps one step per press when taps come faster than ticks, up to the queue cap', () => {
    const { world, send, sent } = setup();
    for (let i = 0; i < 5; i++) send({ type: 'step', dir: 'down' }); // mashing: only 3 are kept
    for (let i = 0; i < 6; i++) world.tick();
    expect(sent.filter((m) => m.type === 'state' && m.moved)).toHaveLength(MAX_QUEUED_STEPS);
    expect(world.size).toBe(1);
  });

  it('walks on from a press once the client reports a hold, and stops when it is released late', () => {
    const { world, send, last } = setup();
    send({ type: 'step', dir: 'down' });
    world.tick(); // the press: one tile
    send({ type: 'hold', dir: 'down' }); // the key was still down after the hold delay
    world.tick();
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 6 });
    send({ type: 'hold', dir: null }); // release arrives after the tick boundary
    world.tick();
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 6, moved: false });
  });

  it('never moves twice in one tick when a press and a hold arrive together', () => {
    const { world, send, last } = setup();
    send({ type: 'step', dir: 'down' });
    send({ type: 'hold', dir: 'down' });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 4 });
  });

  it('turns to face a press into a wall without moving, and a press beats a click', () => {
    const { world, send, last } = setup();
    send({ type: 'step', dir: 'right' }); // wall at (4,3)
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 3, facing: 'right', moved: false });
    send({ type: 'moveTo', x: 1, y: 3 });
    send({ type: 'step', dir: 'down' });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 4, path: [], dest: null });
  });

  it('refuses a step into a blocked tile and into the edge', () => {
    const { world, send, last } = setup();
    send({ type: 'hold', dir: 'right' });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 3, facing: 'right', moved: false });
    send({ type: 'hold', dir: 'left' });
    for (let i = 0; i < 6; i++) world.tick();
    expect(last()).toMatchObject({ x: 0, y: 3 });
  });

  it('plans the route itself and reports the confirmed path and destination', () => {
    const { world, send, last } = setup();
    send({ type: 'moveTo', x: 5, y: 3 });
    world.tick(); // goes around the wall at (4,3)
    expect(last()).toMatchObject({ moved: true, dest: { x: 5, y: 3 } });
    expect(last().path.at(-1)).toEqual({ x: 5, y: 3 });
    for (let i = 0; i < 10; i++) world.tick();
    expect(last()).toMatchObject({ x: 5, y: 3, path: [], dest: null });
  });

  it('ignores a click on a blocked tile, off the map, or while a key is held', () => {
    const { world, send, last, sent } = setup();
    send({ type: 'moveTo', x: 4, y: 3 });
    send({ type: 'moveTo', x: 99, y: 99 });
    world.tick();
    expect(sent.length).toBe(1); // welcome only: nothing changed
    send({ type: 'hold', dir: 'down' });
    send({ type: 'moveTo', x: 1, y: 3 });
    world.tick();
    expect(last()).toMatchObject({ x: 3, y: 4, path: [], dest: null });
  });

  it('stops updating a player that left', () => {
    const { world } = setup();
    const other: ServerMessage[] = [];
    world.add('p2', { name: 'Guest-0002', hair: 0, clothing: 0x4f9fe8 }, (m) => other.push(m));
    world.remove('p2');
    world.tick();
    expect(world.size).toBe(1);
    expect(other).toHaveLength(1); // its welcome only
  });
});

type Delta = Extract<ServerMessage, { type: 'delta' }>;

/** 40x5 strip of open floor, 4-tile chunks. Spawn is the middle, (20,2). */
function strip() {
  const world = new World(new CollisionGrid(40, 5), 5, 250, { chunkSize: 4, maxVisible: 100 });
  const join = (id: string) => {
    const got: ServerMessage[] = [];
    const player = world.add(
      id,
      { name: id.toUpperCase(), hair: 0xabcdef, clothing: 0x4f9fe8 },
      (m) => got.push(m),
    );
    const deltas = (): Delta[] => got.filter((m): m is Delta => m.type === 'delta');
    return {
      player,
      got,
      deltas,
      last: () => deltas().at(-1),
      walk: (dir: 'left' | 'right' | null) => world.handle(player, { type: 'hold', dir }),
    };
  };
  return { world, join };
}

describe('World interest management', () => {
  it('spawns each player for the other on the next tick, with name and hair', () => {
    const { world, join } = strip();
    const a = join('a');
    const b = join('b');
    expect(a.deltas()).toHaveLength(0); // nothing is said before a tick
    world.tick();
    expect(a.last()).toMatchObject({
      spawn: [
        {
          id: b.player.eid,
          name: 'B',
          hair: 0xabcdef,
          clothing: 0x4f9fe8,
          x: 20,
          y: 2,
          facing: 'down',
        },
      ],
      move: [],
      despawn: [],
    });
    expect(b.last()?.spawn.map((s) => s.id)).toEqual([a.player.eid]);
  });

  it('never tells a player about itself, and lets players share a tile', () => {
    const { world, join } = strip();
    const a = join('a');
    const b = join('b');
    world.tick();
    expect(a.last()?.spawn.some((s) => s.id === a.player.eid)).toBe(false);
    expect([a.player.x, a.player.y]).toEqual([b.player.x, b.player.y]);
  });

  it('sends a move to those who see the mover, and nothing while everyone is idle', () => {
    const { world, join } = strip();
    const a = join('a');
    const b = join('b');
    world.tick();
    b.walk('right');
    world.tick();
    expect(a.last()).toMatchObject({
      spawn: [],
      move: [{ id: b.player.eid, x: 21, y: 2, facing: 'right' }],
      despawn: [],
    });
    expect(b.last()?.move).toEqual([]); // the mover gets its own news in state, not here
    b.walk(null);
    world.tick(); // b is idle again
    const count = a.got.length;
    world.tick();
    world.tick();
    expect(a.got.length).toBe(count);
  });

  it('sends one batched delta per tick, however many players move', () => {
    const { world, join } = strip();
    const a = join('a');
    const others = ['b', 'c', 'd'].map(join);
    world.tick();
    others.forEach((o) => o.walk('left'));
    const before = a.deltas().length;
    world.tick();
    expect(a.deltas()).toHaveLength(before + 1);
    expect(a.last()?.move).toHaveLength(3);
  });

  it('spawns a player that walks into range, and despawns one that walks out', () => {
    const { world, join } = strip();
    const a = join('a'); // chunk x=5 (tile 20)
    const b = join('b');
    b.walk('right');
    for (let i = 0; i < 4; i++) world.tick(); // b at 24: chunk 6, still a neighbour
    expect(a.last()?.despawn).toEqual([]);
    for (let i = 0; i < 4; i++) world.tick(); // b at 28: chunk 7, two away
    expect(a.last()).toMatchObject({ despawn: [b.player.eid] });
    expect(b.last()).toMatchObject({ despawn: [a.player.eid] });
    const quiet = a.deltas().length;
    world.tick(); // b keeps walking out of sight: a hears nothing more
    world.tick();
    expect(a.deltas()).toHaveLength(quiet);
    b.walk('left');
    for (let i = 0; i < 3; i++) world.tick(); // b back at 27: chunk 6
    expect(a.last()).toMatchObject({ spawn: [{ id: b.player.eid, x: 27 }] });
  });

  it('despawns both when two players walk apart', () => {
    const { world, join } = strip();
    const a = join('a');
    const b = join('b');
    a.walk('left');
    b.walk('right');
    for (let i = 0; i < 6; i++) world.tick(); // a at 14 (chunk 3), b at 26 (chunk 6): apart
    expect(a.player.x).toBe(14);
    expect(a.last()?.despawn).toEqual([b.player.eid]);
  });

  it('despawns a player that disconnects', () => {
    const { world, join } = strip();
    const a = join('a');
    const b = join('b');
    world.tick();
    world.remove('b');
    world.tick();
    expect(a.last()).toMatchObject({ spawn: [], move: [], despawn: [b.player.eid] });
    world.tick();
    expect(a.deltas()).toHaveLength(2); // spawn, despawn: then quiet
  });

  it('does not let a far player see or be seen', () => {
    const { world, join } = strip();
    const a = join('a');
    const b = join('b');
    b.walk('right');
    for (let i = 0; i < 8; i++) world.tick();
    b.walk(null);
    const c = join('c'); // spawns at 20 next to a
    world.tick();
    expect(c.last()?.spawn.map((s) => s.id)).toEqual([a.player.eid]); // not b, 8 tiles away
    expect(
      b
        .deltas()
        .flatMap((d) => d.spawn)
        .some((s) => s.id === c.player.eid),
    ).toBe(false);
  });

  it('tells a client about at most the nearest maxVisible players', () => {
    const world = new World(new CollisionGrid(40, 5), 5, 250, { chunkSize: 16, maxVisible: 2 });
    const all = ['a', 'b', 'c', 'd'].map((id) => {
      const got: ServerMessage[] = [];
      return {
        got,
        player: world.add(id, { name: id, hair: 0, clothing: 0x4f9fe8 }, (m) => got.push(m)),
      };
    });
    world.tick();
    for (const { got } of all) {
      const d = got.find((m): m is Delta => m.type === 'delta');
      expect(d?.spawn).toHaveLength(2);
    }
  });
});
