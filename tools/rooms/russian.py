"""The Russian modules, built from NASA photos of the real rooms. NASA's 3D model of the interior leaves them out."""
import math

import numpy as np

from .common import X, Y, Z, along, bundle, cables, camera, fan, gear, hatchway, hole_wall, lid, net, panels, plane, ribbed
from .kit import TAU, frame, turn, unit, vec
from .ships import porthole

LABELS = ('label1', 'label2', 'label5', 'label6', 'label8', 'barcode')


def corridor(k, x0, x1, hw, hh, wall='cream', floor='pink', ceil='offwhite', size=(6.5, 4.6), lamps=3, power=70, right_gaps=(), left_gaps=()):
    """A room with panelled walls, floor and ceiling. The gaps are openings in the side walls, from and to along x.
    Returns the surfaces: right, left, floor, ceiling."""
    right, left = plane((0, -hw, 0), X, Z, Y), plane((0, hw, 0), X, Z, -Y)
    low, high = plane((0, 0, -hh), X, Y, Z), plane((0, 0, hh), X, Y, -Z)

    def pieces(gaps):
        edges = [x0, *(e for g in gaps for e in g), x1]
        return list(zip(edges[::2], edges[1::2]))
    sides = [(right, -1, pieces(right_gaps)), (left, 1, pieces(left_gaps))]
    for fn, w, parts in ((right, hh, sides[0][2]), (left, hh, sides[1][2]), (low, hw, [(x0, x1)]), (high, hw, [(x0, x1)])):   # dark shell behind the seams
        for a, b in parts:
            k.grid('midgrey', lambda u, v: fn(a + (b - a) * u, (2 * v - 1) * (w + .3), -.12), 1, 1, smooth=False)
    for fn, s, parts in sides:
        for a, b in parts:
            panels(k, fn, (a, b), (-hh + 1.3, hh - 1.3), wall, size, labels=LABELS)
            x = a + 2
            while x < b - 5:   # handrails
                n = k.rnd.uniform(3.4, min(6, b - x - 1))
                h = k.rnd.choice((-.52, -.1, .3)) * hh
                k.rail('skyblue', (x, s * (hw - .3), h), (x + n, s * (hw - .3), h + k.rnd.choice((0, 0, .1))), (0, -s, 0), .17, .85, 'steel')
                x += n + k.rnd.uniform(1.5, 5)
        for v in (-hh + .65, hh - .65):   # corner strips
            k.box('steel', (x1 - x0, .9, .35), frame(fn((x0 + x1) / 2, v, .1), X, (0, -s, 0)), .08)
    panels(k, low, (x0, x1), (-hw + .5, hw - .5), floor, (7.5, 2 * hw - 1), thick=.3, labels=LABELS, marks=.5)
    panels(k, high, (x0, x1), (-hw + .5, hw - .5), ceil, (7.5, 2 * hw - 1), thick=.3, marks=0)
    for i in range(lamps):
        x = x0 + (x1 - x0) * (i + .5) / lamps
        for y in (-hw * .48, hw * .48):
            k.lamp(4.2, 1.1, frame((x, y, hh - .55), X, -Z), power)
    return right, left, low, high


def on(fn, u, v, lift=.3):
    """A frame on a wall: x along the room or against it, so that y is up on the side walls."""
    o, n = fn(u, v, lift), unit(fn(0, 0, 1) - fn(0, 0, 0))
    up = Z if abs(n[2]) < .5 else X
    return frame(o, np.cross(up, n), n)


def ball(k, r, mat='offwhite', openings=(), seg=96):
    """A round room centred on the frame. openings: (direction, radius) of its hatches."""
    ways = [(unit(d), h) for d, h in openings]
    n, m = seg, seg // 2
    f = lambda i, j: r * vec(math.sin(math.pi * j / m) * math.cos(TAU * i / n), math.sin(math.pi * j / m) * math.sin(TAU * i / n), math.cos(math.pi * j / m))
    pts = [f(i, j) for i in range(n) for j in range(m + 1)]
    faces = [(i * (m + 1) + j, (i + 1) % n * (m + 1) + j, (i + 1) % n * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)
             if all(np.linalg.norm(np.cross(f(i + .5, j + .5), d)) > h + .4 or np.dot(f(i + .5, j + .5), d) < 0 for d, h in ways)]
    k.add(mat, pts, faces, smooth=True)
    out = []
    for d, h in ways:   # collars; the frame's z axis points out through the hatch
        at = frame((0, 0, 0), Z if abs(d[2]) < .5 else X, d)
        depth = math.sqrt(r * r - (h + 1.6) ** 2)
        k.lathe(mat, [(h + 2.6, depth - .9), (h + 2.2, depth - .5), (h + .1, depth - .4)], at, 72)
        k.lathe('metal', [(h, depth - .5), (h, depth + 1.2), (h - .3, depth + 1.4), (h - .3, r + 1)], at, 72)
        k.ring('steel', h + .1, h + .6, .4, at @ frame((0, 0, depth - .4), (1, 0, 0), -Z), 72)
        for i in range(16):
            a = TAU * (i + .5) / 16
            k.box('steel', (.7, .45, .4), at @ frame(((h + 1.3) * math.cos(a), (h + 1.3) * math.sin(a), depth - .55), (math.cos(a), math.sin(a), 0)), .06)
        out.append(at @ frame((0, 0, depth)))
    return out


