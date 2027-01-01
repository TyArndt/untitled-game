import { describe, expect, it } from 'vitest';
import { InterestGrid } from './interest.js';

interface Thing {
  x: number;
  y: number;
  name: string;
}
const thing = (name: string, x: number, y: number): Thing => ({ name, x, y });
const names = (l: Thing[]): string[] => l.map((t) => t.name).sort();

describe('InterestGrid', () => {
  it('finds things in the same and the neighbouring chunks only', () => {
    const grid = new InterestGrid<Thing>(16);
    const me = thing('me', 20, 20); // chunk (1,1)
    const same = thing('same', 17, 17);
    const corner = thing('corner', 0, 0); // chunk (0,0)
    const far = thing('far', 48, 20); // chunk (3,1)
    [me, same, corner, far].forEach((t) => grid.add(t));
    expect(names(grid.near(me))).toEqual(['corner', 'me', 'same']);
    expect(names(grid.near(far))).toEqual(['far']);
  });

  it('notices a thing that walks into and out of range', () => {
    const grid = new InterestGrid<Thing>(16);
    const me = thing('me', 5, 5);
    const walker = thing('walker', 40, 5); // chunk (2,0), two away
    grid.add(me);
    grid.add(walker);
    expect(names(grid.near(me))).toEqual(['me']);
    walker.x = 31; // chunk (1,0): next to mine
    grid.update(walker);
    expect(names(grid.near(me))).toEqual(['me', 'walker']);
    walker.x = 32; // chunk (2,0) again
    grid.update(walker);
    expect(names(grid.near(me))).toEqual(['me']);
  });

  it('forgets removed things, and removing twice is harmless', () => {
    const grid = new InterestGrid<Thing>(16);
    const a = thing('a', 1, 1);
    const b = thing('b', 2, 2);
    grid.add(a);
    grid.add(b);
    grid.remove(b);
    grid.remove(b);
    expect(names(grid.near(a))).toEqual(['a']);
  });

  it('honours a different chunk size', () => {
    const grid = new InterestGrid<Thing>(4);
    const me = thing('me', 0, 0);
    const near = thing('near', 7, 7); // chunk (1,1)
    const far = thing('far', 8, 0); // chunk (2,0)
    [me, near, far].forEach((t) => grid.add(t));
    expect(names(grid.near(me))).toEqual(['me', 'near']);
  });
});
