import type { PlayerMove, PlayerSpawn } from '@game/shared';
import type { Container } from 'pixi.js';
import type { World } from './assets.js';
import { PlayerSprite } from './player.js';
import { Slide } from './slide.js';

interface Remote {
  sprite: PlayerSprite;
  slide: Slide;
}

/** The other players the server has told us about. Drawn with the same sliding as the local one. */
export class Remotes {
  private readonly all = new Map<number, Remote>();

  constructor(
    private readonly world: World,
    private readonly layer: Container,
  ) {}

  get size(): number {
    return this.all.size;
  }

  spawn(s: PlayerSpawn): void {
    this.despawn(s.id);
    const sprite = new PlayerSprite(this.world, s.hair, s.clothing);
    sprite.setName(s.name);
    this.layer.addChild(sprite);
    this.all.set(s.id, { sprite, slide: new Slide({ x: s.x, y: s.y }, s.facing) });
  }

  /** An unknown id is ignored: the spawn may have been capped away. */
  move(m: PlayerMove): void {
    const r = this.all.get(m.id);
    if (!r) return;
    const moved = m.x !== r.slide.pos.x || m.y !== r.slide.pos.y;
    r.slide.apply({ x: m.x, y: m.y }, m.facing, moved);
  }

  despawn(id: number): void {
    const r = this.all.get(id);
    if (!r) return;
    r.sprite.destroy({ children: true });
    this.all.delete(id);
  }

  clear(): void {
    for (const id of [...this.all.keys()]) this.despawn(id);
  }

  update(dtMs: number, tickMs: number, tileSize: number): void {
    for (const { sprite, slide } of this.all.values()) {
      const at = slide.advance(dtMs, tickMs, tileSize);
      sprite.position.set(at.x, at.y);
      sprite.zIndex = at.y;
      if (slide.moving) sprite.walk(slide.facing, slide.steps, at.progress);
      else sprite.idle(slide.facing);
    }
  }
}
