"""Things that many rooms share: panelled corridors, hatches, end walls, lamps, loose equipment.

Every room is built along its own x axis: x leads away from the door, y is left, z is up.
"""
import math

import numpy as np

from .kit import TAU, frame, turn, vec

X, Y, Z = vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, 1)


def plane(origin, u, v, n):
    origin, u, v, n = map(np.asarray, (origin, u, v, n))
    return lambda a, b, d: origin + a * u + b * v + d * n


def along(x, y=0, z=0):
    """A frame whose z axis points along the room."""
    return frame((x, y, z), (0, 1, 0), (1, 0, 0))


def panels(k, fn, us, vs, mat, size=(7, 5), gap=.12, thick=.25, screws='steel', labels=(), marks=.35):
    """Covers a flat area with panels of uneven sizes, with screws, latches and small labels."""
    r = k.rnd

    def cut(a, b, step):
        n = max(1, round((b - a) / step))
        c = [a + (b - a) * (i + (r.uniform(-.16, .16) if 0 < i < n else 0)) / n for i in range(n + 1)]
        return list(zip(c, c[1:]))

    zero, un, vn = fn(0, 0, 0), fn(1, 0, 0) - fn(0, 0, 0), fn(0, 1, 0) - fn(0, 0, 0)
    normal = fn(0, 0, 1) - zero
    for v0, v1 in cut(*vs, size[1]):
        for u0, u1 in cut(*us, size[0] * r.uniform(.85, 1.2)):
            t = thick * r.uniform(.85, 1.1)
            k.slab(r.choice(mat) if isinstance(mat, (list, tuple)) else mat, fn, u0 + gap / 2, u1 - gap / 2, v0 + gap / 2, v1 - gap / 2, t, .07)
            if screws:
                k.screws(screws, [fn(a, b, t) for a in (u0 + .5, u1 - .5) for b in (v0 + .5, v1 - .5)], normal, .1)
            if r.random() < marks and u1 - u0 > 3 and v1 - v0 > 2:   # a latch or a label
                p = fn(r.uniform(u0 + 1, u1 - 1), r.uniform(v0 + .8, v1 - .8), t)
                if labels and r.random() < .6:
                    k.decal(r.choice(labels), r.uniform(.9, 1.7), at=frame(p + normal * .02, un, normal))
                else:
                    k.box('steel', (.7, .7, .12), frame(p, un, normal), .04)
                    k.box('black', (.3, .3, .14), frame(p, un, normal), .02)


def hole_wall(k, mat, x, hw, hh, r, facing=-1, centre=(0, 0), seg=64, depth=.5):
    """An end wall across the room with a round opening."""
    def fn(u, v):
        a = TAU * u
        c, s = math.cos(a), math.sin(a)
        q = min(hw / abs(c) if abs(c) > 1e-6 else 1e9, hh / abs(s) if abs(s) > 1e-6 else 1e9)
        p = vec(centre[0] + r * c, centre[1] + r * s) * (1 - v) + vec(q * c, q * s) * v
        return vec(x, p[0], p[1])
    k.grid(mat, fn, seg, 3, smooth=False)
    k.lathe(mat, [(r, -depth), (r, depth)], along(x, *centre), seg)


def hatchway(k, x, r, ring='white', inner='metal', depth=3, bolts=16, seal='orange', centre=(0, 0), length=None, plate=None):
    """The rings of a docking hatch, seen from both sides, and the short tunnel through it."""
    at = along(x, *centre)
    half = (length or depth) / 2
    if plate:   # closes the gap around the rings
        k.lathe(ring, [(r, 0), (plate, 0)], at, 80)
    k.lathe(inner, [(r, -half), (r, -half * .5), (r - .25, -half * .45), (r - .25, half * .45), (r, half * .5), (r, half)], at)
    for s in (-1, 1):
        face = at @ frame((0, 0, s * half * .98), (1, 0, 0), (0, 0, s))
        k.ring(ring, r + .05, r + 1.7, .45, face)
        k.ring('steel', r + .05, r + .45, .62, face)
        if seal:
            k.ring(seal, r + .5, r + .68, .56, face, edge=.04)
        for i in range(bolts):
            a = TAU * (i + .5) / bolts
            p = face @ frame(((r + 1.25) * math.cos(a), (r + 1.25) * math.sin(a), .45), (math.cos(a), math.sin(a), 0))
            k.box('steel', (.6, .4, .3), p, .06)
            k.disc('darkmetal', .11, .2, p @ frame((0, 0, .12)), 10)


