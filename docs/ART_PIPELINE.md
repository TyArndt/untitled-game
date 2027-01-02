# Art pipeline: using the placeholder art in the PixiJS client

All art lives in `assets/placeholder/`. It is drawn in code (Python + Pillow), with no outside art. This guide says how the client should load and draw it. Related design rules: `docs/GDD.md` sections 4 (characters), 6 (combat monsters), 12 (art).

Every frame is **32x32**. No anti-aliasing anywhere, so use **nearest-neighbour scaling** (`texture.source.scaleMode = 'nearest'`) and keep sprite positions on whole pixels.

Pixi snippets below target PixiJS v8 (`Texture`, `Rectangle`, `Sprite`, `Assets`). Adjust names for v7.

## 1. File inventory

Paths are relative to `assets/placeholder/`. "Game" means the client is meant to load it. "Game (not loaded yet)" means no client code reads it today (see 1.1). "Tool" means it is for humans or for the build scripts only.

| File | Use | Size (px) | Grid | What it is |
|---|---|---|---|---|
| `tileset.png` | Game | 272x510 | 8 cols x 15 rows, cell 34x34 | 118 tiles (ids 0-117), each with 1px extruded border |
| `tileset.tsj` | Game | n/a | n/a | Tiled tileset: margin 1, spacing 2, tile names in `type` |
| `sample_map.tmj` | Game (sample) | 20x15 tiles = 640x480 px | n/a | Tiled map with the 4 layers. Uses `tileset.tsj` |
| `sprites.png` | Game (not loaded yet) | 192x128 | 6 cols x 4 rows, 32x32 | Player (cols 0-2, body+hair baked, grey hair) and monsters (cols 3-5) |
| `player_body.png` | Game | 96x128 | 3 cols x 4 rows, 32x32 | Body layer: skin, tunic, pants, boots |
| `player_clothing.png` | Game | 96x128 | 3 cols x 4 rows, 32x32 | Clothing only (torso and sleeves), grey (`#c8c8c8` and `#9a9a9a`). Tint in engine like hair. Sits exactly on the body's tunic |
| `player_hair.png` | Game | 96x128 | 3 cols x 4 rows, 32x32 | Hair only, grey (`#c8c8c8` and `#9a9a9a`). Tint in engine |
| `player_hair_short.png` | Game (not loaded yet) | 96x128 | 3 cols x 4 rows, 32x32 | Hair style 1 (short, spiky fringe). Same grid, grey and tint rule as `player_hair.png` |
| `player_hair_ponytail.png` | Game (not loaded yet) | 96x128 | 3 cols x 4 rows, 32x32 | Hair style 2 (ponytail, swings with the step). Same grid and tint rule |
| `npc_shopkeeper.png`, `npc_quest_giver.png`, `npc_trainer.png`, `npc_villager.png` | Game | 96x128 | 3 cols x 4 rows, 32x32 | NPC sheets, body and hair in one (see 3.6). Loaded for each sprite id in the map's `npcs` layer |
| `npc_preview.png` | Tool | 1152x384 | 3x, 12 cols x 4 rows | Human preview of the four NPCs |
| `hair_preview.png` | Tool | 1152x288 | 3x, 12 cols x 3 rows | Human preview: body + hair, one row per style (0 base, 1 short, 2 ponytail), 4 directions x 3 walk frames |
| `weapon_dagger.png` | Game (not loaded yet) | 96x128 | 3 x 4, 32x32 | Weapon layer, already placed in the hand |
| `weapon_sword.png` | Game (not loaded yet) | 96x128 | 3 x 4, 32x32 | Same |
| `weapon_stick.png` | Game (not loaded yet) | 96x128 | 3 x 4, 32x32 | Same |
| `weapon_staff.png` | Game (not loaded yet) | 96x128 | 3 x 4, 32x32 | Same |
| `weapons_layout.json` | Game | n/a | n/a | Frame grid, row order, draw order per direction, hand anchors, weapon file names |
| `spells.png` | Game (not loaded yet) | 128x128 | 4 cols x 4 rows, 32x32 | Spell effects. Frames 3 and 7 are empty |
| `tileset_preview.png` | Tool | 816x1530 | 3x of tileset | Human preview, magenta background |
| `sprites_preview.png` | Tool | 768x512 | 4x of sprites | Human preview |
| `spells_preview.png` | Tool | 512x512 | 4x of spells | Human preview |
| `weapons_preview.png` | Tool | 1152x384 | 3x, 12 cols x 4 rows of 96px cells | Body + hair + weapon, 4 weapons side by side |
| `make_placeholder.py` | Tool | n/a | n/a | Builds tileset, map, sprites, body, hair |
| `make_spells.py` | Tool | n/a | n/a | Builds `spells.png` |
| `make_weapons.py` | Tool | n/a | n/a | Builds weapon sheets and `weapons_layout.json` |
| `README.md` | Tool | n/a | n/a | Short notes for the art folder |

