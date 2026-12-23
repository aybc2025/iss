"""The visiting ships and the tunnels they dock to, built from NASA photos of the real cabins."""
import math

import numpy as np

from .common import X, Y, Z, along, bundle, cables, camera, fan, gear, hatchway, hole_wall, lid, panels, plane, ribbed
from .kit import TAU, frame, turn, unit, vec


def shell(k, mat, profile, holes, at=None, seg=160, steps=72):
    """A body of revolution around z with round windows. profile: height -> radius; holes: (angle, height, radius)."""
    h0, h1, radius = profile

    def fn(u, v):
        a, h = TAU * u, h0 + (h1 - h0) * v
        return vec(radius(h) * math.cos(a), radius(h) * math.sin(a), h)
    pts = [fn(i / seg, j / steps) for i in range(seg) for j in range(steps + 1)]
    centres = [np.array(fn(a / TAU, (h - h0) / (h1 - h0))) for a, h, _ in holes]
    faces = []
    for i in range(seg):
        for j in range(steps):
            m = fn((i + .5) / seg, (j + .5) / steps)
            if all(np.linalg.norm(m - c) > r for c, (_, _, r) in zip(centres, holes)):
                n = steps + 1
                faces.append((i * n + j, (i + 1) % seg * n + j, (i + 1) % seg * n + j + 1, i * n + j + 1))
    k.add(mat, pts, faces, at, True)
    out = []
    for c, (a, h, _) in zip(centres, holes):   # frames at the windows, z looking into the cabin
        slope = (radius(h + .1) - radius(h - .1)) / .2
        n = -unit(vec(math.cos(a), math.sin(a), -slope))
        out.append((np.eye(4) if at is None else at) @ frame(c, vec(-math.sin(a), math.cos(a), 0), n))
    return out


def porthole(k, at, r, trim='white', deep=1.4, glass='open', skirt=()):
    """A round window. skirt: outer points of a raised frame, for a curved wall."""
    k.lathe(trim, [*skirt, (r + 1.3, -.05), (r + 1.15, .3), (r + .75, .45), (r + .3, .3), (r, -.1), (r - .1, -deep)], at, 72)
    k.ring('black', r - .35, r - .05, .2, at @ frame((0, 0, -deep)), 64)
    k.disc(glass, r - .3, .02, at @ frame((0, 0, -deep)), 48, .005)


def seat(k, at, wide=5.4, long=8.6):
    """A reclining seat: a white shell with a black lining. It opens along z, the head is at +x."""
    def tub(s, lift, squeeze=0.):
        def fn(u, v):
            x = -1 + 2 * u
            w = (1 - abs(min(0, x + .35)) ** 3.2 * 3.95) ** .5 if x < -.35 else 1 - .1 * max(0, x)
            a = math.pi * v
            c = math.copysign(abs(math.cos(a)) ** .62, math.cos(a))
            deep = (3.1 - .5 * max(0, x)) * max(.0, w) ** .8
            flare = 1 + .1 * math.sin(a) * 0
            rim = 1.5 * math.exp(-((x - .55) / .3) ** 2) * abs(math.cos(a)) ** 6   # wings beside the head
            return vec(x * long / 2 * s, wide / 2 * s * max(.02, w) * c * flare, lift + rim - deep * s * math.sin(a) ** .75 + squeeze)
        return fn
    k.grid('white', tub(1, 0), 44, 36, at)
    k.grid('cushion', tub(.9, .16), 44, 36, at)
    rim = tub(1, 0)
    edge = [rim(u, 0) for u in np.linspace(.004, 1, 40) ** 1.4]
    other = [rim(u, 1) for u in np.linspace(1, .004, 40) ** 1.4]
    k.tube('grey', edge, .2, 10, at, 3)
    k.tube('grey', other, .2, 10, at, 3)
    k.strap('grey', [edge[0], rim(.0, .5) * vec(1, 1, 0) + vec(-.1, 0, -.1), other[-1]], (0, 0, 1), .4, .15, at)
    k.bag('cushion', (2.6, 2.9, 1.1), at @ frame((2.7, 0, -.9)), .5, .03)   # head rest
    for s in (-1, 1):
        k.bag('cushion', (2.6, .8, 2.2), at @ frame((2.7, s * 1.9, -.1)), .5, .03)
        k.bag('cushion', (4.6, .7, 1.1), at @ frame((-.8, s * 1.95, -1.2)), .6, .03)
        k.strap('strapblack', [(2.2, s * .8, -.6), (.8, s * .75, -.9), (-.4, s * .5, -1.2), (-1.2, 0, -1.25)], (0, 0, 1), .5, .06, at)
        k.strap('strapblack', [(-1.0, s * 2.3, -.7), (-1.1, s * 1.2, -1.2), (-1.2, 0, -1.25)], (0, 0, 1), .5, .06, at)
    k.disc('darkmetal', .42, .3, at @ frame((-1.2, 0, -1.2)), 24)
    k.strap('strapblack', [(-3.2, .1, -.9), (-4.1, .1, .1), (-4.5, .1, -.7), (-4.55, .1, -2.4)], (-1, 0, .3), .5, .08, at)
    k.disc('black', .5, .4, at @ frame((-4.6, .1, -2.7), (0, 1, 0), (-1, 0, 0)), 24)
    k.tube('white', [(-3.6, 1.6, -1), (-4.7, 1.9, -2), (-4.4, 2.3, -3.4), (-2.6, 2.5, -4)], .1, 8, at)