def suit(k, at):
    """A Russian spacewalk suit, hanging with its back to the wall. z points into the room, y up."""
    k.bag('clothwhite', (4.6, 5.6, 3.2), at @ frame((0, 0, 1.8)), .7, .12)
    k.box('white', (4.2, 6.4, 1.6), at @ frame((0, .3, .4)), .4)
    k.lathe('white', [(1.75, 0), (1.7, .5), (1.5, .8)], at @ frame((0, 3.3, 1.9), X, Y), 40)
    k.lathe('glass', [(.01, 1.7), (.7, 1.6), (1.25, 1.2), (1.55, .5), (1.6, 0)], at @ frame((0, 4.5, 2), X, unit(vec(0, .25, 1))), 40)
    k.lathe('white', [(1.66, .1), (1.75, -.3), (1.6, -1.2), (1, -1.9), (.01, -2.1)], at @ frame((0, 4.5, 2), X, unit(vec(0, .25, 1))), 40)
    k.ring('gold', 1.6, 1.8, .2, at @ frame((0, 4.5, 2), X, unit(vec(0, .25, 1))), 40)
    for s in (-1, 1):
        k.tube('clothwhite', [(s * 2.1, 2, 2), (s * 3.2, 1, 2.6), (s * 3.3, -1, 3.4), (s * 2.4, -2.2, 4.4)], .85, 14, at, 9, .1)
        k.bag('clothgrey', (1.2, 1.7, 1), at @ frame((s * 2.1, -2.8, 4.9)), .7, .1)
        k.ring('clothred', .84, .96, .4, at @ frame((s * 3.3, -.2, 3.05), X, unit(vec(0, 1, -.35))), 24)
        k.tube('clothwhite', [(s * 1.1, -2.4, 1.8), (s * 1.3, -5, 2), (s * 1.3, -8, 1.6)], 1.05, 14, at, 10, .09)
        k.bag('clothwhite', (1.9, 1.4, 3), at @ frame((s * 1.3, -8.8, 2.1)), .6, .1)
    k.box('steel', (2.2, 1.5, .7), at @ frame((0, .6, 3.5)), .15)
    k.decal('controls', 1.7, at=at @ frame((0, .7, 3.87)))
    k.decal('flag', 1.1, at=at @ frame((1, 2.1, 3.35)))
    k.tube('clothblue', [(-.8, 0, 3.6), (-1.6, -1.6, 4.4), (-.6, -2.6, 4), (.8, -1.8, 4.2), (.9, .2, 3.7)], .2, 10, at)


def clutter(k, fn, u, v, n, kinds=('bundle', 'gear', 'bag', 'paper', 'camera')):
    """Loose things strapped to a wall, within the given area."""
    q = k.rnd
    spots = []
    for _ in range(n * 14):
        a, b = q.uniform(*u), q.uniform(*v)
        if len(spots) < n and all(abs(a - c) > 3.2 or abs(b - d) > 2.6 for c, d in spots):
            spots.append((a, b))
    for a, b in spots:
        at, kind = on(fn, a, b), q.choice(kinds)
        if kind == 'bundle':
            bundle(k, at @ frame((0, 0, 1.1)) @ turn('z', q.choice((0, 90, 80, 12))), q.uniform(.7, 1.1), q.uniform(2.8, 4.2), q.choice(['clothblue', 'clothblue', 'clothorange', 'clothgreen', 'cloth']), q.choice(['straporange', 'strapwhite', 'strapbrown']))
        elif kind == 'gear':
            gear(k, at)
        elif kind == 'bag':
            k.bag(q.choice(['clothwhite', 'cloth', 'clothblue', 'clothorange', 'clothgrey']), (q.uniform(2.6, 4.4), q.uniform(2.4, 3.6), q.uniform(1.4, 2.4)), at @ frame((0, 0, .9)), .55, .2, q.choice(['strapblack', 'strapbrown', None]), q.choice(['label4', None]))
        elif kind == 'paper':
            k.paper(at, 1.6, 2.2)
        else:
            camera(k, at @ frame((0, 0, 1)) @ turn('x', q.choice((90, -90))) @ turn('z', q.uniform(-20, 20)), q.uniform(2, 3.6))


