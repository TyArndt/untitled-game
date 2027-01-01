import type { CollisionGrid } from './collision.js';
import { DIRECTIONS, directionDelta, type Point } from './tile.js';

export interface PathOptions {
  /** Stop after expanding this many tiles, so a far or unreachable goal stays cheap. */
  maxNodes?: number;
}

interface Node {
  x: number;
  y: number;
  g: number;
  f: number;
  parent: Node | null;
}

/**
 * A* on a 4-connected grid. Returns the steps from `start` (excluded) to `goal` (included),
 * an empty array when start equals goal, or null when there is no path.
 * Ties break by insertion order, so the result is the same on every run.
 */
export function findPath(
  grid: CollisionGrid,
  start: Point,
  goal: Point,
  { maxNodes = 4096 }: PathOptions = {},
): Point[] | null {
  if (grid.isBlocked(goal.x, goal.y) || !grid.inBounds(start.x, start.y)) return null;
  if (start.x === goal.x && start.y === goal.y) return [];

  const h = (x: number, y: number): number => Math.abs(x - goal.x) + Math.abs(y - goal.y);
  const key = (x: number, y: number): number => y * grid.width + x;
  const best = new Map<number, number>();
  const closed = new Set<number>();
  const open: Array<{ node: Node; seq: number }> = [];
  let seq = 0;

  const less = (a: { node: Node; seq: number }, b: { node: Node; seq: number }): boolean =>
    a.node.f < b.node.f || (a.node.f === b.node.f && a.seq < b.seq);
  const push = (node: Node): void => {
    open.push({ node, seq: seq++ });
    let i = open.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(open[i]!, open[p]!)) break;
      [open[i], open[p]] = [open[p]!, open[i]!];
      i = p;
    }
  };
  const pop = (): Node => {
    const top = open[0]!;
    const last = open.pop()!;
    if (open.length > 0) {
      open[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < open.length && less(open[l]!, open[m]!)) m = l;
        if (r < open.length && less(open[r]!, open[m]!)) m = r;
        if (m === i) break;
        [open[i], open[m]] = [open[m]!, open[i]!];
        i = m;
      }
    }
    return top.node;
  };

  push({ x: start.x, y: start.y, g: 0, f: h(start.x, start.y), parent: null });
  best.set(key(start.x, start.y), 0);
  let expanded = 0;

  while (open.length > 0) {
    const cur = pop();
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue;
    if (cur.x === goal.x && cur.y === goal.y) {
      const path: Point[] = [];
      for (let n: Node | null = cur; n && n.parent; n = n.parent) path.push({ x: n.x, y: n.y });
      return path.reverse();
    }
    closed.add(ck);
    if (++expanded > maxNodes) return null;

    for (const dir of DIRECTIONS) {
      const d = directionDelta(dir);
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (grid.isBlocked(nx, ny)) continue;
      const nk = key(nx, ny);
      const g = cur.g + 1;
      if (closed.has(nk) || g >= (best.get(nk) ?? Infinity)) continue;
      best.set(nk, g);
      push({ x: nx, y: ny, g, f: g + h(nx, ny), parent: cur });
    }
  }
  return null;
}