def dragon(k):
    """Crew Dragon. z points to the nose hatch; the seats face the -x side."""
    top = 25.5

    def radius(h):
        return 17.6 - .32 * h - .012 * max(0, h - 12) ** 2 if h > 2.5 else 16.8 - .25 * (2.5 - h) ** 1.6
    holes = [(math.radians(a), 13.4, 3.85) for a in (68, -68, 152, -152)]
    walls = shell(k, 'white', (0, top, radius), holes)
    for w in walls:
        porthole(k, w @ frame((0, 0, .75)), 3.4, skirt=[(4.85, -1), (4.8, -.2)])
    # wall panels: seams, grips and small fittings
    for a in np.radians([15, 42, 96, 124, 236, 264, 318, 345]):
        k.tube('grey', [vec((radius(h) - .02) * math.cos(a), (radius(h) - .02) * math.sin(a), h) for h in np.linspace(1, 24, 14)], .035, 5, curve=1)
    for h in (7.2, 19.2):
        k.tube('grey', [vec((radius(h) - .02) * math.cos(a), (radius(h) - .02) * math.sin(a), h) for a in np.linspace(0, TAU, 73)], .035, 5, curve=1)
    for a in np.radians([48, 90, -48, -90, 130, -130, 176]):
        for h in (17.4, 9.0):
            n = vec(math.cos(a), math.sin(a), 0)
            at = frame(n * (radius(h) - .1) + Z * h, vec(-n[1], n[0], 0), -n)
            k.box('black', (1.3, .7, .1), at, .04)
            k.tube('white', [(-.9, 0, .1), (-.7, 0, .8), (.7, 0, .8), (.9, 0, .1)], .16, 10, at)
    # nose: ceiling ring and the hatch, standing open into the tunnel
    k.lathe('white', [(radius(23.2) - .3, 23.2), (12.6, 22.3), (11, 21.7), (8.1, 21.9), (7.7, 22.4), (7.6, 24)], seg=96)
    k.ring('black', 6.9, 7.7, .8, frame((0, 0, 23.4), (1, 0, 0), (0, 0, -1)), 80)
    k.light(frame((-3, 0, 21), X, -Z), 7, 7, 260)
    k.light(frame((-9, 0, 7), X, vec(.1, 0, 1)), 7, 12, 170)
    k.lathe('grey', [(6.9, 23.2), (6.8, 25), (5.6, 25.6), (5.3, 26), (5.3, 30)], seg=80)
    for i in range(24):
        a = TAU * i / 24
        c = vec(math.cos(a), math.sin(a), 0)
        k.box('black', (.5, .16, .02), frame(c * 9.6 + Z * 21.78, c, -Z), .005)
        k.screws('steel', [c * 11.4 + Z * 21.83, c * 8.5 + Z * 21.86], -Z, .1)
        if i % 3 == 0:
            k.box('steel', (.9, .5, .5), frame(c * 6.2 + Z * 25, c, -Z), .08)
    for s in (-1, 1):
        k.rail('grey', vec(-5, s * 5.6, 24.2), vec(1, s * 6.6, 24.2), -Z, .2, 1.1)
    # the dark recess behind the seats, with light along its edge
    k.slab('midgrey', plane((9.6, 0, 6), Y, unit(vec(-.28, 0, 1)), unit(vec(-1, 0, -.28))), -9.5, 9.5, 0, 15.5, .4, .15)
    for s in (-1, 1):
        k.slab('darkgrey', plane((9.4, s * 9.5, 6), unit(vec(-.62, s * .3, .0)), unit(vec(-.28, 0, 1)), unit(vec(-.3, -s, 0))), 0, 4.6, 0, 15.5, .3, .1)
        k.box('glow', (.18, .1, 14), frame((6.6, s * 11.1, 13.6), (1, 0, 0), unit(vec(-.28, 0, 1))), .03)
        k.light(frame((6.2, s * 10.8, 14), (0, 0, 1), unit(vec(-1, -s * .7, 0))), 12, .8, 500)
    k.screws('steel', [vec(9.0 - .28 * h, y, 6 + h) for h in (3, 7.5, 12) for y in (-7, -3.5, 0, 3.5, 7)], (-1, 0, -.28), .12)
    # display console on two struts
    c = frame((1.6, 0, 17.4)) @ turn('y', 38)
    k.box('darkgrey', (4.4, 16.4, .9), c, .3)
    k.box('white', (4.8, 17, .34), c @ frame((.1, 0, .62)), .15)
    k.box('black', (.5, 15.4, .5), c @ frame((-2.2, 0, -.2)), .1)
    for y in (-5.2, 0, 5.2):
        k.screen('dragonui', 4.7, 2.7, c @ frame((-.1, y, -.6), (0, -1, 0), (0, 0, -1)), 'black', .2)
    for i in range(16):
        k.box('steel' if i % 5 else 'red', (.3, .3, .12), c @ frame((-1.95, -6 + i * .8, -.52)), .04)
    for s in (-1, 1):
        k.tube('grey', [(.8, s * 6.4, 18.1), (.4, s * 6.4, 21.9)], .28, 14)
        k.lathe('grey', [(.95, 0), (.5, .7), (.3, 1.5)], frame((.75, s * 6.4, 18.1)), 24)
    k.tube('white', [(-1.4, -8.2, 17), (-1.8, -8.6, 14), (-1, -8.2, 11.6), (1, -7, 9.5)], .07)
    k.tube('white', [(-1.4, -8, 17), (-2.2, -7.9, 13), (-.4, -7.4, 11), (1, -6, 9.2)], .07)
    # four seats and the foot rests
    for y, x, z, a, tilt in ((-10.6, 1.4, 9.6, 14, -8), (-3.7, 2.6, 11.4, 3, 0), (3.7, 2.6, 11.4, -3, 0), (10.6, 1.4, 9.6, -14, 8)):
        at = frame((x, y, z)) @ turn('z', a) @ turn('x', tilt) @ turn('y', -16)
        seat(k, at)
        for s in (-1, 1):
            k.tube('darkmetal', [(2, s * 1.8, -2.6), (2.6, s * 1.8, -7.5)], .24, 10, at)
        k.tube('bronze', [(-3.4, 2.5, -2.4), (-7.6, 2.9, -2.6), (-8.4, 2.2, -2.6), (-8.4, -2.2, -2.6), (-7.6, -2.9, -2.6), (-3.4, -2.5, -2.4)], .42, 12, at, 4)
        k.strap('bronze', [(-7.9, 2.4, -2.1), (-7.9, -2.4, -2.1)], (0, 0, 1), 1.1, .12, at)
    k.bag('clothwhite', (2.8, 3.2, 1.5), frame((-4.2, -5.4, 8.4)) @ turn('y', 20), .5, .25, 'strapwhite')
    # floor and cargo
    k.disc('offwhite', 16.6, .3, frame((0, 0, .1)), 72)
    for y in (-9, 0, 9):
        k.slab('white', plane((-13, y, .4), X, Y, Z), 0, 25, -4.3, 4.3, .25, .1)
        k.screws('steel', [vec(x, y + s * 3.9, .65) for x in (-11, -5, 1, 7) for s in (-1, 1)], Z, .13)
    k.box('steel', (6, 5, 5.2), frame((-2, 0, .7)), .15, False)   # the metal locker
    k.box('metal', (.25, 4.6, 4.7), frame((-5.1, 0, 3.3)), .06)
    for i in range(6):
        k.box('steel', (.1, 4.2, .12), frame((-5.26, 0, 1.6 + i * .62)), .03)
    k.box('white', (.12, 1.8, .9), frame((-5.24, .4, 4.9)), .03)
    k.decal('barcode', 1.2, at=frame((-5.31, .4, 4.9), (0, -1, 0), (-1, 0, 0)))
    k.strap('straporange', [(-5.2, -1.7, .9), (-5.3, -1.7, 3), (-5.2, -1.7, 5.9), (-2, -1.7, 6), (1, -1.7, 5.9)], [(-1, 0, 0), (-1, 0, 0), (-.7, 0, .7), (0, 0, 1), (0, 0, 1)], .5)
    k.lamp(3, .5, frame((2.4, 0, 6.3), (0, 1, 0), (-1, 0, .2)), 200)
    for x, y, w, l, h, m in ((-2, -6.6, 5.6, 7.6, 4.6, 'cloth'), (-2, 6.6, 5.6, 7.6, 4.2, 'cloth'), (5, 6, 5, 6, 5, 'cloth'), (5, -6, 5, 6, 5, 'cloth'), (-8.6, 6.2, 4.6, 5, 3.4, 'cloth'), (-8.2, -6.4, 4.8, 4.8, 3.8, 'clothwhite')):
        k.bag(m, (l, w, h), frame((x, y, .7 + h / 2), (1, k.rnd.uniform(-.06, .06), 0)), .3, .13, 'strapblack', 'label4')
        k.strap('strapblack', [(x - l / 2 - .1, y, .8), (x - l / 2 - .1, y, h), (x - l / 2 + .7, y, h + .95), (x + l / 2, y, h + .9)], [(-1, 0, 0), (-1, 0, 0), (-.5, 0, .8), (0, 0, 1)], .42, .07)
    k.bag('clothred', (5.4, 4.6, 2.4), frame((-3.2, 6.8, 6.1)) @ turn('y', -8), .5, .2, 'strapblack', 'label7')
    k.bag('clothgrey', (6, 3, 3), frame((-7, -10.8, 2.3)) @ turn('z', 28), .6, .3)
    k.bag('clothblue', (4.4, 3, 2.6), frame((-8.2, 11, 2.1)) @ turn('z', -30), .6, .25, 'strapwhite')
    for s in (-1, 1):   # life support covers behind the visitor
        k.slab('white', plane((-14.6, s * 5, 2), Y, unit(vec(.18, 0, 1)), X), -4.4, 4.4, 0, 5.4, .5, .2)
        k.screws('steel', [vec(-14 + .18 * h, s * 5 + y, 2 + h) for h in (.8, 4.6) for y in (-3.8, 3.8)], X, .14)
        k.decal(('label6', 'exit')[s > 0], 1.6, at=frame((-13.6, s * 5, 5.2), (0, 1, 0), (1, 0, -.18)))
    wall = lambda a, h, lift=.1: vec(-(radius(h) - lift) * math.cos(a), -(radius(h) - lift) * math.sin(a), h)   # the side behind the visitor
    for grow, mat, thick in ((0, 'grey', .13), (.05, 'white', .2)):   # outline of the side hatch
        w, lo, hi = .2 + grow, 8.6 - grow * 9, 20.4 + grow * 9
        k.tube(mat, [wall(a, h) for a, h in ((-w, lo + 1.5), (-w, 14.5), (-w, hi - 1.5), (-w + .09, hi), (0, hi), (w - .09, hi), (w, hi - 1.5), (w, 14.5), (w, lo + 1.5), (w - .09, lo), (0, lo), (-w + .09, lo))], thick, 8, curve=8, closed=True)
    face = lambda a, h, lift=.12: frame(wall(a, h, lift), (0, 1, 0), unit(wall(a, h, 1.1) - wall(a, h, .1)))
    k.box('grey', (1.7, .7, .3), face(0, 11.8, .2), .12)
    k.tube('metal', [(-.65, 0, .3), (-.65, 0, .8), (.65, 0, .8), (.65, 0, .3)], .1, 12, face(0, 11.8), 8)
    k.paper(face(-.09, 15.2, .4), 1.1, 1.5, 'paper2')
    k.decal('badge2', .8, at=face(.1, 15.4, .4))
    for a, h, pic, w in ((0, 17.6, 'exit', 1.5), (0, 10.4, 'warning', 1.6), (.36, 6.8, 'label6', 1.4), (-.36, 6.8, 'barcode', 1.2)):
        k.decal(pic, w, at=face(a, h))
    for a in (-.3, .3):
        for h in (9.6, 12.4, 15.2, 18):
            k.box('steel', (.5, .5, .2), face(a, h), .06)
    k.lathe('red', [(.01, 0), (.6, 0), (.65, .3), (.65, 3.2), (.3, 3.8), (.25, 4.2), (.01, 4.2)], face(.44, 9.6, .8) @ frame((0, -2, 0), X, Y), 32)   # fire extinguisher
    k.strap('strapblack', [face(.44 + d, 9.6, l)[:3, 3] for d, l in ((-.08, .1), (0, 1.6), (.08, .1))], Z, .4)
    k.screen('ui1', 2, 1.4, face(-.44, 10.6, .3))
    for s in (-1, 1):   # small lockers below the windows, and a pouch with papers
        k.bag('clothgrey', (4.6, 2.4, 1.4), face(s * .62, 7.6, .7), .4, .12, 'strapblack')
        k.paper(face(s * .3, 21.2, .5), 1.1, 1.5)
    for a in range(0, 360, 45):   # ceiling light behind the ring
        t = math.radians(a + 22)
        c = vec(math.cos(t), math.sin(t), 0)
        k.light(frame(c * 11.6 + Z * 21.2, vec(-c[1], c[0], 0), vec(-c[0] * .1, -c[1] * .1, -1)), 6, 1, 160)


