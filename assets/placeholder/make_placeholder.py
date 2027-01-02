"""Generate placeholder art for untitled-game. Run: python make_placeholder.py  (needs Pillow)

Writes next to this script:
  tileset.png        32x32 tiles, 1px extruded padding, 8 columns
  tileset.tsj        Tiled tileset matching the atlas
  sample_map.tmj     Tiled map: ground, decoration, objects (collision), overhead
  sprites.png        32x32 frames, 6 columns x 4 rows (player + monsters)
  player_body.png    player body layer only (same layout as player block)
  player_hair.png    player hair layer only, grey so it can be tinted
  tileset_preview.png, sprites_preview.png  4x previews (not needed by the game)
"""
import json, os, random
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
S = 32            # tile / frame size
PAD = 1           # extrusion per side
CELL = S + 2 * PAD
COLS = 8


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


# shared bright, cozy palette
GRASS, GRASS2, GRASS3 = rgb("#7bd05a"), rgb("#6bc04b"), rgb("#92e070")
DIRT, DIRT2 = rgb("#c99a62"), rgb("#b4854f")
SAND, SAND2 = rgb("#f3dc97"), rgb("#e2c67a")
WATER, WATER2, FOAM = rgb("#4fb3e8"), rgb("#3a9bd6"), rgb("#bfe9fa")
STONE, STONE2, STONE3 = rgb("#a9adb8"), rgb("#8c909d"), rgb("#c6c9d2")
WALL, WALL2, ROOF, ROOF2 = rgb("#e8c9a0"), rgb("#c9a57a"), rgb("#d9604f"), rgb("#b34a3c")
WOOD, WOOD2, WOOD3 = rgb("#d19a5c"), rgb("#a9743c"), rgb("#7e542b")
LEAF, LEAF2, LEAF3 = rgb("#3fa85a"), rgb("#2e8a48"), rgb("#62c873")
PINK, YELLOW, WHITE, RED, BLUE, INK = (rgb("#ff8fb8"), rgb("#ffe066"), rgb("#fffaf0"),
                                        rgb("#e8554e"), rgb("#5b8fe0"), rgb("#3b2f3f"))
CLEAR = (0, 0, 0, 0)


def noise(d, rng, color, n, box=(0, 0, S - 1, S - 1), size=1):
    for _ in range(n):
        x, y = rng.randint(box[0], box[2]), rng.randint(box[1], box[3])
        d.rectangle([x, y, x + size - 1, y + size - 1], fill=color)


def tile(bg=CLEAR):
    im = Image.new("RGBA", (S, S), bg)
    return im, ImageDraw.Draw(im)


# ---------------- tiles ----------------
def t_grass(rng, v=0):
    im, d = tile(GRASS)
    noise(d, rng, GRASS2, 18, size=2); noise(d, rng, GRASS3, 10)
    if v == 2:
        for x, y, c in ((6, 7, PINK), (22, 12, YELLOW), (13, 24, WHITE), (26, 26, PINK)):
            d.rectangle([x, y, x + 2, y + 2], fill=c); d.point((x + 1, y + 1), fill=YELLOW if c != YELLOW else WHITE)
    return im


def t_dirt(rng, v=0):
    im, d = tile(DIRT)
    noise(d, rng, DIRT2, 20, size=2)
    if v:
        noise(d, rng, STONE, 4, size=3)
    return im


def t_sand(rng, v=0):
    im, d = tile(SAND)
    noise(d, rng, SAND2, 20)
    if v:
        for y in (9, 22):
            d.line([(4, y), (14, y)], fill=SAND2); d.line([(18, y + 3), (27, y + 3)], fill=SAND2)
    return im


def t_water(rng, v=0):
    im, d = tile(WATER)
    noise(d, rng, WATER2, 10, size=2)
    o = 8 * v
    for x, y in ((4 + o, 8), (18 - o, 22)):
        d.line([(x, y), (x + 7, y)], fill=FOAM); d.line([(x + 2, y + 1), (x + 5, y + 1)], fill=FOAM)
    return im


def t_stone(rng):
    im, d = tile(STONE); noise(d, rng, STONE2, 16, size=2); noise(d, rng, STONE3, 10); return im


def t_cobble(rng):
    im, d = tile(STONE2)
    for r, y in enumerate((1, 11, 21)):
        off = 0 if r % 2 == 0 else 8
        for x in range(-8 + off, S, 16):
            d.rectangle([max(x + 1, 0), y, min(x + 14, S - 1), y + 8], fill=STONE)
            d.line([(max(x + 1, 0), y), (min(x + 14, S - 1), y)], fill=STONE3)
    return im


