"""Generate spell effect sprites. Run: python make_spells.py  (needs Pillow)

Writes next to this script:
  spells.png          32x32 frames, 4 columns x 4 rows, transparent
  spells_preview.png  4x preview (not needed by the game)
Does not touch any other file. Reuses the palette from make_placeholder.py.
"""
import os
from PIL import Image, ImageDraw
from make_placeholder import (HERE, S, CLEAR, rgb, RED, YELLOW, WHITE, WATER, WATER2, FOAM,
                              LEAF, LEAF3, GRASS3, STONE3, INK)

ORANGE = rgb("#ff9a3c")
ICE_DARK = rgb("#7fd0f2")


def frame():
    im = Image.new("RGBA", (S, S), CLEAR)
    return im, ImageDraw.Draw(im)


def fireball(f):  # moves right, tail trails left
    im, d = frame()
    r = (7, 8, 7)[f]
    tail = ((1, 6, 2), (3, 9, 0), (0, 7, 3))[f]   # tail tip x, flicker up, flicker down
    cx, cy = 21, 16
    d.polygon([(cx - 2, cy - r), (tail[0], cy - tail[1] + 6), (tail[0] + 5, cy), (tail[0], cy + tail[2] + 6),
               (cx - 2, cy + r)], fill=RED)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=RED)
    d.polygon([(cx - 2, cy - r + 2), (tail[0] + 7, cy - 2), (tail[0] + 7, cy + 2), (cx - 2, cy + r - 2)], fill=ORANGE)
    d.ellipse([cx - r + 2, cy - r + 2, cx + r - 2, cy + r - 2], fill=ORANGE)
    d.ellipse([cx - 3, cy - 3, cx + 4, cy + 3], fill=YELLOW)
    d.rectangle([cx - 1, cy - 1, cx + 1, cy + 1], fill=WHITE)
    for x, y in (((8, 9), (5, 22)), ((11, 22), (6, 11)), ((7, 21), (10, 10)))[f]:  # sparks
        d.rectangle([x, y, x + 1, y + 1], fill=YELLOW)
    return im


def icicle(f):  # points right, long tapered shard
    im, d = frame()
    d.polygon([(2, 9), (14, 10), (31, 16), (14, 22), (2, 23)], fill=WATER2)
    d.polygon([(3, 10), (14, 11), (29, 16), (14, 21), (3, 22)], fill=WATER)
    d.polygon([(4, 11), (14, 12), (27, 16), (4, 16)], fill=ICE_DARK)
    d.polygon([(5, 12), (13, 13), (22, 15), (5, 15)], fill=FOAM)
    d.rectangle([1, 10, 2, 22], fill=FOAM)                       # frosty base
    d.point((30, 16), fill=WHITE); d.point((29, 16), fill=FOAM)
    sx = (6, 12, 18)[f]                                          # glint travels toward the tip
    d.rectangle([sx, 13, sx + 2, 14], fill=WHITE)
    d.rectangle([sx + 1, 12, sx + 1, 15], fill=WHITE)
    for x, y in (((8, 5), (24, 27)), ((14, 27), (6, 5)), ((20, 5), (10, 27)))[f]:
        d.point((x, y), fill=FOAM)
    return im


def plus(d, x, y, n, c):
    """Plus sign, arm length n, 1px thick, with a light center."""
    d.rectangle([x - n, y, x + n, y], fill=c); d.rectangle([x, y - n, x, y + n], fill=c)
    d.point((x, y), fill=WHITE)


def heal(f):  # plus shapes rise and shrink to dots
    im, d = frame()
    for x, y0, big, c in ((8, 28, 3, LEAF3), (16, 27, 4, YELLOW), (24, 27, 3, GRASS3), (12, 20, 2, YELLOW), (21, 19, 2, LEAF3)):
        y = y0 - 6 * f
        n = big - f
        if n >= 1:
            plus(d, x, y, n, c)
        elif y > 0:
            d.point((x, y), fill=c)
    return im

def poison(f):  # skull bobs, green glow pulses, drips fall
    im, d = frame()
    oy = (0, -1, 0, 1)[f]                                        # bob
    glow = (1, 2, 1, 0)[f]                                       # glow ring size
    cx, top = 16, 8 + oy
    d.ellipse([cx - 8 - glow, top - 2 - glow, cx + 8 + glow, top + 16 + glow], fill=LEAF)   # glow
    d.ellipse([cx - 7, top - 1, cx + 7, top + 13], fill=LEAF3)
    d.ellipse([cx - 6, top, cx + 6, top + 11], fill=WHITE)       # cranium
    d.rectangle([cx - 4, top + 10, cx + 4, top + 15], fill=WHITE)  # jaw
    d.rectangle([cx + 3, top + 3, cx + 5, top + 10], fill=STONE3)  # shade on right
    for ex in (cx - 4, cx + 1):                                  # eyes
        d.rectangle([ex, top + 5, ex + 2, top + 8], fill=INK)
        d.point((ex + 1, top + 7), fill=GRASS3)
    d.point((cx, top + 10), fill=INK); d.point((cx - 1, top + 11), fill=INK)  # nose
    for x in (cx - 3, cx - 1, cx + 1, cx + 3):                   # teeth gaps
        d.point((x, top + 14), fill=STONE3)
    for i, x in enumerate((cx - 5, cx + 4, cx)):                 # drips fall, restart
        y = top + 15 + ((f + i) % 4) * 2
        d.rectangle([x, y, x, y + 1], fill=LEAF3 if i != 1 else LEAF)
    return im

def main():
    C, R = 4, 4
    sheet = Image.new("RGBA", (C * S, R * S), CLEAR)
    for row, (fn, n) in enumerate(((fireball, 3), (icicle, 3), (heal, 4), (poison, 4))):
        for f in range(n):
            sheet.alpha_composite(fn(f), (f * S, row * S))
    sheet.save(os.path.join(HERE, "spells.png"))
    prev = Image.new("RGBA", sheet.size, rgb("#8fd0a0")); prev.alpha_composite(sheet)
    prev.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(os.path.join(HERE, "spells_preview.png"))


if __name__ == "__main__":
    main()
