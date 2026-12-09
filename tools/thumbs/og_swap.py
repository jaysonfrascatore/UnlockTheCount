"""Swap one headshot in the site's main share image (public/og.png).

    python3 tools/thumbs/og_swap.py "Gavin Newsom" "Josh Shapiro"

Finds the circle the first person is in (og-slots.json), paints the second person's photo into it on the
party's background (the gold ring stays), records the new occupant, and bumps the image's ?v= version on every
page so X, Facebook and iMessage fetch the new picture instead of their saved copy.
"""
import json, math, re, sys, datetime, pathlib
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parent.parent
PUB = ROOT / "public"
SLOTS = HERE / "og-slots.json"
# The circle backgrounds, lighter in the middle and darker at the rim, measured from the original image
BG = {"D": ((60, 104, 190), (33, 57, 112)), "R": ((178, 72, 66), (116, 43, 40))}


def photo_for(name):
    base = name.replace(" Jr.", "_Jr").split(" ")[-1]
    for ext in ("webp", "png", "jpg"):
        p = PUB / "photos" / f"{base}.{ext}"
        if p.exists():
            return p
    sys.exit(f"No photo for {name} in public/photos/")


def paint(img, slot, name):
    cx, cy, r = slot["x"], slot["y"], slot["r"]
    S = 4
    D = int(2 * r * S)
    bg = Image.new("RGBA", (D, D))
    px = bg.load()
    c0, c1 = BG[slot["party"]]
    for y in range(D):
        for x in range(D):
            d = min(1, math.hypot(x - D / 2, y - D * 0.42) / (D * 0.62))
            px[x, y] = tuple(int(c0[i] + (c1[i] - c0[i]) * d) for i in range(3)) + (255,)
    ph = Image.open(photo_for(name)).convert("RGBA")
    w = int(D * 1.02)
    h = int(ph.height * w / ph.width)
    ph = ph.resize((w, h), Image.LANCZOS)
    bg.alpha_composite(ph, (int((D - w) / 2), D - h + int(D * 0.02)))
    mask = Image.new("L", (D, D), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, D - 1, D - 1), fill=255)
    bg.putalpha(mask)
    bg = bg.resize((int(2 * r), int(2 * r)), Image.LANCZOS)
    img.alpha_composite(bg, (int(round(cx - r)), int(round(cy - r))))


def bump_version():
    v = datetime.date.today().strftime("%Y%m%d")
    pat = re.compile(r"unlockthecount\.com/og\.png(\?v=\d+)?\"")
    n = 0
    for f in list(PUB.rglob("*.html")) + [ROOT / "tools/build_candidate_pages.py"]:
        if "standalone" in f.parts:
            continue
        s = f.read_text()
        t = pat.sub(f'unlockthecount.com/og.png?v={v}"', s)
        if t != s:
            f.write_text(t)
            n += 1
    return v, n


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    old, new = sys.argv[1], sys.argv[2]
    slots = json.loads(SLOTS.read_text())
    slot = next((s for s in slots if s["who"] == old), None)
    if not slot:
        sys.exit(f"{old} isn't in the share image. In it now: " + ", ".join(s["who"] for s in slots))
    img = Image.open(PUB / "og.png").convert("RGBA")
    paint(img, slot, new)
    img.convert("RGB").save(PUB / "og.png")
    slot["who"] = new
    SLOTS.write_text(json.dumps(slots, indent=1) + "\n")
    v, n = bump_version()
    print(f"{new} replaces {old} in og.png ({slot['party']} slot); version {v} on {n} files")
