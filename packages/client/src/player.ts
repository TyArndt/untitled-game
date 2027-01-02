import { DIRECTIONS, type Direction } from '@game/shared';
import { Container, Sprite, Text, type Texture } from 'pixi.js';
import type { World } from './assets.js';
import { DEFAULT_CLOTHING_COLOR } from './config.js';
import { hairTint } from './hair.js';

/** Walk cycle columns: stand, left foot, stand, right foot. Idle is column 1. */
const WALK_CYCLE = [1, 0, 1, 2];
const IDLE = 1;

/** Body and hair layers in the order the layout file gives, one sprite each. */
export class PlayerSprite extends Container {
  private readonly sheets: Record<'body' | 'clothing' | 'hair', Texture[][]>;
  private readonly sprites = { body: new Sprite(), clothing: new Sprite(), hair: new Sprite() };
  private pose = '';
  private nameTag: Text | null = null;

  constructor(
    private readonly world: World,
    hairColor: number,
    clothingColor: number = DEFAULT_CLOTHING_COLOR,
  ) {
    super({ label: 'player' });
    this.sheets = { body: world.body, clothing: world.clothing, hair: world.hair };
    this.setHair(hairColor);
    this.setClothing(clothingColor);
    this.setPose('down', IDLE);
  }

  setHair(color: number): void {
    this.sprites.hair.tint = hairTint(color); // tint the hair sprite only, never the container
  }

  /** Same grey art and tint rule as hair, so the same function gives the exact colour. */
  setClothing(color: number): void {
    this.sprites.clothing.tint = hairTint(color);
  }

  /** Name above the head. Drawn at 4x so it stays sharp when the camera zooms in. */
  setName(name: string): void {
    if (!this.nameTag) {
      this.nameTag = new Text({
        text: name,
        resolution: 4,
        style: {
          fontFamily: 'sans-serif',
          fontSize: 8,
          fill: 0xfffaf0,
          stroke: { color: 0x3b2f3f, width: 2 },
        },
      });
      this.nameTag.anchor.set(0.5, 1);
      this.nameTag.position.set(16, 2); // centred over the 32 px sprite, on the top of the head
    }
    this.nameTag.text = name;
    this.addChild(this.nameTag);
  }

  /** `col` is the walk frame column. Same (row, col) in every layer. */
  setPose(dir: Direction, col: number): void {
    const key = `\\`;
    if (key === this.pose) return;
    this.pose = key;
    const row = DIRECTIONS.indexOf(dir);
    this.removeChildren();
    for (const layer of this.world.layout.directions[dir].order) {
      if (layer === 'weapon') continue; // weapon layer is not equipped
      const sprite = this.sprites[layer];
      sprite.texture = this.sheets[layer][row]?.[col] ?? sprite.texture;
      this.addChild(sprite);
    }
    if (this.nameTag) this.addChild(this.nameTag); // removeChildren above dropped it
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