### 1.1 What the client loads today

`packages/client/src/assets.ts` (`loadWorld()`) is the only art loader. Files are served from the repo's `assets/` folder (`publicDir` in `packages/client/vite.config.ts`), so `ASSET_BASE` is `/placeholder/` and the map is `MAP_FILE` = `sample_map.tmj` (both in `packages/client/src/config.ts`).

1. Fetch `sample_map.tmj`, then the tileset named in it (`tileset.tsj`), then `tileset.png`, `player_body.png`, `player_clothing.png`, `player_hair.png`, `weapons_layout.json` and one `npc_<sprite>.png` for each distinct sprite id in `map.npcs`, all relative to the map URL.
2. Every texture gets `scaleMode = 'nearest'`.
3. Tile textures: one per id up to `tilecount`, cut with `tileSourceRect()` from `@game/shared` (same formula as 2.1).
4. `player_body.png`, `player_clothing.png`, `player_hair.png` and every NPC sheet are cut into 3x4 frames of `map.tileWidth` (32). Rows follow `DIRECTIONS`.
5. `tilemap.ts` draws each tile layer as a container of sprites. The layer named `overhead` (`OVERHEAD_LAYER`) goes above characters, all others below.
6. `player.ts` (`PlayerSprite`) keeps one body, one clothing and one hair sprite, and stacks them in the per-direction `order` from `weapons_layout.json`. It skips `weapon` (nothing is equipped). Hair and clothing tint come from `hair.ts` `hairTint()`: the tint is `colour * 255 / 200` per channel, capped at 255, so the main grey shows the exact colour (rule in 3.4). The default colour is `DEFAULT_HAIR_COLOR` (`0xd9a441`); the server sends the player's hair colour. The clothing colour is not sent yet: every player uses `DEFAULT_CLOTHING_COLOR` (`0x4f9fe8`, see 3.4).
7. 
pcs.ts (ddNpcs()) draws each map.npcs entry as one still sprite (row down, column 1) at its tile, in the same y-sorted characters layer as the players. An entry whose sheet is missing is skipped. See 3.6.

Not loaded by any client code yet: `player_hair_short.png`, `player_hair_ponytail.png` (so the client always draws hair style 0), `sprites.png` (monsters), `weapon_*.png`, `spells.png`. Only `hair` colour is sent over the protocol, not a hair style.

`player_body.png` + `player_hair.png` drawn together look the same as the player block of `sprites.png` (cols 0-2). For anything with equipment, use the separate layers. Use `sprites.png` for the monsters.

## 2. Tileset and map

### 2.1 Tileset geometry

| Item | Value |
|---|---|
| Tile size | 32x32 |
| Extrusion | 1px per side (edge pixels repeated), so a cell is 34x34 |
| Tiled `margin` / `spacing` | 1 / 2 |
| Columns / rows / count | 8 / 15 / 118 |
| Image size | 272x510 (8x34, 15x34) |
| Tile `id` | `row * 8 + col` (0 to 117) |
| Map GID | `id + 1` (`firstgid` is 1). GID 0 means empty |
| Source rectangle of tile `id` | `x = 1 + (id % 8) * 34`, `y = 1 + floor(id / 8) * 34`, size 32x32 |

The extrusion stops colour bleeding between tiles when the map is scaled or moved on sub-pixel positions. Always cut the 32x32 inner rectangle with the formula above. Never cut 34x34.

Read `margin`, `spacing`, `columns`, `tilewidth` and `tilecount` from `tileset.tsj`, so a larger tileset needs no code change (GDD section 12).

Tile ids and names (the name is the `type` field of each entry in `tileset.tsj`):

| id | name | id | name | id | name | id | name |
|---|---|---|---|---|---|---|---|
| 0 | grass | 8 | water_b | 16 | tree_trunk | 24 | bed |
| 1 | grass_b | 9 | stone | 17 | tree_canopy | 25 | table |
| 2 | grass_flowers | 10 | cobble | 18 | bush | 26 | chair |
| 3 | dirt_path | 11 | wall | 19 | rock | 27 | chest |
| 4 | dirt_path_pebbles | 12 | roof | 20 | flower_pot | 28 | bookshelf |
| 5 | sand | 13 | floor_wood | 21 | door | 29 | lamp |
| 6 | sand_ripples | 14 | floor_tile | 22 | window | 30 | sign |
| 7 | water | 15 | rug | 23 | fence | 31 | barrel |

