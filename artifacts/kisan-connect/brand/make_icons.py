"""Rebuilds every logo and app icon from logo-source.webp. Needs Python with Pillow."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

here = Path(__file__).parent
public = here.parent / "public"
source = Image.open(here / "logo-source.webp").convert("RGB")

# The badge is everything that is not the white paper around it.
white = Image.new("RGB", source.size, source.getpixel((2, 2)))
solid = ImageChops.difference(source, white).convert("L").point(lambda v: 255 if v > 40 else 0)
box = solid.getbbox()
badge = source.crop(box).convert("RGBA")

# Cut a smooth round edge, drawn large and scaled down.
big = (badge.width * 4, badge.height * 4)
mask = Image.new("L", big, 0)
ImageDraw.Draw(mask).ellipse((6, 6, big[0] - 7, big[1] - 7), fill=255)
badge.putalpha(mask.resize(badge.size, Image.LANCZOS))

side = max(badge.size)
square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
square.paste(badge, ((side - badge.width) // 2, (side - badge.height) // 2))


def icon(name, size, scale=1.0, background=None):
    canvas = Image.new("RGBA", (side, side), background or (0, 0, 0, 0))
    inner = round(side * scale)
    canvas.alpha_composite(square.resize((inner, inner), Image.LANCZOS), ((side - inner) // 2,) * 2)
    out = canvas.resize((size, size), Image.LANCZOS)
    if background:
        out = out.convert("RGB")
    out.save(public / name, optimize=True)


GREEN = (28, 78, 20, 255)
CREAM = (252, 249, 232, 255)

icon("logo.png", 512)
icon("favicon.png", 48)
icon("icons/icon-192.png", 192)
icon("icons/icon-512.png", 512)
# Android trims these to its own shape, so the badge sits inside a green margin.
icon("icons/maskable-192.png", 192, 0.9, GREEN)
icon("icons/maskable-512.png", 512, 0.9, GREEN)
# iPhones do not allow see-through corners.
icon("apple-touch-icon.png", 180, 0.96, CREAM)
square.resize((256, 256), Image.LANCZOS).save(public / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("badge", box, badge.size)