def t_wall():
    im, d = tile(WALL)
    for y in range(0, S, 8):
        d.line([(0, y + 7), (S - 1, y + 7)], fill=WALL2)
        for x in range((y // 8 % 2) * 8, S, 16):
            d.line([(x, y), (x, y + 7)], fill=WALL2)
    d.rectangle([0, 0, S - 1, 1], fill=WHITE)
    return im


def t_roof():
    im, d = tile(ROOF)
    for y in range(0, S, 8):
        d.rectangle([0, y + 6, S - 1, y + 7], fill=ROOF2)
        for x in range((y // 8 % 2) * 8, S, 16):
            d.line([(x, y), (x, y + 5)], fill=ROOF2)
    return im


def t_floor(kind):
    im, d = tile(WOOD if kind == 0 else STONE3)
    if kind == 0:
        for y in range(0, S, 8):
            d.line([(0, y + 7), (S - 1, y + 7)], fill=WOOD2)
        for x, y in ((10, 0), (22, 8), (6, 16), (18, 24)):
            d.line([(x, y), (x, y + 6)], fill=WOOD2)
    else:
        for y in range(0, S, 16):
            for x in range(0, S, 16):
                if (x + y) // 16 % 2: d.rectangle([x, y, x + 15, y + 15], fill=STONE)
    return im


def t_rug():
    im, d = tile(RED)
    d.rectangle([3, 3, 28, 28], outline=YELLOW); d.rectangle([9, 9, 22, 22], fill=PINK)
    return im


def t_trunk():
    im, d = tile()
    d.rectangle([12, 0, 19, 31], fill=WOOD2); d.rectangle([12, 0, 14, 31], fill=WOOD)
    d.rectangle([8, 28, 23, 31], fill=WOOD2)
    return im


def t_canopy():
    im, d = tile()
    d.ellipse([0, 4, 31, 31], fill=LEAF2); d.ellipse([2, 3, 29, 26], fill=LEAF)
    d.ellipse([6, 6, 16, 14], fill=LEAF3); d.ellipse([18, 14, 25, 20], fill=LEAF3)
    return im


def t_bush():
    im, d = tile()
    d.ellipse([3, 10, 28, 30], fill=LEAF2); d.ellipse([4, 9, 27, 26], fill=LEAF)
    d.ellipse([8, 12, 14, 17], fill=LEAF3)
    for x, y in ((10, 20), (19, 16), (22, 22)): d.rectangle([x, y, x + 2, y + 2], fill=RED)
    return im


def t_rock():
    im, d = tile()
    d.ellipse([4, 12, 28, 30], fill=STONE2); d.ellipse([5, 11, 26, 25], fill=STONE)
    d.ellipse([9, 13, 16, 18], fill=STONE3)
    return im


def t_pot():
    im, d = tile()
    d.rectangle([10, 20, 21, 30], fill=DIRT2); d.rectangle([8, 18, 23, 21], fill=DIRT)
    d.ellipse([9, 8, 22, 19], fill=LEAF); d.ellipse([13, 4, 18, 10], fill=PINK)
    return im


def t_door():
    im, d = tile(WALL)
    d.rectangle([4, 2, 27, 31], fill=WOOD2); d.rectangle([7, 5, 24, 31], fill=WOOD)
    d.rectangle([20, 17, 22, 19], fill=YELLOW)
    return im


def t_window():
    im, d = tile(WALL)
    d.rectangle([6, 6, 25, 25], fill=WOOD2); d.rectangle([8, 8, 23, 23], fill=WATER)
    d.line([(15, 8), (15, 23)], fill=WOOD2); d.line([(8, 15), (23, 15)], fill=WOOD2)
    d.rectangle([9, 9, 12, 12], fill=FOAM)
    return im


def t_fence():
    im, d = tile()
    d.rectangle([2, 8, 6, 28], fill=WOOD); d.rectangle([25, 8, 29, 28], fill=WOOD)
    d.rectangle([0, 12, 31, 15], fill=WOOD2); d.rectangle([0, 21, 31, 24], fill=WOOD2)
    return im


def t_bed():
    im, d = tile()
    d.rectangle([3, 2, 28, 30], fill=WOOD2); d.rectangle([5, 4, 26, 29], fill=BLUE)
    d.rectangle([7, 5, 24, 11], fill=WHITE); d.rectangle([5, 16, 26, 17], fill=WHITE)
    return im


def t_table():
    im, d = tile()
    d.rectangle([3, 6, 28, 22], fill=WOOD); d.rectangle([3, 20, 28, 24], fill=WOOD2)
    d.rectangle([5, 24, 8, 30], fill=WOOD2); d.rectangle([23, 24, 26, 30], fill=WOOD2)
    return im


def t_chair():
    im, d = tile()
    d.rectangle([8, 3, 23, 14], fill=WOOD2); d.rectangle([8, 14, 23, 24], fill=WOOD)
    d.rectangle([8, 24, 11, 30], fill=WOOD2); d.rectangle([20, 24, 23, 30], fill=WOOD2)
    return im


def t_chest():
    im, d = tile()
    d.rectangle([3, 10, 28, 28], fill=WOOD2); d.rectangle([3, 10, 28, 16], fill=WOOD)
    d.rectangle([3, 16, 28, 17], fill=INK); d.rectangle([14, 15, 17, 21], fill=YELLOW)
    return im


def t_shelf():
    im, d = tile()
    d.rectangle([3, 1, 28, 30], fill=WOOD2)
    for y, cs in ((3, (RED, BLUE, YELLOW)), (12, (LEAF, PINK, BLUE)), (21, (YELLOW, RED, LEAF))):
        d.rectangle([5, y, 26, y + 7], fill=WOOD3)
        for i, c in enumerate(cs): d.rectangle([7 + i * 6, y + 1, 11 + i * 6, y + 7], fill=c)
    return im


def t_lamp():
    im, d = tile()
    d.rectangle([15, 12, 17, 29], fill=WOOD2); d.rectangle([10, 28, 21, 30], fill=WOOD2)
    d.polygon([(8, 12), (24, 12), (19, 2), (13, 2)], fill=YELLOW)
    return im


def t_sign():
    im, d = tile()
    d.rectangle([15, 16, 17, 30], fill=WOOD2); d.rectangle([4, 4, 27, 17], fill=WOOD)
    d.rectangle([4, 4, 27, 17], outline=WOOD2); d.line([(8, 9), (23, 9)], fill=WOOD3); d.line([(8, 13), (19, 13)], fill=WOOD3)
    return im


def t_barrel():
    im, d = tile()
    d.ellipse([5, 3, 26, 30], fill=WOOD2); d.ellipse([7, 4, 24, 28], fill=WOOD)
    d.line([(6, 10), (25, 10)], fill=WOOD3); d.line([(6, 22), (25, 22)], fill=WOOD3)
    return im


# ---------------- Task 1: starter city tiles (ids 32-60) ----------------
ROAD, ROAD2, ROAD3 = rgb("#8d8f9c"), rgb("#74768a"), rgb("#a7a9b7")
CURB, CURB2 = rgb("#d5d7df"), rgb("#9a9cab")
AWN_R, AWN_R2, AWN_B, AWN_B2 = rgb("#e8554e"), rgb("#b8423c"), rgb("#4a7fd6"), rgb("#3561ad")
GOLD, GREEN, ORANGE, SILVER = rgb("#f2c230"), rgb("#58b84a"), rgb("#f0922f"), rgb("#dfe4ee")
PURPLE = rgb("#9a6bd1")


def seeded(n):
    return random.Random(1000 + n)


def t_road(rng, v=0):
    """Paved road: rows of flat stones. v=1 is a variant with a crack and a dark stone."""
    im, d = tile(ROAD)
    for y in range(0, S, 8):
        d.line([(0, y + 7), (S - 1, y + 7)], fill=ROAD2)
        for x in range((y // 8 % 2) * 8, S, 16):
            d.line([(x, y), (x, y + 6)], fill=ROAD2)
    noise(d, rng, ROAD3, 14)
    if v:
        d.line([(5, 3), (9, 6), (10, 12)], fill=ROAD2); d.rectangle([18, 17, 24, 22], fill=ROAD2)
    return im


def t_crosswalk():
    im, d = tile(ROAD)
    for x in range(2, S, 8): d.rectangle([x, 0, x + 4, S - 1], fill=WHITE)
    return im


def t_curb(side):
    """Road on one side, a raised pavement edge on the other. side = where the pavement is."""
    im, d = tile(ROAD)
    box = {"n": [0, 0, 31, 9], "s": [0, 22, 31, 31], "w": [0, 0, 9, 31], "e": [22, 0, 31, 31]}[side]
    d.rectangle(box, fill=CURB)
    line = {"n": [0, 10, 31, 11], "s": [0, 20, 31, 21], "w": [10, 0, 11, 31], "e": [20, 0, 21, 31]}[side]
    d.rectangle(line, fill=CURB2)
    return im


def t_plaza(rng):
    im, d = tile(CURB)
    for y in range(0, S, 16):
        for x in range(0, S, 16):
            if (x + y) // 16 % 2: d.rectangle([x, y, x + 15, y + 15], fill=STONE3)
    d.line([(0, 0), (S - 1, 0)], fill=CURB2); d.line([(0, 0), (0, S - 1)], fill=CURB2)
    noise(d, rng, CURB2, 6)
    return im


def shop_base(wall, awn, awn2):
    """Shop front: wall, striped awning on top, window in the middle, counter at the bottom."""
    im, d = tile(wall)
    d.rectangle([0, 0, 31, 3], fill=WOOD3)
    for x in range(0, S, 8):
        d.rectangle([x, 4, x + 3, 12], fill=awn); d.rectangle([x + 4, 4, x + 7, 12], fill=WHITE)
    d.rectangle([0, 12, 31, 13], fill=awn2)
    d.rectangle([4, 16, 27, 28], fill=WOOD2); d.rectangle([6, 18, 25, 26], fill=WATER)
    d.rectangle([7, 19, 10, 21], fill=FOAM); d.rectangle([4, 28, 27, 30], fill=WOOD)
    return im, d


def t_shop(kind):
    awn, awn2 = {"general": (AWN_R, AWN_R2), "smith": (STONE2, INK), "potion": (PURPLE, AWN_B2),
                 "inn": (AWN_B, AWN_B2)}[kind]
    im, d = shop_base(WALL, awn, awn2)
    if kind == "general":   # bread, apple, jar
        d.rectangle([9, 22, 13, 25], fill=ORANGE); d.rectangle([16, 22, 19, 25], fill=RED); d.rectangle([21, 21, 23, 25], fill=SILVER)
    elif kind == "smith":   # anvil and glowing forge
        d.rectangle([9, 23, 17, 25], fill=INK); d.rectangle([12, 25, 14, 26], fill=INK); d.rectangle([20, 20, 24, 25], fill=ORANGE)
    elif kind == "potion":  # bottles
        for x, c in ((9, RED), (14, GREEN), (19, BLUE)): d.rectangle([x, 21, x + 2, 25], fill=c); d.point((x + 1, 20), fill=WHITE)
    else:                   # lit candle and mug
        d.rectangle([10, 22, 11, 25], fill=WHITE); d.point((10, 21), fill=YELLOW); d.rectangle([18, 22, 21, 25], fill=WOOD)
    return im


def t_shop_door():
    im, d = shop_base(WALL, AWN_R, AWN_R2)
    d.rectangle([4, 14, 27, 31], fill=WALL)        # clear the window part, draw a door
    d.rectangle([8, 14, 23, 31], fill=WOOD2); d.rectangle([10, 16, 21, 31], fill=WOOD)
    d.rectangle([18, 23, 19, 25], fill=YELLOW); d.rectangle([12, 18, 19, 20], fill=FOAM)
    return im


def t_awning(c, c2):
    """Overlay: striped cloth that hangs over the tile below. Transparent underneath."""
    im, d = tile()
    for x in range(0, S, 8):
        d.rectangle([x, 0, x + 3, 15], fill=c); d.rectangle([x + 4, 0, x + 7, 15], fill=WHITE)
        d.polygon([(x, 16), (x + 7, 16), (x + 3, 20)], fill=c); d.polygon([(x + 4, 16), (x + 7, 16), (x + 7, 19)], fill=WHITE)
    d.rectangle([0, 0, 31, 1], fill=c2)
    return im


def t_stall(kind):
    """Market stall table front with goods. Transparent above the table."""
    im, d = tile()
    d.rectangle([2, 14, 29, 27], fill=WOOD); d.rectangle([2, 24, 29, 27], fill=WOOD2)
    d.rectangle([3, 27, 5, 31], fill=WOOD3); d.rectangle([26, 27, 28, 31], fill=WOOD3)
    if kind == "fruit":
        for i, c in enumerate((RED, ORANGE, YELLOW, GREEN, RED, ORANGE)):
            d.ellipse([4 + i * 4, 9 + (i % 2), 8 + i * 4, 15 + (i % 2)], fill=c)
    elif kind == "fish":
        for y, c in ((9, SILVER), (12, rgb("#9fc5e8"))):
            d.ellipse([5, y, 15, y + 4], fill=c); d.polygon([(15, y + 2), (19, y), (19, y + 4)], fill=c); d.point((7, y + 1), fill=INK)
        d.ellipse([20, 11, 27, 15], fill=SILVER); d.point((22, 12), fill=INK)
    else:  # cloth rolls
        for i, c in enumerate((RED, BLUE, YELLOW, PINK)):
            d.rectangle([4 + i * 6, 8, 8 + i * 6, 14], fill=c); d.line([(4 + i * 6, 10), (8 + i * 6, 10)], fill=WHITE)
    return im


def t_canopy_cloth(c, c2):
    """Overhead: the cloth roof of a market stall. Draw on `overhead`, it is see-through at the edges."""
    im, d = tile()
    d.rectangle([0, 2, 31, 22], fill=c)
    for x in range(0, S, 8): d.rectangle([x + 4, 2, x + 7, 22], fill=WHITE)
    d.rectangle([0, 20, 31, 22], fill=c2)
    for x in range(0, S, 8): d.polygon([(x, 23), (x + 7, 23), (x + 3, 27)], fill=c if (x // 8) % 2 == 0 else WHITE)
    return im


def t_crate():
    im, d = tile()
    d.rectangle([4, 8, 27, 30], fill=WOOD); d.rectangle([4, 8, 27, 30], outline=WOOD3)
    d.line([(4, 8), (27, 30)], fill=WOOD2); d.line([(27, 8), (4, 30)], fill=WOOD2)
    return im


def t_sack():
    im, d = tile()
    d.ellipse([6, 10, 25, 30], fill=rgb("#d9c08a")); d.polygon([(11, 12), (21, 12), (19, 5), (13, 5)], fill=rgb("#d9c08a"))
    d.line([(11, 12), (21, 12)], fill=WOOD2); d.ellipse([10, 17, 16, 22], fill=rgb("#efdcae"))
    return im


def t_signpost(direction):
    im, d = tile()
    d.rectangle([14, 6, 17, 31], fill=WOOD2)
    if direction == "left":
        d.polygon([(2, 10), (7, 5), (24, 5), (24, 15), (7, 15)], fill=WOOD)
        d.line([(9, 10), (19, 10)], fill=WOOD3)
    else:
        d.polygon([(29, 10), (24, 5), (7, 5), (7, 15), (24, 15)], fill=WOOD)
        d.line([(12, 10), (22, 10)], fill=WOOD3)
    return im


def t_hanging(kind):
    """Shop sign on a bracket. Draw on `decoration` next to a shop front."""
    im, d = tile()
    d.rectangle([0, 3, 20, 4], fill=INK); d.line([(16, 5), (16, 9)], fill=INK); d.line([(26, 5), (26, 9)], fill=INK)
    d.rectangle([10, 9, 29, 27], fill=WOOD2); d.rectangle([12, 11, 27, 25], fill=WOOD)
    if kind == "sword":
        d.rectangle([19, 12, 20, 21], fill=SILVER); d.rectangle([16, 19, 23, 20], fill=INK); d.rectangle([19, 21, 20, 24], fill=WOOD3)
    elif kind == "potion":
        d.rectangle([18, 12, 21, 15], fill=SILVER); d.ellipse([15, 15, 24, 24], fill=PURPLE); d.point((17, 17), fill=WHITE)
    else:  # bed for the inn
        d.rectangle([14, 17, 25, 22], fill=BLUE); d.rectangle([14, 14, 17, 22], fill=WHITE); d.rectangle([14, 22, 15, 24], fill=WOOD3); d.rectangle([24, 22, 25, 24], fill=WOOD3)
    return im


def t_street_lamp():
    im, d = tile()
    d.rectangle([14, 10, 17, 30], fill=INK); d.rectangle([11, 28, 20, 31], fill=INK)
    d.rectangle([10, 2, 21, 11], fill=INK); d.rectangle([12, 4, 19, 10], fill=YELLOW); d.rectangle([13, 5, 14, 7], fill=WHITE)
    return im


def t_well():
    im, d = tile()
    d.rectangle([3, 16, 28, 30], fill=STONE2); d.rectangle([5, 17, 26, 29], fill=STONE)
    d.rectangle([7, 18, 24, 22], fill=WATER2)
    d.rectangle([3, 3, 5, 17], fill=WOOD2); d.rectangle([26, 3, 28, 17], fill=WOOD2); d.rectangle([2, 2, 29, 5], fill=ROOF)
    d.line([(15, 6), (15, 14)], fill=WOOD3); d.rectangle([13, 13, 17, 15], fill=WOOD)
    return im


def city_tiles():
    """Starter city, ids 32-60: roads, shop fronts, awnings, market stalls, signs and city props."""
    return [
        ("road_paved", t_road(seeded(0))), ("road_paved_b", t_road(seeded(1), 1)),
        ("road_crosswalk", t_crosswalk()),
        ("curb_n", t_curb("n")), ("curb_s", t_curb("s")), ("curb_w", t_curb("w")), ("curb_e", t_curb("e")),
        ("plaza_tile", t_plaza(seeded(2))),
        ("shopfront_general", t_shop("general")), ("shopfront_smith", t_shop("smith")),
        ("shopfront_potion", t_shop("potion")), ("shopfront_inn", t_shop("inn")), ("shop_door", t_shop_door()),
        ("awning_red", t_awning(AWN_R, AWN_R2)), ("awning_blue", t_awning(AWN_B, AWN_B2)),
        ("stall_fruit", t_stall("fruit")), ("stall_fish", t_stall("fish")), ("stall_cloth", t_stall("cloth")),
        ("stall_canopy_red", t_canopy_cloth(AWN_R, AWN_R2)), ("stall_canopy_blue", t_canopy_cloth(AWN_B, AWN_B2)),
        ("crate", t_crate()), ("sack", t_sack()),
        ("signpost_left", t_signpost("left")), ("signpost_right", t_signpost("right")),
        ("hanging_sword", t_hanging("sword")), ("hanging_potion", t_hanging("potion")), ("hanging_bed", t_hanging("bed")),
        ("street_lamp", t_street_lamp()), ("well", t_well()),
    ]


# ---------------- Task 2: wilderness tiles (ids 61-90) ----------------
MOSS, MOSS2 = rgb("#4e8f47"), rgb("#3d7a3a")
LITTER, LITTER2 = rgb("#8a6a3c"), rgb("#6e5230")
PINE, PINE2, PINE3 = rgb("#2d7a55"), rgb("#1f5e41"), rgb("#4a9c72")
MUD, MUD2 = rgb("#6e6a3a"), rgb("#56522c")
BOG, BOG2, BOG3 = rgb("#4d7a5c"), rgb("#3d6449"), rgb("#7ea37a")
CLIFF, CLIFF2, CLIFF3 = rgb("#9c8a78"), rgb("#7a6a5a"), rgb("#bba995")
POND, POND2 = rgb("#3a8fd0"), rgb("#2a72b0")
DEAD, DEAD2 = rgb("#7a6650"), rgb("#574632")


def t_forest_floor(rng, v=0):
    im, d = tile(MOSS)
    noise(d, rng, MOSS2, 16, size=2); noise(d, rng, LITTER, 10 + 6 * v, size=2); noise(d, rng, LITTER2, 6)
    if v:
        for x, y in ((6, 8), (20, 20)): d.polygon([(x, y), (x + 4, y - 2), (x + 6, y + 1), (x + 2, y + 3)], fill=LITTER2)
    return im


def t_pine(full):
    """Pine tree. full=True: trunk + crown in one tile (overlay). full=False: crown only (for overhead)."""
    im, d = tile()
    if full: d.rectangle([14, 24, 17, 31], fill=WOOD3)
    for top, w in ((2, 7), (9, 11), (16, 14)):
        d.polygon([(16, top), (16 - w, top + 12), (16 + w, top + 12)], fill=PINE)
        d.polygon([(16, top), (16 - w, top + 12), (16 - w // 2, top + 12)], fill=PINE2)
        d.line([(16, top + 2), (16 + w // 2, top + 8)], fill=PINE3)
    return im


def t_dead_tree():
    im, d = tile()
    d.rectangle([14, 8, 18, 31], fill=DEAD); d.rectangle([14, 8, 15, 31], fill=DEAD2); d.rectangle([10, 28, 22, 31], fill=DEAD2)
    d.line([(14, 16), (6, 8)], fill=DEAD, width=2); d.line([(18, 12), (26, 5)], fill=DEAD, width=2); d.line([(6, 8), (5, 3)], fill=DEAD)
    return im


def t_stump():
    im, d = tile()
    d.rectangle([8, 16, 23, 29], fill=WOOD2); d.ellipse([8, 12, 23, 21], fill=WOOD); d.ellipse([11, 14, 20, 19], outline=WOOD2)
    d.point((15, 16), fill=WOOD2)
    return im


def t_log():
    im, d = tile()
    d.rectangle([2, 15, 27, 27], fill=WOOD2); d.rectangle([2, 15, 27, 18], fill=WOOD)
    d.ellipse([22, 14, 30, 28], fill=WOOD); d.ellipse([24, 17, 28, 25], outline=WOOD2)
    d.line([(6, 22), (16, 22)], fill=WOOD3)
    return im


def t_mushrooms():
    im, d = tile()
    for x, y, r in ((8, 18, 5), (19, 14, 4), (16, 24, 3)):
        d.rectangle([x - 1, y, x + 1, y + 6], fill=WHITE)
        d.pieslice([x - r, y - r, x + r, y + r], 180, 360, fill=RED); d.point((x - 1, y - 2), fill=WHITE); d.point((x + 2, y - 1), fill=WHITE)
    return im


def t_fern():
    im, d = tile()
    for ang in ((-10, 6), (-6, 2), (0, 0), (6, 2), (10, 6)):
        d.line([(16, 30), (16 + ang[0] * 2, 14 + ang[1])], fill=LEAF2, width=2)
        d.line([(16 + ang[0], 22), (16 + ang[0] * 2, 14 + ang[1])], fill=LEAF3)
    return im


def t_tall_grass():
    im, d = tile()
    for x in range(2, 31, 3):
        h = 10 + (x * 7) % 9
        d.line([(x, 30), (x + (x % 3) - 1, 30 - h)], fill=LEAF if x % 2 else LEAF3)
    return im


def t_swamp_mud(rng):
    im, d = tile(MUD)
    noise(d, rng, MUD2, 20, size=2); noise(d, rng, BOG, 6)
    return im


def t_swamp_water(rng, v=0):
    im, d = tile(BOG)
    noise(d, rng, BOG2, 14, size=2); noise(d, rng, BOG3, 8)
    o = 6 * v
    for x, y in ((3 + o, 9), (17 - o, 23)): d.line([(x, y), (x + 8, y)], fill=BOG3)
    return im


def t_lily_pads():
    im, d = tile()
    for x, y, r in ((9, 10, 5), (22, 20, 4), (10, 24, 3)):
        d.ellipse([x - r, y - r, x + r, y + r], fill=LEAF); d.polygon([(x, y), (x + r + 1, y - 2), (x + r + 1, y + 1)], fill=BOG)
    d.rectangle([22, 17, 23, 18], fill=PINK)
    return im


def t_reeds():
    im, d = tile()
    for x in (6, 11, 16, 21, 26):
        d.line([(x, 30), (x + (x % 5) - 2, 6 + x % 7)], fill=LEAF2 if x % 2 else MOSS)
    return im


def t_cattails():
    im, d = tile()
    for x, y in ((8, 8), (16, 5), (24, 10)):
        d.line([(x, 30), (x, y + 5)], fill=LEAF2); d.rectangle([x - 1, y, x + 1, y + 6], fill=WOOD3)
    d.line([(10, 28), (14, 18)], fill=LEAF); d.line([(22, 28), (18, 20)], fill=LEAF)
    return im


def t_bog_bubbles(rng):
    im, d = tile(BOG2)
    noise(d, rng, BOG, 16, size=2)
    for x, y, r in ((9, 9, 3), (21, 20, 4), (11, 24, 2)):
        d.ellipse([x - r, y - r, x + r, y + r], outline=BOG3); d.point((x - 1, y - 1), fill=WHITE)
    return im


def t_mangrove():
    im, d = tile()
    d.rectangle([14, 6, 17, 20], fill=DEAD2)
    for x0, x1 in ((4, 13), (27, 18), (9, 15), (22, 17)):
        d.line([(x0, 31), (x1, 16)], fill=DEAD, width=2)
    d.ellipse([6, 0, 26, 12], fill=LEAF2); d.ellipse([9, 1, 20, 7], fill=LEAF)
    return im


def t_cliff(kind, rng):
    """Cliffs: top is the grass-topped ledge, face/base are rock, corners round the ends."""
    if kind == "top":
        im, d = tile(GRASS); d.rectangle([0, 18, 31, 31], fill=CLIFF)
        d.rectangle([0, 16, 31, 18], fill=GRASS2)
        for x in range(0, S, 4): d.rectangle([x, 19, x + 1, 19 + (x * 5) % 5], fill=CLIFF2)
        noise(d, rng, GRASS2, 8, box=(0, 0, 31, 13), size=2); noise(d, rng, CLIFF2, 6, box=(0, 22, 31, 31))
    elif kind in ("face", "face_b"):
        im, d = tile(CLIFF)
        for x in range(3, S, 8 if kind == "face" else 6): d.line([(x, 0), (x + 2, 31)], fill=CLIFF2)
        noise(d, rng, CLIFF3, 10); noise(d, rng, CLIFF2, 8, size=2)
        if kind == "face_b": d.line([(4, 6), (14, 11), (12, 20)], fill=INK)
    elif kind == "base":
        im, d = tile(CLIFF); d.rectangle([0, 0, 31, 15], fill=CLIFF)
        for x in range(3, S, 8): d.line([(x, 0), (x + 1, 15)], fill=CLIFF2)
        d.rectangle([0, 16, 31, 31], fill=GRASS)
        for x in range(0, 32, 6): d.ellipse([x, 13, x + 7, 22], fill=CLIFF2)
        noise(d, rng, GRASS2, 8, box=(0, 22, 31, 31), size=2)
    else:  # corner_l / corner_r: rock that ends on one side, grass on the other
        im, d = tile(GRASS); lx = kind == "corner_l"
        d.polygon([(0 if lx else 31, 8), (31 if lx else 0, 0), (31 if lx else 0, 31), (0 if lx else 31, 31)], fill=CLIFF)
        d.line([(0 if lx else 31, 8), (31 if lx else 0, 0)], fill=GRASS2, width=3)
        for x in ((9, 17, 25) if lx else (22, 14, 6)): d.line([(x, 6), (x, 31)], fill=CLIFF2)
        noise(d, rng, CLIFF3, 6, box=(10, 10, 21, 30))
    return im


def t_boulder():
    im, d = tile()
    d.ellipse([1, 6, 30, 31], fill=STONE2); d.ellipse([2, 5, 27, 26], fill=STONE); d.ellipse([6, 8, 16, 15], fill=STONE3)
    d.line([(20, 12), (24, 20)], fill=STONE2); d.rectangle([4, 24, 9, 27], fill=MOSS)
    return im


def t_pond(kind, rng):
    im, d = tile(POND)
    noise(d, rng, POND2, 10, size=2)
    if kind == "deep":
        d.rectangle([0, 0, 31, 31], fill=POND2); noise(d, rng, POND, 10, size=2)
        d.line([(6, 10), (13, 10)], fill=FOAM); d.line([(18, 22), (25, 22)], fill=FOAM)
        return im
    # edge tiles: water on one side, a reedy sand bank on the side named by `kind`
    box = {"n": [0, 0, 31, 7], "s": [0, 24, 31, 31], "w": [0, 0, 7, 31], "e": [24, 0, 31, 31]}[kind]
    d.rectangle(box, fill=SAND)
    inner = {"n": [0, 8, 31, 9], "s": [0, 22, 31, 23], "w": [8, 0, 9, 31], "e": [22, 0, 23, 31]}[kind]
    d.rectangle(inner, fill=FOAM)
    noise(d, rng, SAND2, 6, box=tuple(box[:4]))
    return im


def wilderness_tiles():
    """Wilderness, ids 61-90: forest, swamp, cliffs, ponds."""
    s = lambda n: seeded(100 + n)
    return [
        ("forest_floor", t_forest_floor(s(0))), ("forest_floor_b", t_forest_floor(s(1), 1)),
        ("pine_tree", t_pine(True)), ("pine_canopy", t_pine(False)), ("dead_tree", t_dead_tree()),
        ("stump", t_stump()), ("log", t_log()), ("mushrooms", t_mushrooms()),
        ("fern", t_fern()), ("tall_grass", t_tall_grass()),
        ("swamp_mud", t_swamp_mud(s(2))), ("swamp_water", t_swamp_water(s(3))), ("swamp_water_b", t_swamp_water(s(4), 1)),
        ("lily_pads", t_lily_pads()), ("reeds", t_reeds()), ("cattails", t_cattails()),
        ("bog_bubbles", t_bog_bubbles(s(5))), ("mangrove_roots", t_mangrove()),
        ("cliff_top", t_cliff("top", s(6))), ("cliff_face", t_cliff("face", s(7))), ("cliff_face_b", t_cliff("face_b", s(8))),
        ("cliff_base", t_cliff("base", s(9))), ("cliff_corner_l", t_cliff("corner_l", s(10))),
        ("cliff_corner_r", t_cliff("corner_r", s(11))), ("boulder", t_boulder()),
        ("pond_deep", t_pond("deep", s(12))), ("pond_edge_n", t_pond("n", s(13))), ("pond_edge_s", t_pond("s", s(14))),
        ("pond_edge_w", t_pond("w", s(15))), ("pond_edge_e", t_pond("e", s(16))),
    ]


# ---------------- Task 3: house tiles (ids 91-117), for Task 17 ----------------
PLANK_D, PLANK_D2 = rgb("#8a5a32"), rgb("#6b431f")
BRICK, BRICK2, PLASTER, PLASTER2 = rgb("#b8583f"), rgb("#8f402c"), rgb("#f4ecdc"), rgb("#d8cdb6")
LOG, LOG2 = rgb("#a9743c"), rgb("#7e542b")
CARPET_B, CARPET_B2, CARPET_G, CARPET_G2 = rgb("#4a6fc0"), rgb("#3a58a0"), rgb("#4f9a5a"), rgb("#3d7d47")
CREAM, TEAL = rgb("#fff1c9"), rgb("#4aa8a0")


def t_house_wall(kind, rng):
    if kind == "wood":       # vertical boards
        im, d = tile(WOOD)
        for x in range(0, S, 8): d.line([(x, 0), (x, 31)], fill=WOOD2); d.line([(x + 3, 0), (x + 3, 31)], fill=WOOD3 if x % 16 == 0 else WOOD2)
        noise(d, rng, WOOD2, 8)
    elif kind == "brick":
        im, d = tile(BRICK)
        for y in range(0, S, 8):
            d.line([(0, y + 7), (S - 1, y + 7)], fill=BRICK2)
            for x in range((y // 8 % 2) * 8, S, 16): d.line([(x, y), (x, y + 7)], fill=BRICK2)
        noise(d, rng, ROOF, 10)
    elif kind == "plaster":
        im, d = tile(PLASTER); noise(d, rng, PLASTER2, 14)
        d.rectangle([0, 0, 31, 1], fill=WOOD2); d.rectangle([0, 30, 31, 31], fill=WOOD2)
        d.line([(0, 15), (31, 15)], fill=PLASTER2)
    else:                    # log cabin: stacked logs
        im, d = tile(LOG)
        for y in range(0, S, 8):
            d.rectangle([0, y, 31, y + 1], fill=WOOD); d.rectangle([0, y + 6, 31, y + 7], fill=LOG2)
            d.ellipse([0, y, 5, y + 7], fill=LOG2); d.ellipse([26, y, 31, y + 7], fill=LOG2)
    return im


def t_wall_trim():
    """Overlay: a baseboard strip along the bottom of a wall tile, with a darker line on top."""
    im, d = tile()
    d.rectangle([0, 26, 31, 31], fill=WHITE); d.rectangle([0, 26, 31, 26], fill=WOOD2); d.rectangle([0, 31, 31, 31], fill=WOOD2)
    return im


def t_floor_plank_dark(rng):
    im, d = tile(PLANK_D)
    for y in range(0, S, 8): d.line([(0, y + 7), (S - 1, y + 7)], fill=PLANK_D2)
    for x, y in ((6, 0), (20, 8), (12, 16), (26, 24)): d.line([(x, y), (x, y + 6)], fill=PLANK_D2)
    noise(d, rng, PLANK_D2, 6)
    return im


def t_carpet(c, c2):
    im, d = tile(c)
    d.rectangle([0, 0, 31, 31], outline=c2); d.rectangle([2, 2, 29, 29], outline=CREAM)
    for x in range(5, 28, 6):
        for y in range(5, 28, 6): d.point((x, y), fill=c2)
    return im


def t_floor_checker():
    im, d = tile(WHITE)
    for y in range(0, S, 8):
        for x in range(0, S, 8):
            if (x + y) // 8 % 2: d.rectangle([x, y, x + 7, y + 7], fill=INK)
    return im


def t_flagstone(rng):
    im, d = tile(STONE)
    for box in ([0, 0, 13, 11], [14, 0, 31, 13], [0, 12, 9, 31], [10, 14, 24, 31], [25, 14, 31, 31]):
        d.rectangle(box, outline=STONE2); d.line([(box[0] + 1, box[1] + 1), (box[2] - 1, box[1] + 1)], fill=STONE3)
    noise(d, rng, STONE2, 8)
    return im


def t_herringbone():
    im, d = tile(WOOD)
    for y in range(0, S, 8):
        for x in range(0, S, 16):
            ox = x + (8 if (y // 8) % 2 else 0)
            d.rectangle([ox, y, ox + 7, y + 7], outline=WOOD2)
            d.line([(ox + 1, y + 1), (ox + 6, y + 6)], fill=WOOD2)
            d.rectangle([ox - 8, y, ox - 1, y + 7], outline=WOOD2)
    return im


def t_wardrobe():
    im, d = tile()
    d.rectangle([4, 2, 27, 30], fill=WOOD2); d.rectangle([6, 4, 25, 28], fill=WOOD)
    d.line([(15, 4), (15, 28)], fill=WOOD3); d.rectangle([12, 15, 13, 17], fill=YELLOW); d.rectangle([18, 15, 19, 17], fill=YELLOW)
    d.rectangle([4, 2, 27, 3], fill=WOOD3)
    return im


def t_dresser():
    im, d = tile()
    d.rectangle([3, 8, 28, 30], fill=WOOD2); d.rectangle([3, 8, 28, 10], fill=WOOD3)
    for y in (12, 19): d.rectangle([5, y, 26, y + 5], fill=WOOD); d.rectangle([14, y + 2, 17, y + 3], fill=YELLOW)
    return im


def t_stool():
    im, d = tile()
    d.ellipse([8, 14, 23, 21], fill=WOOD); d.ellipse([8, 14, 23, 19], fill=WOOD2)
    d.ellipse([9, 15, 22, 19], fill=WOOD); d.rectangle([10, 20, 12, 29], fill=WOOD2); d.rectangle([19, 20, 21, 29], fill=WOOD2)
    return im


def t_bench():
    im, d = tile()
    d.rectangle([1, 14, 30, 19], fill=WOOD); d.rectangle([1, 19, 30, 20], fill=WOOD2)
    d.rectangle([3, 20, 6, 29], fill=WOOD2); d.rectangle([25, 20, 28, 29], fill=WOOD2)
    return im


def t_fireplace():
    im, d = tile()
    d.rectangle([2, 2, 29, 30], fill=STONE2); d.rectangle([4, 4, 27, 30], fill=STONE); d.rectangle([2, 2, 29, 5], fill=STONE3)
    d.rectangle([8, 12, 23, 30], fill=INK)
    d.polygon([(16, 14), (11, 28), (21, 28)], fill=ORANGE); d.polygon([(16, 19), (13, 28), (19, 28)], fill=YELLOW)
    return im


def t_stove():
    im, d = tile()
    d.rectangle([4, 6, 27, 30], fill=INK); d.rectangle([5, 7, 26, 29], fill=STONE2)
    d.rectangle([4, 4, 27, 8], fill=INK); d.rectangle([6, 2, 25, 4], fill=STONE2)
    d.rectangle([8, 16, 23, 27], fill=INK); d.rectangle([10, 18, 21, 25], fill=ORANGE); d.rectangle([14, 10, 17, 11], fill=YELLOW)
    d.rectangle([13, 0, 18, 2], fill=INK)
    return im


def t_counter():
    im, d = tile()
    d.rectangle([0, 8, 31, 12], fill=CREAM); d.rectangle([0, 12, 31, 30], fill=WOOD2)
    d.rectangle([2, 14, 14, 28], fill=WOOD); d.rectangle([17, 14, 29, 28], fill=WOOD)
    d.rectangle([13, 18, 13, 22], fill=YELLOW); d.rectangle([18, 18, 18, 22], fill=YELLOW)
    return im


def t_cabinet():
    im, d = tile()
    d.rectangle([3, 3, 28, 30], fill=WOOD2); d.rectangle([5, 5, 26, 16], fill=WATER); d.line([(15, 5), (15, 16)], fill=WOOD2)
    d.rectangle([5, 18, 26, 28], fill=WOOD); d.line([(15, 18), (15, 28)], fill=WOOD3); d.rectangle([13, 22, 13, 24], fill=YELLOW)
    d.rectangle([7, 7, 10, 9], fill=FOAM)
    return im


def t_plant_big():
    im, d = tile()
    d.rectangle([9, 21, 22, 30], fill=DIRT2); d.rectangle([8, 19, 23, 22], fill=DIRT)
    for ang in (-11, -6, 0, 6, 11): d.line([(16, 20), (16 + ang, 5 + abs(ang) // 2)], fill=LEAF, width=3)
    d.ellipse([12, 4, 20, 12], fill=LEAF3)
    return im


def t_painting():
    im, d = tile()
    d.rectangle([3, 4, 28, 24], fill=WOOD3); d.rectangle([5, 6, 26, 22], fill=WATER)
    d.rectangle([5, 15, 26, 22], fill=LEAF); d.polygon([(5, 22), (13, 10), (21, 22)], fill=STONE); d.ellipse([19, 8, 24, 13], fill=YELLOW)
    return im


def t_clock():
    im, d = tile()
    d.ellipse([7, 5, 24, 22], fill=WOOD2); d.ellipse([9, 7, 22, 20], fill=WHITE)
    d.line([(15, 13), (15, 9)], fill=INK); d.line([(15, 13), (19, 15)], fill=INK); d.rectangle([13, 23, 17, 28], fill=YELLOW)
    return im


def t_curtains():
    """Window with curtains. Opaque like the window tile, so it goes on `decoration` over a wall."""
    im, d = tile(WALL)
    d.rectangle([4, 4, 27, 27], fill=WOOD2); d.rectangle([6, 6, 25, 25], fill=WATER)
    d.rectangle([4, 2, 27, 4], fill=WOOD3)
    for x0, x1 in ((6, 12), (19, 25)):
        d.rectangle([x0, 5, x1, 26], fill=RED)
        for x in range(x0 + 1, x1, 2): d.line([(x, 6), (x, 25)], fill=AWN_R2)
    return im


def t_side_table():
    im, d = tile()
    d.rectangle([9, 14, 22, 17], fill=WOOD); d.rectangle([11, 17, 13, 29], fill=WOOD2); d.rectangle([18, 17, 20, 29], fill=WOOD2)
    d.rectangle([15, 8, 16, 13], fill=WHITE); d.point((15, 7), fill=YELLOW); d.point((16, 6), fill=ORANGE)
    return im


def t_bathtub():
    im, d = tile()
    d.rectangle([1, 10, 30, 28], fill=WHITE); d.rectangle([3, 12, 28, 24], fill=WATER); d.rectangle([3, 12, 28, 14], fill=FOAM)
    d.rectangle([1, 10, 30, 11], fill=STONE3); d.rectangle([3, 28, 6, 30], fill=STONE2); d.rectangle([25, 28, 28, 30], fill=STONE2)
    d.rectangle([26, 5, 27, 10], fill=YELLOW)
    return im


def t_armchair():
    im, d = tile()
    d.rectangle([5, 4, 26, 14], fill=CARPET_B2); d.rectangle([3, 12, 28, 26], fill=CARPET_B)
    d.rectangle([3, 12, 7, 26], fill=CARPET_B2); d.rectangle([24, 12, 28, 26], fill=CARPET_B2)
    d.rectangle([8, 16, 23, 24], fill=rgb("#6f92d8")); d.rectangle([5, 26, 8, 30], fill=WOOD2); d.rectangle([23, 26, 26, 30], fill=WOOD2)
    return im


def t_mirror():
    im, d = tile()
    d.rectangle([7, 2, 24, 30], fill=WOOD2); d.rectangle([9, 4, 22, 28], fill=FOAM)
    d.line([(11, 9), (14, 6)], fill=WHITE); d.line([(11, 14), (17, 7)], fill=WHITE); d.rectangle([9, 24, 22, 28], fill=WATER)
    return im


def house_tiles():
    """House interiors, ids 91-117: wall styles, floors and furniture."""
    s = lambda n: seeded(200 + n)
    return [
        ("house_wall_wood", t_house_wall("wood", s(0))), ("house_wall_brick", t_house_wall("brick", s(1))),
        ("house_wall_plaster", t_house_wall("plaster", s(2))), ("house_wall_log", t_house_wall("log", s(3))),
        ("wall_trim", t_wall_trim()),
        ("floor_plank_dark", t_floor_plank_dark(s(4))), ("floor_carpet_blue", t_carpet(CARPET_B, CARPET_B2)),
        ("floor_carpet_green", t_carpet(CARPET_G, CARPET_G2)), ("floor_checker", t_floor_checker()),
        ("floor_flagstone", t_flagstone(s(5))), ("floor_herringbone", t_herringbone()),
        ("wardrobe", t_wardrobe()), ("dresser", t_dresser()), ("stool", t_stool()), ("bench", t_bench()),
        ("fireplace", t_fireplace()), ("stove", t_stove()), ("counter", t_counter()), ("cabinet", t_cabinet()),
        ("plant_big", t_plant_big()), ("painting", t_painting()), ("wall_clock", t_clock()),
        ("curtains", t_curtains()), ("side_table_candle", t_side_table()), ("bathtub", t_bathtub()),
        ("armchair", t_armchair()), ("mirror", t_mirror()),
    ]


def build_tiles():
    r = random.Random(11)
    tiles = [
        ("grass", t_grass(r)), ("grass_b", t_grass(r, 1)), ("grass_flowers", t_grass(r, 2)),
        ("dirt_path", t_dirt(r)), ("dirt_path_pebbles", t_dirt(r, 1)),
        ("sand", t_sand(r)), ("sand_ripples", t_sand(r, 1)), ("water", t_water(r)),
        ("water_b", t_water(r, 1)), ("stone", t_stone(r)), ("cobble", t_cobble(r)),
        ("wall", t_wall()), ("roof", t_roof()), ("floor_wood", t_floor(0)),
        ("floor_tile", t_floor(1)), ("rug", t_rug()),
        ("tree_trunk", t_trunk()), ("tree_canopy", t_canopy()), ("bush", t_bush()),
        ("rock", t_rock()), ("flower_pot", t_pot()), ("door", t_door()),
        ("window", t_window()), ("fence", t_fence()),
        ("bed", t_bed()), ("table", t_table()), ("chair", t_chair()), ("chest", t_chest()),
        ("bookshelf", t_shelf()), ("lamp", t_lamp()), ("sign", t_sign()), ("barrel", t_barrel()),
    ]
    # New tiles are APPENDED below, one group per task. Never reorder. Each new tile uses its own
    # seeded RNG (see seeded()), so the noise of earlier tiles never changes.
    tiles += city_tiles()
    tiles += wilderness_tiles()
    tiles += house_tiles()
    return tiles


def extrude(t):
    """Return a CELL x CELL image: tile in the middle, edge pixels repeated 1px outward."""
    c = Image.new("RGBA", (CELL, CELL), CLEAR)
    c.paste(t, (PAD, PAD))
    c.paste(t.crop((0, 0, S, 1)), (PAD, 0)); c.paste(t.crop((0, S - 1, S, S)), (PAD, CELL - 1))
    c.paste(t.crop((0, 0, 1, S)), (0, PAD)); c.paste(t.crop((S - 1, 0, S, S)), (CELL - 1, PAD))
    for (sx, sy), (dx, dy) in (((0, 0), (0, 0)), ((S - 1, 0), (CELL - 1, 0)),
                               ((0, S - 1), (0, CELL - 1)), ((S - 1, S - 1), (CELL - 1, CELL - 1))):
        c.putpixel((dx, dy), t.getpixel((sx, sy)))
    return c


def write_tileset(tiles):
    rows = (len(tiles) + COLS - 1) // COLS
    img = Image.new("RGBA", (COLS * CELL, rows * CELL), CLEAR)
    for i, (_, t) in enumerate(tiles):
        img.paste(extrude(t), ((i % COLS) * CELL, (i // COLS) * CELL))
    img.save(os.path.join(HERE, "tileset.png"))
    tsj = {
        "type": "tileset", "version": "1.10", "tiledversion": "1.10.2", "name": "placeholder",
        "image": "tileset.png", "imagewidth": img.width, "imageheight": img.height,
        "tilewidth": S, "tileheight": S, "margin": PAD, "spacing": 2 * PAD,
        "columns": COLS, "tilecount": len(tiles),
        "tiles": [{"id": i, "type": n} for i, (n, _) in enumerate(tiles)],
    }
    with open(os.path.join(HERE, "tileset.tsj"), "w") as f:
        json.dump(tsj, f, indent=1)
    prev = Image.new("RGBA", img.size, (255, 0, 255, 255)); prev.alpha_composite(img)
    prev.resize((img.width * 3, img.height * 3), Image.NEAREST).save(os.path.join(HERE, "tileset_preview.png"))


# ---------------- sample map ----------------
def write_map(tiles):
    idx = {n: i + 1 for i, (n, _) in enumerate(tiles)}  # Tiled GIDs are id + 1
    W, H = 20, 15
    ground = [[idx["grass"]] * W for _ in range(H)]
    rng = random.Random(3)
    for y in range(H):
        for x in range(W):
            ground[y][x] = rng.choice([idx["grass"]] * 6 + [idx["grass_b"]] * 2 + [idx["grass_flowers"]])
    deco = [[0] * W for _ in range(H)]
    over = [[0] * W for _ in range(H)]
    boxes = []  # collision rects in tiles: (x, y, w, h)

    for x in range(W):  # dirt road
        ground[9][x] = idx["dirt_path"]; ground[10][x] = idx["dirt_path_pebbles"] if x % 5 == 2 else idx["dirt_path"]
    for y in range(7, 9): ground[y][5] = idx["dirt_path"]
    for y in range(2, 8):  # pond with sand shore
        for x in range(12, 19):
            edge = y in (2, 7) or x in (12, 18)
            ground[y][x] = idx["sand"] if edge else (idx["water"] if (x + y) % 2 else idx["water_b"])
    boxes.append((13, 3, 5, 4))
    for y in range(2, 7):  # house x3..8, y2..6, floor inside
        for x in range(3, 9):
            wallcell = y in (2, 6) or x in (3, 8)
            ground[y][x] = idx["floor_wood"] if not wallcell else idx["cobble"]
            if wallcell: deco[y][x] = idx["window"] if (y == 2 and x in (4, 7)) else idx["wall"]
    deco[6][5] = idx["door"]
    boxes += [(3, 2, 6, 1), (3, 3, 1, 3), (8, 3, 1, 3), (3, 6, 2, 1), (6, 6, 3, 1)]
    for x, y, n in ((4, 3, "bed"), (7, 3, "bookshelf"), (6, 4, "table"), (5, 4, "chair"), (4, 5, "chest"), (7, 5, "lamp")):
        deco[y][x] = idx[n]
    ground[4][5], ground[5][5] = idx["floor_wood"], idx["floor_wood"]
    for x in range(4, 8): ground[5][x] = idx["floor_tile"]
    boxes += [(4, 3, 1, 1), (7, 3, 1, 1), (6, 4, 1, 1), (4, 5, 1, 1)]
    for x, y in ((1, 12), (16, 12), (10, 13)):  # trees: trunk decoration, canopy overhead
        deco[y][x] = idx["tree_trunk"]; over[y - 1][x] = idx["tree_canopy"]; boxes.append((x, y, 1, 1))
    for x, y, n in ((14, 12, "bush"), (9, 1, "bush"), (1, 5, "rock"), (10, 11, "flower_pot"), (6, 8, "sign")):
        deco[y][x] = idx[n]
        if n != "flower_pot": boxes.append((x, y, 1, 1))
    for x in range(15, 19): deco[11][x] = idx["fence"]
    boxes.append((15, 11, 4, 1))

    def tl(i, name, data):
        return {"id": i, "name": name, "type": "tilelayer", "width": W, "height": H,
                "x": 0, "y": 0, "opacity": 1, "visible": True, "data": [v for row in data for v in row]}
    objs = [{"id": i + 1, "name": "", "type": "collision", "x": x * S, "y": y * S,
             "width": w * S, "height": h * S, "rotation": 0, "visible": True} for i, (x, y, w, h) in enumerate(boxes)]
    # NPCs: one object per NPC on the `npcs` layer. `sprite` names the sheet npc_<sprite>.png (make_npcs.py).
    # Tile positions are on open ground near the road. Not blocking yet (no collision), see ART_PIPELINE 2.2.
    npcs = [{"id": len(objs) + i + 1, "name": sprite, "type": "npc", "x": x * S, "y": y * S,
             "width": S, "height": S, "rotation": 0, "visible": True,
             "properties": [{"name": "sprite", "type": "string", "value": sprite}]}
            for i, (sprite, x, y) in enumerate((("shopkeeper", 8, 8), ("quest_giver", 10, 8),
                                                ("trainer", 3, 11), ("villager", 13, 10)))]
    m = {"type": "map", "version": "1.10", "tiledversion": "1.10.2", "orientation": "orthogonal",
         "renderorder": "right-down", "width": W, "height": H, "tilewidth": S, "tileheight": S,
         "infinite": False, "nextlayerid": 6, "nextobjectid": len(objs) + len(npcs) + 1,
         "tilesets": [{"firstgid": 1, "source": "tileset.tsj"}],
         "layers": [tl(1, "ground", ground), tl(2, "decoration", deco),
                    {"id": 3, "name": "objects", "type": "objectgroup", "draworder": "topdown",
                     "x": 0, "y": 0, "opacity": 1, "visible": True, "objects": objs},
                    tl(4, "overhead", over),
                    {"id": 5, "name": "npcs", "type": "objectgroup", "draworder": "topdown",
                     "x": 0, "y": 0, "opacity": 1, "visible": True, "objects": npcs}]}
    with open(os.path.join(HERE, "sample_map.tmj"), "w") as f:
        json.dump(m, f, indent=1)
    return m, ground, deco, over


# ---------------- sprites ----------------
SKIN, SKIN2 = rgb("#f6cfa4"), rgb("#e0a878")
TUNIC, TUNIC2, PANTS, BOOT = rgb("#4f9fe8"), rgb("#3a7fc4"), rgb("#6b5a8e"), rgb("#7e542b")
HAIR, HAIR2 = rgb("#c8c8c8"), rgb("#9a9a9a")   # grey: tint in engine


# Clothing layer: the body pixels that are tunic (torso and sleeves), repainted in the hair greys.
# Same pose as the body by construction, so it covers the blue tunic exactly and tints like hair.
CLOTHING_GREY = {TUNIC[:3]: HAIR, TUNIC2[:3]: HAIR2}


def clothing_layer(body):
    """Grey clothing layer for a body sheet: tunic pixels only, everything else transparent."""
    out = Image.new("RGBA", body.size, CLEAR)
    for y in range(body.height):
        for x in range(body.width):
            px = body.getpixel((x, y))
            if px[3] == 255 and px[:3] in CLOTHING_GREY:
                out.putpixel((x, y), CLOTHING_GREY[px[:3]])
    return out


# Extra hair styles, same grid and grey tint rule as player_hair.png. Style 0 is the original.
HAIR_STYLES = {0: "player_hair.png", 1: "player_hair_short.png", 2: "player_hair_ponytail.png"}


def hair_style(h, style, direction, bob, step, sx):
    """Draw hair style 1 (short, cropped) or 2 (ponytail) on ImageDraw h. Head box is x 9-22, y 3-15 (+bob)."""
    if style == 1:
        if direction == "down":
            h.rectangle([9, 2 + bob, 22, 5 + bob], fill=HAIR); h.rectangle([9, 6 + bob, 22, 6 + bob], fill=HAIR2)
            h.rectangle([9, 6 + bob, 10, 8 + bob], fill=HAIR); h.rectangle([21, 6 + bob, 22, 8 + bob], fill=HAIR)
            for x in (12, 14, 17, 19): h.point((x, 6 + bob), fill=HAIR)     # spiky fringe
        elif direction == "up":
            h.rectangle([9, 2 + bob, 22, 11 + bob], fill=HAIR); h.rectangle([9, 10 + bob, 22, 11 + bob], fill=HAIR2)
        else:
            bx0, bx1 = (9, 14) if sx > 0 else (17, 22)
            h.rectangle([9, 2 + bob, 22, 6 + bob], fill=HAIR); h.rectangle([bx0, 6 + bob, bx1, 10 + bob], fill=HAIR)
            h.rectangle([bx0, 10 + bob, bx1, 10 + bob], fill=HAIR2)
            fx = 20 if sx > 0 else 9
            h.rectangle([fx, 6 + bob, fx + 2, 6 + bob], fill=HAIR2)          # fringe over the brow
    else:  # 2: ponytail
        sw = step * sx                                                      # tail swings with the step
        if direction == "down":
            h.rectangle([8, 2 + bob, 23, 7 + bob], fill=HAIR); h.rectangle([8, 7 + bob, 9, 13 + bob], fill=HAIR)
            h.rectangle([22, 7 + bob, 23, 13 + bob], fill=HAIR); h.rectangle([10, 7 + bob, 21, 7 + bob], fill=HAIR2)
            h.rectangle([7, 7 + bob, 8, 9 + bob], fill=HAIR2); h.rectangle([23, 7 + bob, 24, 9 + bob], fill=HAIR2)  # tie ends
        elif direction == "up":
            h.rectangle([8, 2 + bob, 23, 14 + bob], fill=HAIR); h.rectangle([8, 13 + bob, 23, 14 + bob], fill=HAIR2)
            h.rectangle([14, 6 + bob, 17, 7 + bob], fill=HAIR2)               # tie
            h.rectangle([14 + step, 15 + bob, 17 + step, 24 + bob], fill=HAIR); h.rectangle([16 + step, 15 + bob, 17 + step, 24 + bob], fill=HAIR2)
        else:
            bx0, bx1 = (8, 17) if sx > 0 else (14, 23)
            h.rectangle([8, 2 + bob, 23, 7 + bob], fill=HAIR); h.rectangle([bx0, 7 + bob, bx1, 11 + bob], fill=HAIR)
            h.rectangle([bx0, 11 + bob, bx1, 11 + bob], fill=HAIR2)
            tx = 4 if sx > 0 else 25                                         # tail sticks out behind the head
            h.rectangle([tx + sw, 8 + bob, tx + sw + 3, 19 + bob], fill=HAIR); h.rectangle([tx + sw, 17 + bob, tx + sw + 3, 19 + bob], fill=HAIR2)
            h.rectangle([tx + sw + (3 if sx > 0 else -1), 8 + bob, tx + sw + (4 if sx > 0 else 0), 9 + bob], fill=HAIR2)  # tie


def player_frame(direction, frame, style=0):
    """Return (body, hair) 32x32 layers. frame 0/2 = step, 1 = stand. style: 0 = default hair, see HAIR_STYLES."""
    body, hair = Image.new("RGBA", (S, S), CLEAR), Image.new("RGBA", (S, S), CLEAR)
    b, h = ImageDraw.Draw(body), ImageDraw.Draw(hair)
    step = (-1, 0, 1)[frame]           # -1 left foot fwd, +1 right foot fwd
    bob = 1 if frame != 1 else 0
    side = direction in ("left", "right")
    sx = -1 if direction == "left" else 1
    # legs
    if side:
        for lx, dx in ((13, step * 3), (17, -step * 3)):
            b.rectangle([lx + dx, 24 + bob, lx + dx + 3, 29], fill=PANTS)
            b.rectangle([lx + dx - (1 if sx < 0 else 0), 29, lx + dx + 3 + (1 if sx > 0 else 0), 30], fill=BOOT)
    else:
        for lx, up in ((11, step == 1), (18, step == -1)):
            y0 = 24 - (2 if up else 0)
            b.rectangle([lx, y0, lx + 3, 29 - (2 if up else 0)], fill=PANTS)
            b.rectangle([lx, 29 - (2 if up else 0), lx + 3, 30 - (2 if up else 0)], fill=BOOT)
    # torso
    b.rectangle([10, 15 + bob, 21, 25], fill=TUNIC); b.rectangle([10, 22 + bob, 21, 23], fill=TUNIC2)
    # arms
    if side:
        ax = 14 - step * 3 * sx
        b.rectangle([ax, 16 + bob, ax + 3, 22 + bob], fill=TUNIC2); b.rectangle([ax, 22 + bob, ax + 3, 23 + bob], fill=SKIN)
    else:
        for ax, up in ((7, step == 1), (22, step == -1)):
            dy = -1 if up else (1 if step else 0)
            b.rectangle([ax, 16 + bob + dy, ax + 2, 22 + bob + dy], fill=TUNIC2)
            b.rectangle([ax, 23 + bob + dy, ax + 2, 24 + bob + dy], fill=SKIN)
    # head
    b.rectangle([9, 3 + bob, 22, 15 + bob], fill=SKIN); b.rectangle([9, 14 + bob, 22, 15 + bob], fill=SKIN2)
    if direction == "down":
        for ex in (12, 18): b.rectangle([ex, 9 + bob, ex + 1, 11 + bob], fill=INK)
        b.rectangle([11, 12 + bob, 12, 12 + bob], fill=PINK); b.rectangle([19, 12 + bob, 20, 12 + bob], fill=PINK)
    elif side:
        ex = 19 if sx > 0 else 12
        b.rectangle([ex, 9 + bob, ex + 1, 11 + bob], fill=INK)
    # hair layer
    if style == 0:
        if direction == "down":
            h.rectangle([8, 2 + bob, 23, 7 + bob], fill=HAIR); h.rectangle([8, 7 + bob, 10, 11 + bob], fill=HAIR)
            h.rectangle([21, 7 + bob, 23, 11 + bob], fill=HAIR); h.rectangle([10, 7 + bob, 21, 7 + bob], fill=HAIR2)
        elif direction == "up":
            h.rectangle([8, 2 + bob, 23, 14 + bob], fill=HAIR); h.rectangle([8, 13 + bob, 23, 14 + bob], fill=HAIR2)
        else:
            bx0, bx1 = (8, 17) if sx > 0 else (14, 23)
            h.rectangle([8, 2 + bob, 23, 7 + bob], fill=HAIR); h.rectangle([bx0, 7 + bob, bx1, 13 + bob], fill=HAIR)
            h.rectangle([bx0, 13 + bob, bx1, 13 + bob], fill=HAIR2)
    else:
        hair_style(h, style, direction, bob, step, sx)
    return body, hair


def slime_frame(f):
    im = Image.new("RGBA", (S, S), CLEAR); d = ImageDraw.Draw(im)
    w, hh = ((22, 10), (26, 8), (20, 12))[f]
    x0, y1 = 16 - w // 2, 29
    d.ellipse([x0, y1 - hh * 2 + 2, x0 + w, y1], fill=rgb("#4fc27a"))
    d.ellipse([x0 + 1, y1 - hh * 2 + 1, x0 + w - 1, y1 - 2], fill=rgb("#7ee8a0"))
    top = y1 - hh * 2 + 2
    d.ellipse([x0 + 4, top + 3, x0 + 8, top + 6], fill=WHITE)
    for ex in (12, 18): d.rectangle([ex, top + hh - 1, ex + 1, top + hh + 2], fill=INK)
    return im


def wolf_frame(f):  # faces right
    im = Image.new("RGBA", (S, S), CLEAR); d = ImageDraw.Draw(im)
    G, G2, G3 = rgb("#9aa3b5"), rgb("#7c859a"), rgb("#dfe4ee")
    sw = (-2, 0, 2)[f]
    for lx, dx in ((7, sw), (11, -sw), (19, -sw), (23, sw)):
        d.rectangle([lx + dx, 21, lx + dx + 2, 28], fill=G2)
    d.polygon([(3, 12), (9, 14), (5, 6)], fill=G2)                      # tail
    d.rectangle([6, 12, 24, 22], fill=G); d.rectangle([8, 19, 22, 22], fill=G3)
    d.rectangle([21, 7, 29, 16], fill=G); d.rectangle([28, 11, 31, 14], fill=G3)   # head, snout
    d.rectangle([31, 11, 31, 12], fill=INK)
    d.polygon([(22, 7), (24, 2), (26, 7)], fill=G2); d.rectangle([25, 9, 26, 10], fill=YELLOW)
    return im


def boar_frame(f):  # faces right
    im = Image.new("RGBA", (S, S), CLEAR); d = ImageDraw.Draw(im)
    B, B2, B3 = rgb("#a9683e"), rgb("#7e4a2b"), rgb("#f3e7c9")
    sw = (-2, 0, 2)[f]
    for lx, dx in ((8, sw), (12, -sw), (19, -sw), (23, sw)):
        d.rectangle([lx + dx, 22, lx + dx + 2, 28], fill=B2)
    d.ellipse([4, 9, 26, 24], fill=B); d.rectangle([8, 9, 20, 11], fill=B2)
    d.rectangle([22, 12, 30, 21], fill=B); d.rectangle([29, 15, 31, 19], fill=rgb("#e7a0a0"))
    d.polygon([(26, 19), (30, 22), (27, 23)], fill=B3)                   # tusk
    d.rectangle([25, 14, 26, 15], fill=INK); d.polygon([(22, 12), (24, 8), (26, 12)], fill=B2)
    d.rectangle([3, 13, 4, 15], fill=B2)
    return im


def write_hair_styles(bodyl):
    """Write player_hair_short.png and player_hair_ponytail.png (96x128, grey, same grid as player_hair.png)
    and hair_preview.png: one row per style, 12 frames (4 directions x 3 walk frames), body + hair, 3x."""
    dirs = ("down", "left", "right", "up")
    prev = Image.new("RGBA", (12 * S, len(HAIR_STYLES) * S), rgb("#8fd0a0"))
    for style, name in HAIR_STYLES.items():
        sheet = Image.new("RGBA", (3 * S, 4 * S), CLEAR)
        for r, dn in enumerate(dirs):
            for f in range(3):
                sheet.paste(player_frame(dn, f, style)[1], (f * S, r * S))
        if style:
            sheet.save(os.path.join(HERE, name))
        for r in range(4):
            for f in range(3):
                cell = (r * 3 + f) * S
                prev.alpha_composite(bodyl.crop((f * S, r * S, f * S + S, r * S + S)), (cell, style * S))
                prev.alpha_composite(sheet.crop((f * S, r * S, f * S + S, r * S + S)), (cell, style * S))
    prev.resize((prev.width * 3, prev.height * 3), Image.NEAREST).save(os.path.join(HERE, "hair_preview.png"))


def write_sprites():
    dirs = ("down", "left", "right", "up")
    C, R = 6, 4
    sheet = Image.new("RGBA", (C * S, R * S), CLEAR)
    bodyl = Image.new("RGBA", (3 * S, R * S), CLEAR); hairl = bodyl.copy()
    for r, dn in enumerate(dirs):
        for f in range(3):
            b, h = player_frame(dn, f)
            bodyl.paste(b, (f * S, r * S)); hairl.paste(h, (f * S, r * S))
    sheet.alpha_composite(bodyl); sheet.alpha_composite(hairl)
    for f in range(3):
        sheet.alpha_composite(slime_frame(f), ((3 + f) * S, 0))
        sheet.alpha_composite(wolf_frame(f), ((3 + f) * S, S))
        sheet.alpha_composite(boar_frame(f), ((3 + f) * S, 2 * S))
    sheet.save(os.path.join(HERE, "sprites.png"))
    bodyl.save(os.path.join(HERE, "player_body.png")); hairl.save(os.path.join(HERE, "player_hair.png"))
    clothing_layer(bodyl).save(os.path.join(HERE, "player_clothing.png"))
    write_hair_styles(bodyl)
    prev = Image.new("RGBA", sheet.size, rgb("#8fd0a0")); prev.alpha_composite(sheet)
    prev.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(os.path.join(HERE, "sprites_preview.png"))


if __name__ == "__main__":
    tiles = build_tiles()
    write_tileset(tiles)
    write_map(tiles)
    write_sprites()
    for i, (n, _) in enumerate(tiles): print("tile", i, n)