Transparency of ids 0-31 (checked on the PNG): ids 16-20 and 23-31 have transparent pixels. They are overlays, so put them on `decoration` or `overhead`, over a ground tile. Ids 0-15, 21 (door) and 22 (window) are fully opaque.

New tile groups (appended, ids never change). Transparent = overlay: put it on `decoration` or `overhead` over a ground tile. Opaque = base or building tile.

**Starter city, ids 32-60** (Task 1)

| ids | names | Layer |
|---|---|---|
| 32-34 | road_paved, road_paved_b, road_crosswalk | ground (opaque) |
| 35-38 | curb_n, curb_s, curb_w, curb_e (pavement on that side) | ground (opaque) |
| 39 | plaza_tile | ground (opaque) |
| 40-44 | shopfront_general, shopfront_smith, shopfront_potion, shopfront_inn, shop_door | decoration (opaque, like wall) |
| 45-46 | awning_red, awning_blue (hang over the tile below) | overhead or decoration (transparent) |
| 47-49 | stall_fruit, stall_fish, stall_cloth | decoration (transparent) |
| 50-51 | stall_canopy_red, stall_canopy_blue | overhead (transparent) |
| 52-53 | crate, sack | decoration (transparent) |
| 54-55 | signpost_left, signpost_right | decoration (transparent) |
| 56-58 | hanging_sword, hanging_potion, hanging_bed (shop signs on a bracket) | decoration (transparent) |
| 59-60 | street_lamp, well | decoration (transparent) |

**Wilderness, ids 61-90** (Task 2)

| ids | names | Layer |
|---|---|---|
| 61-62 | forest_floor, forest_floor_b | ground (opaque) |
| 63-64 | pine_tree (trunk + crown), pine_canopy (crown only, for overhead) | decoration / overhead (transparent) |
| 65-70 | dead_tree, stump, log, mushrooms, fern, tall_grass | decoration (transparent) |
| 71-73 | swamp_mud, swamp_water, swamp_water_b | ground (opaque) |
| 74-77 | lily_pads, reeds, cattails (transparent), bog_bubbles (opaque) | decoration / ground |
| 78 | mangrove_roots | decoration (transparent) |
| 79-84 | cliff_top, cliff_face, cliff_face_b, cliff_base, cliff_corner_l, cliff_corner_r | ground (opaque) |
| 85 | boulder | decoration (transparent) |
| 86-90 | pond_deep, pond_edge_n, pond_edge_s, pond_edge_w, pond_edge_e (sand bank on that side) | ground (opaque) |

Cliff faces, corners, deep water and swamp water need `collision` rectangles in the map, like any other blocking tile.

**House, ids 91-117** (Task 3, for Task 17)

| ids | names | Layer |
|---|---|---|
| 91-94 | house_wall_wood, house_wall_brick, house_wall_plaster, house_wall_log | decoration (opaque, like wall) |
| 95 | wall_trim (baseboard strip) | decoration (transparent) |
| 96-101 | floor_plank_dark, floor_carpet_blue, floor_carpet_green, floor_checker, floor_flagstone, floor_herringbone | ground (opaque) |
| 102-117 | wardrobe, dresser, stool, bench, fireplace, stove, counter, cabinet, plant_big, painting, wall_clock, curtains (opaque window), side_table_candle, bathtub, armchair, mirror | decoration (transparent, except curtains) |

The exact `type` of every tile is in `tileset.tsj`. Each tile in ids 32-117 draws its noise from its own `seeded(n)` (`random.Random(1000 + n)`), so adding tiles never changes older tiles. Ids 0-31 share the single `random.Random(11)` in `build_tiles()`.

### 2.2 Map layers (`sample_map.tmj`)

Orthogonal, `renderorder` `right-down`, 20x15 tiles of 32x32, not infinite, one tileset (`firstgid` 1, `source` `tileset.tsj`). Layers in file order:

