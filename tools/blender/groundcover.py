"""Ground-cover kit: grass clump, fern clump, coral blooms, violet spike, puffball, rock,
small mushroom (stem + cap). One .glb; each mesh at the origin, sized in metres for the
game (the player's eyes are 0.92 m up). Colour is painted into vertex colours: dark at
the roots, lit tips, mossy rock tops. Mesh names are what the game looks up.

Run: blender -b -P tools/blender/groundcover.py -- assets/src/models
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise, Matrix

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1:][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(42)


def hexc(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]  # linear, as glTF expects


def mix(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def ramp(stops, t):
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return mix(hexc(c0), hexc(c1), (t - t0) / max(t1 - t0, 1e-6))
    return hexc(stops[-1][1])


class Builder:
    """Collects verts/faces with a colour per vertex, then makes a mesh object."""
    def __init__(self, name):
        self.name, self.v, self.f, self.c = name, [], [], []

    def vert(self, p, col):
        self.v.append(Vector(p)); self.c.append(col); return len(self.v) - 1

    def face(self, *idx):
        self.f.append(idx)

    def build(self, smooth=True, subdiv=0):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(p) for p in self.v], [], self.f)
        me.update()
        ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        for i, c in enumerate(self.c):
            ca.data[i].color = (*c, 1)
        me.color_attributes.active_color = ca
        for p in me.polygons:
            p.use_smooth = smooth
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
        m = bpy.data.materials.new(self.name)
        me.materials.append(m)
        if subdiv:
            md = ob.modifiers.new('s', 'SUBSURF'); md.levels = subdiv
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.modifier_apply(modifier='s')
        return ob


def strip(b, path, widths, cols, twist=0.0, saw=None):
    """A flat ribbon along path points (blade, frond). widths/cols per point. saw: leaflet zigzag."""
    n = len(path)
    idx = []
    for i, p in enumerate(path):
        p = Vector(p)
        t = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        side = t.cross(Vector((0, 0, 1)))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side = side.normalized()
        side = Matrix.Rotation(twist * i / n, 3, t) @ side
        w = widths[i] * (saw[i] if saw else 1)
        idx.append((b.vert(p - side * w, cols[i]), b.vert(p + side * w, cols[i])))
    for i in range(n - 1):
        b.face(idx[i][0], idx[i][1], idx[i + 1][1], idx[i + 1][0])


def arc(base, direction, length, lift, droop, steps):
    """Points along an arching curve: up and out, tip drooping."""
    pts = []
    d = Vector(direction).normalized()
    for i in range(steps + 1):
        t = i / steps
        pts.append(Vector(base) + d * length * t * (.35 + .65 * t) * lift[0] + Vector((0, 0, length * (lift[1] * t - droop * t * t))))
    return pts


# --- grass clump: chunky wide blades, dark roots, lit tips
def grass():
    b = Builder('grass')
    for k in range(9):
        a = k / 9 * 2 * math.pi + rnd.uniform(-.3, .3)
        L = rnd.uniform(.7, 1.0)
        path = arc((math.cos(a) * .03, math.sin(a) * .03, 0), (math.cos(a), math.sin(a), 0), L, (rnd.uniform(.2, .45), rnd.uniform(.9, 1.0)), rnd.uniform(.15, .45), 7)
        w = [.06 * (1 - (i / 7) ** 1.6) + .004 for i in range(8)]
        cols = [ramp([(0, '#0a1f1e'), (.4, '#183e30'), (.8, '#356c44'), (1, '#6aa068')], i / 7) for i in range(8)]
        strip(b, path, w, cols, twist=rnd.uniform(-.8, .8))
    return b.build()


# --- fern clump: arching fronds with zigzag leaflet edges
def fern():
    b = Builder('fern')
    for k in range(7):
        a = k / 7 * 2 * math.pi + rnd.uniform(-.2, .2)
        path = arc((0, 0, 0), (math.cos(a), math.sin(a), 0), rnd.uniform(.8, 1.1), (.9, .7), .55, 18)
        w = [.16 * math.sin(math.pi * min(1, i / 18 * 1.1)) ** .7 + .01 for i in range(19)]
        saw = [1 if i % 2 else .45 for i in range(19)]
        cols = [ramp([(0, '#0e2a22'), (.4, '#215234'), (1, '#5a9a5a')], i / 18) for i in range(19)]
        strip(b, path, w, cols, saw=saw)
    return b.build()


def blob(b, centre, rx, ry, rz, col_fn, seg=8, rings=6, bumpy=0.0, seed=0):
    """Ellipsoid (optionally lumpy) with colour from col_fn(normal)."""
    c = Vector(centre)
    top = b.vert(c + Vector((0, 0, rz)), col_fn(Vector((0, 0, 1))))
    ringsv = []
    for j in range(1, rings):
        ph = math.pi * j / rings
        row = []
        for i in range(seg):
            th = 2 * math.pi * i / seg
            n = Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph)))
            k = 1 + bumpy * noise.noise(n * 2.2 + Vector((seed, 0, 0)))
            row.append(b.vert(c + Vector((n.x * rx * k, n.y * ry * k, n.z * rz * k)), col_fn(n)))
        ringsv.append(row)
    bot = b.vert(c - Vector((0, 0, rz)), col_fn(Vector((0, 0, -1))))
    for i in range(seg):
        b.face(top, ringsv[0][i], ringsv[0][(i + 1) % seg])
        b.face(bot, ringsv[-1][(i + 1) % seg], ringsv[-1][i])
    for j in range(len(ringsv) - 1):
        for i in range(seg):
            i2 = (i + 1) % seg
            b.face(ringsv[j][i], ringsv[j + 1][i], ringsv[j + 1][i2], ringsv[j][i2])


def stalk(b, base, tip, r0, r1, col0, col1, seg=6, rings=6):
    base, tip = Vector(base), Vector(tip)
    d = (tip - base).normalized()
    side = d.cross(Vector((1, 0, 0)) if abs(d.x) < .9 else Vector((0, 1, 0))).normalized()
    up = d.cross(side)
    rows = []
    for j in range(rings + 1):
        t = j / rings
        p = base.lerp(tip, t)
        r = r0 + (r1 - r0) * t
        rows.append([b.vert(p + (side * math.cos(2 * math.pi * i / seg) + up * math.sin(2 * math.pi * i / seg)) * r, mix(col0, col1, t)) for i in range(seg)])
    for j in range(rings):
        for i in range(seg):
            i2 = (i + 1) % seg
            b.face(rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i])


# --- coral bloom cluster: little five-petal flowers on a bush of stalks
def blooms():
    b = Builder('blooms')
    stemc0, stemc1 = hexc('#16342a'), hexc('#3a6a40')
    for k in range(8):
        a = rnd.uniform(0, 2 * math.pi)
        r = rnd.uniform(0, .12)
        h = rnd.uniform(.3, .6)
        tip = Vector((math.cos(a) * (r + .08), math.sin(a) * (r + .08), h))
        stalk(b, (math.cos(a) * r * .3, math.sin(a) * r * .3, 0), tip, .012, .008, stemc0, stemc1, 5, 4)
        # a rounded head of tiny florets (yarrow-like), coral outside, paler at the top
        for f in range(14):
            u = rnd.random(); th = rnd.uniform(0, 2 * math.pi)
            rr = .055 * math.sqrt(u)
            pc = tip + Vector((math.cos(th) * rr, math.sin(th) * rr, .03 * (1 - u)))
            blob(b, pc, .016, .016, .013, lambda n, u=u: ramp([(0, '#b8305a'), (.5, '#ff6a84'), (1, '#ffc6c6')], (1 - u) * .7 + .3 * (.5 + .5 * n.z)), 8, 4)
    return b.build()


# --- violet spike: a stem with stacked buds, darker below, pale tips
def spike():
    b = Builder('spike')
    stalk(b, (0, 0, 0), (0, 0, 1.0), .03, .012, hexc('#1a2a3a'), hexc('#3a3a6a'), 6, 6)
    for i in range(40):
        t = .3 + .7 * i / 40
        a = i * 2.4
        r = .05 * (1 - t) + .015
        c = Vector((math.cos(a) * r * .6, math.sin(a) * r * .6, t))
        blob(b, c, r, r, r * .8, lambda n, t=t: ramp([(0, '#4a2a9a'), (.5, '#8a5ae0'), (1, '#d8c0ff')], t * .7 + .3 * (.5 + .5 * n.z)), 6, 4)
    return b.build()


# --- puffball: soft lumpy ball, pale with a shaded bottom
def puffball():
    b = Builder('puffball')
    blob(b, (0, 0, .5), .5, .5, .45, lambda n: ramp([(0, '#5a5078'), (.45, '#c8c0e0'), (1, '#f4f0ff')], .5 + .5 * n.z), 24, 16, .06, 3)
    return b.build(subdiv=1)


# --- rock: chunky stone, blue-grey sides, moss painted on the tops
def rock():
    b = Builder('rock')
    blob(b, (0, 0, .35), 1, .85, .6,
         lambda n: mix(ramp([(0, '#1e2234'), (.5, '#3e4560'), (1, '#6a7090')], .5 + .5 * n.z), hexc('#3f7a34'), max(0, min(1, (n.z - .35) * 2.2 + noise.noise(n * 3) * .8))),
         20, 12, .18, 7)
    return b.build(subdiv=1)


# --- small mushroom (still bigger than you): stem and cap are separate so the game can tint caps
def small():
    s = Builder('smallstem')
    stalk(s, (0, 0, 0), (0, 0, 1), .09, .06, hexc('#5a4a8a'), hexc('#efe6ff'), 10, 6)
    c = Builder('smallcap')
    # white-to-grey so the game's per-instance colour shows through; darker underside
    blob(c, (0, 0, 1.0), .42, .42, .26, lambda n: [v for v in mix(hexc('#6a6070'), hexc('#ffffff'), .5 + .5 * n.z)], 16, 8, .04, 9)
    return [s.build(), c.build(subdiv=1)]


objs = [grass(), fern(), blooms(), spike(), puffball(), rock()] + small()
for o in objs:
    o.select_set(True)
path = os.path.join(OUT, 'groundcover.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)
print('EXPORTED', path, {o.name: len(o.data.polygons) for o in objs})
