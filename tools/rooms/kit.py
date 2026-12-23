"""Parts for building station rooms in Blender: panels, bags, straps, cables, screens and materials.

A Kit collects geometry by material and turns it into one object per material. Lengths are decimetres.
Every part is placed through a frame (4x4 matrix), so a room can be built around its own axes and then
put where it belongs on the station.
"""
import math
import random

import bpy
import numpy as np
from mathutils import Matrix
from PIL import Image, ImageDraw, ImageFont

TAU = 2 * math.pi
GAIN = 14   # Blender's watts are per metre, and one unit here is a decimetre


def vec(*v):
    return np.array(v, float)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) or 1)


def frame(at=(0, 0, 0), x=(1, 0, 0), z=(0, 0, 1)):
    """A frame at a point, from the directions of its x axis and (roughly) its z axis."""
    x = unit(x)
    y = unit(np.cross(z, x))
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, np.cross(x, y), at
    return m


def turn(axis, degrees):
    a, m = math.radians(degrees), np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = m[j, j] = math.cos(a)
    m[i, j], m[j, i] = -math.sin(a), math.sin(a)
    return m


class Kit:
    def __init__(self, name, seed=1, light=1):
        self.bright = light   # brightness of all the lamps in the room
        self.name, self.parts, self.base, self.rnd, self.lamps = name, {}, np.eye(4), random.Random(seed), []

    # --- raw geometry
    def add(self, mat, points, faces, at=None, smooth=False, uv=None):
        points = np.asarray(points, float)
        m = self.base if at is None else self.base @ at
        if np.linalg.det(m[:3, :3]) < 0:
            faces = [f[::-1] for f in faces]
        self.parts.setdefault(mat, []).append((points @ m[:3, :3].T + m[:3, 3], faces, smooth, uv))

    def grid(self, mat, fn, nu, nv, at=None, smooth=True, closed=False, uv=False, flip=False):
        """A surface from fn(u, v) with u and v in 0..1."""
        us, vs = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)
        pts = np.array([fn(u, v) for u in us for v in vs])
        w = nv + 1
        quads = [(i * w + j, (i + 1) * w + j, (i + 1) * w + j + 1, i * w + j + 1) for i in range(nu) for j in range(nv)]
        if flip:
            quads = [q[::-1] for q in quads]
        self.add(mat, pts, quads, at, smooth, [(u, v) for u in us for v in vs] if uv else None)

    def slab(self, mat, fn, u0, u1, v0, v1, thick=.2, edge=.08, nu=1, nv=1, at=None, scale=(1, 1)):
        """A panel with rounded-off edges on any surface. fn(u, v, d) gives the point d above the surface.
        scale: length of one unit of u and of v, so that the edge has the same width on all sides."""
        eu, ev = edge / scale[0], edge / scale[1]
        rings = [(0, 0, 0), (0, 0, thick - edge), (eu * .35, ev * .35, thick - edge * .3), (eu, ev, thick)]
        smooth = nu * nv > 1
        pts, faces = [], []

        def loop(iu, iv, d):
            a, b, c, e = u0 + iu, u1 - iu, v0 + iv, v1 - iv
            out = [fn(a + (b - a) * i / nu, c, d) for i in range(nu)] + [fn(b, c + (e - c) * i / nv, d) for i in range(nv)]
            return out + [fn(b - (b - a) * i / nu, e, d) for i in range(nu)] + [fn(a, e - (e - c) * i / nv, d) for i in range(nv)]

        n = 2 * (nu + nv)
        for r in rings:
            pts += loop(*r)
        for k in range(len(rings) - 1):
            faces += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
        self.add(mat, pts, faces, at, False)
        iu, iv, d = rings[-1]
        a, b, c, e = u0 + iu, u1 - iu, v0 + iv, v1 - iv
        self.grid(mat, lambda u, v: fn(a + (b - a) * u, c + (e - c) * v, d), nu, nv, at, smooth)

    def box(self, mat, size, at=None, edge=.06, centre=True):
        """A box with chamfered edges, centred on its frame (or standing on it)."""
        x, y, z = (s / 2 for s in size)
        e = min(edge, x * .45, y * .45, z * .45)
        o = 0 if centre else z
        pts, index = [], {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for k in range(3):
                        p = [sx * x, sy * y, sz * z]
                        for a in range(3):
                            if a != k:
                                p[a] -= (sx, sy, sz)[a] * e
                        index[sx, sy, sz, k] = len(pts)
                        pts.append((p[0], p[1], p[2] + o))
        faces = []
        for k in range(3):
            a, b = [i for i in range(3) if i != k]
            for s in (-1, 1):
                q = []
                for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    c = [0, 0, 0]
                    c[k], c[a], c[b] = s, sa, sb
                    q.append(index[(*c, k)])
                faces.append(q)
            for sa in (-1, 1):
                for sb in (-1, 1):
                    c, d = [0, 0, 0], [0, 0, 0]
                    c[k], d[k] = -1, 1
                    c[a] = d[a] = sa
                    c[b] = d[b] = sb
                    faces.append((index[(*c, a)], index[(*d, a)], index[(*d, b)], index[(*c, b)]))
        faces += [[index[sx, sy, sz, k] for k in range(3)] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        pts = np.array(pts)
        mid = np.array([0, 0, o])
        faces = [f if np.dot(np.cross(pts[f[1]] - pts[f[0]], pts[f[2]] - pts[f[0]]), pts[list(f)].mean(0) - mid) > 0 else f[::-1] for f in map(list, faces)]
        self.add(mat, pts, faces, at)

    def lathe(self, mat, profile, at=None, seg=64, arc=(0, TAU), smooth=True):
        """Turns a profile of (radius, height) around z."""
        p = np.array(profile, float)
        n, full = len(p), abs(arc[1] - arc[0] - TAU) < 1e-6
        k = seg if full else seg + 1
        a = arc[0] + (arc[1] - arc[0]) * np.arange(k) / seg
        pts = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (k, 1))], -1).reshape(-1, 3)
        faces = [(i * n + j, (i + 1) % k * n + j, (i + 1) % k * n + j + 1, i * n + j + 1) for i in range(seg) for j in range(n - 1)]
        self.add(mat, pts, faces, at, smooth)

    def disc(self, mat, r, h=.2, at=None, seg=32, edge=.05):
        self.lathe(mat, [(r, 0), (r, h - edge)], at, seg)
        self.lathe(mat, [(r, h - edge), (r - edge, h)], at, seg)
        self.lathe(mat, [(r - edge, h), (0.001, h)], at, seg, smooth=False)

    def ring(self, mat, inner, outer, h, at=None, seg=64, edge=.1):
        for a, b in (((inner, 0), (inner, h - edge)), ((inner, h - edge), (inner + edge, h)), ((inner + edge, h), (outer - edge, h)), ((outer - edge, h), (outer, h - edge)), ((outer, h - edge), (outer, 0))):
            self.lathe(mat, [b, a], at, seg)

    # --- lines
    def tube(self, mat, points, r=.1, seg=8, at=None, curve=6, ribs=0, closed=False):
        """A cable, pipe or rail through the given points. ribs: depth of the folds of a flexible hose."""
        p = smooth_path(points, curve, closed)
        t = np.gradient(p, axis=0) if not closed else np.roll(p, -1, 0) - np.roll(p, 1, 0)
        t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9
        n = np.cross(t[0], (0, 0, 1) if abs(t[0][2]) < .9 else (1, 0, 0))
        pts = []
        for i in range(len(p)):
            n = unit(n - t[i] * np.dot(n, t[i]))
            b = np.cross(t[i], n)
            q = r * (1 + ribs * (i % 2))
            pts += [p[i] + q * (math.cos(TAU * k / seg) * n + math.sin(TAU * k / seg) * b) for k in range(seg)]
        m = len(p)
        faces = [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) % m * seg + (k + 1) % seg, (i + 1) % m * seg + k) for i in range(m if closed else m - 1) for k in range(seg)]
        if not closed:
            faces += [list(range(seg))[::-1], [(m - 1) * seg + k for k in range(seg)]]
        self.add(mat, pts, faces, at, True)

    def strap(self, mat, points, up, width=.45, thick=.04, at=None, curve=5):
        """A flat strap through the given points. up: direction its flat side faces (one, or one for each point)."""
        p = smooth_path(points, curve)
        up = np.asarray(up, float)
        ups = np.tile(up, (len(p), 1)) if up.ndim == 1 else np.array([[np.interp(i / (len(p) - 1), np.linspace(0, 1, len(up)), up[:, k]) for k in range(3)] for i in range(len(p))])
        t = np.gradient(p, axis=0)
        pts = []
        for i in range(len(p)):
            s = unit(np.cross(t[i], ups[i])) * width / 2
            u = unit(np.cross(s, t[i])) * thick
            pts += [p[i] - s, p[i] + s, p[i] + s + u, p[i] - s + u]
        faces = [(i * 4 + a, i * 4 + b, i * 4 + 4 + b, i * 4 + 4 + a) for i in range(len(p) - 1) for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]
        self.add(mat, pts, faces, at, True)

    def rail(self, mat, a, b, up, r=.12, rise=.6, feet=None, at=None):
        """A handrail between two points, standing off the wall."""
        a, b, up = map(np.asarray, (a, b, up))
        d = unit(b - a)
        self.tube(mat, [a + up * .02, a + up * rise * .7, a + up * rise + d * .3, b + up * rise - d * .3, b + up * rise * .7, b + up * .02], r, 10, at, 5)
        for p in (a, b):
            self.box(feet or mat, (.6, .4, .14), (np.eye(4) if at is None else at) @ frame(p + up * .05, d, up), .05)

    # --- soft things
    def bag(self, mat, size, at=None, full=.5, wrinkle=.12, straps=None, label=None):
        """A cloth cargo bag. full: how rounded it is, 0 to 1."""
        x, y, z = (s / 2 for s in size)
        r, n = self.rnd, 14
        ph = [r.uniform(0, TAU) for _ in range(9)]
        wrinkle *= min(1, min(size) / 3)
        k = 2.2 + (1 - full) * 7

        def fn(d):
            q = np.abs(d) ** k
            p = d / q.sum() ** (1 / k)
            w = wrinkle * (math.sin(p[0] * 5 + ph[0] + 2 * math.sin(p[2] * 4 + ph[1])) * math.sin(p[1] * 6 + ph[2]) + .6 * math.sin(p[2] * 9 + ph[3] + p[0] * 5) * math.sin(p[0] * 8 + ph[4]) + .4 * math.sin(p[1] * 14 + ph[5] + p[2] * 9))
            return p * vec(x, y, z) + unit(d) * w * (1 if full > .15 else .5)

        for axis in range(3):
            for s in (-1, 1):
                a, b = [i for i in range(3) if i != axis]

                def side(u, v, axis=axis, s=s, a=a, b=b):
                    d = np.zeros(3)
                    d[axis], d[a], d[b] = s, math.tan((u - .5) * math.pi / 2), math.tan((v - .5) * math.pi / 2)
                    return fn(d)
                self.grid(mat, side, n, n, at, flip=(s < 0) != (axis == 1))
        m = np.eye(4) if at is None else at
        for o in ([-.28, .28] if straps else []):
            loop = [fn(vec(o * 1.6, math.cos(a), math.sin(a))) * vec(1, 1.02, 1.02) + vec(0, math.cos(a), math.sin(a)) * .03 for a in np.linspace(0, TAU, 33)]
            self.strap(straps, loop, [(0, math.cos(a), math.sin(a)) for a in np.linspace(0, TAU, 33)], .32, .05, m, 1)
        if label:
            top = fn(vec(0, .1, 1))
            self.decal(label, min(size[0] * .3, 1.6), None, m @ frame((0, 0, top[2] + wrinkle + .03)))

    # --- printed things
    def decal(self, picture, w, h=None, at=None, bend=0):
        """A picture on a thin sheet facing the z axis of its frame."""
        if h is None:
            size = PICTURES[picture].size
            h = w * size[1] / size[0]
        n = 8 if bend else 1
        self.grid('@' + picture, lambda u, v: ((u - .5) * w, (v - .5) * h, bend * (4 * (u - .5) ** 2)), n, 1, at, bool(bend), uv=True)

    def paper(self, at, w=1.5, h=2.1, kind=None):
        self.decal(kind or self.rnd.choice(['paper1', 'paper2', 'paper3']), w, h, at, self.rnd.uniform(.02, .16))
        self.box('tape', (.5, .25, .02), at @ frame((0, h / 2 - .02, .02)), .004)

    def screen(self, picture, w, h, at, body='black', depth=.25):
        self.box(body, (w + .5, h + .5, depth), at, .08)
        self.decal(picture, w, h, at @ frame((0, 0, depth / 2 + .012)))

    def laptop(self, at, picture='ui1', angle=105):
        """An open laptop lying on the xy plane of its frame, facing -y."""
        self.box('laptop', (3.5, 2.5, .22), at @ frame((0, 0, .11)), .06)
        self.decal('keys', 3.1, 1.3, at @ frame((0, .35, .235)))
        self.box('black', (.9, .55, .02), at @ frame((0, -.75, .23)), .01)
        lid = at @ frame((0, 1.22, .2)) @ turn('x', angle - 90) @ turn('x', 90)
        self.box('laptop', (3.5, 2.4, .12), lid @ frame((0, 1.2, 0)), .05)
        self.decal(picture, 3.2, 2.05, lid @ frame((0, 1.22, .066)))

    def lamp(self, w, h, at, power=30, colour=(1, .97, .92), body='white'):
        """A light fitting. It faces the z axis of its frame. power: watts for each square decimetre."""
        self.box(body, (w + .5, h + .5, .5), at @ frame((0, 0, -.24)), .08)
        self.box('glow', (w, h, .08), at @ frame((0, 0, .02)), .03)
        self.light(at @ frame((0, 0, .12)), w, h, power * w * h, colour)

    def light(self, at, w, h, power, colour=(.96, .98, 1)):
        """Light without a visible fitting."""
        self.lamps.append((self.base @ at, w, h, power, colour))

    def screws(self, mat, points, normal, r=.09, at=None):
        m = np.eye(4) if at is None else at
        z = unit(normal)
        f = frame((0, 0, 0), np.cross(z, (0, 0, 1) if abs(z[2]) < .9 else (1, 0, 0)), z)
        for p in points:
            f[:3, 3] = p
            self.lathe(mat, [(r, 0), (r, .035), (r * .7, .06), (.001, .06)], m @ f, 8, smooth=False)

    def shape(self, smallest=6):
        """The larger parts only, as one plain mesh: the room as a backdrop for the moves between stops."""
        points, faces, n = [], [], 0
        for name, parts in self.parts.items():
            for p, f, _, _ in parts:
                if name != 'open' and np.ptp(p, axis=0).max() > smallest:
                    points.append(p)
                    faces += [[i + n for i in q] for q in f]
                    n += len(p)
        return np.concatenate(points), faces

    # --- into Blender
    def build(self, scene):
        for mat, parts in self.parts.items():
            pts = np.concatenate([p[0] for p in parts])
            faces, smooth, n = [], [], 0
            for p, f, s, _ in parts:
                faces += [[i + n for i in q] for q in f]
                smooth += [s] * len(f)
                n += len(p)
            mesh = bpy.data.meshes.new(f'{self.name} {mat}')
            mesh.from_pydata(pts.tolist(), [], faces)
            mesh.polygons.foreach_set('use_smooth', smooth)
            if any(p[3] for p in parts):
                uv = np.concatenate([np.array(p[3] if p[3] else np.zeros((len(p[0]), 2))) for p in parts])
                layer = mesh.uv_layers.new()
                index = np.empty(len(mesh.loops), int)
                mesh.loops.foreach_get('vertex_index', index)
                layer.data.foreach_set('uv', uv[index].ravel())
            mesh.materials.append(material(mat))
            scene.collection.objects.link(bpy.data.objects.new(mesh.name, mesh))
        for m, w, h, power, colour in self.lamps:
            light = bpy.data.lights.new(self.name + ' lamp', 'AREA')
            light.shape, light.size, light.size_y, light.energy, light.color = 'RECTANGLE', w, h, power * GAIN * self.bright, colour
            ob = bpy.data.objects.new(light.name, light)
            ob.matrix_world = Matrix((m @ turn('x', 180)).tolist())
            ob.visible_camera = ob.visible_glossy = False
            scene.collection.objects.link(ob)