def zarya(k, hub=21, long=108):
    """The first module, now mostly a store. x = 0 is the hatch to the tunnel from Unity."""
    base = k.base
    k.base = base @ frame((10, 0, 0))
    ball(k, 11, 'offwhite', [((-1, 0, 0), 4), ((1, 0, 0), 4.4), ((0, 0, -1), 4)])
    ring = lambda s: [vec(s, 10.6 * math.cos(a), 10.6 * math.sin(a)) for a in np.linspace(-.6, math.pi + .6, 40)]
    for s in (-2.6, 2.6):
        k.tube('grey', ring(s), .18, 8, curve=1)
    for deg, m in ((20, 'gear'), (55, 'bag'), (125, 'gear'), (160, 'bag'), (-20, 'bag'), (200, 'bag'), (90, 'fan'), (-45, 'bag'), (225, 'bag')):
        a = math.radians(deg)
        n = vec(0, math.cos(a), math.sin(a))
        at = frame(n * 10.3, X, -n)
        if m == 'gear':
            gear(k, at, (4, 3, 1.5))
        elif m == 'fan':
            fan(k, at, 1.5)
        else:
            k.bag(k.rnd.choice(['clothwhite', 'clothblue', 'cloth']), (4.6, 4, 2.6), at @ frame((0, 0, .8)), .5, .2, 'strapbrown', 'label4')
    lid(k, frame((4.6, 7.4, -5.6), X, unit(vec(-.4, -.8, .5))), 3.9)
    for s in (-1, 1):
        k.lamp(3.6, 1, frame((0, s * 4.6, 9.1), X, unit(vec(0, -s * .4, -1))), 1250)
    for deg in (12, 40, 68, 112, 140, 168, 192, 215, -12, -35):
        for s in (-1, 1):
            a = math.radians(deg)
            n = unit(vec(s * .72, math.cos(a), math.sin(a)))
            at = frame(n * 10.7, np.cross(Z if abs(n[2]) < .9 else X, -n), -n)
            kind = k.rnd.random()
            if kind < .35:
                gear(k, at, (2.8, 2.4, 1.3))
            elif kind < .75:
                bundle(k, at @ frame((0, 0, .9)) @ turn('z', 70), .85, 3, k.rnd.choice(['clothblue', 'clothorange', 'clothwhite', 'cloth']))
            elif kind < .9:
                k.paper(at @ frame((0, 0, .1)), 1.6, 2.2)
    ribbed(k, [(-13, -2, -2.6), (-7, -2.6, -3.4), (0, -3.6, -4.4), (7, -2.4, -3.4), (13, -2, -3.2), (24, -7, -8.3), (50, -7.4, -8.4)], .75, 'plastic')
    cables(k, (-13, 1.6, 3.2), (13, 1.8, 3.4), 7, -2.2, .5, away=(0, .3, -1))
    k.base = base
    hatchway(k, hub + 1.6, 4.4, 'white', 'metal', 3.4, 16)

    hw, hh = 9, 9.6
    right, left, low, high = corridor(k, hub + 3, long, hw, hh, ('cream', 'cream', 'offwhite'), 'pink', 'offwhite', lamps=6, power=62)
    for x in (hub + 3, long):
        hole_wall(k, 'cream', x, hw + .4, hh + .4, 4.8 if x < 50 else 4.6)
    for x, c in ((hub + 3.1, 1), (long - .1, -1)):   # things on the end walls
        for y, z in ((-6.8, 6), (6.8, 6), (6.9, -6), (-6.9, -5.6)):
            gear(k, frame((x, y, z), (0, 1, 0), (c, 0, 0)), (3.2, 4, 1.4))
    hatchway(k, long + 1.6, 4.4, 'white', 'metal', 3.4, 16)
    lid(k, frame((long - 4.6, 6.6, 2), Z, unit(vec(-.25, -1, 0))), 4.2)
    for s, fn in ((-1, right), (1, left)):
        clutter(k, fn, (hub + 7, long - 10), (-hh * .15, hh * .72), 26, ('bundle', 'bundle', 'gear', 'bag', 'paper', 'camera', 'bundle'))
        # stores strapped along the lower walls
        x = hub + 6
        while x < long - 9:
            w = k.rnd.uniform(4, 5.6)
            k.bag(k.rnd.choice(['clothwhite', 'cloth', 'clothwhite', 'clothblue', 'clothgrey']), (w, 4.4, 4.2), frame((x + w / 2, s * (hw - 2.6), -hh + 2.6)), .4, .2, k.rnd.choice(['strapblack', 'strapbrown']), k.rnd.choice(['label4', 'barcode', None]))
            x += w + .2
        k.strap('straporange', [(hub + 5, s * (hw - .6), -4), (hub + 25, s * (hw - 3), -4.4), (hub + 50, s * (hw - 3.4), -4.6), (long - 8, s * (hw - .6), -4)], (0, -s, .4), .5, .06)
        k.strap('straporange', [(hub + 5, s * (hw - .5), 4.4), (hub + 24, s * (hw - 1.8), 4.1), (hub + 46, s * (hw - 1.6), 4.3), (hub + 66, s * (hw - .5), 4.4)], (0, -s, .2), .4, .06)
        cables(k, (hub + 4, s * (hw - 1), hh - 1.6), (long - 5, s * (hw - 1), hh - 1.8), 7, 1, .5)
    for u in (hub + 22, hub + 58):   # laptops on arms
        at = frame((u, -hw + 1.8, 1), (1, .15, 0), Z)
        k.laptop(at @ turn('z', 180), 'ui1', 112)
        k.tube('steel', [(u, -hw, .2), (u, -hw + 1, .4), (u, -hw + 1.8, .9)], .16)
    net(k, plane((0, 0, hh - 1.2), X, Y, -Z), (hub + 34, hub + 46), (-3, 3))
    for i in range(5):
        k.bag(k.rnd.choice(['clothwhite', 'clothblue', 'cloth']), (3, 2.6, 1.6), frame((hub + 35.5 + i * 2.3, k.rnd.uniform(-1.6, 1.6), hh - 1.2)) @ turn('z', 40 * i), .6, .2)


