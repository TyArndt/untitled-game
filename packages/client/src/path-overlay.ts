import type { Point } from '@game/shared';
import { Graphics } from 'pixi.js';

// Neutral colours: a dark outline under a light line reads on grass, sand and dirt road.
const LINE = 0xffffff;
const OUTLINE = 0x1b2330;

/** Path line and destination marker. Redrawn every frame from the points it is given. */
export class PathOverlay extends Graphics {
  constructor() {
    super({ label: 'path-overlay' });
  }

  update(points: readonly Point[], dest: Point | null, tileSize: number): void {
    this.clear();
    if (!dest) return;

    if (points.length > 1) {
      for (const [width, color] of [
        [7, OUTLINE],
        [3, LINE],
      ] as const) {
        this.moveTo(points[0]!.x, points[0]!.y);
        for (const p of points.slice(1)) this.lineTo(p.x, p.y);
        this.stroke({ width, color, alpha: 0.9, join: 'round', cap: 'round' });
      }
    }

    const x = dest.x * tileSize + 3;
    const y = dest.y * tileSize + 3;
    const size = tileSize - 6;
    this.rect(x, y, size, size).stroke({ width: 5, color: OUTLINE, alpha: 0.9 });
    this.rect(x, y, size, size).stroke({ width: 2, color: LINE, alpha: 0.95 });
  }
}
