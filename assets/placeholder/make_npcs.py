"""Generate NPC sprite sheets. Run: python make_npcs.py  (needs Pillow)

Writes next to this script:
  npc_<id>.png      96x128 each, same 3x4 grid of 32x32 frames as player_body.png
                    (rows down, left, right, up; columns walk frames 0 / 1 / 2, idle = 1)
  npc_preview.png   3x preview of every NPC, every direction and frame
Each NPC is the player pose (player_frame() in make_placeholder.py) with its own colours and hair
style, so the pose and the 1px bob on frames 0 and 2 match player_body.png by construction.
Does not change any output of make_placeholder.py.
"""
import os
from PIL import Image
from make_placeholder import (HERE, S, CLEAR, rgb, player_frame, TUNIC, TUNIC2, PANTS, BOOT,
                              SKIN, SKIN2, HAIR, HAIR2)

DIRS = ("down", "left", "right", "up")


def shade(c, k=0.75):
    return tuple(int(v * k) for v in c[:3]) + (255,)


def look(tunic, pants, boot, skin, hair, style):
    return {"tunic": rgb(tunic), "pants": rgb(pants), "boot": rgb(boot), "skin": rgb(skin),
            "hair": rgb(hair), "style": style}


# Sprite id -> look. The id is the name the NPC entry in content/ uses as `sprite`.
# Roles are only a suggestion: any NPC can use any look.
NPCS = {
    "shopkeeper": look("#d9a441", "#7a5a3a", "#4a3220", "#f6cfa4", "#8a5a2b", 0),    # gold tunic, brown hair
    "quest_giver": look("#8a4fc4", "#3f3a5a", "#2e2a40", "#e0a878", "#d9d9d9", 1),    # purple robe, white short hair
    "trainer": look("#c44f4f", "#3a3a3a", "#5a3a20", "#f6cfa4", "#2a2a33", 2),        # red tunic, dark ponytail
    "villager": look("#5fb86a", "#6b5a8e", "#7e542b", "#f6cfa4", "#c86a3a", 0),       # green tunic, red hair
}


def recolour(im, table):
    out = im.copy()
    for y in range(im.height):
        for x in range(im.width):
            p = im.getpixel((x, y))
            if p[3] and p[:3] in table:
                out.putpixel((x, y), table[p[:3]])
    return out


def npc_frame(spec, direction, frame):
    body, hair = player_frame(direction, frame, spec["style"])
    body = recolour(body, {TUNIC[:3]: spec["tunic"], TUNIC2[:3]: shade(spec["tunic"]),
                           PANTS[:3]: spec["pants"], BOOT[:3]: spec["boot"], SKIN[:3]: spec["skin"],
                           SKIN2[:3]: shade(spec["skin"], 0.88)})
    hair = recolour(hair, {HAIR[:3]: spec["hair"], HAIR2[:3]: shade(spec["hair"])})
    body.alpha_composite(hair)
    return body


def main():
    sheets = {}
    for name, spec in NPCS.items():
        sheet = Image.new("RGBA", (3 * S, 4 * S), CLEAR)
        for r, dn in enumerate(DIRS):
            for f in range(3):
                sheet.paste(npc_frame(spec, dn, f), (f * S, r * S))
        sheet.save(os.path.join(HERE, f"npc_{name}.png"))
        sheets[name] = sheet

    k = 3
    prev = Image.new("RGBA", (12 * S, 4 * S), rgb("#8fd0a0"))
    for i, sheet in enumerate(sheets.values()):
        for r in range(4):
            for f in range(3):
                prev.alpha_composite(sheet.crop((f * S, r * S, f * S + S, r * S + S)), ((i * 3 + f) * S, r * S))
    prev.resize((prev.width * k, prev.height * k), Image.NEAREST).save(os.path.join(HERE, "npc_preview.png"))


if __name__ == "__main__":
    main()