def zvezda(k, small=62, long=118):
    """The service module: the Russian bridge, kitchen and bedrooms. x = 0 is the hatch from Zarya."""
    base = k.base
    k.base = base @ frame((11, 0, 0))
    hatches = ball(k, 11.4, 'olive', [((-1, 0, 0), 4.4), ((1, 0, 0), 4.4), ((0, 0, 1), 4), ((0, 0, -1), 4), ((0, 1, 0), 2), ((0, -1, 0), 2)])
    for at in hatches[4:]:
        k.disc('glass', 2, .2, at @ frame((0, 0, .2)), 40)
    for deg in (38, 142, 218, 322):
        a = math.radians(deg)
        n = vec(0, math.cos(a), math.sin(a))
        k.lamp(3.4, 1, frame(n * 10.4, X, -n), 95)
        for s in (-1, 1):
            m = unit(n + s * .75 * X)
            at = frame(m * 10.7, np.cross(m, Z), -m)
            if s * (deg - 180) > 0:
                gear(k, at, (3.2, 2.6, 1.5))
            else:
                k.bag(k.rnd.choice(['clothblue', 'clothwhite', 'clothorange']), (3.6, 3, 2.2), at @ frame((0, 0, .7)), .6, .2, 'strapbrown')
    for s in (-1, 1):   # hatch covers folded aside
        lid(k, frame((s * 6.6, -s * 6.4, s * 5.2), Z, unit(vec(-s * .7, s, -s * .6))), 3.6, 'metal')
    cables(k, (-13, -1.8, 3), (13, -1.6, 3.2), 9, -2.4, .7, away=(0, -.3, -1))
    cables(k, (2.6, 1.6, -13), (2.4, 1.4, 13), 8, 5.5, .7, away=(.7, 1, 0))
    ribbed(k, [(-14, 2, -2.6), (-6, 3.2, -4.6), (1, 4.6, -5.6), (8, 3, -4.4), (14, 2, -3)], .75, 'grey')
    k.base = base
    hatchway(k, 23.6, 4.4, 'grey', 'metal', 3.4, 16)

    # the bridge: narrow part, green, instruments everywhere
    hw, hh = 8.6, 9.6
    right, left, low, high = corridor(k, 25.4, small, hw, hh, ('beige', 'offwhite', 'cream'), 'olive', 'olive', (5, 3.6), 3, 85)
    hole_wall(k, 'olive', 25.4, hw + .4, hh + .4, 4.8)
    for s, fn in ((-1, right), (1, left)):
        for x, z in ((31, 3.6), (36.4, 4), (31, -1), (37, -.8)):   # stacked blue and grey instruments
            gear(k, on(fn, x, z), (4.6, 3.6, 2.2), k.rnd.choice(['blue', 'teal', 'grey', 'black']))
        clutter(k, fn, (42, small - 3), (-6.5, 6.4), 17, ('gear', 'gear', 'bundle', 'camera', 'paper', 'bag', 'camera'))
        k.decal('controls', 5, at=on(fn, 47, 5.6, .5))
        cables(k, (27, s * (hw - .8), 6.8), (small - 2, s * (hw - .9), 6.4), 9, 2, .7, r=(.06, .15))
        cables(k, (30, s * (hw - 1), -2.4), (small - 3, s * (hw - 1), -3.8), 8, 1.8, .7, r=(.06, .16))
        ribbed(k, [(26, s * 6, 8), (34, s * 7.2, 8.4), (48, s * 7.4, 8.3), (small + 6, s * 7.6, 8.4)], .6, 'grey')
        for x, p in ((34, 'ui3'), (44.5, 'ui1'), (52, 'ui2')):
            at = frame((x, s * (hw - 3), -2.6), (s, 0, 0), Z)
            k.laptop(at, p, 108)
            k.tube('steel', [(x, s * hw, -3.6), (x, s * (hw - 1.4), -3.3), (x, s * (hw - 2.8), -2.7)], .16)
    k.disc('steel', 1.6, .4, frame((34, 0, -hh + .3)), 36)
    k.box('midgrey', (9, 5, .5), frame((44, 0, -hh + .6)), .1)
    for s in (-1, 1):
        k.rail('steel', (30, s * 3.4, -hh + .4), (52, s * 3.4, -hh + .4), Z, .16, 1.1)
    k.lathe('white', [(1.1, 0), (1.1, 2.4), (.8, 2.8), (.01, 2.9)], frame((28.4, 0, -hh + .3)), 28)

    # the living room: wider, cream
    HW, HH = 12.4, 10.2
    right, left, low, high = corridor(k, small + .4, long, HW, HH, ('cream', 'beige', 'cream'), 'olive', 'offwhite', (6, 4.4), 4, 82, [(64.4, 75.6)], [(64.4, 75.6), (104.6, 113.4)])
    hole_wall(k, 'cream', long, HW + .4, HH + .4, 4.8)
    for s in (-1, 1):   # the step between the two parts
        k.slab('cream', plane((small, s * (hw + HW) / 2, 0), Y, Z, X), -(HW - hw) / 2, (HW - hw) / 2, -HH, HH, .3, .1)
        for z in (-5, 1, 6):
            k.box('steel', (.5, .5, .2), frame((small + .35, s * 10.4, z), Y, X), .05)
        k.decal('label8', 1.8, at=frame((small + .34, s * 10.4, 4), (0, 1, 0), X))
    k.slab('olive', plane((small, 0, 0), Y, Z, X), -hw, hw, hh, HH, .3, .1)
    for s, fn in ((-1, right), (1, left)):   # sleeping cabins, one on each side
        c = frame((70, s * HW, 0), (-s, 0, 0), (0, -s, 0)) @ np.diag([1, 1, 1, 1.])
        up = lambda x, y, z: frame((70 + x, s * (HW - z), y), (s, 0, 0), (0, -s, 0))
        k.box('clothgreen', (10, 17, .3), up(0, 0, -7), .05)
        for t in (-1, 1):
            k.box('cream', (.4, 17, 7.4), up(t * 5.4, 0, -3.6), .05)
            k.box('beige', (.9, 17.6, .7), up(t * 5.6, 0, .1), .12)
        for y in (-8.8, 8.8):
            k.box('cream', (11.6, .4, 7.4), up(0, y, -3.6), .05)
            k.box('beige', (12, .9, .7), up(0, y, .1), .12)
        k.bag('clothblue' if s > 0 else 'clothgreen', (4.4, 14, 2), up(-1.6, -.4, -5.8), .6, .22)
        k.bag('clothwhite', (3.4, 2.4, 1.3), up(-1.6, 5.4, -4.7), .7, .12)
        k.strap('strapbrown', [(70 - 4.2, s * (HW + 5.4), -1), (70 - 1.6, s * (HW + 4.3), -1), (70 + 1.4, s * (HW + 5.4), -1)], (0, -s, 0), .5)
        k.laptop(frame((73.2, s * (HW + 3.4), 1), (s, 0, 0), Z), 'ui3', 110)
        for x, y, pic in ((3.4, 5.6, 'photo'), (3.3, -4, 'photo'), (.9, 7.2, 'paper3')):
            k.decal(pic, 1.7, at=up(x, y, -6.75))
        k.lamp(2.2, .7, frame((71, s * (HW + 3.4), 8.3), X, -Z), 45)
        k.disc('glass', 1.7, .2, up(2.6, 1, -6.8), 36)
        k.ring('white', 1.7, 2.2, .35, up(2.6, 1, -6.8), 36)
    # table with lids, food warmers and straps
    t = frame((86, 3.4, -3.4))
    k.box('brown', (15, 8, .7), t, .2)
    for i in range(5):
        k.box('red' if i % 2 else 'brown', (2.4, 1.7, .25), t @ frame((-5.6 + i * 2.8, -2.6, .42)), .08)
        k.disc('steel', .5, .5, t @ frame((-5.6 + i * 2.8, 2.6, .3)), 20)
    k.box('grey', (4.6, 4, 2.2), t @ frame((4.6, .4, 1.3)), .2)
    for y in (-1, 1.4):
        k.strap('strapwhite', [(-7.4, y, .4), (-4, y, .75), (0, y, .75), (2.2, y, .45)], Z, .5, .05, t)
    for x, y, m in ((-4, 0, 'foil'), (-2, .6, 'clothgreen'), (-.2, -.4, 'foil'), (.8, 1.4, 'clothorange')):
        k.bag(m, (1.5, 1.9, .5), t @ frame((x, y, .85)) @ turn('z', 30 * x), .5, .1)
    for x in (-6.4, 6.4):
        k.tube('steel', [(x, 0, -.3), (x, 0, -6.5)], .35, 12, t)
    k.rail('steel', (79, 8.2, -6.6), (93, 8.2, -6.6), Z, .18, 1)
    # wall with lenses held by yellow straps
    for i in range(5):
        x = 80 + i * 3.2
        z = 2.4 - (i % 2) * 5
        camera(k, on(right, x, z, .9) @ turn('x', -90) @ frame((0, 0, -2)), 3 + (i % 3) * .8)
        for d in (-1, 1.4):
            k.strap('yellow', [(x - 1.6, -HW + .4, z + d), (x, -HW + 1.7, z + d), (x + 1.6, -HW + .4, z + d)], Y, .36, .05)
    for i in range(4):   # blue containers on rails
        for j in range(2):
            k.box('blue', (2.5, 4, 1.6), on(right, 98.4 + i * 2.8, -4.4 + j * 5, 1.2), .15)
            k.decal('label1', 1.3, at=on(right, 98.4 + i * 2.8, -3.6 + j * 5, 2.02))
    for z in (-7, -1.9, 3.2):
        k.tube('yellow', [(96.4, -HW + 2.2, z), (110, -HW + 2.2, z)], .16, 10)
    clutter(k, right, (112, 116), (-7, 7), 4, ('gear', 'paper'))
    clutter(k, left, (78, 102), (-6, 7.4), 18, ('paper', 'gear', 'bag', 'bundle', 'paper', 'camera'))
    # wash room behind a door
    k.box('beige', (9.6, .4, 18), frame((109, HW - .5, 0)), .12)
    k.box('steel', (.5, .6, 2.4), frame((105.6, HW - 1, 0)), .1)
    k.decal('label3', 2, at=on(left, 109, 6, .9))
    fan(k, on(left, 109, -5.6, .8), 1.5)
    # floor: exercise bike and treadmill
    k.slab('black', plane((102, 0, -HH), X, Y, Z), -7, 7, -3.4, 3.4, .7, .15)
    for i in range(24):
        k.box('darkgrey', (.5, 5.6, .1), frame((95.6 + i * .56, 0, -HH + .74)), .03)
    for s in (-1, 1):
        k.tube('steel', [(96, s * 3.9, -HH + .4), (96, s * 3.9, -4), (99, s * 3.9, -3.2)], .25, 12)
    k.tube('steel', [(96, -3.9, -4), (96, 3.9, -4)], .25, 12)
    k.strap('strapblack', [(100, -3.6, -HH + .8), (99.4, -2, -6), (98.6, -1.2, -4)], X, .5)
    # end wall: icons of the crew, photos, flags, a toy
    e = lambda y, z, d=.2: frame((long - d, y, z), (0, -1, 0), (-1, 0, 0))
    for i, (y, z, w, pic) in enumerate(((-8, 6.4, 3, 'photo'), (-4.4, 7.4, 2.4, 'flag'), (-.8, 7.6, 1.9, 'badge1'), (1.6, 7.6, 1.9, 'badge2'), (4.4, 7.2, 2.8, 'photo'), (8, 6.6, 2.2, 'paper2'), (-8.4, 3.2, 1.8, 'badge3'), (-10.4, 3.4, 1.7, 'badge4'), (8.4, 3, 2.6, 'photo'), (-8.8, .2, 1.8, 'paper1'), (8.8, 0, 1.7, 'badge5'), (10.6, 4.4, 1.6, 'badge6'))):
        k.decal(pic, w, at=e(y, z) @ turn('z', k.rnd.uniform(-5, 5)))
    for y in (-8.6, 8.6):
        gear(k, e(y, -5.4), (5, 5, 2.2))
    for s in (-1, 1):
        k.strap('strapbrown', [(long - .3, s * 6, 5.4), (long - .5, s * 8.4, 5.2), (long - .3, s * 11, 5.4)], -X, .4)
        cables(k, (long - 1, s * 6, 3), (small + 16, s * (HW - 1), HH - 1.6), 6, 1.2, .6)
    hatchway(k, long + 2, 4.4, 'grey', 'metal', 4, 16)
    # tunnel to the cargo ship at the back
    k.lathe('olive', [(6, long + 3), (8, long + 5), (8, long + 17), (5, long + 19)], along(0), 72)
    for x in (long + 6, long + 10.5, long + 15):
        k.ring('grey', 7.4, 8.1, .5, along(x), 72)
    for deg, m in ((30, 'clothwhite'), (150, 'clothblue'), (210, 'cloth'), (330, 'clothwhite')):
        a = math.radians(deg)
        n = vec(0, math.cos(a), math.sin(a))
        k.bag(m, (7, 4, 2.6), frame(n * 6.2 + X * (long + 10.5), X, -n), .5, .2, 'strapbrown')
    k.lamp(4, .9, frame((long + 10, 0, 7.4), X, -Z), 90)


