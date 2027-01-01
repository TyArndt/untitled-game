import { Container, Sprite } from 'pixi.js';
import { tileAt, type World } from './assets.js';
import { OVERHEAD_LAYER } from './config.js';

/** Build the map as two containers: layers below characters, and the overhead layer above. */
export function buildTilemap(world: World): { below: Container; above: Container } {
  const { map } = world;
  const below = new Container();
  const above = new Container();
  for (const layer of map.tileLayers) {
    const container = new Container({ label: layer.name });
    layer.data.forEach((gid, i) => {
      const texture = tileAt(world, gid);
      if (!texture) return;
      const sprite = new Sprite(texture);
      sprite.position.set(
        (i % map.width) * map.tileWidth,
        Math.floor(i / map.width) * map.tileHeight,
      );
      container.addChild(sprite);
    });
    (layer.name === OVERHEAD_LAYER ? above : below).addChild(container);
  }
  return { below, above };
}