| Order | Layer name | Tiled type | Content | Client use |
|---|---|---|---|---|
| 1 | `ground` | tilelayer | Opaque base tiles (GIDs 1-15 used) | Draw first. No collision by itself |
| 2 | `decoration` | tilelayer | Overlays and buildings (GIDs 12-31 used, 0 = empty) | Draw above ground, below characters |
| 3 | `objects` | objectgroup | 18 rectangles, `type` = `collision` | Not drawn. Feed the collision grid |
| 4 | `overhead` | tilelayer | Tree canopies (GID 18 = id 17) | Draw above characters and monsters |
| 5 | `npcs` | objectgroup | 4 objects, `type` = `npc`, property `sprite` | Not drawn as a layer. One standing NPC sprite each (see 3.6) |

Draw stack, bottom to top: `ground`, `decoration`, characters / monsters / spell effects, `overhead`.

Tile layer `data` is a flat row-major array of GIDs (`index = y * width + x`). Convert: `id = gid - 1`. Tiled stores flip flags in the top 3 bits of a GID. The sample map has none, but mask with `gid & 0x1FFFFFFF` before the lookup so flipped tiles work later.

Collision is NOT a tile property. It is rectangles in the `objects` layer: `x`, `y`, `width`, `height` in pixels, all multiples of 32 in the sample. Turn each into blocked tiles: for `tx` from `x/32` to `(x+width)/32 - 1` and `ty` from `y/32` to `(y+height)/32 - 1`, mark `(tx, ty)` blocked. The same grid is what `packages/shared` collision and A* should read (GDD section 13). Only rectangles with `type` `collision` count.

Example reading of the sample: the rectangle `x 416, y 96, w 160, h 128` blocks tiles x 13-17, y 3-6. Tree trunks are single 32x32 rectangles. The canopy sits one tile above on `overhead`, so the player walks behind it.

NPC objects (`npcs` layer): `name`, `x`, `y` (top-left in pixels, a multiple of 32, so tile = `x / 32`) and a string property `sprite`. `parseTiledMap()` returns them as `map.npcs` (`{ name, sprite, x, y }` in tiles). `sprite` must match `[a-z0-9_]+` because it becomes the file name `npc_<sprite>.png`. NPC objects are not collision: a player can walk through an NPC until the content pipeline adds blocking.

### 2.3 Loading sketch

```ts
import { Assets, Rectangle, Texture } from 'pixi.js';

interface Tsj { margin: number; spacing: number; columns: number; tilewidth: number; tileheight: number; tilecount: number; image: string; }

export async function loadTiles(base: string): Promise<Texture[]> {
  const tsj: Tsj = await (await fetch(`${base}/tileset.tsj`)).json();
  const sheet: Texture = await Assets.load(`${base}/${tsj.image}`);
  sheet.source.scaleMode = 'nearest';
  const tiles: Texture[] = [];            // index = tile id; GID = id + 1
  for (let id = 0; id < tsj.tilecount; id++) {
    const x = tsj.margin + (id % tsj.columns) * (tsj.tilewidth + tsj.spacing);
    const y = tsj.margin + Math.floor(id / tsj.columns) * (tsj.tileheight + tsj.spacing);
    tiles.push(new Texture({ source: sheet.source, frame: new Rectangle(x, y, tsj.tilewidth, tsj.tileheight) }));
  }
  return tiles;                           // gid 0 = empty, else tiles[(gid & 0x1fffffff) - 1]
}
```

For a tile at id 9 this gives `x = 1 + 1*34 = 35`, `y = 1 + 1*34 = 35`.

### 2.4 Adding new tiles

1. Append only. Never reorder or remove ids. Existing maps store GIDs, so a reorder changes every map.
2. In `make_placeholder.py`, write a `t_name()` function that returns a 32x32 RGBA image, and add `("name", t_name())` at the END of the last group function (today `house_tiles()`, which `build_tiles()` appends after `city_tiles()` and `wilderness_tiles()`), or add a new group function and append it with `tiles += ...` in `build_tiles()`. Use `seeded(n)` for any noise. Do not edit the ids 0-31 list in `build_tiles()`. Then run `python make_placeholder.py`. The script re-extrudes, grows the image by a row when needed (a new id that starts row 15 makes the image 272x544), and rewrites `tileset.png`, `tileset.tsj` (new `tilecount`, `imagewidth`, `imageheight`, `type` name) and the preview. Adding to the ids 0-31 list would shift the `random.Random(11)` sequence and change the noise of later tiles in that list, so do not.
3. Warning: `make_placeholder.py` also rewrites `sample_map.tmj` and `sprites.png`. Copy out any hand edits to the sample map first.
4. For real art: keep 32x32 tiles, `margin` 1, `spacing` 2, and repeat each edge pixel 1px outward (Tiled does not extrude for you; use an extruding packer). Update `tileset.tsj` by hand in Tiled. The client needs no change.
5. Blocking tiles need a `collision` rectangle in the `objects` layer of each map. A tile name in `type` does not block anything.