def rassvet(k, long=50):
    """Rassvet: a small laboratory with a port at its far end."""
    hw, hh = 8, 8.4
    k.lathe('offwhite', [(4, -1), (6, .4), (11.4, 2)], along(0), 72)
    hatchway(k, -1.4, 4, 'white', 'metal', 3, 16)
    right, left, low, high = corridor(k, 2, long - 5, hw, hh, ('cream', 'offwhite', 'cream'), ('beige', 'cream'), 'white', (5.6, 4), 3, 88)
    hole_wall(k, 'offwhite', 2, hw + .4, hh + .4, 4.8)
    # the far end: white ring with badges, and the closed hatch
    k.lathe('white', [(11.6, long - 5.2), (9, long - 3), (5.2, long - 1.4), (4.3, long - 1.2), (4.3, long + 2)], along(0), 80)
    k.ring('metal', 6.9, 7.6, .4, frame((long - 2.7, 0, 0), Y, -X), 80)
    k.ring('steel', 4.3, 5, .5, frame((long - 1.6, 0, 0), Y, -X), 80)
    for i in range(12):
        a = TAU * i / 12 + .2
        k.decal(f'badge{i % 6 + 1}', 1.15, at=frame((long - 2.35, 6 * math.cos(a), 6 * math.sin(a)), (0, -1, 0), unit(vec(-1, -.3 * math.cos(a), -.3 * math.sin(a)))))
        k.box('steel', (.8, .5, .5), frame((long - 3.2, 8.2 * math.cos(a), 8.2 * math.sin(a)), (0, math.cos(a), math.sin(a)), -X), .08)
    lid(k, frame((long + .6, 0, 0), Y, -X), 4.2, 'white')
    for s, fn in ((-1, right), (1, left)):
        # workbenches: four units on each side, some with glove openings
        for i in range(4):
            x = 8 + i * 8.6
            if (i + (s > 0)) % 2:
                k.box('white', (7.4, 5.4, 2.6), on(fn, x, 1.6, 1.2), .25)
                k.box('glass', (5.6, 2.2, .1), on(fn, x, 3, 2.52), .04)
                for d in (-1.6, 1.6):
                    k.ring('black', .8, 1.1, .3, on(fn, x + d, .1, 2.5), 32)
                    k.bag('clothblue', (1.5, 1.5, 1), on(fn, x + d, .1, 2.6), .8, .1)
            else:
                k.decal('controls', 4.6, at=on(fn, x, 3.4, .4))
                gear(k, on(fn, x - 1.6, -.2), (3, 2.6, 1.6))
                k.screen('ui1' if s > 0 else 'ui2', 2, 1.4, on(fn, x + 2, -.2, .5))
            k.bag(k.rnd.choice(['clothorange', 'clothwhite', 'cloth', 'clothblue']), (6, 3.4, 3), frame((x, s * (hw - 1.9), -hh + 2.2)), .5, .2, 'strapbrown', 'label4')
        k.strap('strapwhite', [(4, s * (hw - .5), -3.4), (14, s * (hw - 1.6), -3.6), (28, s * (hw - 1.6), -3.6), (42, s * (hw - .5), -3.4)], (0, -s, .2), .45)
        for x in (9, 22, 35):
            k.strap('strapbrown', [(x, s * (hw - .4), 7), (x + .1, s * (hw - .8), 5.4), (x, s * (hw - .4), 4.4)], (0, -s, 0), .4)
        cables(k, (3, s * (hw - .8), 6.6), (long - 7, s * (hw - .8), 6.4), 6, .8, .4)
        k.paper(on(fn, 42.4, 3.2), 1.7, 2.3)
        k.paper(on(fn, 42.6, .4), 1.7, 2.3)
    ribbed(k, [(-4, -1.8, -2.8), (3, -2.4, -3.6), (12, -3, -6.6), (30, -3, -7.2), (42, -2.6, -6.4)], .7, 'plastic')