def ida(k, long=26):
    """The tunnel between Harmony and the ship."""
    k.lathe('white', [(8.6, -1), (8.6, 5), (7, 8.5), (7, 18), (8, 20), (8, long)], along(0), 80)
    for x in (1.2, 4, 9.5, 13.2, 17, 21.5, 24.5):
        r = 8.6 if x < 5 else 7 if x < 19 else 8
        k.ring('offwhite', r - .5, r + .3, .55, along(x), 80)
        k.screws('steel', [vec(x - .01, (r - .25) * math.cos(a), (r - .25) * math.sin(a)) for a in np.linspace(0, TAU, 33)], -X, .09)
    hatchway(k, long + 1, 5.3, 'grey', 'grey', 2, 24, 'black', plate=8.4)
    hatchway(k, 0, 6.6, 'white', 'white', 1.6, 16, None, plate=9)
    for a, m in ((35, 'black'), (55, 'white'), (140, 'grey'), (-60, 'clothblue')):   # power and data cables, air hose
        a = math.radians(a)
        pts = [vec(x, r * math.cos(a), r * math.sin(a)) for x, r in ((-3, 6), (1, 6.2), (5, 7), (9, 6.2), (14, 6.1), (19, 6.2), (24, 5.6), (29, 4.9))]
        k.tube(m, pts, .16 if m != 'clothblue' else .22, 10)
        k.tube(m, [p + vec(0, .4, .1) for p in pts], .1, 8)
    ribbed(k, [(-4, -3.4, -4.6), (2, -4, -4.9), (8, -3.7, -4.8), (15, -3.6, -4.8), (22, -3.4, -4.4), (30, -2.8, -3.4)], .8, 'plastic')
    for i in range(3):
        a = math.radians(90 + 120 * i)
        n = vec(0, math.cos(a), math.sin(a))
        k.rail('skyblue', vec(9.8, 0, 0) + n * 6.9, vec(16.8, 0, 0) + n * 6.9, -n, .17, .8)
    for i in range(6):
        a = math.radians(60 * i)
        n = vec(0, math.cos(a), math.sin(a))
        k.decal(('label6', 'warning', 'barcode', 'label7', 'exit', 'badge3')[i], 1.3, at=frame(vec(11.5, 0, 0) + n * 6.95, X if i % 2 else -X, -n))
    for x in (6.6, 19.4):
        for a in (45, 225):
            a = math.radians(a)
            n = vec(0, math.cos(a), math.sin(a))
            k.lamp(3.2, .7, frame(vec(x, 0, 0) + n * 6.7, np.cross(X, n), -n), 130)


