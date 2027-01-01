import { describe, expect, it } from 'vitest';
import { CollisionGrid } from './collision.js';
import { tickMovement, type MovementState } from './movement.js';

const start: MovementState = { x: 1, y: 1, facing: 'down', path: [] };

function grid(): CollisionGrid {
  const g = new CollisionGrid(4, 4);
  g.setBlocked(2, 1);
  return g;
}

describe('tickMovement', () => {
  it('moves one tile in the held direction', () => {
    const r = tickMovement(start, { held: 'down' }, grid());
    expect(r.moved).toBe(true);
    expect(r.state).toMatchObject({ x: 1, y: 2, facing: 'down' });
  });

  it('turns but stays put when blocked', () => {
    const r = tickMovement(start, { held: 'right' }, grid());
    expect(r.moved).toBe(false);
    expect(r.state).toMatchObject({ x: 1, y: 1, facing: 'right' });
  });

  it('does not leave the map', () => {
    const r = tickMovement({ ...start, x: 0 }, { held: 'left' }, grid());
    expect(r.moved).toBe(false);
  });

  it('follows a path one step per tick', () => {
    const path = [
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ];
    let r = tickMovement(start, { held: null, newPath: path }, grid());
    expect(r.state).toMatchObject({ x: 1, y: 2, facing: 'down' });
    expect(r.state.path).toEqual([{ x: 2, y: 2 }]);
    r = tickMovement(r.state, { held: null }, grid());
    expect(r.state).toMatchObject({ x: 2, y: 2, facing: 'right', path: [] });
    r = tickMovement(r.state, { held: null }, grid());
    expect(r.moved).toBe(false);
  });

  it('cancels the path when a key is held', () => {
    const r = tickMovement({ ...start, path: [{ x: 1, y: 2 }] }, { held: 'up' }, grid());
    expect(r.state).toMatchObject({ x: 1, y: 0, path: [] });
  });

  it('drops a path whose step is blocked or not adjacent', () => {
    const blocked = tickMovement({ ...start, path: [{ x: 2, y: 1 }] }, { held: null }, grid());
    expect(blocked.moved).toBe(false);
    expect(blocked.state.path).toEqual([]);
    const far = tickMovement({ ...start, path: [{ x: 3, y: 3 }] }, { held: null }, grid());
    expect(far.moved).toBe(false);
    expect(far.state).toMatchObject({ x: 1, y: 1, path: [] });
  });
});
