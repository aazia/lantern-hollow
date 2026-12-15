"""Reef kit for the underwater world: branching coral, brain coral, table coral, tube
sponges, anemone, sea fan, finger (soft) coral, bubble coral, reef rock, kelp, seagrass.
One .glb; each mesh at the origin, about 1 m tall (the game scales them). Colour lives in
vertex colours with ambient occlusion baked in.

Most corals are painted in a neutral ramp (deep violet base -> pale lilac -> near-white
tips) so the game can tint each instance (pink, teal, gold...) and keep pale glowing tips.
Rock and kelp carry their own colours.

Run: blender -b -P tools/blender/reef.py -- assets/src/models
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise, Matrix

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1:][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(7)
U = lambda a, b: rnd.uniform(a, b)


def hexc(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def mix(a, b, t):
    t = max(0., min(1., t))
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def ramp(stops, t):
    t = max(0., min(1., t))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return mix(hexc(c0), hexc(c1), (t - t0) / max(t1 - t0, 1e-6))
    return hexc(stops[-1][1])


def sst(a, b, x):
    t = max(0., min(1., (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# neutral coral ramp: the game multiplies by a tint; bright parts stay pale
NEUTRAL = [(0, '#1c1430'), (.3, '#5a4a78'), (.7, '#b8acd0'), (1, '#f4f0ff')]


def link(me, name):
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def apply_mods(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def paint(ob, fn, idx=False):
    """fn(co, normal[, index]) -> linear rgb, written as the 'col' point attribute."""
    me = ob.data
    if 'col' in me.color_attributes:
        me.color_attributes.remove(me.color_attributes['col'])
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for v in me.vertices:
        ca.data[v.index].color = (*(fn(v.co, v.normal, v.index) if idx else fn(v.co, v.normal)), 1)
    for p in me.polygons:
        p.use_smooth = True


def decimate(ob, tris):
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n
        apply_mods(ob)


def from_metaballs(name, balls, res=.025):
    """balls: list of (centre, radius). Returns a mesh object (metaball surface)."""
    mb = bpy.data.metaballs.new(name + '_mb')
    mb.resolution = res; mb.render_resolution = res; mb.threshold = .6
    for c, r in balls:
        e = mb.elements.new(); e.co = c; e.radius = r; e.stiffness = 2.0
    mo = bpy.data.objects.new(name + '_mb', mb)
    bpy.context.collection.objects.link(mo)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(mo.evaluated_get(dg))
    bpy.data.objects.remove(mo); bpy.data.metaballs.remove(mb)
    me.name = name
    return link(me, name)


def from_bmesh(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return link(me, name)


# ---------------- corals ----------------
def branching():
    """Chunky staghorn/finger coral: a metaball tree with rounded, slightly swollen tips."""
    balls, tips = [], []

    def grow(p, d, L, r, depth):
        n = max(3, int(L / (r * .55)))
        for i in range(1, n + 1):
            t = i / n
            q = p + d * L * t
            balls.append((q, r * (1 - .25 * t)))
        e = p + d * L
        if depth == 0:
            balls.append((e, r * 1.05)); tips.append(e); return
        for _ in range(2 if depth > 1 else rnd.choice((2, 3))):
            nd = (d + Vector((U(-.8, .8), U(-.8, .8), U(.15, .7)))).normalized()
            grow(e, nd, L * U(.62, .8), r * .78, depth - 1)

    for k in range(7):
        a = k / 7 * 2 * math.pi + U(-.4, .4)
        b = Vector((math.cos(a) * .06, math.sin(a) * .06, 0))
        grow(b, Vector((math.cos(a) * U(.2, .5), math.sin(a) * U(.2, .5), 1)).normalized(), U(.24, .34), .075, 3)
    # a few short upright stubs in the middle fill the bush
    for k in range(4):
        grow(Vector((U(-.05, .05), U(-.05, .05), 0)), Vector((U(-.2, .2), U(-.2, .2), 1)).normalized(), U(.2, .3), .07, 2)
    ob = from_metaballs('branch', balls, .018)
    decimate(ob, 2200)
    paint(ob, lambda co, n: ramp(NEUTRAL, co.z * .9 + .25 * sst(.12, .0, min((co - t).length for t in tips)) + .08 * noise.noise(co * 9)))
    return ob


def brain():
    """Brain coral: a squashed dome with meandering ridges (dark grooves, pale crests)."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1)
    g = {}
    for v in bm.verts:
        n = v.co.normalized()
        w = n * 2.2 + Vector((noise.noise(n * 1.3), noise.noise(n * 1.3 + Vector((5, 0, 0))), 0)) * 1.4
        s = math.sin((noise.noise(w) * 6 + w.x * 3) * 3.2)
        g[v.index] = s
        r = 1 + .035 * s
        v.co = Vector((n.x * r * .55, n.y * r * .55, max(n.z, -.15) * r * .42 + .06))
    ob = from_bmesh('brain', bm)
    gl = [g[i] for i in range(len(ob.data.vertices))]
    paint(ob, lambda co, n, i: ramp(NEUTRAL, .3 + .5 * (.5 + .5 * gl[i]) + .3 * co.z), idx=True)
    decimate(ob, 2000)
    return ob


