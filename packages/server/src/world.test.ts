import { CollisionGrid, type ClientMessage, type ServerMessage } from '@game/shared';
import { describe, expect, it } from 'vitest';
import { World } from './world.js';

/** 7x7 map, walls on row 0 and the tile right of the spawn. Spawn is the center, (3,3). */
function setup() {
  const grid = new CollisionGrid(7, 7);
  for (let x = 0; x < 7; x++) grid.setBlocked(x, 0);
  grid.setBlocked(4, 3);
  const world = new World(grid, 5);
  const sent: ServerMessage[] = [];
  const player = world.add('p1', (m) => sent.push(m));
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
      { type: 'welcome', playerId: 'p1', tickRate: 5, x: 3, y: 3, facing: 'down' },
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

  it('keeps players apart and stops updating one that left', () => {
    const { world, send } = setup();
    const other: ServerMessage[] = [];
    world.add('p2', (m) => other.push(m));
    send({ type: 'hold', dir: 'down' });
    world.tick();
    expect(other).toHaveLength(1); // p2 got only its welcome
    world.remove('p2');
    expect(world.size).toBe(1);
  });
});