## 3. Character layers

### 3.1 Frame grid (`player_body.png`, `player_hair.png`, `weapon_*.png`)

All of these are 96x128: 3 columns x 4 rows of 32x32. All layers share one grid, so the same `(row, col)` in every layer is the same pose. Draw every layer at the same position.

| Direction | Row | Frame index (`row * 3 + col`) col 0 / 1 / 2 |
|---|---|---|
| down | 0 | 0 / 1 / 2 |
| left | 1 | 3 / 4 / 5 |
| right | 2 | 6 / 7 / 8 |
| up | 3 | 9 / 10 / 11 |

The row order is also `rows_order` in `weapons_layout.json`: `["down","left","right","up"]`.

Columns are walk frames: 0 = left foot forward, 1 = stand (idle), 2 = right foot forward. Walk cycle: 1, 0, 1, 2. Frame 0 and 2 are 1px lower (body bob) than frame 1. Idle = frame 1.

Pixel rectangle of a frame in a layer: `x = col * 32`, `y = row * 32`, size 32x32.

Note: the player block inside `sprites.png` uses 6 columns, so its index is `row * 6 + col` (down 0/1/2, left 6/7/8, right 12/13/14, up 18/19/20). Do not mix the two indexings.

### 3.2 Draw order and hand anchors (`weapons_layout.json`)

Draw order, bottom to top, is the same for all four directions today:

| Direction | `order` |
|---|---|
| down | body, clothing, hair, weapon |
| left | body, clothing, hair, weapon |
| right | body, clothing, hair, weapon |
| up | body, clothing, hair, weapon |

The weapon is in the near hand, so it is in front of the hair. Read the order from the JSON per direction, do not hard-code it, because it is allowed to change later.

`hand_anchor` is `[x, y]` in frame pixels (0-31, origin top-left of the frame) for walk frames 0 / 1 / 2. The weapon art is already placed on it. Use the anchor for effects or for a new item layer, not to position weapons.

| Direction | Frame 0 | Frame 1 | Frame 2 |
|---|---|---|---|
| down | [8, 25] | [8, 23] | [8, 23] |
| left | [12, 23] | [15, 22] | [18, 23] |
| right | [18, 23] | [15, 22] | [12, 23] |
| up | [23, 23] | [23, 23] | [23, 25] |

The hand is the player's right hand: screen-left when facing down, screen-right when facing up.

Weapon sizes (tallest frame, pixels): dagger 10, sword 16, stick 20, staff 28. The staff top touches row 0 of the frame, and the stick and staff bottoms reach row 31. Nothing is clipped.

| Weapon | File | Height (px) |
|---|---|---|
| dagger | `weapon_dagger.png` | 10 |
| sword | `weapon_sword.png` | 16 |
| stick | `weapon_stick.png` | 20 |
| staff | `weapon_staff.png` | 28 |

### 3.3 Compositing in PixiJS

Note: the sketch below is a teaching example. The real class is `PlayerSprite` in `packages/client/src/player.ts` (see 1.1); its constructor takes the loaded `World`, a hair colour and an optional clothing colour, not the sheets. The sketch leaves out the clothing layer; add it the same way as hair.

One `Container` per character, one `Sprite` per layer. Every sprite uses the same anchor and position; changing pose means changing each sprite's texture to the same `(row, col)`.