def poisk(k, long=40):
    """Poisk: a store with two side doors, used for going out in Russian suits."""
    R = 10.8
    k.lathe('cream', [(4, -1), (6.4, .6), (9.4, 3), (R, 7), (R, long - 7), (9.4, long - 3), (6.4, long - .6), (4, long + 1)], along(0), 96)
    hatchway(k, -1.2, 4, 'white', 'metal', 3, 16)
    hatchway(k, long + 1, 4, 'white', 'metal', 2, 16)
    lid(k, frame((long + 1.6, 0, 0), Y, -X), 4.1, 'metal')
    for x in (4, 8.4, 13, 27, 31.6, 36):
        r = R if 6 < x < 34 else 9.8
        k.tube('beige', [vec(x, (r - .1) * math.cos(a), (r - .1) * math.sin(a)) for a in np.linspace(0, TAU, 73)], .28, 8, curve=1)
        for i in range(24):
            a = TAU * i / 24
            k.disc('steel', .13, .2, frame((x, (r - .35) * math.cos(a), (r - .35) * math.sin(a)), X, (0, -math.cos(a), -math.sin(a))), 8)
    for s in (-1, 1):   # the two doors to space, with an orange fabric ring
        d = frame((20, s * (R - 1.4), 0), X, (0, -s, 0))
        k.lathe('beige', [(8.6, -1.6), (7.4, .3), (6.6, .5)], d, 96)
        k.ring('metal', 6, 6.8, .8, d, 96)
        k.ring('clothbrick', 5.3, 6, .6, d, 96)
        k.ring('steel', 5, 5.35, .9, d, 96)
        lid(k, d @ frame((0, 0, .1)), 5, 'metal', 'steel', 1.4)
        k.disc('glass', 1.1, .3, d @ frame((0, 2.5, 1.2)), 36)
        k.ring('steel', 1.1, 1.5, .5, d @ frame((0, 2.5, 1.2)), 36)
        for i in range(10):
            a = TAU * i / 10
            k.box('steel', (1.5, .6, .7), d @ frame((6.4 * math.cos(a), 6.4 * math.sin(a), .9), (math.cos(a), math.sin(a), 0)), .1)
        k.tube('yellow', [d[:3, 3] + vec(6.5 * math.cos(a), -s * 1.5, 6.5 * math.sin(a)) for a in np.linspace(.5, 2.6, 10)], .2, 10)
        k.decal('label3', 2.2, at=frame((20, s * (R - 1.6), 7.9), (s, 0, 0), unit(vec(0, -s, -.6))))
        k.rail('yellow', (12, s * 6.6, -7.6), (28, s * 6.6, -7.6), unit(vec(0, -s, 1)), .2, 1)
    for x, deg in ((9.2, 238), (31, 302)):   # suits by the doors
        a = math.radians(deg)
        n = vec(0, math.cos(a), math.sin(a))
        suit(k, frame(vec(x, 0, 1.6) + vec(0, n[1], 0) * 12.6, (0 if deg else 1, 0, 0) if False else np.cross(Z, vec(0, -n[1], 0)), vec(0, -n[1], 0)))
    for deg in (52, 128):
        a = math.radians(deg)
        n = vec(0, math.cos(a), math.sin(a))
        for x in (6.8, 33.4):
            gear(k, frame(n * 9.6 + X * x, np.cross(Z, -n), -n), (4, 3.4, 1.7))
    for x, y in ((7, 0), (12.6, -2.6), (12.6, 2.6), (18.2, 0), (24, -2.4), (24, 2.6), (30, 0), (34.6, 1)):
        k.bag(k.rnd.choice(['clothwhite', 'cloth', 'clothorange', 'clothblue', 'clothwhite']), (5, 4.8, 3), frame((x, y, -8.7), (1, k.rnd.uniform(-.2, .2), 0)), .5, .2, 'strapbrown', k.rnd.choice(['label4', None]))
    for x in (6.5, 14, 26, 33.5):
        for y in (-3, 3):
            k.lamp(3.4, 1, frame((x, y, 9.6 if 7 < x < 33 else 9), X, unit(vec(0, -y * .1, -1))), 80)
    for s in (-1, 1):
        cables(k, (-2, s * 1.8, 3), (long - 4, s * 6.6, 7.4), 6, -1.8, .7, away=(0, -s * .6, -1))
    ribbed(k, [(-4, -1.4, -3), (2, -2, -4), (8, -3.4, -6), (20, -5, -7.4), (32, -4.6, -7)], .7, 'white')