def lid(k, at, r, mat='white', trim='steel', dome=1.2):
    """A round hatch cover. The dome bulges along z."""
    k.lathe(mat, [(.001, dome)] + [(r * .86 * math.sin(a), dome * math.cos(a)) for a in np.linspace(.12, math.pi / 2, 10)] + [(r * .9, .1), (r, 0), (r, -.5), (r * .95, -.6), (.001, -.6)], at)
    k.ring(trim, r * .84, r * .9, .3, at)
    k.disc(trim, .5, .4, at @ frame((0, 0, dome - .1)), 20)
    k.tube(trim, [(-r * .4, 0, dome * .85), (-r * .35, 0, dome + .7), (r * .35, 0, dome + .7), (r * .4, 0, dome * .85)], .12, at=at)
    for i in range(8):
        a = TAU * i / 8
        k.box(trim, (.8, .35, .3), at @ frame((r * .93 * math.cos(a), r * .93 * math.sin(a), .05), (math.cos(a), math.sin(a), 0)), .06)


def cables(k, a, b, n=5, sag=1.2, spread=.8, mats=('white', 'black', 'grey', 'offwhite'), r=(.05, .14), away=None):
    a, b, q = np.asarray(a, float), np.asarray(b, float), k.rnd
    away = vec(0, 0, -1) if away is None else np.asarray(away, float)
    for _ in range(n):
        j = lambda s: vec(*(q.uniform(-s, s) for _ in range(3)))
        pts = [a + j(spread * .5)] + [a + (b - a) * t + j(spread) + away * sag * q.uniform(.3, 1.2) * math.sin(math.pi * t) for t in (.22, .45, .68, .86)] + [b + j(spread * .5)]
        k.tube(q.choice(mats), pts, q.uniform(*r), 7)


def gear(k, at, size=None, mat=None):
    """A box of electronics, standing on the xy plane of its frame."""
    q = k.rnd
    w, h, d = size or (q.uniform(2, 4), q.uniform(1.4, 3), q.uniform(.8, 1.8))
    mat = mat or q.choice(['grey', 'black', 'white', 'midgrey', 'blue', 'beige'])
    k.box(mat, (w, h, d), at, .1, False)
    top = at @ frame((0, 0, d + .01))
    kind = q.random()
    if kind < .3:
        k.decal('controls', w * .86, h * .8, top)
    elif kind < .5:
        k.screen(q.choice(['ui1', 'ui2']), w * .55, h * .55, top @ frame((-w * .1, 0, .05)), depth=.1)
    else:
        for i in range(int(w / .55)):
            k.disc(q.choice(['steel', 'black', 'darkmetal']), .19, .3, top @ frame((-w / 2 + .45 + i * .55, -h * .28, -.02)), 14)
        k.decal(q.choice(['label1', 'label2', 'label4', 'barcode', 'label6']), min(w * .5, 1.4), at=top @ frame((0, h * .18, .01)))
    for s in (-1, 1):
        k.box('steel', (.2, h * .8, .3), at @ frame((s * (w / 2 + .1), 0, .25)), .04)


def camera(k, at, long=2.4):
    """A camera with a lens, pointing along z."""
    k.box('black', (1.5, 1.1, .8), at, .15)
    k.box('black', (.6, .4, .5), at @ frame((0, .65, 0)), .1)
    k.lathe('black', [(.46, .3), (.5, .5), (.5, long * .55), (.62, long * .6), (.62, long), (.5, long), (.48, long - .2), (.001, long - .3)], at, 28)
    k.ring('grey', .5, .53, .1, at @ frame((0, 0, long * .5)), 28, .02)


def ribbed(k, points, r=.55, mat='grey', at=None):
    """A flexible air duct."""
    k.tube(mat, points, r, 16, at, 26, ribs=.1)


def fan(k, at, r=1.6, mat='white'):
    k.ring(mat, r, r + .3, 1, at, 40)
    k.disc('black', r, .15, at, 40)
    for i in range(7):
        k.ring('steel', r * i / 7, r * i / 7 + .06, .06, at @ frame((0, 0, .85)), 40, .02)
    for i in range(3):
        k.box('steel', (2 * r, .1, .08), at @ turn('z', 60 * i) @ frame((0, 0, .83)), .02)
    k.disc('grey', .4, .75, at, 20)


def net(k, fn, us, vs, step=1.1, mat='strapwhite', r=.035):
    for u in np.arange(us[0], us[1] + .01, step):
        k.tube(mat, [fn(u, v, .1) for v in np.linspace(*vs, 5)], r, 5, curve=2)
    for v in np.arange(vs[0], vs[1] + .01, step):
        k.tube(mat, [fn(u, v, .1) for u in np.linspace(*us, 5)], r, 5, curve=2)


def bundle(k, at, r=.9, long=3.4, mat='clothblue', tie='straporange'):
    """A rolled bag tied with two straps, lying along x."""
    k.bag(mat, (long, 2 * r, 2 * r), at, .7, .14)
    for s in (-.25, .25):
        k.strap(tie, [(s * long, 1.06 * r * math.cos(a), 1.06 * r * math.sin(a)) for a in np.linspace(0, TAU, 21)], [(0, math.cos(a), math.sin(a)) for a in np.linspace(0, TAU, 21)], .3, .05, at, 1)