```ts
import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js';

const FRAME = 32;
const DIRS = ['down', 'left', 'right', 'up'] as const;        // row order, from weapons_layout.json
type Dir = (typeof DIRS)[number];
type Layer = 'body' | 'hair' | 'weapon';
const WALK_CYCLE = [1, 0, 1, 2];                              // columns; idle = 1

interface Layout {
  directions: Record<Dir, { order: Layer[]; hand_anchor: [number, number][] }>;
  files: Record<string, string>;                              // weapon name -> file
}

/** Cut a 96x128 sheet into textures[row][col]. */
function cutSheet(tex: Texture): Texture[][] {
  tex.source.scaleMode = 'nearest';
  return DIRS.map((_, row) =>
    [0, 1, 2].map(col => new Texture({
      source: tex.source,
      frame: new Rectangle(col * FRAME, row * FRAME, FRAME, FRAME),
    })));
}

export class PlayerSprite extends Container {
  private sprites = new Map<Layer, Sprite>();
  private sheets = new Map<Layer, Texture[][]>();
  private dir: Dir = 'down';

  constructor(private layout: Layout, body: Texture, hair: Texture, hairTint: number, weapon?: Texture) {
    super();
    this.sheets.set('body', cutSheet(body));
    this.sheets.set('hair', cutSheet(hair));
    if (weapon) this.sheets.set('weapon', cutSheet(weapon));
    for (const layer of this.sheets.keys()) this.sprites.set(layer, new Sprite());
    this.sprites.get('hair')!.tint = hairTint;               // e.g. 0xd9a441
    this.setPose('down', 1);
  }

  setPose(dir: Dir, col: number): void {
    this.dir = dir;
    const row = DIRS.indexOf(dir);
    this.removeChildren();
    for (const layer of this.layout.directions[dir].order) {  // bottom to top
      const sprite = this.sprites.get(layer);
      if (!sprite) continue;                                  // layer not equipped
      sprite.texture = this.sheets.get(layer)![row][col];
      this.addChild(sprite);
    }
  }
}

// Setup
const base = '/assets/placeholder';
const layout: Layout = await (await fetch(`${base}/weapons_layout.json`)).json();
const [body, hair, sword] = await Promise.all([
  Assets.load(`${base}/player_body.png`),
  Assets.load(`${base}/player_hair.png`),
  Assets.load(`${base}/${layout.files.sword}`),               // 'weapon_sword.png'
]);
const player = new PlayerSprite(layout, body, hair, 0xd9a441, sword);
```

Each tick, advance `WALK_CYCLE` (1, 0, 1, 2) while moving and call `setPose(dir, col)`. On stop, call `setPose(dir, 1)`. Place the container at `tileX * 32, tileY * 32` (a character occupies one tile, and the frame is exactly one tile). Characters sort by `y` among themselves and sit between `decoration` and `overhead`.

To unequip, build the player without the weapon texture (no `weapon` sheet, so no sprite).

Effects at the hand: position in the character container at `layout.directions[dir].hand_anchor[col]`.

### 3.4 Hair tint

`player_hair.png` has only two greys: `#c8c8c8` (main, 200,200,200) and `#9a9a9a` (shade, 154,154,154). Set `sprite.tint = 0xRRGGBB` on the hair sprite. Pixi multiplies the tint by the pixel colour, so:

- The main colour shows at about 78% of the tint (200/255). The shade is about 60% (154/255), so the hair keeps its shading for any tint.
- For an exact main colour `C`, use tint `C * 255 / 200` per channel, capped at 255. Otherwise accept a slightly darker result. Pick one rule and use it for all players.
- Tint the hair sprite only. Never tint the container, since that would tint body and weapon.

Hair styles: the style is the file. Load `player_hair.png` (0), `player_hair_short.png` (1) or `player_hair_ponytail.png` (2) as the hair sheet. All three share the grid, the frame order, the 1px walk bob and the two greys, so the tint rule is the same and nothing else changes. The ponytail reaches out to x 3-29, inside the frame. Walk cycle check (body and all hair sheets): frames 0 and 2 sit 1px lower than frame 1 in every direction, the hair top follows the head, and nothing leaves the 32x32 frame. `hair_preview.png` shows every style, direction and frame.
Clothing colour (GDD section 4 says players pick hair AND clothing colours): `player_clothing.png` is the tint layer. It uses the same two greys, so the client tints it with the same `hairTint()` rule (`PlayerSprite.setClothing()`). The body sheet still has its blue tunic under it, and the clothing layer covers it fully. The default is `DEFAULT_CLOTHING_COLOR` (`0x4f9fe8`). Limit: the tint caps at 255 per channel, so a colour channel above 200 (for example the 0xe8 in the default) shows as 200 on the main grey. The sheet is built from the body's tunic pixels (`clothing_layer()` in `make_placeholder.py`), so it follows the body pose and bob by construction.

### 3.5 Adding a weapon or other equipment layer

New weapon (in `make_weapons.py`):

1. Add art as a list of strings. Rows top to bottom, 6 characters wide, with the 2px shaft in columns 2-3 (`GRIP_COL = 2`). Characters come from `KEY` (`L`, `S`, `G`, `W`, `w`, `K`, `Y`, `B`, `b`, `F`, `.` = clear). Pair it with the index of the grip row, as in `DAGGER = (rows, 7)`. The grip row lands on the hand pixel.
2. Register it in `WEAPONS = {...}`.
3. Run `python make_weapons.py`. It writes `weapon_<name>.png`, updates the `files` map in `weapons_layout.json`, and rebuilds `weapons_preview.png`. The script raises `ValueError` if any pixel falls outside the 32x32 frame. The tallest art that fits is about 32 px.
4. The client reads `layout.files[name]`, so no client code change is needed beyond choosing the name.

