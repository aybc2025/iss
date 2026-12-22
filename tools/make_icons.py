"""Draws the app icons: the station seen from above, crossing the edge of the Earth.
Run from the repository root: python3 tools/make_icons.py"""
from PIL import Image, ImageDraw
import math

S = 4096
NIGHT, SEA, AIR = (9, 13, 18), (24, 84, 150), (150, 205, 245)
PANEL, HULL = (255, 122, 47), (246, 248, 248)


def draw(scale=1.0, simple=False):
    img = Image.new('RGB', (S, S), NIGHT)
    d = ImageDraw.Draw(img)
    # Earth's edge across the lower corner, with a thin bright line of air
    cx, cy, r = S * .5, S * 2.02, S * 1.26
    for grow, colour in ((S * .016, AIR), (0, SEA)):
        d.ellipse((cx - r - grow, cy - r - grow, cx + r + grow, cy + r + grow), fill=colour)

    k, a = S * scale, math.radians(-24)
    ox, oy = S * .5, S * (.46 if scale > .9 else .47)

    def box(x, y, w, h, colour):
        pts = []
        for px, py in ((x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)):
            pts.append((ox + k * (px * math.cos(a) - py * math.sin(a)), oy + k * (px * math.sin(a) + py * math.cos(a))))
        d.polygon(pts, fill=colour)

    xs = (.30,) if simple else (.235, .355)
    w, h = (.17, .25) if simple else (.092, .235)
    for x in xs:
        for sx in (-1, 1):
            for sy in (-1, 1):
                box(sx * x, sy * (h / 2 + .03), w, h, PANEL)
    box(0, 0, .82, .056 if simple else .034, HULL)            # truss
    box(0, .02, .125 if simple else .088, .47, HULL)          # modules, nose to tail
    box(0, -.17, .27, .1, HULL) if simple else box(0, -.182, .26, .072, HULL)                        # laboratories either side of the nose
    return img


def save(img, size, name):
    img.resize((size, size), Image.LANCZOS).save(f'icons/{name}.png')


full = draw(.98)
save(full, 192, 'icon-192')
save(full, 512, 'icon-512')
save(full, 180, 'apple-touch-icon')
save(draw(.76), 512, 'icon-512-maskable')
save(draw(1.02, simple=True), 32, 'favicon-32')