def nauka(k, long=108):
    """Nauka: the newest large laboratory, with a bedroom and a workshop."""
    k.lathe('cream', [(4, -1), (6.4, .6), (10, 3.4), (10.8, 8), (10.8, 17), (9, 21)], along(0), 96)
    hatchway(k, -1.2, 4, 'white', 'metal', 3, 16)
    for x in (6, 12, 17):
        k.ring('beige', 10, 11, .6, along(x), 96)
    for deg, m in ((35, 'gear'), (145, 'gear'), (-10, 'bag'), (190, 'bag'), (90, 'lamp'), (-50, 'bag'), (230, 'bag')):
        a = math.radians(deg)
        n = vec(0, math.cos(a), math.sin(a))
        at = frame(n * 10.2 + X * 10.5, np.cross(Z if abs(n[2]) < .9 else X, -n), -n)
        if m == 'gear':
            gear(k, at, (6, 4.4, 2))
        elif m == 'bag':
            k.bag(k.rnd.choice(['clothblue', 'clothwhite', 'cloth']), (5.4, 5, 3), at @ frame((0, 0, .8)), .5, .2, 'strapbrown', 'label4')
        else:
            k.lamp(5, 1.4, at @ frame((0, 0, .5)), 90)
    hw, hh = 9.6, 9.8
    right, left, low, high = corridor(k, 21, long - 2, hw, hh, ('cream', 'cream', 'beige'), 'green', 'offwhite', (6.4, 4.8), 7, 66, (), [(58.4, 69.6)])
    hole_wall(k, 'cream', 21, hw + .5, hh + .5, 7.6)
    hole_wall(k, 'cream', long - 2, hw + .5, hh + .5, 4.6)
    hatchway(k, long, 4, 'white', 'metal', 4, 16)
    lid(k, frame((long - 6.4, -7, 2.4), Z, unit(vec(-.3, 1, 0))), 4)
    for s in (-1, 1):   # doorway frames along the room
        for x in (40, 76):
            k.box('beige', (1.2, 1.4, 2 * hh), frame((x, s * (hw - .6), 0)), .2)
            for z in np.arange(-8, 9, 2):
                k.box('steel', (.4, .12, .4), frame((x, s * (hw - 1.32), z)), .03)
    for x in (40, 76):
        k.box('beige', (1.2, 2 * hw, 1), frame((x, 0, hh - .7)), .2)
    # workshop: bench, vice, tools and the station of the robot arm
    k.box('grey', (13, 4.6, .6), frame((33, -hw + 2.4, -2.6)), .12)
    for x in (28, 38):
        k.tube('steel', [(x, -hw + 4, -2.8), (x, -hw + .6, -6.4)], .22, 10)
    k.box('teal', (2.4, 1.6, 1.6), frame((29.4, -hw + 3, -1.6)), .15)
    k.box('steel', (.4, 1.8, 1), frame((30.9, -hw + 3, -1.3)), .08)
    for i in range(9):
        k.box(('red', 'steel', 'yellow')[i % 3], (.35, .3, 1.8 + i % 4 * .4), on(right, 27.6 + i * 1.1, 2.6, .5) @ turn('x', 90), .08)
    k.box('steel', (11, .5, .5), on(right, 32, 3.6, .3), .08)
    for x, pic in ((47, 'ui1'), (52, 'ui3')):
        k.screen(pic, 3.8, 2.5, on(right, x, 2.8, .9))
    k.box('darkgrey', (10.6, 3, .5), frame((49.5, -hw + 1.8, -.4), X, unit(vec(0, .25, 1))), .1)
    k.decal('keys', 3.4, at=frame((47, -hw + 2, -.1), X, unit(vec(0, .25, 1))))
    for x in (51.4, 53.6):
        k.tube('black', [(x, -hw + 2, -.2), (x, -hw + 2.1, 1.2)], .28, 12)
        k.disc('black', .45, .5, frame((x, -hw + 2.1, 1.1)), 20)
    # laboratory: glove box, furnace, plants
    k.box('white', (8.6, 7.4, 3.6), on(right, 64, 1.6, 1.6), .3)
    k.box('glass', (6.8, 3, .1), on(right, 64, 3.4, 3.42), .04)
    for d in (-2, 2):
        k.ring('black', 1, 1.35, .4, on(right, 64 + d, -.3, 3.4), 36)
        k.bag('clothblue', (1.9, 1.9, 1.6), on(right, 64 + d, -.3, 3.6), .8, .1)
    k.lathe('steel', [(2, 0), (2, 5), (1.6, 5.6), (.01, 5.7)], on(right, 71.6, 1, .3), 40)
    k.lathe('darkmetal', [(2.1, 2), (2.2, 2.2), (2.2, 3), (2.1, 3.2)], on(right, 71.6, 1, .3), 40)
    k.box('white', (6, 4.4, 2.6), on(left, 49, 1.4, 1.2), .2)
    k.box('skyblue', (5, 2.6, .1), on(left, 49, 1.2, 2.55), .04)
    for i in range(14):   # seedlings
        x = 46.8 + i * .34
        for d in (-.18, .18):
            k.tube('clothgreen', [(x, hw - 2.7, .1), (x + d, hw - 3, .6), (x + d * 2.4, hw - 3.2, 1 + .3 * (i % 3))], .07, 5)
    # bedroom
    up = lambda x, y, z: frame((64 + x, hw - z, y), (1, 0, 0), (0, -1, 0))
    k.box('clothblue', (11, 17.6, .3), up(0, 0, -6.6), .05)
    for t in (-1, 1):
        k.box('cream', (.4, 17.6, 7), up(t * 5.6, 0, -3.4), .05)
        k.box('beige', (1, 18.4, .8), up(t * 5.8, 0, .1), .12)
        k.box('cream', (12, .4, 7), up(0, t * 8.8, -3.4), .05)
    k.bag('clothgreen', (4.6, 14, 2), up(2, -.4, -5.4), .6, .22)
    k.bag('clothwhite', (3.4, 2.4, 1.3), up(2, 5.4, -4.2), .7, .12)
    k.laptop(frame((60.6, hw + 3, .4), (1, 0, 0), Z), 'ui3', 110)
    for x, y, pic in ((-3.4, 5.4, 'photo'), (-3.4, -4.4, 'badge4'), (-1.4, 7.2, 'photo')):
        k.decal(pic, 1.8, at=up(x, y, -6.35) @ turn('z', 180) @ turn('z', 180))
    k.lamp(2.4, .7, frame((63, hw + 3.2, 8.2), X, -Z), 45)
    # stores and loose things
    clutter(k, left, (24, 39), (-6, 7), 8, ('bag', 'gear', 'bundle', 'paper'))
    clutter(k, left, (79, long - 6), (-6.4, 7), 18, ('bag', 'gear', 'bundle', 'camera', 'paper'))
    clutter(k, right, (79, long - 13), (-6.4, 7), 13, ('bag', 'gear', 'bundle', 'gear', 'paper'))
    for s in (-1, 1):
        for x in (44, 50, 56, 80, 86, 92):
            k.bag(k.rnd.choice(['clothwhite', 'cloth', 'clothblue', 'clothorange']), (5.4, 3.6, 3.4), frame((x, s * (hw - 2.2), -hh + 2.3)), .45, .2, 'strapbrown', k.rnd.choice(['label4', 'barcode', None]))
        cables(k, (22, s * (hw - .9), hh - 1.5), (long - 4, s * (hw - .9), hh - 1.6), 8, .9, .5)
        cables(k, (43, s * (hw - .8), -3.6), (75, s * (hw - .8), -3.8), 6, 1, .5, ('clothorange', 'white', 'grey', 'black'))
    ribbed(k, [(-4, 1.6, -2.8), (3, 2, -4), (12, 3.4, -7.6), (26, 3.6, -8.6), (44, 3.8, -8.7)], .75, 'plastic')
    for y, z, pic, w in ((-6.4, 6.6, 'badge1', 2), (6.4, 6.8, 'flag', 2.6), (6.8, -4, 'paper2', 1.8), (7.2, 2.4, 'badge2', 1.8), (-7.4, -5, 'warning', 2.4)):
        k.decal(pic, w, at=frame((long - 2.1, y, z), (0, -1, 0), (-1, 0, 0)))