def table():
    """Table coral: a broad flat plate on a stout trunk, a smaller plate lower down; pale scalloped rims."""
    obs = []
    tiers = [(0, 0, .62, .72), (.16, .05, .36, .42)]
    for k, (dx, dy, R, z) in enumerate(tiers):
        bm = bmesh.new()
        rings, seg = 8, 64
        ph = U(0, 6)
        c = bm.verts.new((dx, dy, z))
        grid = []
        for j in range(1, rings + 1):
            t = j / rings
            row = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                rr = R * t * (1 + .08 * math.sin(a * 3 + ph) + .05 * noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, k))))
                wav = (math.sin(a * 9 + ph) * .025 + math.sin(a * 4) * .02) * t ** 2
                row.append(bm.verts.new((dx + math.cos(a) * rr, dy + math.sin(a) * rr, z + .06 * t * t + wav)))
            grid.append(row)
        for i in range(seg):
            bm.faces.new((c, grid[0][i], grid[0][(i + 1) % seg]))
        for j in range(rings - 1):
            for i in range(seg):
                i2 = (i + 1) % seg
                bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i2], grid[j][i2]))
        o = from_bmesh('plate%d' % k, bm)
        m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .04; m.offset = 0
        apply_mods(o)
        obs.append(o)
    trunk = from_metaballs('trunk', [(Vector((0, 0, z)), .1 - z * .05) for z in [i * .05 for i in range(15)]] +
                           [(Vector((.16 * t, .05 * t, .3 + .1 * t)), .08) for t in (0, .3, .6, 1)] +
                           [(Vector((0, 0, .7)), .12), (Vector((.16, .05, .4)), .09)], .02)
    ob = join(obs + [trunk], 'table')
    paint(ob, lambda co, n: ramp(NEUTRAL, .32 + .75 * sst(.08, .62, math.hypot(co.x, co.y)) + .12 * n.z + .12 * noise.noise(co * 16)))
    decimate(ob, 2000)
    return ob


def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object; ob.name = name; ob.data.name = name
    return ob


def tube_profile(r, h, wall=.03):
    """Lathe profile (radius, z, inner?): outside up, over a rolled rim, down the inside."""
    pts = []
    for i in range(9):
        t = i / 8
        pts.append((r * (.7 + .3 * t ** .7) + .012 * math.sin(t * 9), h * t, 0))
    rad = wall / 2
    for i in range(1, 7):
        a = math.pi * i / 6
        pts.append((r - rad + rad * 1.4 * math.cos(a) + rad * .4, h + rad * 1.3 * math.sin(a), 1 if i > 3 else 0))
    for i in range(1, 7):
        t = i / 6
        pts.append(((r - wall) * (1 - .15 * t), h - h * .6 * t, 1))
    pts.append((0, h * .4, 1))
    return pts


