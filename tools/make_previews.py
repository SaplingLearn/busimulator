#!/usr/bin/env python3
"""The pictures a chat or a social app shows with a link: 1200 x 630, cut from those of the page about the game (about.html, public/front/), with the credits on a strip at the foot.

    python tools/make_previews.py        writes public/share/<stop>.jpg (src/share-pages.js) and public/preview.jpg (/ and /play); both are committed

JPEG, because not every app draws a WebP. Apps keep such a picture for days: look at them before they go out.
"""
import io
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SIZE, STRIP, DARK = (1200, 630), 34, (17, 25, 37)  # DARK: --ui-dark of src/ui.css
MOST = 136_000  # bytes: the best quality that stays below
CREDIT = "© OpenStreetMap contributors · City of Boston · City of Cambridge · MassGIS and NOAA · Independent fan project, not affiliated with Boston University"
# how far down the cut begins, 0 the top of the picture, 1 as low as it goes
CUTS = {"packards": 0.75, "babcock": 0.4, "amory": 0.5, "bu-central": 0, "bu-east": 0, "blandford": 0.3, "kenmore": 0.6}


def cut(name, down):
    im = Image.open(ROOT / f"public/front/{name}.webp").convert("RGB")
    high = SIZE[1] - STRIP
    h = round(im.width * high / SIZE[0])
    y = round((im.height - h) * down)
    out = Image.new("RGB", SIZE, DARK)
    out.paste(im.resize((SIZE[0], high), Image.LANCZOS, box=(0, y, im.width, y + h)))
    font = ImageFont.truetype(str(ROOT / "public/fonts/gabarito.woff2"), 16)
    font.set_variation_by_axes([500])
    pen = ImageDraw.Draw(out)
    wide = pen.textlength(CREDIT, font=font)
    assert wide < SIZE[0] - 24, f"the credits are {wide:.0f} px wide"
    pen.text((SIZE[0] / 2, high + STRIP / 2), CREDIT, font=font, fill=(255, 255, 255), anchor="mm")
    return out


def save(im, file):
    for quality in range(92, 40, -2):
        to = io.BytesIO()
        im.save(to, "JPEG", quality=quality, optimize=True, progressive=True)
        if to.tell() <= MOST:
            break
    file.parent.mkdir(exist_ok=True)
    file.write_bytes(to.getvalue())
    print(f"{file.relative_to(ROOT)}: {to.tell() / 1000:.0f} kB, quality {quality}")


for stop, down in CUTS.items():
    save(cut(stop, down), ROOT / f"public/share/{stop}.jpg")
save(cut("bu-central", CUTS["bu-central"]), ROOT / "public/preview.jpg")
