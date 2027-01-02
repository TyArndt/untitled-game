# Placeholder art

Colored placeholder art, drawn in code. No outside art. Replace when real art arrives.

Rebuild (needs Python and Pillow):

    pip install pillow
    python make_placeholder.py

## Tiles: `tileset.png` + `tileset.tsj`

- Tile size 32x32. 8 columns, 15 rows, 118 tiles (ids 0-117). Image 272x510. Ids 32-117 were appended: city 32-60, wilderness 61-90, house 91-117 (names in `tileset.tsj`, full list in `docs/ART_PIPELINE.md` 2.1).
- Each tile has 1px extruded padding (edge pixels repeated). Cell = 34x34.
- Tiled settings: `margin` 1, `spacing` 2. Tile `id` = row*8 + col. Map GID = id + 1 (firstgid 1).
- Each tile's name is in `tileset.tsj` (`type` field).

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

Tiles 16-20 and 23-31 (and many of the new ones, see the pipeline doc) are transparent overlays: use them on the decoration or overhead layer.

## Map: `sample_map.tmj`

20x15 tiles. Uses `tileset.tsj` (same folder). Layers, in order:
`ground` (tiles), `decoration` (tiles), `objects` (rectangles of type `collision`), `overhead` (tree canopies, drawn above the player).

## Sprites: `sprites.png`

- Frame size 32x32, no padding. 6 columns x 4 rows. Image 192x128.
- Frame index = row*6 + col.

Player (cols 0-2). Rows are directions: 0 down, 1 left, 2 right, 3 up.
Cols are walk frames: 0 left foot forward, 1 stand (idle), 2 right foot forward. Walk cycle: 1, 0, 1, 2.

| row | idx col 0 / 1 / 2 |
|---|---|
| down | 0 / 1 / 2 |
| left | 6 / 7 / 8 |
| right | 12 / 13 / 14 |
| up | 18 / 19 / 20 |

Monsters (cols 3-5, three frames each, cycle 0 1 2 1):

| monster | row | frame idx |
|---|---|---|
| slime (faces camera) | 0 | 3 / 4 / 5 |
| wolf (faces right, flip for left) | 1 | 9 / 10 / 11 |
| boar (faces right, flip for left) | 2 | 15 / 16 / 17 |

## Equipment layers

The player block is also saved as two layers in the same 3x4 layout (96x128):

- `player_body.png`: skin, tunic, pants, boots.
- `player_clothing.png`: clothing (torso and sleeves) only, in grey. Tint it in the engine like hair. Draws between body and hair.
- `player_hair.png`: hair only, in grey. Tint it in the engine for hair color. Two more styles, same grid: `player_hair_short.png`, `player_hair_ponytail.png` (preview: `hair_preview.png`).

Later layers (armor, hats) should use the same 3x4 layout and draw on top in order: body, clothing, hair.

## Other files

`tileset_preview.png`, `sprites_preview.png`: scaled previews for humans. The game does not need them.

## Spells: `spells.png`

Made by `make_spells.py` (run after `make_placeholder.py` is not needed; it only reads its palette). Preview: `spells_preview.png`.

- Frame size 32x32, no padding. 4 columns x 4 rows. Image 128x128. Frame index = row*4 + col.
- Fireball and icicle point right. Rotate or flip in the engine.

| effect | row | frame idx | notes |
|---|---|---|---|
| fireball | 0 | 0 / 1 / 2 | loop 0 1 2 1 |
| icicle | 1 | 4 / 5 / 6 | shimmer moves to tip, loop 0 1 2 1 |
| healing | 2 | 8 / 9 / 10 / 11 | plus shapes rise and shrink, play once |
| poison | 3 | 12 / 13 / 14 / 15 | skull bobs, green glow pulses, drips fall, loop 0 1 2 3 |

Index 3 (row 0) and 7 (row 1) are empty.

## Weapons: `weapon_*.png`, `weapons_layout.json`

NPC sprites: `make_npcs.py` writes `npc_shopkeeper.png`, `npc_quest_giver.png`, `npc_trainer.png`, `npc_villager.png` (same 3x4 grid, body and hair in one sheet) and `npc_preview.png`. The map's `npcs` layer places them. See `docs/ART_PIPELINE.md` 3.6.

Made by `make_weapons.py` (reads the palette and player pose from `make_placeholder.py`, changes none of its output). Preview: `weapons_preview.png` (3x, body + hair + weapon, all directions and frames).

- Files: `weapon_dagger.png`, `weapon_sword.png`, `weapon_stick.png`, `weapon_staff.png`.
- Each is 96x128, the same 3x4 grid of 32x32 frames as `player_body.png`. Rows: down, left, right, up. Cols: walk frames 0 / 1 / 2.
- Transparent background, no anti-aliasing. The weapon is already placed in the hand and follows the arm swing and the body bob.
- Composite: draw the weapon frame at the same position as the player frame. Use the same row and col.
- Draw order, bottom to top, for every direction: body, clothing, hair, weapon. The weapon is in the near hand, so it is in front. `weapons_layout.json` lists the order per direction, so it can change later.
- `weapons_layout.json` also has `hand_anchor` ([x, y] per direction and frame). The art is already placed; the anchor is for effects.
- Weapon is held upright in the player's right hand (screen-left arm when facing down, screen-right when facing up).
- The large staff is 28 px tall, the top reaches row 0 of the frame. It fits. It is clipped by nothing.