def tubes():
    """Tube sponges: a cluster of open, slightly bent tubes with rolled rims; dark inside."""
    obs = []
    for k in range(6):
        a = k / 6 * 2 * math.pi + U(-.3, .3)
        d = U(.1, .18) if k else 0
        h = U(.45, .9) if k else 1.0
        r = U(.07, .1)
        prof = tube_profile(r, h)
        bm = bmesh.new()
        seg = 18
        rows, inner = [], []
        lean = U(.04, .1)
        for (pr, pz, ins) in prof:
            bend = (pz / h) ** 2 * lean
            cx, cy = math.cos(a) * (d + bend), math.sin(a) * (d + bend)
            rows.append([bm.verts.new((cx + math.cos(2 * math.pi * i / seg) * pr, cy + math.sin(2 * math.pi * i / seg) * pr, pz)) for i in range(seg)])
            inner.append(ins)
        for j in range(len(rows) - 1):
            for i in range(seg):
                bm.faces.new((rows[j][i], rows[j][(i + 1) % seg], rows[j + 1][(i + 1) % seg], rows[j + 1][i]))
        o = from_bmesh('tube%d' % k, bm)
        hh = h
        paint(o, lambda co, n, i, hh=hh: [c * .18 for c in ramp(NEUTRAL, .3)] if inner[i // seg] and co.z < hh - .005 else
              ramp(NEUTRAL, .15 + .7 * (co.z / hh) ** 1.5 + .35 * inner[i // seg] + .1 * noise.noise(co * 25)), idx=True)
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1
        apply_mods(o)
        obs.append(o)
    ob = join(obs, 'tubes')
    decimate(ob, 2200)
    return ob


def anemone():
    """Anemone: a short column with a crown of tapering tentacles, bulbous pale tips."""
    b = bmesh.new()
    bmesh.ops.create_cone(b, cap_ends=True, segments=24, radius1=.26, radius2=.22, depth=.28, matrix=Matrix.Translation((0, 0, .14)))
    ob = from_bmesh('anem_base', b)
    obs = [ob]
    tips = []
    for k in range(54):
        u = math.sqrt(rnd.random())
        a = rnd.uniform(0, 2 * math.pi)
        r0 = .2 * u
        base = Vector((math.cos(a) * r0, math.sin(a) * r0, .28))
        out = Vector((math.cos(a), math.sin(a), 0))
        L = U(.28, .42)
        balls = []
        for i in range(9):
            t = i / 8
            p = base + out * L * (.1 + .6 * u) * t + Vector((0, 0, L * (1 - .3 * u) * t - .08 * t * t * u))
            balls.append((p, .028 * (1 - .45 * t)))
        balls.append((p, .03))
        tips.append(p)
        bm = bmesh.new()
        for i, (p, r) in enumerate(balls[:-1]):
            q = balls[i + 1][0]
        # tentacle as a tapered tube
        segs = 5
        rows = []
        for (p, r) in balls:
            d = (balls[-1][0] - base).normalized()
            s = d.cross(Vector((0, 0, 1)))
            s = s.normalized() if s.length > 1e-4 else Vector((1, 0, 0))
            w = d.cross(s)
            rows.append([bm.verts.new(p + (s * math.cos(2 * math.pi * j / segs) + w * math.sin(2 * math.pi * j / segs)) * r) for j in range(segs)])
        for j in range(len(rows) - 1):
            for i in range(segs):
                bm.faces.new((rows[j][i], rows[j][(i + 1) % segs], rows[j + 1][(i + 1) % segs], rows[j + 1][i]))
        cap = bm.verts.new(balls[-1][0] + (balls[-1][0] - balls[-2][0]).normalized() * .02)
        for i in range(segs):
            bm.faces.new((rows[-1][i], rows[-1][(i + 1) % segs], cap))
        obs.append(from_bmesh('t%d' % k, bm))
    ob = join(obs, 'anemone')
    paint(ob, lambda co, n: ramp(NEUTRAL, .3 + .9 * sst(.2, .62, co.z) + .3 * sst(.08, 0, min((co - t).length for t in tips))))
    return ob


def fan():
    """Sea fan: a flat, dense lattice of fine branches (bevelled curves) on a short stalk."""
    cu = bpy.data.curves.new('fan', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .006; cu.bevel_resolution = 0; cu.resolution_u = 1

    def br(p, a, L, depth):
        a = max(.25, min(math.pi - .25, a))
        e = p + Vector((math.cos(a) * L, U(-.015, .015), math.sin(a) * L))
        s = cu.splines.new('POLY'); s.points.add(1)
        s.points[0].co = (*p, 1); s.points[1].co = (*e, 1)
        s.points[0].radius = 1 + depth * .45; s.points[1].radius = 1 + max(depth - 1, 0) * .45
        if depth > 0:
            for da in (U(.18, .4), -U(.18, .4)):
                br(e, a + da, L * U(.72, .86), depth - 1)
    br(Vector((0, 0, 0)), math.pi / 2, .14, 0)
    for a in (math.pi / 2 - .55, math.pi / 2 - .18, math.pi / 2 + .18, math.pi / 2 + .55):
        br(Vector((0, 0, .14)), a + U(-.08, .08), .16, 6)
    o = bpy.data.objects.new('fan', cu); bpy.context.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    me.name = 'fan'
    ob = link(me, 'fan')
    paint(ob, lambda co, n: ramp(NEUTRAL, .15 + .95 * sst(0, .85, co.z) + .15 * sst(.5, 1., math.hypot(co.x, co.z - .1))))
    return ob


def finger():
    """Soft finger coral: a fleshy trunk dividing into many blunt, upright fingers with polyp speckles."""
    balls = [(Vector((0, 0, z * .045)), .15 - z * .008) for z in range(7)]

    def grow(p, d, L, r, depth):
        n = max(3, int(L / (r * .5)))
        for i in range(1, n + 1):
            balls.append((p + d * L * i / n, r))
        e = p + d * L
        if depth == 0:
            balls.append((e, r * 1.1)); return
        for _ in range(rnd.choice((2, 3))):
            nd = (d + Vector((U(-.6, .6), U(-.6, .6), U(.3, .8)))).normalized()
            grow(e, nd, L * U(.6, .8), r * .8, depth - 1)
    for k in range(7):
        a = k / 7 * 2 * math.pi + U(-.3, .3)
        grow(Vector((0, 0, .24)), Vector((math.cos(a) * U(.5, 1), math.sin(a) * U(.5, 1), 1)).normalized(), U(.16, .22), .055, 2)
    ob = from_metaballs('finger', balls, .018)
    decimate(ob, 1900)
    paint(ob, lambda co, n: mix(ramp(NEUTRAL, .12 + .9 * sst(.0, .8, co.z)), hexc('#ffffff'), .55 * sst(.5, .7, noise.noise(co * 45)) * sst(.25, .55, co.z)))
    return ob


def bubble():
    """Bubble coral: a compact dome of plump, glossy grape-like vesicles."""
    balls = []
    for i in range(70):
        u = rnd.random(); a = rnd.uniform(0, 2 * math.pi); ph = math.acos(1 - u)  # points on the upper hemisphere
        n = Vector((math.sin(ph) * math.cos(a), math.sin(ph) * math.sin(a), math.cos(ph)))
        balls.append((Vector((n.x * .36, n.y * .36, n.z * .3 + .02)), U(.085, .11)))
    balls.append((Vector((0, 0, .1)), .35))
    ob = from_metaballs('bubble', balls, .014)
    decimate(ob, 1900)
    paint(ob, lambda co, n: ramp(NEUTRAL, .4 + .5 * (.5 + .5 * n.z) + .15 * sst(.15, .4, co.z)))
    return ob


def rock():
    """Reef rock: a lumpy blue-grey boulder, speckled with coralline crust and teal algae on top."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    for v in bm.verts:
        n = v.co.normalized()
        k = 1 + .22 * noise.noise(n * 1.6 + Vector((3, 1, 0))) + .08 * noise.noise(n * 5) + .03 * noise.noise(n * 12)
        v.co = Vector((n.x * k, n.y * k * .85, max(n.z * k, -.25) * .6 + .15))
    ob = from_bmesh('reefrock', bm)
    m = ob.modifiers.new('s', 'SUBSURF'); m.levels = 1
    apply_mods(ob)

    def col(co, n):
        base = ramp([(0, '#161830'), (.5, '#34385a'), (1, '#5c6288')], .5 + .5 * n.z)
        cor = sst(.25, .45, noise.noise(co * 4.5 + Vector((9, 0, 0)))) * (.6 + .4 * sst(.2, .6, noise.noise(co * 20)))
        base = mix(base, ramp([(0, '#4a2a5e'), (1, '#9a5a9a')], .5 + .5 * n.z), cor * .7)
        alg = sst(.4, .8, n.z) * sst(.0, .35, noise.noise(co * 3.5 + Vector((0, 4, 0))))
        base = mix(base, ramp([(0, '#16504a'), (1, '#3a8a74')], noise.noise(co * 10) * .5 + .5), alg * .85)
        return [c * (.8 + .35 * (noise.noise(co * 25) * .5 + .5)) for c in base]
    paint(ob, col)
    decimate(ob, 2400)
    return ob


def kelp():
    """Kelp: stipes with broad ruffled, tapering blades and small gas bladders, gold-green."""
    obs = []
    for k in range(6):
        a = k * 1.05 + U(-.2, .2)
        bm = bmesh.new()
        n = 44
        rows = []
        h0 = U(.0, .25)  # blades start at different heights along the stipe
        for i in range(n + 1):
            t = i / n
            z = h0 + (1 - h0) * t * U(.97, 1.0)
            c = Vector((math.cos(a) * .07 * t + math.sin(t * 6 + k) * .025, math.sin(a) * .07 * t, z))
            w = .085 * math.sin(math.pi * min(1, t * 1.1 + .06)) ** .5
            side = Vector((-math.sin(a), math.cos(a), 0))
            ruff = Vector((math.cos(a), math.sin(a), 0)) * .018 * math.sin(t * 22 + k)
            rows.append((bm.verts.new(c - side * w + ruff), bm.verts.new(c + Vector((math.cos(a), math.sin(a), 0)) * .006), bm.verts.new(c + side * w - ruff)))
        for i in range(n):
            bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
            bm.faces.new((rows[i][1], rows[i][2], rows[i + 1][2], rows[i + 1][1]))
        obs.append(from_bmesh('k%d' % k, bm))
    st = bmesh.new()
    bmesh.ops.create_cone(st, cap_ends=False, segments=6, radius1=.012, radius2=.006, depth=.3, matrix=Matrix.Translation((0, 0, .15)))
    obs.append(from_bmesh('stipe', st))
    for i in range(12):
        t = U(.15, .9); a = U(0, 6)
        b = bmesh.new()
        bmesh.ops.create_uvsphere(b, u_segments=8, v_segments=6, radius=.016, matrix=Matrix.Translation((math.cos(a) * .03, math.sin(a) * .03, t)))
        obs.append(from_bmesh('bl%d' % i, b))
    ob = join(obs, 'kelp')
    paint(ob, lambda co, n: ramp([(0, '#16200e'), (.3, '#3a5a1e'), (.7, '#7a9a2a'), (1, '#d8c860')], co.z + .12 * noise.noise(co * 30)))
    return ob


def seagrass():
    bm = bmesh.new()
    for k in range(11):
        a = k / 11 * 2 * math.pi + U(-.3, .3)
        L = U(.6, 1.0); lean = U(.1, .35)
        rows = []
        for i in range(8):
            t = i / 7
            c = Vector((math.cos(a) * (.03 + lean * t * t), math.sin(a) * (.03 + lean * t * t), L * t))
            s = Vector((-math.sin(a), math.cos(a), 0)) * (.018 * (1 - t ** 2) + .003)
            rows.append((bm.verts.new(c - s), bm.verts.new(c + s)))
        for i in range(7):
            bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
    ob = from_bmesh('seagrass', bm)
    paint(ob, lambda co, n: ramp([(0, '#0c2420'), (.5, '#1e6a52'), (1, '#6ad0a0')], co.z))
    return ob


# ---------------- AO bake (each piece alone, over a sandy plane) ----------------
def bake_ao(objs):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.device = 'CPU'
    sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .3
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    ground = bpy.context.active_object
    for i, o in enumerate(objs):
        o.location.x = i * 4
        me = o.data
        ca = me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
        me.color_attributes.active_color = ca
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='AO')
    for o in objs:
        me = o.data
        ao, col = me.color_attributes['ao'], me.color_attributes['col']
        for i in range(len(me.vertices)):
            a = .35 + .65 * ao.data[i].color[0] ** .8
            c = col.data[i].color
            col.data[i].color = (c[0] * a, c[1] * a, c[2] * a, 1)
        me.color_attributes.remove(ao)
        me.color_attributes.active_color = me.color_attributes['col']
        o.location.x = 0
    bpy.data.objects.remove(ground)


objs = [branching(), brain(), table(), tubes(), anemone(), fan(), finger(), bubble(), rock(), kelp(), seagrass()]
for o in objs:
    if not o.data.materials:
        o.data.materials.append(bpy.data.materials.new(o.name))
bake_ao(objs)
bpy.ops.object.select_all(action='DESELECT')
for o in objs:
    o.select_set(True)
path = os.path.join(OUT, 'reef.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)
print('EXPORTED', path, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