def prichal(k):
    """Prichal: a ball with six ports. The one at the bottom holds Soyuz."""
    R = 14.5
    sides = [((1, 0, 0), 4.2), ((0, 1, 0), 4.2), ((-1, 0, 0), 4.2), ((0, -1, 0), 4.2)]
    hatches = ball(k, R, 'cream', [((0, 0, 1), 4.2), ((0, 0, -1), 4.2)] + sides, 128)
    for i, at in enumerate(hatches[2:]):   # four spare ports with closed hatches
        lid(k, at @ frame((0, 0, .6), (1, 0, 0), (0, 0, -1)), 4.1, ('white', 'metal')[i % 2], 'steel', 1.1)
        a = TAU * i / 4
        n = vec(math.cos(a), math.sin(a), 0)
        k.decal(('label1', 'label8', 'label6', 'label2')[i], 2, at=frame(unit(n + Z * .52) * (R - .25), vec(-n[1], n[0], 0), -unit(n + Z * .52)))
    for i in range(4):   # between the ports: lamps, bags, instruments
        a = TAU * (i + .5) / 4
        n = vec(math.cos(a), math.sin(a), 0)
        side = vec(-n[1], n[0], 0)
        k.lamp(4.6, 1.3, frame(unit(n + Z * .62) * (R - .8), side, -unit(n + Z * .62)), 80)
        k.lamp(3.6, 1, frame(unit(n - Z * .95) * (R - .8), side, -unit(n - Z * .95)), 40)
        gear(k, frame(unit(n + Z * .22) * (R - .5), side, -unit(n + Z * .22)), (4.6, 3.2, 1.8))
        k.bag(('clothblue', 'clothwhite', 'clothorange', 'cloth')[i], (5, 3.8, 3), frame(unit(n - Z * .22) * (R - 1.4), side, -unit(n - Z * .22)), .5, .2, 'strapbrown', 'label4')
        k.bag(('clothwhite', 'cloth', 'clothwhite', 'clothblue')[i], (4.4, 3.2, 2.6), frame(unit(n - Z * .56) * (R - 1.2), side, -unit(n - Z * .56)), .5, .2, 'strapwhite')
        k.rail('skyblue', unit(n + side * .13 + Z * 1.15) * (R - .2), unit(n - side * .3 + Z * 1.05) * (R - .2), -unit(n + Z), .18, .9)
        k.tube('beige', [unit(n * math.cos(t) + Z * math.sin(t)) * (R - .1) + side * 3.6 for t in np.linspace(-.85, .85, 24)], .16, 7, curve=1)
        k.tube('beige', [unit(n * math.cos(t) + Z * math.sin(t)) * (R - .1) - side * 3.6 for t in np.linspace(-.85, .85, 24)], .16, 7, curve=1)
    for h in (6.4, -6.4):
        r = math.sqrt(R * R - h * h) - .1
        k.tube('beige', [(r * math.cos(a), r * math.sin(a), h) for a in np.linspace(0, TAU, 97)], .2, 8, curve=1)
    cables(k, (2.4, 2.2, 15), (2, 2.4, -15), 8, 6.6, .7, away=(.75, .7, 0))
    ribbed(k, [(-2.2, 1.6, 17), (-3, 3, 11), (-6.4, 7, 5), (-7, 7.6, -4), (-3, 3.4, -11), (-1.8, 2, -17)], .75, 'white')
    k.paper(frame(unit(vec(.8, -.35, .3)) * (R - .3), vec(.35, .8, 0), -unit(vec(.8, -.35, .3))), 1.8, 2.4)
