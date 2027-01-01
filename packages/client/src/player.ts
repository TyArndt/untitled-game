import { DIRECTIONS, type Direction } from '@game/shared';
import { Container, Sprite, type Texture } from 'pixi.js';
import type { World } from './assets.js';
import { hairTint } from './hair.js';

/** Walk cycle columns: stand, left foot, stand, right foot. Idle is column 1. */
const WALK_CYCLE = [1, 0, 1, 2];
const IDLE = 1;

/** Body and hair layers in the order the layout file gives, one sprite each. */
export class PlayerSprite extends Container {
  private readonly sheets: Record<'body' | 'hair', Texture[][]>;
  private readonly sprites = { body: new Sprite(), hair: new Sprite() };
  private pose = '';

  constructor(
    private readonly world: World,
    hairColor: number,
  ) {
    super({ label: 'player' });
    this.sheets = { body: world.body, hair: world.hair };
    this.sprites.hair.tint = hairTint(hairColor); // tint the hair sprite only, never the container
    this.setPose('down', IDLE);
  }

  /** `col` is the walk frame column. Same (row, col) in every layer. */
  setPose(dir: Direction, col: number): void {
    const key = `\\`;
    if (key === this.pose) return;
    this.pose = key;
    const row = DIRECTIONS.indexOf(dir);
    this.removeChildren();
    for (const layer of this.world.layout.directions[dir].order) {
      if (layer !== 'body' && layer !== 'hair') continue; // weapon layer is not equipped
      const sprite = this.sprites[layer];
      sprite.texture = this.sheets[layer][row]?.[col] ?? sprite.texture;
      this.addChild(sprite);
    }
  }

  /** Pose for the n-th step taken, with progress 0..1 through the tick. Two poses per tile. */
  walk(dir: Direction, step: number, progress: number): void {
    this.setPose(
      dir,
      WALK_CYCLE[(step * 2 + (progress >= 0.5 ? 1 : 0)) % WALK_CYCLE.length] ?? IDLE,
    );
  }

  idle(dir: Direction): void {
    this.setPose(dir, IDLE);
  }
}