New equipment layer (armor, clothes, hat):

1. Make a 96x128 PNG with the same 3x4 grid of 32x32 frames, same row order, transparent background, no anti-aliasing. Use the same pose per `(row, col)` as `player_body.png`, including the 1px bob on frames 0 and 2.
2. Add the layer name to the per-direction `order` (the `ORDER` dict in `make_weapons.py` generates that JSON). Suggested: body, clothing, hair, hat, weapon. Hats may need to go over hair. Also widen the `Layer` type in the sketch above.
3. Load it as another sheet with the same `cutSheet` and a sprite in the container. For a colour choice, draw the layer in grey and tint it the same way as hair.
4. Keep `hand_anchor` as is. Reuse it for anything that attaches to the hand.

GDD section 17 lists "equipment sprite layers" as out of scope for alpha. The pipeline supports them; only art and the layer list are missing.

### 3.6 NPC sprites (`npc_<id>.png`)

Four sheets, built by `make_npcs.py`. Each is 96x128: 3 columns x 4 rows of 32x32 frames, rows down, left, right, up, columns walk frames 0 / 1 / 2 (idle = column 1). Each is the player pose with its own colours and hair style, so the pose and the 1px bob on frames 0 and 2 match `player_body.png`. Body and hair are in one sheet (no tint layers). The sprite id is the file suffix and is the value the NPC entry in `content/` uses as `sprite`.

| Sprite id | File | Look | Suggested role |
|---|---|---|---|
| `shopkeeper` | `npc_shopkeeper.png` | Gold tunic, brown hair (style 0) | Shopkeeper |
| `quest_giver` | `npc_quest_giver.png` | Purple tunic, white hair (style 1, short) | Quest giver |
| `trainer` | `npc_trainer.png` | Red tunic, dark hair (style 2, ponytail) | Trainer |
| `villager` | `npc_villager.png` | Green tunic, red hair (style 0) | Flavor NPC |

Roles are only a suggestion: any NPC can use any look. The client (`npcs.ts`) loads `npc_<sprite>.png` for each sprite id in `map.npcs`, and draws the idle frame (row down, column 1) at the object's tile, sorted by y with the players. NPCs do not walk yet, so only the idle frame is used. Add a look: add an entry to `NPCS` in `make_npcs.py`, run it, and add a row here.

## 4. Monsters (`sprites.png`)

`sprites.png` is 192x128: 6 columns x 4 rows of 32x32. Frame index = `row * 6 + col`. Pixel rectangle: `x = col * 32`, `y = row * 32`. Monsters use columns 3-5. Animation cycle for all three: 0, 1, 2, 1 (frame order within the three).

| Monster | Row | Frame indexes | Faces | Left-facing |
|---|---|---|---|---|
| slime | 0 | 3 / 4 / 5 | camera (front view) | none needed, same for all directions |
| wolf | 1 | 9 / 10 / 11 | right | flip horizontally |
| boar | 2 | 15 / 16 / 17 | right | flip horizontally |

Row 3, columns 3-5 (indexes 21, 22, 23) are empty. Player indexes 0-2, 6-8, 12-14, 18-20 are in columns 0-2.

To flip in Pixi, set the sprite anchor to the middle and negate `scale.x`, so the sprite does not jump to another tile:

```ts
const MON = { slime: 3, wolf: 9, boar: 15 } as const;       // first frame index (col 3 of its row)
const COLS = 6, MON_CYCLE = [0, 1, 2, 1];

function monsterTexture(sheet: Texture, kind: keyof typeof MON, step: number): Texture {
  const idx = MON[kind] + MON_CYCLE[step % MON_CYCLE.length];
  return new Texture({
    source: sheet.source,
    frame: new Rectangle((idx % COLS) * 32, Math.floor(idx / COLS) * 32, 32, 32),
  });
}

// facing left:
sprite.anchor.set(0.5);
sprite.position.set(tileX * 32 + 16, tileY * 32 + 16);
sprite.scale.x = facingLeft ? -1 : 1;     // wolf and boar only; slime always 1
```

Cache the textures instead of creating them per frame.

## 5. Spell effects (`spells.png`)

128x128: 4 columns x 4 rows of 32x32. Frame index = `row * 4 + col`. Pixel rectangle: `x = col * 32`, `y = row * 32`. Transparent background.

