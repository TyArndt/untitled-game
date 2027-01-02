"""Generate weapon layers. Run: python make_weapons.py  (needs Pillow)

Writes next to this script:
  weapon_dagger.png, weapon_sword.png, weapon_stick.png, weapon_staff.png
      96x128 each, same 3x4 grid of 32x32 frames as player_body.png / player_hair.png
  weapons_layout.json   draw order per direction + hand anchor per direction and frame
  weapons_preview.png   3x preview: body + hair + weapon, every direction and frame
Reuses the palette and the arm pose math of make_placeholder.py. Does not change its output.
"""
import json, os
from PIL import Image
from make_placeholder import (HERE, S, CLEAR, rgb, WOOD, WOOD2, WOOD3, STONE, STONE3,
                              YELLOW, BLUE, TUNIC, TUNIC2, FOAM)

DIRS = ("down", "left", "right", "up")
# Weapon art is 6 px wide. The 2 px shaft sits in columns 2-3, so GRIP_COL = 2.
GRIP_COL = 2
KEY = {"L": STONE3, "S": STONE, "G": WOOD2, "W": WOOD, "w": WOOD3, "K": WOOD3, "Y": YELLOW,
       "B": BLUE, "b": TUNIC2, "F": FOAM, ".": CLEAR}

# Each weapon: (rows top to bottom, index of the grip row). The grip row lands on the hand pixel row.
DAGGER = (["..L...", *["..LS.."] * 5, ".GGGG.", "..Ww..", "..Ww..", "..KK.."], 7)
SWORD = (["..L...", *["..LS.."] * 11, "YYYYYY", "..Ww..", "..Ww..", "..YY.."], 13)
STICK = (["..W...", "..Ww..", "..Ww..", ".GWw..", "..Ww.."] + ["..Ww.."] * 9 + ["..KK..", "..KK..", "..Ww..",
         "..Ww..", "..Ww..", "..Ww.."], 14)
STAFF = (["..BB..", ".BFBB.", "GBBBbG", ".GbbG.", "..Ww.."] + ["..Ww.."] * 17 + ["..KK..", "..KK..", "..Ww..",
         "..Ww..", "..Ww..", "..Ww.."], 22)
WEAPONS = {"dagger": DAGGER, "sword": SWORD, "stick": STICK, "staff": STAFF}

# Draw order per direction, bottom to top. The weapon is in the near hand, so it is in front.
ORDER = {d: ["body", "clothing", "hair", "weapon"] for d in DIRS}


def tint(im, color):
    """Preview only: the client's tint for a grey layer (colour * 255 / 200 per channel, then multiply)."""
    k = [min(255, c * 255 // 200) for c in color[:3]]
    out = im.copy()
    for y in range(im.height):
        for x in range(im.width):
            p = im.getpixel((x, y))
            if p[3]: out.putpixel((x, y), tuple(p[i] * k[i] // 255 for i in range(3)) + (255,))
    return out


def hand(direction, frame):
    """(x, y) of the hand pixel the shaft's left column sits on. Mirrors player_frame()."""
    step = (-1, 0, 1)[frame]
    bob = 1 if frame != 1 else 0
    if direction == "down":       # player's right hand = screen left arm (ax 7)
        dy = -1 if step == 1 else (1 if step else 0)
        return 8, 23 + bob + dy
    if direction == "up":         # player's right hand = screen right arm (ax 22)
        dy = -1 if step == -1 else (1 if step else 0)
        return 23, 23 + bob + dy
    sx = -1 if direction == "left" else 1
    return 14 - step * 3 * sx + 1, 22 + bob


def weapon_frame(art, direction, frame):
    rows, grip = art
    im = Image.new("RGBA", (S, S), CLEAR)
    hx, hy = hand(direction, frame)
    for r, line in enumerate(rows):
        for c, ch in enumerate(line):
            x, y = hx - GRIP_COL + c, hy - grip + r
            if ch != "." and 0 <= x < S and 0 <= y < S:
                im.putpixel((x, y), KEY[ch])
            elif ch != "." :
                raise ValueError(f"weapon pixel outside frame at {x},{y}")
    return im


def main():
    from make_placeholder import player_frame, clothing_layer
    layers = {}
    for name, art in WEAPONS.items():
        sheet = Image.new("RGBA", (3 * S, 4 * S), CLEAR)
        for r, dn in enumerate(DIRS):
            for f in range(3):
                sheet.paste(weapon_frame(art, dn, f), (f * S, r * S))
        sheet.save(os.path.join(HERE, f"weapon_{name}.png"))
        layers[name] = sheet

    layout = {
        "frame_size": S, "columns": 3, "rows": 4,
        "rows_order": list(DIRS), "cols_are": "walk frames: 0 left foot fwd, 1 stand, 2 right foot fwd",
        "files": {n: f"weapon_{n}.png" for n in WEAPONS},
        "note": "Weapon is held in the player's right hand. Layers share the player frame grid: "
                "draw every layer at the same position. Draw bottom to top in 'order'.",
        "directions": {d: {"order": ORDER[d],
                           "hand_anchor": [list(hand(d, f)) for f in range(3)]} for d in DIRS},
        "hand_anchor_note": "[x, y] in frame pixels of the hand, per walk frame. The weapon art is already "
                            "placed on it; the anchor is for effects or other item layers.",
    }
    with open(os.path.join(HERE, "weapons_layout.json"), "w") as f:
        json.dump(layout, f, indent=1)

    k = 3
    # 4 weapons side by side (3 frames each), directions down the rows
    prev = Image.new("RGBA", (12 * S, 4 * S), rgb("#8fd0a0"))
    for wi, name in enumerate(WEAPONS):
        for r, dn in enumerate(DIRS):
            for f in range(3):
                body, hair = player_frame(dn, f)
                parts = {"body": body, "clothing": tint(clothing_layer(body), TUNIC), "hair": hair,
                         "weapon": layers[name].crop((f * S, r * S, f * S + S, r * S + S))}
                cell = Image.new("RGBA", (S, S), CLEAR)
                for p in ORDER[dn]:
                    cell.alpha_composite(parts[p])
                prev.alpha_composite(cell, ((wi * 3 + f) * S, r * S))
    prev.resize((prev.width * k, prev.height * k), Image.NEAREST).save(os.path.join(HERE, "weapons_preview.png"))


if __name__ == "__main__":
    main()