def soyuz(k):
    """Soyuz. z points to the docking hatch: living module above, the seats below."""
    R = 10.6
    radius = lambda h: math.sqrt(max(.01, R * R - (abs(h) - 1.6 if abs(h) > 1.6 else 0) ** 2))
    walls = shell(k, 'lining', (-10.4, 10.4, radius), [(math.radians(-45), 1.5, 1.7)], None, 128, 56)
    porthole(k, walls[0], 1.4, 'white', 1)
    for h in (-1.4, 2.4, 6.6):   # seams with ties, and yellow velcro
        ring = [vec((radius(h) - .06) * math.cos(a), (radius(h) - .06) * math.sin(a), h) for a in np.linspace(0, TAU, 97)]
        k.tube('strapwhite', ring, .16, 7, curve=1)
        for i in range(0, 96, 5):
            k.box('tape', (.45, .3, .05), frame(ring[i] * vec(.985, .985, 1) + Z * .5, vec(-ring[i][1], ring[i][0], 0), -ring[i]), .01)
    for i in range(12):
        a = TAU * i / 12
        k.tube('strapwhite', [vec((radius(h) - .04) * math.cos(a), (radius(h) - .04) * math.sin(a), h) for h in np.linspace(-6, 9, 16)], .07, 6, curve=1)

    def spot(deg, h, lift=.25):
        a = math.radians(deg)
        p = vec(radius(h) * math.cos(a), radius(h) * math.sin(a), h)
        n = -unit(p * vec(1, 1, .8 if abs(h) > 1.6 else 0))
        return frame(p + n * lift, vec(math.sin(a), -math.cos(a), 0), n)
    for deg, h in ((-24, 1.5), (-10, -.4), (4, 2.2), (150, 1), (163, 2.6)):
        k.paper(spot(deg, h), 1.9, 2.6)
    # docking hatch overhead
    k.lathe('metal', [(6.6, 8.2), (5.4, 8.9), (4.3, 9.6), (4, 10.4), (4, 14)], seg=80)
    k.ring('steel', 5.4, 6.5, .5, frame((0, 0, 8.7), (1, 0, 0), -Z), 80)
    for i in range(16):
        a = TAU * i / 16
        k.box('steel', (1, .5, .5), frame((5.9 * math.cos(a), 5.9 * math.sin(a), 8.1), (math.cos(a), math.sin(a), 0)), .08)
    k.tube('white', [(5.6, 1, 8), (6.8, 1.6, 6.8), (8.4, 1.6, 5)], .5, 14)
    lid(k, spot(118, 5.6, 1.4), 3.9, 'metal', 'steel', 1)
    # sideboard and lockers of the living module
    for deg in (60, 80, 100):
        a = math.radians(deg)
        n = vec(math.cos(a), math.sin(a), 0)
        at = frame(n * 8.1 + Z * -2.6, vec(-n[1], n[0], 0), -n)
        k.box('beige', (2.7, 5.4, 3), at, .2)
        k.decal(('label8', 'controls', 'label1')[(deg - 60) // 20], 1.6, at=at @ frame((0, 1.2, 1.52)) @ turn('z', 180))
        k.box('steel', (.9, .3, .3), at @ frame((0, -.6, 1.6)), .06)
        k.box('steel', (.3, 5, .1), at @ frame((-1.2, 0, 1.52)), .03)
    k.box('white', (2.4, 1.2, .9), spot(30, 3.4, .5), .15)
    k.lamp(1.9, .8, spot(30, 3.4, 1.05), 260)
    k.lamp(2.2, .8, spot(205, 4.2, .7), 330)
    k.lamp(1.6, .7, spot(-80, 5.4, .7), 260)
    for deg, h, m, s in ((185, -2.6, 'clothwhite', (4.4, 3.8, 3)), (208, -3.4, 'clothblue', (4, 3, 2.8)), (232, -2.8, 'clothwhite', (4.6, 4, 3)), (258, -3.8, 'clothorange', (3.4, 2.8, 2.6)), (276, -2.6, 'clothwhite', (4, 4.4, 3)), (20, -4.2, 'clothwhite', (4, 3.4, 3)), (-8, -4.4, 'clothgreen', (3.6, 2.8, 2.6)), (195, .8, 'clothwhite', (3.6, 2.6, 2.2)), (240, 1, 'cloth', (3.8, 2.8, 2.4))):
        k.bag(m, s, spot(deg, h, 1.6), .5, .2, 'straporange' if m == 'clothwhite' else 'strapwhite')
    for deg in (190, 235, 268):
        k.strap('straporange', [spot(deg, h, 3.2 if -4 < h < 0 else .3)[:3, 3] for h in (3, 1, -1.5, -3.4, -5.6)], -vec(math.cos(math.radians(deg)), math.sin(math.radians(deg)), 0), .4)
    cables(k, spot(20, 4)[:3, 3], spot(75, 3.4)[:3, 3], 4, .8, .4, ('white', 'grey'))
    cables(k, spot(130, 2)[:3, 3], spot(180, 4.5)[:3, 3], 4, .7, .4, ('white', 'black', 'grey'))
    # through the lower hatch
    k.lathe('clothbrick', [(6.9, -7.9), (4.6, -9.1)], seg=80)
    k.ring('beige', 4.3, 4.9, .5, frame((0, 0, -9.3)), 80)
    k.lathe('white', [(4.3, -9), (4.2, -12.6), (5.2, -13.2)], seg=80)
    for i in range(6):
        k.disc('white', .22, .12, frame((5.8 * math.cos(i * 1.05), 5.8 * math.sin(i * 1.05), -8.45), (1, 0, 0), (0, 0, 1)), 16)
    descent(k, -23)


def descent(k, z0):
    """The descent module: three seats, the control panel above them. z0: height of the crew's eyes."""
    k.base = k.base @ frame((0, 0, z0))
    k.lathe('lining', [(4.2, 10.4), (5.5, 9.6), (7.4, 7.6), (9.2, 3.5), (10.2, -1.5), (10.6, -6), (9.6, -8.4), (.01, -9)], seg=96)
    for h, r in ((7.6, 7.3), (3.5, 9.1), (-1.5, 10.1)):
        k.tube('strapwhite', [vec(r * math.cos(a), r * math.sin(a), h) for a in np.linspace(0, TAU, 73)], .15, 7, curve=1)
    # control panel, on the +x side
    p = frame((6.6, 0, 1.6), (0, -1, 0), unit(vec(-1, 0, -.12)))
    k.box('grey', (11.6, 4.8, 2.4), p @ frame((0, 0, -1.1)), .35)
    k.box('midgrey', (11, 4.3, .2), p @ frame((0, .05, .14)), .1)
    for x, pic in ((-3.2, 'ui1'), (3.2, 'ui2')):
        k.screen(pic, 3.1, 2.35, p @ frame((x, .6, .3)), 'black', .3)
        for i in range(7):
            k.box('offwhite', (.34, .3, .18), p @ frame((x - 1.5 + i * .5, -1.25, .3)), .05)
    for i in range(3):
        for j in range(4):
            k.box(('offwhite', 'grey', 'red', 'offwhite', 'yellow')[(i * 3 + j) % 5], (.46, .4, .2), p @ frame((-.75 + i * .75, 1.5 - j * .62, .3)), .06)
    for i in range(20):
        k.box('offwhite' if i % 6 else 'orange', (.38, .34, .2), p @ frame((-4.9 + i * .515, -1.85, .3)), .05)
    k.disc('black', .7, .3, p @ frame((0, -1.05, .2)), 28)
    k.decal('label8', 1.2, at=p @ frame((-4.6, 2, .26)))
    k.lathe('steel', [(1.2, 0), (1.2, 3), (1.35, 3.1), (1.35, 3.8), (1.05, 3.8), (1.0, 3.5), (.01, 3.4)], p @ frame((0, -3.4, -1.6)), 36)   # periscope
    k.screen('ui3', 1.3, 1.3, p @ frame((0, -3.4, 2.05)), 'black', .1)
    # seats: three shaped shells side by side, legs folded towards the panel
    for y, a in ((-5.4, 14), (0, 0), (5.4, -14)):
        at = frame((-1.2, y, -5.4)) @ turn('z', a)
        k.bag('clothgrey', (9.6, 4.4, 1.5), at @ frame((-.6, 0, 0)) @ turn('y', 14), .3, .05)
        k.bag('padding', (8.6, 3.5, 1), at @ frame((-.7, 0, .75)) @ turn('y', 14), .3, .05)
        k.bag('clothwhite', (2.6, 2.8, 1.2), at @ frame((-4.2, 0, 1.5)) @ turn('y', 20), .5, .05)
        for s in (-1, 1):
            k.slab('white', plane((-5.4, s * 2.1, 1.0), unit(vec(1, 0, -.24)), Z, vec(0, -s, 0)), 0, 7.4, -.8, 1.3, .4, .15, at=at)
            k.strap('strapblack', [(-3.6, s * .8, 2), (-2, s * .7, 1.8), (-.4, s * .3, 1.4)], Z, .5, .06, at)
        k.disc('steel', .4, .25, at @ frame((-.3, 0, 1.3)), 24)
        k.tube('steel', [(3.4, -1.2, -.2), (4.4, -1.2, 1), (4.4, 1.2, 1), (3.4, 1.2, -.2)], .16, 8, at)
    for s in (-1, 1):   # stowage around the hatch, controls for hands
        for i in range(3):
            a = math.radians(s * (62 + i * 32))
            n = vec(math.cos(a), math.sin(a), 0)
            k.bag('clothwhite', (4, 3.2, 2.2), frame(n * 7.2 + Z * 5, vec(-n[1], n[0], 0), -unit(n + Z * .4)), .6, .16, 'straporange')
        k.tube('darkgrey', [(2.6, s * 1.9, -3.8), (2.6, s * 1.9, -2.2)], .3, 12)
        k.disc('black', .5, .7, frame((2.6, s * 1.9, -2.3)), 20)
        k.lamp(1.7, .6, frame((2.4, s * 5.4, 7), (1, 0, 0), unit(vec(-.1, -s * .5, -1))), 330)
        porthole(k, frame((0, s * 9.55, .8), (1, 0, 0), (0, -s, 0)), 1.5, 'white', .1, 'glass')
    for deg in (150, 180, 210):
        a = math.radians(deg)
        n = vec(math.cos(a), math.sin(a), 0)
        k.bag('clothwhite', (3.8, 3.6, 2), frame(n * 8.6 + Z * 1.6, vec(-n[1], n[0], 0), -n), .5, .16, 'straporange')
    for y in (-4, 4):
        cables(k, (6, y, 4), (0, y * 1.8, 5.6), 4, .8, .5, ('white', 'grey', 'green'), away=(-.3, 0, -1))
    ribbed(k, [(7, -5, 4), (4, -7, 5.4), (-2, -7.6, 5), (-6, -5.4, 2)], .5, 'white')


def cygnus(k, long=52):
    """Cygnus: a round store full of white bags held by black straps. Its door is at x = 0."""
    R = 15
    k.lathe('white', [(6.4, 0), (12.6, 1.4), (R, 4), (R, long - 3), (13, long), (.01, long)], along(0), 96)
    hatchway(k, 0, 6.2, 'white', 'white', 2, 16, None)
    hw = 7.4
    for s in (-1, 1):   # side frames with white grid panels
        for i in range(5):
            x = 5 + i * 9.2
            k.box('white', (.7, .7, 21), frame((x, s * hw, 0)), .12)
            k.box('white', (.7, 21, .7), frame((x, 0, s * hw * 1.02)), .12)
            k.screws('steel', [vec(x, s * (hw - .36), h) for h in np.arange(-6.6, 7, 1.3)], (0, -s, 0), .1)
    names = ('clothwhite', 'clothwhite', 'cloth', 'clothwhite', 'padding')
    for i in range(5):   # four walls of bags in bays
        x = 9.6 + i * 9.2 if i < 4 else 5 + 9.2 * 4 + 4
        for q in range(4):
            side = turn('x', 90 * q)
            for j in range(3):
                w = 4.6
                deep = k.rnd.uniform(3.8, 4.6)
                if i == 4 and q == 1 and j == 1:
                    continue
                k.bag(k.rnd.choice(names), (8.3 if i < 4 else 6, w, deep), side @ frame((x, (j - 1) * 4.7, -hw - .5 - deep * .42)), .3, .16, None, k.rnd.choice(['label4', 'barcode', None, None]))
            for j in (-1.4, 1.5):   # straps along and across, with loose ends
                k.strap('strapblack', [(x - 4.4, j * 2.6, -hw + .1), (x - 2, j * 2.6, -hw + .35), (x + 2, j * 2.6, -hw + .35), (x + 4.4, j * 2.6, -hw + .1)], Z, .5, .06, side)
                k.box('black', (.9, .75, .22), side @ frame((x + k.rnd.uniform(-1.5, 1.5), j * 2.6, -hw + .45)), .05)
            for dx in (-2.4, 2.2):
                k.strap('strapblack', [(x + dx, -7.2, -hw + .2), (x + dx + .1, -3, -hw + .46), (x + dx, 3, -hw + .46), (x + dx, 7.2, -hw + .2)], Z, .5, .06, side)
            if k.rnd.random() < .75:   # a loose end floating into the room
                y = k.rnd.uniform(-4, 4)
                d = k.rnd.uniform(-1, 1)
                k.strap('strapblack', [(x - 2, y, -hw + .5), (x - 1, y + d, -hw + 1.6), (x + .4, y - d, -hw + 2.7), (x + 1.4, y + d * .4, -hw + 3.6)], [(0, 1, .3), (0, .4, 1), (0, 1, .2), (0, .3, 1)], .5, .06, side)
    end = frame((long - 3.2, 0, 0), (0, 1, 0), (-1, 0, 0))   # end wall of bags behind a web
    for i in range(3):
        for j in range(3):
            k.bag(k.rnd.choice(names), (4.7, 4.7, 4), end @ frame(((i - 1) * 4.8, (j - 1) * 4.8, -.6)), .3, .16, None, 'label4' if i == j else None)
    for t in (-4.8, -1.8, 1.8, 4.8):
        k.strap('strapblack', [(t, -7.4, 1), (t, -3, 1.7), (t, 3, 1.7), (t, 7.4, 1)], Z, .5, .06, end)
        k.strap('strapblack', [(-7.4, t, 1.1), (-3, t, 1.8), (3, t, 1.8), (7.4, t, 1.1)], Z, .5, .06, end)
    for a in range(45, 360, 90):   # corner lights and rails
        c = turn('x', a)
        for i in range(3):
            k.lamp(4.6, .7, c @ frame((11 + i * 14, 0, 9.3), (1, 0, 0), (0, 0, -1)), 95)
        k.tube('steel', [(3, 0, 9.2), (long - 8, 0, 9.2)], .2, 10, c)
    for s in (-1, 1):   # around the door, seen when looking back
        for t in (-1, 1):
            k.slab('white', plane((2.9, s * 8.9, t * 5), Y, Z, X), -2.2, 2.2, -4, 4, .3, .1)
            k.screws('steel', [vec(3.2, s * 8.9 + a, t * 5 + b) for a in (-1.8, 1.8) for b in (-3.5, 0, 3.5)], X, .1)
    k.decal('exit', 2, at=frame((3.4, 0, 8.2), (0, 1, 0), X))
    ribbed(k, [(-3, -3, -4.2), (1, -3.2, -4.4), (5, -5, -5.6), (12, -5.9, -6), (22, -6, -6), (30, -5.6, -5.4)], .75, 'plastic')
    fan(k, frame((3.2, 9, -9.6), (0, 1, 0), X), 1.5)


def progress(k, long=30):
    """Progress: a small dim cargo ship. Its door is at x = 0."""
    R = 10.4
    k.lathe('seagreen', [(4, 0), (6.6, .8), (9.2, 3.6), (R, 8), (R, long - 8), (9, long - 3.4), (5, long), (.01, long)], along(0), 80)
    hatchway(k, -.6, 4, 'white', 'metal', 2.4, 16)
    for a in range(0, 360, 60):   # frame rails that carry the load
        t = math.radians(a + 30)
        n = vec(0, math.cos(t), math.sin(t))
        k.tube('offwhite', [n * 6.2 + X * 3, n * 7 + X * 6, n * 7 + X * (long - 7), n * 6 + X * (long - 4)], .22, 10)
        for x in np.arange(6, long - 6, 3.4):
            k.box('offwhite', (.5, .7, 2.9), frame(n * 8.4 + X * x, X, n), .08)
            k.disc('steel', .14, .2, frame(n * 6.9 + X * x, X, -n), 10)
    mats = ('clothwhite', 'cloth', 'clothwhite', 'clothblue', 'clothorange', 'clothbrown', 'clothgreen')
    for i in range(6):
        t = TAU * i / 6
        for x in (6.8, 11.8, 16.8, 21.8):
            if (i, x) in ((4, 6.8), (1, 11.8)):
                continue
            n = vec(0, math.cos(t), math.sin(t))
            at = frame(n * 7.4 + X * x, X, -n)
            if k.rnd.random() < .22:   # a metal container
                k.box('steel', (4.4, 4.6, 3.2), at, .2)
                k.decal('label1', 2, at=at @ frame((0, .6, 1.62)))
                k.tube('steel', [(-.9, -1, 1.6), (-.9, -1, 2.1), (.9, -1, 2.1), (.9, -1, 1.6)], .1, at=at)
            else:
                k.bag(k.rnd.choice(mats), (4.6, 5, 3.6), at, .45, .22, k.rnd.choice(['strapbrown', 'strapwhite', None]))
            k.strap('strapbrown', [(-2.4, -2.9, .6), (-.8, -1.2, 2.05), (.8, 1.2, 2.05), (2.4, 2.9, .6)], Z, .45, .06, at)
    for y, z in ((-2.6, -1.6), (2.4, -1.8), (.2, 2.2)):   # the far end
        k.bag(k.rnd.choice(mats), (5, 4.8, 4), frame((long - 5.6, y, z), (0, 1, 0), (-1, 0, 0)), .5, .22, 'strapbrown')
    for d in (-1, 1):
        k.strap('strapbrown', [(long - 9, -5, 4.5 * d), (long - 8.3, 0, 0), (long - 9, 5, -4.5 * d)], -X, .5)
    lid(k, frame((4.6, 5, -4.6), X, unit(vec(-.4, -1, 1))), 3.8, 'metal', 'steel', 1)
    fan(k, frame((5.4, -5.6, 3), (0, 1, 0), unit(vec(-1, .5, -.3))), 1.2)
    ribbed(k, [(-4, -1.6, -2.8), (0, -1.8, -3), (4, -3.2, -4), (9, -4.4, -4.6), (15, -4.2, -4.2), (19, -3, -3)], .7, 'white')
    cables(k, (2, 3, 3), (20, 5, 4.4), 6, .6, .5, ('white', 'grey', 'black'), away=(0, -.6, -.6))
    for x, a in ((5, 70), (13, 110), (22, 75)):
        t = math.radians(a)
        n = vec(0, math.cos(t), math.sin(t))
        k.lamp(2.6, .8, frame(n * 5.9 + X * x, np.cross(X, n), -n), 170)


def pma(k, long=24):
    """The old tunnel between Unity and Zarya: a lopsided cone, always used as a store."""
    def fn(u, v):
        a, x = TAU * u, long * v
        t = min(1, max(0, (v - .12) / .66))
        r, drop = 11.5 - 4 * t, 1.6 * t * (1 - t) * 2
        return vec(x, r * math.cos(a), r * math.sin(a) - drop)
    k.grid('white', fn, 96, 40)
    k.lathe('white', [(6.6, -.3), (11.8, -.3)], along(0), 80)   # around Unity's hatch
    for v in (.04, .12, .3, .48, .64, .8, .94):
        k.tube('offwhite', [fn(u, v) * vec(1, .985, .985) for u in np.linspace(0, 1, 73)], .3, 8, curve=1)
        k.screws('steel', [fn(u, v) * vec(1, .95, .95) for u in np.linspace(0, 1, 41)], -X, .09)
    for i in range(12):
        u = i / 12 + .02
        k.tube('offwhite', [fn(u, v) * vec(1, .99, .99) for v in np.linspace(.05, .95, 12)], .18, 6, curve=1)
    hatchway(k, long + 1, 4, 'white', 'metal', 3, 16, plate=9)
    lid(k, frame((long - 4, 6.4, 3.4), X, unit(vec(-.35, -1, -.4))), 3.9)
    mats = ('clothwhite', 'cloth', 'clothwhite', 'padding', 'clothblue')
    for v, u in ((.2, .62), (.2, .7), (.21, .78), (.2, .86), (.2, .54), (.44, .6), (.44, .7), (.45, .8), (.45, .9), (.2, .05), (.2, .4), (.44, .07), (.2, .33)):
        p, q = fn(u, v), fn(u, v) * vec(1, 0, 0) - vec(0, 0, .5)
        n = unit(q - p)
        at = frame(p + n * 1.9, X, n)
        k.bag(k.rnd.choice(mats), (5, 4.4, 3), at, .35, .16, 'strapblack', k.rnd.choice(['label4', 'barcode', None]))
    for u in (.58, .74, .9):
        k.strap('straporange', [fn(u, v) + unit(vec(fn(u, v)[0], 0, -.5) - fn(u, v)) * h for v, h in ((.06, .3), (.12, 3), (.3, 3.7), (.5, 3.6), (.6, .5))], Z, .5)
    for u, m in ((.17, 'white'), (.19, 'black'), (.21, 'grey'), (.235, 'white'), (.3, 'skyblue')):
        k.tube(m, [fn(u, v) * vec(1, .9, .9) + vec(0, k.rnd.uniform(-.2, .2), 0) for v in (0, .15, .35, .55, .75, .9)] + [vec(long + 1, 1.6 * math.cos(TAU * u) * 2, 3.2), vec(long + 5, 1, 3.3)], .15, 8)
    ribbed(k, [(-3, -5.5, -5.5), (3, -6.5, -6.6), (9, -4.6, -5.6), (16, -3.2, -4.4), (22, -2, -3.4), (27, -1.6, -3)], .75, 'plastic')
    for u in (.44, .08):
        a, b = fn(u, .3), fn(u, .72)
        k.rail('skyblue', a, b, unit(-(a + b) * vec(0, 1, 1)), .17, .9)
    for u, v, name in ((.36, .7, 'warning'), (.04, .75, 'exit'), (.14, .7, 'badge1'), (.47, .85, 'badge2')):
        p = fn(u, v)
        k.decal(name, 1.4, at=frame(p * vec(1, .965, .965), np.cross(-unit(p * vec(0, 1, 1)), X) * -1, -unit(p * vec(0, 1, 1))))
    for v, u in ((.22, .25), (.56, .3), (.56, .2), (.86, .25)):
        p = fn(u, v)
        k.lamp(4, .9, frame(p * vec(1, .9, .9) - Z * .3, Y, -Z), 95)