| Effect | Row | Frame indexes | Loop | Notes |
|---|---|---|---|---|
| fireball | 0 | 0 / 1 / 2 | 0, 1, 2, 1 | Points right, tail trails left. Flickering tail and sparks |
| icicle | 1 | 4 / 5 / 6 | 0, 1, 2, 1 | Points right, long shard. A glint moves toward the tip |
| healing | 2 | 8 / 9 / 10 / 11 | Play once | Plus shapes rise and shrink to dots. Not directional |
| poison | 3 | 12 / 13 / 14 / 15 | 0, 1, 2, 3 | Skull bobs, green glow pulses, drips fall. Not directional |

Frames 3 and 7 are empty. Never play them.

Projectiles (fireball, icicle) point right at 0 rad. Set the anchor to the middle and rotate to the travel direction. The art is not symmetric top to bottom (fireball sparks, icicle shape), so for the four grid directions rotate rather than flip vertically:

| Travel | `sprite.rotation` |
|---|---|
| right | 0 |
| down | `Math.PI / 2` |
| left | `Math.PI` |
| up | `-Math.PI / 2` |

For any angle use `Math.atan2(dy, dx)`. A horizontal flip (`scale.x = -1`) for left travel is also fine and keeps the flame flicker looking upward. Healing and poison need no rotation or flip; draw them on the target tile.

```ts
function spellTexture(sheet: Texture, frame: number): Texture {   // 4 columns
  return new Texture({ source: sheet.source,
    frame: new Rectangle((frame % 4) * 32, Math.floor(frame / 4) * 32, 32, 32) });
}
const FIREBALL = [0, 1, 2, 1], ICICLE = [4, 5, 6, 5], HEAL = [8, 9, 10, 11], POISON = [12, 13, 14, 15];
```

## 6. Known limits

- No attack, hurt, death or cast frames for any character or monster. Combat is turn-based on the server tick, so use tints, the spell effects and position tweens for feedback.
- Weapons are held upright in every direction and frame. They follow the arm swing and body bob but have no swing animation.
- Only the right hand holds a weapon. The hand anchor is per walk frame, not per action.
- Player has one walk animation (idle is frame 1). No run, sit or other poses.
- Hair has three styles (0 = `player_hair.png`, 1 = `player_hair_short.png`, 2 = `player_hair_ponytail.png`), with tint as the colour choice. `sprites.png` has the style-0 grey hair baked into the player block, so use the separate layers when the player's hair style or colour matters.
- Clothing is only the tunic (torso and sleeves). Pants and boots have fixed colours (see 3.4).
- The slime has only a front view. Wolf and boar face right only (flip for left). No up or down views for wolf and boar.
- Tile `type` names are labels only. Collision comes from map `objects` rectangles. The roof tile (id 12) is not used in the sample map.
- `sample_map.tmj` is a test map: 20x15 tiles, 18 collision rectangles.
- Previews (`*_preview.png`) are for people. The game does not load them.
- Placeholder art only. The GDD says the project owner supplies final 32x32 art. Keep the grid, index and layer rules above so the swap needs no code change.

## 7. Rebuilding the assets

Needs Python 3 and Pillow (`pip install pillow`). Run from `assets/placeholder/`. The scripts write next to themselves.

| Command | Writes | Notes |
|---|---|---|
| `python make_placeholder.py` | `tileset.png`, `tileset.tsj`, `tileset_preview.png`, `sample_map.tmj`, `sprites.png`, `player_body.png`, `player_hair.png`, `player_hair_short.png`, `player_hair_ponytail.png`, `player_clothing.png`, `hair_preview.png`, `sprites_preview.png` | Also prints the tile list. Overwrites `sample_map.tmj` |
| `python make_spells.py` | `spells.png`, `spells_preview.png` | Imports the palette from `make_placeholder.py` and changes none of its output |
| `python make_npcs.py` | `npc_shopkeeper.png`, `npc_quest_giver.png`, `npc_trainer.png`, `npc_villager.png`, `npc_preview.png` | Imports the palette and `player_frame()` from `make_placeholder.py` and changes none of its output |
| `python make_weapons.py` | `weapon_dagger.png`, `weapon_sword.png`, `weapon_stick.png`, `weapon_staff.png`, `weapons_layout.json`, `weapons_preview.png` | Imports the palette and the pose from `make_placeholder.py`. Hand positions must mirror `player_frame()`, so if the body pose changes, update `hand()` in `make_weapons.py` |

The scripts are deterministic (the tile noise uses `random.Random(11)`). Re-running them gives the same files. After a rebuild, run `git status` to see which files changed.