def smooth_path(points, n, closed=False):
    """Catmull-Rom curve through the points."""
    p = np.array(points, float)
    if n <= 1 or len(p) < 3:
        return p
    q = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(len(p) if closed else len(p) - 1):
        a, b, c, d = q[i:i + 4]
        for t in np.arange(n) / n:
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out if closed else out + [p[-1]])


# --- pictures: papers, labels, screens -------------------------------------------------------------------------
PICTURES = {}
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'


def font(size, bold=False):
    return ImageFont.truetype(FONT % ('-Bold' if bold else ''), size)


def pictures():
    r = random.Random(5)

    def new(name, w, h, colour):
        im = PICTURES[name] = Image.new('RGB', (w, h), colour)
        return ImageDraw.Draw(im)

    for k in (1, 2, 3):   # printed procedures
        d = new(f'paper{k}', 360, 500, (238, 237, 230))
        d.text((30, 24), ['ПРОЦЕДУРА 4.2', 'STOWAGE PLAN', 'РАСПИСАНИЕ'][k - 1], (30, 30, 34), font(24, True))
        y = 70
        while y < 460:
            if k == 2 and r.random() < .5:
                d.rectangle((30, y, 330, y + 22), outline=(80, 84, 90))
                d.rectangle((30, y, 90, y + 22), fill=(205, 212, 220))
            x = 34
            while x < 300:
                w = r.randint(12, 60)
                if r.random() < .85:
                    d.rectangle((x, y + 6, min(326, x + w), y + 12), fill=(92, 94, 100))
                x += w + 9
            y += r.choice([20, 20, 30])
    for k, (ink, back) in enumerate((((120, 220, 235), (12, 24, 40)), ((150, 235, 160), (8, 22, 18)), ((235, 238, 240), (28, 60, 118))), 1):   # displays
        d = new(f'ui{k}', 640, 420, back)
        d.rectangle((0, 0, 640, 34), fill=tuple(min(255, c + 34) for c in back))
        d.text((14, 6), ['SYSTEMS', 'ТРАНСПАРАНТ', 'ISS OCA'][k - 1], ink, font(18, True))
        if k == 3:   # ground track
            for i in range(9):
                d.line((0, 34 + i * 48, 640, 34 + i * 48), fill=(52, 88, 150))
                d.line((i * 80, 34, i * 80, 420), fill=(52, 88, 150))
            for o in (0, 150, 300):
                d.line([(x, 230 + 130 * math.sin((x + o) / 102)) for x in range(0, 641, 6)], fill=[(255, 210, 90), (230, 235, 240), (160, 190, 225)][o // 150], width=3)
        else:
            for i in range(4):
                for j in range(3):
                    x, y = 16 + j * 208, 50 + i * 90
                    d.rectangle((x, y, x + 192, y + 78), outline=tuple(c // 2 for c in ink))
                    if (i + j) % 3 == 0:
                        d.line([(x + 6 + q * 6, y + 40 + r.uniform(-24, 24)) for q in range(31)], fill=ink, width=2)
                    else:
                        for q in range(4):
                            d.text((x + 8, y + 5 + q * 17), f'{r.choice(["P", "T", "U", "I", "V"])}{r.randint(1, 9)}  {r.uniform(1, 99):05.2f}', ink, font(14))
    d = new('dragonui', 760, 440, (6, 9, 14))   # a dark touchscreen with a globe and numbers
    d.ellipse((250, 90, 510, 350), fill=(16, 54, 96), outline=(90, 170, 230), width=3)
    for i in range(5):
        d.arc((250 + i * 26, 90, 510 - i * 26, 350), 0, 360, fill=(48, 110, 170))
        d.arc((250, 90 + i * 26, 510, 350 - i * 26), 0, 360, fill=(48, 110, 170))
    d.line([(x, 220 + 70 * math.sin(x / 90)) for x in range(180, 580, 6)], fill=(255, 255, 255), width=3)
    for x in (24, 560):
        for i in range(7):
            d.text((x, 60 + i * 48), f'{r.uniform(0, 400):06.2f}', (222, 232, 240), font(22))
            d.text((x, 84 + i * 48), r.choice(['CABIN PRESSURE', 'LOOP A TEMP', 'BATTERY', 'O2 PARTIAL', 'COOLANT']), (96, 120, 140), font(12))
    d.rectangle((0, 404, 760, 440), fill=(16, 22, 30))
    for i in range(6):
        d.text((30 + i * 122, 412), ['OVERVIEW', 'ORBIT', 'CABIN', 'POWER', 'COMMS', 'DOCKED'][i], (240, 244, 248) if i == 5 else (120, 138, 152), font(15))
    d = new('keys', 620, 260, (24, 25, 27))
    for i in range(5):
        for j in range(15):
            d.rounded_rectangle((6 + j * 41, 6 + i * 50, 42 + j * 41, 50 + i * 50), 5, fill=(48, 50, 53))
    for name, text, back, ink in (('label1', 'БЛОК 800А', (205, 208, 206), (28, 30, 34)), ('label2', '404', (96, 98, 98), (235, 235, 235)), ('label3', 'ВЫХОД', (190, 40, 30), (250, 245, 240)), ('label4', 'CTB 1067', (235, 236, 232), (30, 32, 36)),
                                  ('label5', 'НЕ ЗАГРОМОЖДАТЬ', (225, 190, 60), (30, 28, 20)), ('label6', 'O2  N2  H2O', (228, 230, 230), (40, 60, 110)), ('label7', 'FRAGILE', (240, 238, 232), (180, 40, 30)), ('label8', 'ПАНЕЛЬ 226', (228, 226, 214), (40, 40, 40)), ('exit', 'EXIT', (24, 120, 70), (240, 250, 244))):
        w = 40 + int(font(40, True).getlength(text))
        d = new(name, w, 76, back)
        d.text((20, 14), text, ink, font(40, True))
    d = new('barcode', 220, 110, (244, 244, 240))
    x = 14
    while x < 200:
        w = r.randint(2, 7)
        d.rectangle((x, 12, x + w, 74), fill=(20, 20, 22))
        x += w + r.randint(2, 7)
    d.text((40, 80), 'SN 0047 1192', (30, 30, 30), font(18))
    d = new('warning', 300, 120, (232, 184, 40))
    for i in range(-2, 12):
        d.polygon([(i * 40, 0), (i * 40 + 20, 0), (i * 40 - 8, 28), (i * 40 - 28, 28)], fill=(28, 26, 22))
        d.polygon([(i * 40, 92), (i * 40 + 20, 92), (i * 40 - 8, 120), (i * 40 - 28, 120)], fill=(28, 26, 22))
    d.text((60, 42), 'CAUTION', (28, 26, 22), font(34, True))
    d = new('flag', 300, 200, (240, 240, 240))
    d.rectangle((0, 67, 300, 134), fill=(30, 60, 150))
    d.rectangle((0, 134, 300, 200), fill=(190, 36, 36))
    for k in range(1, 7):   # round mission badges, invented ones
        d = new(f'badge{k}', 256, 256, (r.randint(20, 60), r.randint(30, 70), r.randint(70, 120)))
        c = [tuple(r.randint(60, 240) for _ in range(3)) for _ in range(3)]
        d.ellipse((8, 8, 248, 248), fill=c[0])
        d.ellipse((26, 26, 230, 230), fill=(14, 22, 52))
        d.pieslice((26, 90, 230, 330), 180, 360, fill=(40, 96, 170))
        for _ in range(20):
            x, y = r.randint(60, 200), r.randint(45, 130)
            d.ellipse((x, y, x + 3, y + 3), fill=(255, 255, 255))
        d.polygon([(128, 50), (150, 150), (106, 150)], fill=c[1])
        d.line((60, 170, 200, 90), fill=c[2], width=6)
    d = new('photo', 300, 220, (244, 244, 240))   # a holiday snapshot of a lake
    for y in range(12, 208):
        t = y / 208
        d.line((12, y, 288, y), fill=(int(110 + 90 * t), int(160 + 50 * t), 225) if y < 110 else (40, int(90 + 40 * t), int(120 + 30 * t)))
    d.polygon([(12, 112), (80, 52), (130, 104), (190, 40), (288, 112)], fill=(70, 84, 96))
    d = new('controls', 640, 360, (120, 124, 122))   # a panel of switches
    for i in range(6):
        for j in range(12):
            x, y, q = 16 + j * 51, 14 + i * 57, r.random()
            d.rectangle((x, y, x + 42, y + 46), fill=(150, 153, 150), outline=(70, 72, 72))
            d.rectangle((x + 6, y + 18, x + 36, y + 40), fill=[(222, 220, 208), (60, 62, 64), (205, 150, 40), (80, 170, 90), (190, 60, 48)][0 if q < .5 else 1 if q < .8 else 2 if q < .88 else 3 if q < .95 else 4])
            d.line((x + 6, y + 9, x + 34, y + 9), fill=(40, 42, 42), width=3)


# --- materials -------------------------------------------------------------------------------------------------
# name: (kind, colour, roughness)
LOOKS = {
    'white': ('paint', (.80, .80, .78), .42), 'offwhite': ('paint', (.74, .73, .68), .5), 'grey': ('paint', (.40, .41, .41), .5), 'midgrey': ('paint', (.22, .23, .235), .5), 'darkgrey': ('paint', (.075, .078, .082), .5), 'black': ('paint', (.014, .014, .016), .38),
    'beige': ('paint', (.72, .60, .41), .5), 'cream': ('paint', (.80, .71, .53), .52), 'pink': ('paint', (.62, .47, .43), .55), 'green': ('paint', (.045, .19, .075), .45), 'olive': ('paint', (.15, .19, .11), .55), 'seagreen': ('paint', (.22, .33, .26), .5), 'brown': ('paint', (.20, .075, .05), .5),
    'blue': ('paint', (.05, .14, .36), .42), 'teal': ('paint', (.03, .17, .24), .4), 'skyblue': ('paint', (.28, .44, .56), .45), 'red': ('paint', (.50, .045, .03), .42), 'orange': ('paint', (.78, .20, .03), .45), 'yellow': ('paint', (.75, .50, .06), .45), 'laptop': ('paint', (.02, .02, .023), .5), 'bronze': ('paint', (.075, .062, .05), .32),
    'metal': ('metal', (.62, .63, .64), .3), 'steel': ('metal', (.42, .43, .44), .36), 'darkmetal': ('metal', (.14, .14, .15), .4), 'gold': ('metal', (.62, .42, .16), .3),
    'cloth': ('cloth', (.68, .66, .60), .9), 'clothwhite': ('cloth', (.80, .80, .78), .9), 'clothgrey': ('cloth', (.20, .21, .22), .9), 'clothblue': ('cloth', (.045, .11, .30), .9), 'clothorange': ('cloth', (.74, .17, .025), .85), 'clothbrick': ('cloth', (.44, .13, .045), .8), 'clothred': ('cloth', (.46, .03, .03), .9), 'clothgreen': ('cloth', (.09, .21, .12), .9), 'clothbrown': ('cloth', (.40, .27, .15), .9),
    'cushion': ('paint', (.022, .023, .026), .6), 'straporange': ('cloth', (.80, .25, .03), .8), 'strapblack': ('paint', (.02, .023, .03), .8), 'strapwhite': ('cloth', (.72, .72, .69), .85), 'strapbrown': ('cloth', (.50, .27, .07), .85), 'velcro': ('cloth', (.62, .55, .38), .95), 'padding': ('cloth', (.74, .72, .64), .8), 'lining': ('cloth', (.66, .57, .37), .8), 'insulation': ('foil', (.62, .15, .03), .5),
    'foil': ('foil', (.70, .71, .72), .25), 'tape': ('paint', (.80, .60, .20), .45), 'rubber': ('paint', (.03, .03, .032), .7), 'plastic': ('paint', (.66, .68, .68), .25),
}


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')

    def node(kind, **values):
        n = nodes.new(kind)
        for k, v in values.items():
            (n.inputs[k.replace('_', ' ')] if k.replace('_', ' ') in n.inputs else n).default_value = v
        return n

    if name[0] == '@':
        im = PICTURES[name[1:]]
        image = bpy.data.images.new(name, *im.size)
        a = np.asarray(im.convert('RGBA'), np.float32)[::-1] / 255
        image.pixels.foreach_set(a.ravel())
        image.pack()
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        links.new(tex.outputs[0], bsdf.inputs['Base Color'])
        bsdf.inputs['Roughness'].default_value = .6
        if 'ui' in name:
            links.new(tex.outputs[0], bsdf.inputs['Emission Color'])
            bsdf.inputs['Emission Strength'].default_value = 2.2
            bsdf.inputs['Base Color'].default_value = (0, 0, 0, 1)
            links.remove(bsdf.inputs['Base Color'].links[0])
            bsdf.inputs['Roughness'].default_value = .12
        return mat
    if name == 'glow':
        bsdf.inputs['Emission Color'].default_value = (1, .97, .92, 1)
        bsdf.inputs['Emission Strength'].default_value = 7
        return mat
    if name == 'glass':
        bsdf.inputs['Base Color'].default_value = (.01, .012, .015, 1)
        bsdf.inputs['Roughness'].default_value = .04
        return mat
    if name == 'open':   # a window: nothing is drawn, so the app can show Earth
        nodes.remove(bsdf)
        links.new(nodes.new('ShaderNodeBsdfTransparent').outputs[0], next(n for n in nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
        return mat
    kind, colour, rough = LOOKS[name]
    place = nodes.new('ShaderNodeTexCoord').outputs['Object']
    big = node('ShaderNodeTexNoise', Scale={'paint': .35, 'metal': .5}.get(kind, .6), Detail=3., Roughness=.62)
    fine = node('ShaderNodeTexNoise', Scale={'cloth': 5.}.get(kind, 1.3), Detail=2.)
    for n in (big, fine):
        links.new(place, n.inputs['Vector'])
    amount = {'paint': .13, 'metal': .16, 'cloth': .2, 'foil': .25}[kind]
    mix = nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs[6].default_value = (*[c * (1 - amount) for c in colour], 1)
    mix.inputs[7].default_value = (*[min(1, c * (1 + amount * .7)) for c in colour], 1)
    links.new(big.outputs[0], mix.inputs[0])
    links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    ramp = nodes.new('ShaderNodeMapRange')
    for i, v in ((1, .3), (2, .7), (3, rough * .8), (4, min(1, rough * 1.25))):
        ramp.inputs[i].default_value = v
    links.new(big.outputs[0], ramp.inputs[0])
    links.new(ramp.outputs[0], bsdf.inputs['Roughness'])
    bsdf.inputs['Metallic'].default_value = 1 if kind in ('metal', 'foil') and name != 'insulation' else 0
    if kind in ('paint', 'metal'):   # smooth enough to do without, and much faster
        return mat
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = {'cloth': .55, 'foil': .7}[kind]
    bump.inputs['Distance'].default_value = {'cloth': .22, 'foil': .4}[kind]
    links.new(fine.outputs[0], bump.inputs['Height'])
    if kind == 'cloth':   # the weave
        bsdf.inputs['Sheen Weight'].default_value = .25
        weave = node('ShaderNodeTexNoise', Scale=60., Detail=1.)
        links.new(place, weave.inputs['Vector'])
        b2 = nodes.new('ShaderNodeBump')
        b2.inputs['Strength'].default_value, b2.inputs['Distance'].default_value = .3, .02
        links.new(weave.outputs[0], b2.inputs['Height'])
        links.new(bump.outputs[0], b2.inputs['Normal'])
        bump = b2
    links.new(bump.outputs[0], bsdf.inputs['Normal'])
    return mat
