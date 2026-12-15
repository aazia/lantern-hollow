"""Creature designs for the contact sheet (and later the game): twelve original creatures (the luna moth is Azia's pick) of
the hollow. Each is built at a "design size" of about 1 m (the sheet and the game scale
them to their real size). Each creature is two meshes: '<name>' (painted vertex colour
with baked AO) and '<name>_glow' (bioluminescent parts, drawn unlit and bloomed).
Creatures face -Y (glTF +Z) and stand on z = 0 (swimmers and fliers are centred higher).

Run: blender -b -P tools/blender/creatures.py -- assets/src/models
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import hexc, mix, ramp, sst, link, apply_mods, paint, decimate, from_metaballs as _mb, from_bmesh, join, bake_ao


def from_metaballs(name, balls, res=.02):
    # a lone metaball's surface sits at about 2/3 of its radius: scale so radii mean the visible size
    return _mb(name, [(b[0], b[1] * 1.5) + tuple(b[2:]) for b in balls], res)

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1:][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(11)
U = lambda a, b: rnd.uniform(a, b)
V = lambda x, y, z: Vector((x, y, z))


# ---------- small builders (each returns a painted object) ----------
def solid(col):
    c = hexc(col) if isinstance(col, str) else col
    return lambda co, n: c


def sphere(name, c, r, scale=(1, 1, 1), col='#ffffff', seg=16, fn=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * r * scale[0], v.co.y * r * scale[1], v.co.z * r * scale[2])) + Vector(c)
    o = from_bmesh(name, bm)
    paint(o, fn or solid(col))
    return o


def tube(name, pts, radii, col='#ffffff', seg=8, fn=None, cap=True):
    """A tapered tube along points; radii per point."""
    pts = [Vector(p) for p in pts]
    bm = bmesh.new()
    rows = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        s = d.cross(V(0, 0, 1))
        s = s.normalized() if s.length > 1e-3 else V(1, 0, 0)
        w = d.cross(s)
        rows.append([bm.verts.new(p + (s * math.cos(2 * math.pi * j / seg) + w * math.sin(2 * math.pi * j / seg)) * radii[i]) for j in range(seg)])
    for i in range(len(rows) - 1):
        for j in range(seg):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % seg], rows[i + 1][(j + 1) % seg], rows[i + 1][j]))
    if cap:
        tip = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * radii[-1])
        for j in range(seg):
            bm.faces.new((rows[-1][j], rows[-1][(j + 1) % seg], tip))
    o = from_bmesh(name, bm)
    paint(o, fn or solid(col))
    return o


def curve_pts(a, b, bend, n=6):
    """Points from a to b bowed by the vector bend (a quadratic arc)."""
    a, b, bend = Vector(a), Vector(b), Vector(bend)
    return [a.lerp(b, t) + bend * 4 * t * (1 - t) for t in [i / (n - 1) for i in range(n)]]


def eyes(name, c, r, side=1.0):
    """A pair of glossy eyes mirrored in x: dark iris with a warm ring and a white catch-light."""
    out = []
    for sx in (-1, 1):
        p = V(c[0] * sx, c[1], c[2])
        out.append(sphere(name + 'e', p, r, (1, 1, 1), fn=lambda co, n, p=p: ramp([(0, '#05040a'), (.8, '#141020'), (1, '#3a2a4a')], 1 - abs(n.y)), seg=14))
        out.append(sphere(name + 'h', p + V(.35 * r * sx * side, -.8 * r, .45 * r), r * .28, col='#ffffff', seg=8))
    return out


def flat(name, outline, z_of, col_fn, thick=.008):
    """A thin shape from a closed outline (list of 2D points around the root at index 0 centre)."""
    bm = bmesh.new()
    cx = sum(p[0] for p in outline) / len(outline); cy = sum(p[1] for p in outline) / len(outline)
    c = bm.verts.new((cx, cy, z_of(cx, cy)))
    ring = [bm.verts.new((x, y, z_of(x, y))) for x, y in outline]
    mid = [bm.verts.new(((x + cx) / 2, (y + cy) / 2, z_of((x + cx) / 2, (y + cy) / 2))) for x, y in outline]
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((c, mid[i], mid[j]))
        bm.faces.new((mid[i], ring[i], ring[j], mid[j]))
    o = from_bmesh(name, bm)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2
    m2 = o.modifiers.new('t', 'SOLIDIFY'); m2.thickness = thick; m2.offset = 0
    apply_mods(o)
    paint(o, col_fn)
    return o


def vsheet(name, pts, col_fn, thick=.01):
    """A thin vertical fin in the YZ plane (x = 0) from an outline of (y, z) points."""
    bm = bmesh.new()
    c = bm.verts.new((0, sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)))
    ring = [bm.verts.new((0, y, z)) for y, z in pts]
    for i in range(len(ring)):
        bm.faces.new((c, ring[i], ring[(i + 1) % len(ring)]))
    o = from_bmesh(name, bm)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2
    m2 = o.modifiers.new('t', 'SOLIDIFY'); m2.thickness = thick; m2.offset = 0
    apply_mods(o)
    paint(o, col_fn)
    return o


def finish(name, parts, glow, tris=6000):
    body = join(parts, name)
    decimate(body, tris)
    g = join(glow, name + '_glow') if glow else None
    return body, g


# ---------- the creatures ----------
def mossback():
    """Grazer. A slow dome-backed walker that carries a little garden of moss and glowing
    caps on its shell. Useful alive: you can harvest the moss without hurting it."""
    balls = [(V(0, .02, .42), .5, (.85, 1.0, .55)), (V(0, 0, .24), .45, (.8, .95, .32)),
             (V(0, -.44, .3), .2, (1, .9, .85)), (V(0, -.56, .26), .12, (1, 1, .8))]
    for k in range(7):  # low moss mounds on the shell
        a = k / 7 * 6.28; r = U(.05, .22)
        balls.append((V(math.cos(a) * r * .8, math.sin(a) * r, .6 - r * .4), U(.07, .09)))
    body = from_metaballs('mb', balls, .018)

    def col(co, n):
        shell = sst(.26, .36, co.z)
        under = ramp([(0, '#4a2a2a'), (1, '#d8a888')], sst(0, .3, co.z) * .8 + .2 * (.5 + .5 * n.z))
        sh = ramp([(0, '#2a2448'), (.6, '#5a4a80'), (1, '#8a7ab0')], .5 + .5 * n.z)
        moss = sst(.5, .6, co.z) * sst(-.35, .15, noise.noise(co * 9))
        sh = mix(sh, ramp([(0, '#1e4a2a'), (1, '#6aa050')], .5 + .5 * noise.noise(co * 25)), moss)
        face = sst(-.36, -.46, co.y) * (1 - shell * .6)
        c = mix(under, sh, shell)
        return mix(c, hexc('#e8c0a8'), face * .5)
    paint(body, col)
    parts = [body] + eyes('mbe', (.085, -.62, .36), .042)
    for sx in (-1, 1):  # stubby legs
        for y in (-.26, 0, .26):
            parts.append(tube('leg', [V(.3 * sx, y, .22), V(.36 * sx, y - .02, .1), V(.37 * sx, y - .03, .02)], [.07, .065, .07], seg=10,
                              fn=lambda co, n: ramp([(0, '#5a3a3a'), (1, '#c8987a')], co.z / .22)))
    for sx in (-1, 1):  # drooping feelers
        parts.append(tube('f', curve_pts((.05 * sx, -.6, .4), (.16 * sx, -.86, .22), (0, -.05, .14), 8), [.014 - .0012 * i for i in range(8)], '#c89a90'))
    glow = []
    for k in range(5):  # tiny glowing caps sprouting from the moss
        a = U(0, 6.28); r = U(.05, .25); p = V(math.cos(a) * r * .8, math.sin(a) * r, .66 - r * .3)
        parts.append(tube('st', [p, p + V(0, 0, .07)], [.008, .006], '#e8e0ff', 6, cap=False))
        glow.append(sphere('cap', p + V(0, 0, .075), .026, (1, 1, .55), rnd.choice(['#ffb070', '#7ff0e0', '#ffd080']), 10))
    return finish('mossback', parts, glow)


def lampwing():
    """Pollinator. A soft moth with glowing eye-spots; it carries spores between the giant
    caps. Useful alive: a few in a jar make a lamp."""
    body = from_metaballs('lw', [(V(0, -.02, .55), .12), (V(0, .14, .52), .13, (.7, 1.3, .75)), (V(0, .3, .5), .08, (.6, 1, .6)),
                                 (V(0, -.13, .56), .09)], .012)
    paint(body, lambda co, n: mix(ramp([(0, '#3a2a40'), (1, '#c8a8c0')], .5 + .5 * n.z), hexc('#f0d8c0'), sst(.4, .7, noise.noise(co * 40)) * .4))
    parts = [body] + eyes('lwe', (.05, -.19, .58), .028)
    glow = []
    for sx in (-1, 1):
        # forewing and hindwing: rounded lobes, raised a little
        fw = [(sx * (.05 + .55 * math.sin(t * math.pi) ** .8 * (.55 + .45 * t)), -.05 - .32 * math.sin(t * math.pi * .9 + .2) + .25 * t) for t in [i / 24 for i in range(25)]]
        fw = [(.03 * sx, -.04)] + fw[1:]
        z = lambda x, y: .58 + abs(x) * .25
        wing_col = lambda co, n: mix(ramp([(0, '#2a1e40'), (.5, '#6a4a8a'), (1, '#e8a888')], sst(.05, .55, abs(co.x))), hexc('#fff0e0'), sst(.53, .6, abs(co.x)) * .7)
        parts.append(flat('fw', fw, z, wing_col))
        hw = [(sx * (.04 + .36 * math.sin(t * math.pi) * (.7 + .3 * t)), .02 + .3 * t) for t in [i / 18 for i in range(19)]]
        parts.append(flat('hw', hw, lambda x, y: .55 + abs(x) * .2, wing_col))
        glow.append(sphere('spot', (sx * .36, -.12, .58 + .36 * .25 + .006), .05, (1, 1, .15), '#ffc070', 14))
        glow.append(sphere('spot2', (sx * .24, .2, .55 + .24 * .2 + .006), .03, (1, 1, .15), '#7ff0e0', 12))
        ant = curve_pts((.03 * sx, -.16, .62), (.16 * sx, -.38, .8), (0, 0, .05), 8)
        parts.append(tube('ant', ant, [.006] * 8, '#c8a890', 5))
        for i in range(2, 8):  # feathery barbs
            p = ant[i]
            parts.append(tube('barb', [p, p + V(.04 * sx, -.02, .03)], [.003, .002], '#e8c8b0', 4, cap=False))
        for y in (-.06, .02, .1):  # legs tucked under
            parts.append(tube('leg', curve_pts((.04 * sx, y, .5), (.1 * sx, y + .03, .4), (.03 * sx, 0, .02), 5), [.008] * 5, '#3a2a40', 5))
    return finish('lampwing', parts, glow)


def thistlehound():
    """Predator (dangerous). A low six-legged ambusher with a back of thistle spines; it lies
    still in tall grass and lunges. Its four amber eyes give it away at night."""
    balls = []
    for i in range(12):
        t = i / 11; y = -.32 + .72 * t
        balls.append((V(0, y, .36 - .06 * t + .03 * math.sin(t * 3)), .16 - .09 * t ** 1.5, (1, 1, .85)))
    for i in range(8):  # tail, low and thin
        t = i / 7
        balls.append((V(.05 * math.sin(t * 3), .4 + .35 * t, .3 - .12 * t), .05 - .03 * t))
    balls += [(V(0, -.46, .4), .1), (V(0, -.56, .42), .12, (.95, 1.2, .8)), (V(0, -.74, .4), .07, (.8, 1.6, .6)),  # neck, head, snout
              (V(0, -.68, .33), .05, (.7, 1.6, .4))]                                          # lower jaw, slightly open
    body = from_metaballs('th', balls, .016)

    def col(co, n):
        c = ramp([(0, '#5a6470'), (.5, '#1c3238'), (1, '#0e1a22')], .5 + .5 * n.z)
        return mix(c, hexc('#2a1e3a'), sst(.2, .6, noise.noise(co * 12)) * .5)
    paint(body, col)
    parts = [body]
    glow = []
    for sx in (-1, 1):
        for k, y in enumerate((-.22, .02, .26)):  # spindly jointed legs
            hip = V(.11 * sx, y, .3); knee = V(.17 * sx, y + .07, .15); foot = V(.19 * sx, y - .02, 0)
            parts.append(tube('leg', curve_pts(hip, knee, (0, 0, .02), 4) + curve_pts(knee, foot, (.04 * sx, 0, 0), 5)[1:], [.05, .045, .04, .036, .03, .026, .022, .02], '#1a2a32', 7))
        for e, (ex, ez) in enumerate(((.06, .4), (.045, .375))):
            glow.append(sphere('eye', (ex * sx * 1.3, -.66 - .03 * e, ez + .07), .022 - .004 * e, (1, 1, 1), '#ffa040', 10))
    for i in range(46):  # thistle spines along the back
        t = U(0, 1); y = -.3 + .8 * t; a = U(-1.1, 1.1)
        base = V(math.sin(a) * (.14 - .07 * t), y, .36 + math.cos(a) * (.13 - .07 * t) - .06 * t)
        d = (V(math.sin(a) * .8, .5, math.cos(a) * 1.2)).normalized()
        L = U(.1, .22) * (1 - .4 * t)
        parts.append(tube('sp', [base, base + d * L * .5, base + d * L], [.018, .009, .002], seg=5,
                          fn=lambda co, n, b=base, L=L: ramp([(0, '#3a2050'), (.6, '#8a5ab0'), (1, '#f0d8ff')], (co - b).length / L)))
    return finish('thistlehound', parts, glow)


def puffhopper():
    """Small game. A round, fluffy hopper with big hind feet and two leafy fronds; when it
    is startled it puffs up and bounces away, scattering spores. Easy first hunt."""
    balls = [(V(0, 0, .46), .34, (1, 1, .95)), (V(0, -.2, .52), .2)]
    for sx in (-1, 1):
        balls += [(V(.24 * sx, .1, .24), .15, (.8, 1.1, 1)), (V(.24 * sx, -.02, .06), .08, (.8, 1.8, .55)), (V(.12 * sx, -.24, .24), .06)]
    body = from_metaballs('ph', balls, .016)

    def col(co, n):
        c = ramp([(0, '#f0b0a0'), (.5, '#e8d0f0'), (1, '#c8b8f0')], .5 + .5 * n.z)
        c = mix(c, hexc('#fff4f0'), sst(-.2, -.4, co.y) * sst(.55, .35, co.z))
        return [x * (.9 + .15 * noise.noise(co * 60)) for x in c]
    paint(body, col)
    parts = [body] + eyes('phe', (.1, -.36, .58), .055)
    for sx in (-1, 1):
        parts.append(sphere('blush', (.17 * sx, -.34, .5), .04, (1, .5, .6), '#ff9a9a', 10))
    parts.append(sphere('nose', (0, -.43, .52), .022, (1.2, 1, .8), '#8a4a5a', 10))
    glow = []
    for sx in (-1, 1):  # leafy fronds from the top of the head, drooping back
        pts = curve_pts((.08 * sx, -.1, .76), (.26 * sx, .26, .66), (.04 * sx, 0, .16), 10)
        parts.append(tube('fr', pts, [.045 * math.sin(math.pi * (.1 + .85 * i / 9)) + .006 for i in range(10)], seg=8,
                          fn=lambda co, n: ramp([(0, '#5a8a5a'), (1, '#b8e090')], .5 + .5 * n.z)))
        glow.append(sphere('tip', pts[-1], .03, col='#d0ff9a', seg=10))
    return finish('puffhopper', parts, glow)


def tallowslug():
    """Decomposer. A glossy amber slug that eats rot and leaves the forest floor clean; its
    slime keeps food from spoiling. Useful alive: follow one to find what has gone off."""
    balls = []
    for i in range(12):
        t = i / 11
        balls.append((V(0, -.4 + .85 * t, .1 + .08 * math.sin(t * math.pi) ** .7), .2 - .12 * t ** 1.4, (1, 1, .6)))
    for sx in (-1, 1):  # mantle frill
        balls.append((V(.12 * sx, 0, .05), .16, (.6, 2.2, .25)))
    body = from_metaballs('ts', balls, .015)
    paint(body, lambda co, n: mix(ramp([(0, '#5a2a1a'), (.45, '#c0643a'), (.8, '#f0a860'), (1, '#ffe0a8')], sst(0, .24, co.z) * .7 + .3 * (.5 + .5 * n.z)),
                                  hexc('#fff0d0'), sst(.5, .7, noise.noise(co * 30)) * .25))
    parts = [body]
    glow = []
    for sx in (-1, 1):
        st = curve_pts((.06 * sx, -.36, .2), (.12 * sx, -.5, .42), (0, -.04, .02), 6)
        parts.append(tube('stalk', st, [.022 - .002 * i for i in range(6)], '#d88a50', 8))
        parts.append(sphere('eb', st[-1], .03, col='#1a0e10', seg=12))
        parts.append(sphere('eh', st[-1] + V(.01 * sx, -.022, .012), .009, col='#ffffff', seg=8))
    for i in range(7):  # tallow beads along the back
        t = .1 + .75 * i / 6
        glow.append(sphere('bead', (U(-.03, .03), -.4 + .85 * t, .1 + .08 * math.sin(t * math.pi) ** .7 + (.2 - .12 * t ** 1.4) * .55), .028 - .012 * t, (1, 1, .7), '#ffc860', 10))
    return finish('tallowslug', parts, glow)


def capcrab():
    """Scavenger. A riverbank crab that wears an old mushroom cap as its shell and swaps it
    for a bigger one as it grows. It cleans up scraps; its outgrown caps make good bowls."""
    body = from_metaballs('cc', [(V(0, 0, .2), .26, (1.1, .9, .55)), (V(0, -.18, .22), .12, (1.2, .8, .7))], .014)
    paint(body, lambda co, n: ramp([(0, '#2a1e2a'), (.5, '#3a6a7a'), (1, '#7ab8c0')], .5 + .5 * n.z))
    parts = [body]
    # the borrowed cap: a lavender dome with pale spots, tipped back a little
    cap = sphere('cap', (0, .04, .3), .4, (1, 1, .48), seg=32, fn=lambda co, n: mix(ramp([(0, '#3a2a5a'), (.5, '#8a6ac0'), (1, '#d8c8ff')], .5 + .5 * n.z), hexc('#f4eaff'), sst(.55, .62, noise.noise(co * 7)) * sst(.3, .4, co.z)))
    me = cap.data  # flatten the underside: keep only the top half of the dome
    for v in me.vertices:
        if v.co.z < .3:
            v.co.z = .3 + (v.co.z - .3) * .15
    cap.rotation_euler = (-.18, 0, 0)
    apply_rot(cap)
    parts.append(cap)
    glow = [sphere('gill', (0, .02, .29), .37, (1, 1, .04), '#ff9a7a', 32)]
    glow[0].rotation_euler = (-.18, 0, 0); apply_rot(glow[0])
    for sx in (-1, 1):
        for k, y in enumerate((-.06, .06, .16)):
            hip = V(.18 * sx, y, .17); knee = V(.36 * sx, y + .03 * k, .24); foot = V(.44 * sx, y + .06 * k, 0)
            parts.append(tube('leg', [hip, knee, foot], [.04, .032, .014], '#2a5260', 7))
        arm = curve_pts((.12 * sx, -.2, .2), (.2 * sx, -.4, .18), (.06 * sx, 0, .06), 5)
        parts.append(tube('arm', arm, [.045, .042, .04, .038, .036], '#2a5260', 8))
        parts.append(sphere('claw', arm[-1] + V(0, -.04, .02), .07, (.75, 1.2, .6), fn=lambda co, n: ramp([(0, '#2a3a4a'), (1, '#8ac8c8')], .5 + .5 * n.z), seg=12))
        parts.append(sphere('claw2', arm[-1] + V(.02 * sx, -.07, -.03), .045, (.6, 1.2, .5), '#3a6a72', 10))
        st = [V(.06 * sx, -.26, .26), V(.08 * sx, -.3, .38)]
        parts.append(tube('es', st, [.014, .012], '#3a6a7a', 6, cap=False))
        parts.append(sphere('eb', st[-1], .03, col='#0a0810', seg=12))
        parts.append(sphere('eh', st[-1] + V(.008 * sx, -.022, .012), .009, col='#ffffff', seg=8))
    return finish('capcrab', parts, glow)


def apply_rot(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)


def veilwing():
    """Filter feeder of the reef (replaces the manta). A broad, thin four-lobed veil that
    glides in slow circles sieving plankton; a lattice of light runs through it."""
    bm = bmesh.new()
    rings, seg = 10, 72
    lobe = lambda a: .34 + .16 * math.cos(2 * a) ** 2 * (1 if math.sin(a) < .3 else .7) + .05 * math.cos(4 * a)
    c = bm.verts.new((0, 0, .5))
    grid = []
    for j in range(1, rings + 1):
        t = j / rings
        grid.append([bm.verts.new((math.cos(2 * math.pi * i / seg) * lobe(2 * math.pi * i / seg) * t * 1.4,
                                   math.sin(2 * math.pi * i / seg) * lobe(2 * math.pi * i / seg) * t,
                                   .5 + .06 * (1 - t * t) + .05 * t * t * math.cos(2 * (2 * math.pi * i / seg)))) for i in range(seg)])
    for i in range(seg):
        bm.faces.new((c, grid[0][i], grid[0][(i + 1) % seg]))
    for j in range(rings - 1):
        for i in range(seg):
            bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][(i + 1) % seg], grid[j][(i + 1) % seg]))
    body = from_bmesh('vw', bm)
    m = body.modifiers.new('t', 'SOLIDIFY'); m.thickness = .02; m.offset = 0
    apply_mods(body)
    # a soft hump for the body core
    core = from_metaballs('vc', [(V(0, -.05, .52), .16, (1, 1.4, .35)), (V(0, -.25, .52), .08, (1.4, 1, .5))], .015)
    parts = [join([body, core], 'vw')]
    paint(parts[0], lambda co, n: ramp([(0, '#081830'), (.45, '#1e3a7a'), (.8, '#4a6ac0'), (1, '#9ad8f0')], sst(.0, .55, math.hypot(co.x / 1.4, co.y)) * .85 + .15 * (.5 + .5 * n.z)))
    parts += eyes('vwe', (.1, -.33, .55), .025)
    glow = []
    for k in range(10):  # lattice of light: radial lines and one ring
        a = k / 10 * 2 * math.pi
        pts = [V(math.cos(a) * lobe(a) * t * 1.4, math.sin(a) * lobe(a) * t, .5 + .06 * (1 - t * t) + .05 * t * t * math.cos(2 * a) + .012) for t in [.25 + .7 * i / 7 for i in range(8)]]
        glow.append(tube('lat', pts, [.006] * 8, '#7ff0ff', 5))
    ring = [V(math.cos(a) * lobe(a) * .6 * 1.4, math.sin(a) * lobe(a) * .6, .5 + .06 * (1 - .36) + .05 * .36 * math.cos(2 * a) + .013) for a in [2 * math.pi * i / 48 for i in range(49)]]
    glow.append(tube('ring', ring, [.005] * 49, '#c8a0ff', 5, cap=False))
    for k in range(5):  # trailing filaments
        x = (k - 2) * .07
        pts = [V(x, .3 + .1 * i, .5 - .02 * i + .02 * math.sin(i + k)) for i in range(10)]
        parts.append(tube('fil', pts, [.008 - .0006 * i for i in range(10)], '#3a5a9a', 5))
        glow.append(sphere('ft', pts[-1], .014, col='#7ff0ff', seg=8))
    return finish('veilwing', parts, glow)


def whistlewhorl():
    """River swimmer (replaces the dolphin). A sleek, playful hunter of petalfish with a
    broad smiling head, two pairs of paddles and freckles that glow. It clicks and
    whistles, and follows swimmers out of curiosity."""
    balls = []
    for i in range(14):
        t = i / 13
        balls.append((V(.04 * math.sin(t * 4), -.38 + .82 * t, .5 + .02 * math.sin(t * 5)), .17 * (1 - t) ** .8 + .025, (1, 1, .85)))
    balls += [(V(0, -.46, .5), .14, (1.25, 1, .7))]  # broad flat head
    for sx in (-1, 1):
        balls += [(V(.17 * sx, -.24, .45), .09, (1.3, .7, .2)), (V(.13 * sx, .08, .46), .07, (1.2, .7, .2))]  # paddles
    body = from_metaballs('ww', balls, .014)
    paint(body, lambda co, n: mix(ramp([(0, '#c8e8e8'), (.45, '#5a9ab0'), (.7, '#1e4a6a'), (1, '#12304a')], .5 + .5 * n.z), hexc('#2a2050'), sst(.3, .6, noise.noise(co * 8)) * .35 * (.5 + .5 * n.z)))
    parts = [body] + eyes('wwe', (.11, -.5, .55), .032)
    tail = flat('tail', [(-.02, .42), (-.12, .5), (-.2, .62), (-.12, .6), (-.06, .66), (0, .6), (.06, .66), (.12, .6), (.2, .62), (.12, .5), (.02, .42)],
                lambda x, y: .52, lambda co, n: ramp([(0, '#1e4a6a'), (1, '#8ad0e0')], sst(.45, .64, co.y)), .012)
    parts.append(tail)
    glow = []
    for sx in (-1, 1):
        for k in range(3):  # whisker frills
            parts.append(tube('wh', curve_pts((.12 * sx, -.54, .48 - .02 * k), (.26 * sx, -.6 + .05 * k, .42 - .04 * k), (0, -.03, .02), 5), [.006] * 5, '#a8d8e0', 5))
        for i in range(8):  # glowing freckles along the flank
            t = .1 + .7 * i / 7
            r = .17 * (1 - t) ** .8 + .025
            glow.append(sphere('fr', (.04 * math.sin(t * 4) + sx * r * .8, -.38 + .82 * t, .5 + r * .35), .012, col='#8affff', seg=8))
    return finish('whistlewhorl', parts, glow)


def petalfish():
    """Schooling grazer of the reef (replaces tangs and other reef fish). A flat fish shaped
    like a drifting petal; schools move like a blown flower. Tinted per school."""
    body = from_metaballs('pf', [(V(0, 0, .5), .32, (.22, 1, .85)), (V(0, -.22, .5), .14, (.3, 1, .7))], .012)
    paint(body, lambda co, n: ramp([(0, '#5a4a78'), (.6, '#c8bce0'), (1, '#ffffff')], .55 + .45 * sst(.2, -.35, co.y) * .5 + .3 * abs(n.x)))
    parts = [body] + eyes('pfe', (.05, -.24, .54), .03)
    fin = lambda co, n: ramp([(0, '#b8acd0'), (1, '#ffffff')], sst(.2, .55, (co - V(0, 0, .5)).length))
    for nm, pts in (('dorsal', [(-.12, .7), (.0, .9), (.15, .86), (.3, .68), (.16, .6)]), ('anal', [(-.05, .3), (.1, .12), (.26, .2), (.3, .32), (.15, .4)]),
                    ('tail', [(.24, .5), (.5, .74), (.44, .5), (.52, .28)])):
        parts.append(vsheet(nm, pts, fin))
    glow = [sphere('g', (0, .1, .62), .02, col='#fff0c0', seg=8)]
    return finish('petalfish', parts, glow)


def burrowling():
    """Symbiont (replaces the clownfish). A round, fluffy little fish with a crown of
    feathery golden gills; it lives among the anemones' tentacles and keeps them clean."""
    body = from_metaballs('bw', [(V(0, 0, .5), .3, (1, 1.15, .95)), (V(0, .3, .5), .1, (.5, 1, .8))], .012)
    paint(body, lambda co, n: mix(ramp([(0, '#f0c8d8'), (.5, '#b88ae0'), (1, '#6a4aa8')], .5 + .5 * n.z), hexc('#ffe8c0'), sst(.1, .3, math.sin(co.y * 30)) * .4))
    parts = [body] + eyes('bwe', (.11, -.25, .56), .055)
    glow = []
    for k in range(16):  # feathery gill crown around the head
        a = -1.2 + 2.4 * k / 15
        base = V(math.sin(a) * .22, -.08, .5 + math.cos(a) * .22)
        tip = base + V(math.sin(a) * .16, .08, math.cos(a) * .16)
        parts.append(tube('gill', curve_pts(base, tip, (0, .03, 0), 5), [.016, .014, .012, .009, .006], seg=6, fn=lambda co, n: hexc('#ffc850')))
        if k % 3 == 0:
            glow.append(sphere('gt', tip, .016, col='#ffe08a', seg=8))
    for sx in (-1, 1):
        parts.append(sphere('fin', (.27 * sx, .05, .42), .08, (.3, 1, .7), '#d8b8f0', 12))
    parts.append(vsheet('tail', [(.34, .5), (.5, .66), (.46, .5), (.5, .34)], lambda co, n: hexc('#d8b8f0')))
    return finish('burrowling', parts, glow)


def gillfinch():
    """Seed eater (the bird). A round little bird that nests in the gills of the giant caps,
    eats grass and flower seeds and fern spores (so they don't carpet everything), and snaps
    up lampwings. A crest and a plume of tail fronds with glowing tips."""
    body = from_metaballs('gf', [(V(0, .02, .42), .2, (1, 1.15, .95)), (V(0, -.18, .55), .13), (V(0, .22, .4), .1, (.8, 1.2, .7))], .012)

    def col(co, n):
        c = ramp([(0, '#f0c0a0'), (.45, '#7a8ad8'), (1, '#3a3a8a')], .5 + .5 * n.z)
        c = mix(c, hexc('#ffe0c8'), sst(-.05, -.2, co.y) * sst(.5, .35, co.z))  # pale breast
        return mix(c, hexc('#2a2a6a'), sst(.25, .45, noise.noise(co * 18)) * .3)
    paint(body, col)
    parts = [body] + eyes('gfe', (.075, -.27, .6), .03)
    # beak: two short leaf-like halves, slightly parted
    for k, dz in enumerate((.012, -.014)):
        parts.append(sphere('beak', (0, -.32, .55 + dz), .05, (.45, 1, .28 - .06 * k), fn=lambda co, n: ramp([(0, '#8a4a2a'), (1, '#ffb070')], .5 + .5 * n.z), seg=10))
    glow = []
    for sx in (-1, 1):  # folded wings
        # folded wing: an upright teardrop against the body's side, tip pointing back
        wing = [(-.1, .52), (.0, .58), (.14, .56), (.3, .48), (.4, .42), (.3, .38), (.14, .33), (0, .36), (-.08, .42)]
        w = vsheet('wing', wing, lambda co, n: mix(ramp([(0, '#2a2a6a'), (1, '#8a9ae8')], sst(.33, .58, co.z)), hexc('#c0b0ff'), sst(.25, .4, co.y) * .6), .025)
        w.data.transform(Matrix.Rotation(-.18 * sx, 4, 'Y') @ Matrix.Rotation(.08 * sx, 4, 'Z'))
        w.data.transform(Matrix.Translation((.19 * sx, 0, 0)))
        parts.append(w)
        for y in (-.02, .08):  # little feet gripping
            parts.append(tube('leg', [V(.05 * sx, y, .34), V(.06 * sx, y - .01, .22), V(.06 * sx, y - .06, .14)], [.02, .016, .014], '#c87a4a', 6, cap=False))
            for a in (-.5, 0, .5):  # toes
                parts.append(tube('toe', [V(.06 * sx, y - .06, .14), V(.06 * sx + math.sin(a) * .05, y - .06 - math.cos(a) * .05, .12)], [.012, .008], '#c87a4a', 5))
    for k in range(5):  # tail plume
        a = (k - 2) * .22
        pts = curve_pts((0, .3, .42), (math.sin(a) * .3, .78, .5 + .08 * math.cos(a * 3)), (0, 0, .12), 8)
        parts.append(tube('tail', pts, [.024 * (1 - i / 9) + .006 for i in range(8)], seg=6, fn=lambda co, n: ramp([(0, '#3a3a8a'), (1, '#c0a8ff')], sst(.3, .8, co.y))))
        glow.append(sphere('tt', pts[-1], .022, col='#ffd08a' if k % 2 else '#9af0ff', seg=8))
    for k in range(3):  # crest
        parts.append(tube('crest', curve_pts((0, -.15 + .04 * k, .66), (0, -.05 + .08 * k, .84 - .04 * k), (0, -.04, 0), 5), [.016, .013, .01, .008, .006], '#7a8ad8', 6))
    glow.append(sphere('ct', (0, -.05, .84), .018, col='#ffd08a', seg=8))
    for o in parts + glow:  # perch it: feet on the ground
        o.data.transform(Matrix.Translation((0, 0, -.12)))
    return finish('gillfinch', parts, glow)


def lunamoth():
    """Luna moth. Pale green wings with long trailing hindwing tails and small eyespots.
    The caterpillars eat fern fronds and leaves; the adult has no working mouth and lives
    about a week. Hank Walden's obsession (voices/hank.voice.md)."""
    body = from_metaballs('lm', [(V(0, -.02, .55), .075), (V(0, .12, .53), .075, (.75, 1.5, .8)), (V(0, -.11, .56), .055)], .01)
    paint(body, lambda co, n: mix(hexc('#f4f0e4'), hexc('#d8e8c0'), sst(.4, .7, noise.noise(co * 40)) * .5))
    parts = [body] + eyes('lme', (.035, -.155, .58), .02)
    glow = []
    green = lambda co, n: mix(mix(ramp([(0, '#7aa868'), (.6, '#b0dc98'), (1, '#d4f0bc')], sst(.05, .45, abs(co.x))), hexc('#e8f4d0'), sst(.4, .7, noise.noise(co * 12)) * .3),
                              hexc('#7a3a5a'), sst(-.1, -.15, co.y - .25 * abs(co.x) + .12) * .9)  # purple-brown leading edge
    lift = lambda x, y: .56 + abs(x) * .2
    def arc(pts, n=6):  # smooth a polyline of control points into an outline (Catmull-Rom)
        out = []
        P = [pts[0]] + pts + [pts[-1]]
        for i in range(1, len(P) - 2):
            for k in range(n):
                t = k / n; p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
                out.append(tuple(.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
        return out + [pts[-1]]
    for sx in (-1, 1):
        m = lambda pts: [(sx * x, y) for x, y in pts]
        fw = arc([(.03, -.07), (.2, -.16), (.42, -.2), (.52, -.17), (.48, -.04), (.36, .07), (.18, .08), (.04, .03)])
        parts.append(flat('fw', m(fw), lift, green))
        hw = arc([(.04, .05), (.2, .06), (.32, .12), (.3, .24), (.2, .32), (.08, .24)])
        parts.append(flat('hw', m(hw), lambda x, y: .55 + abs(x) * .18, green))
        tail = arc([(.16, .28), (.24, .42), (.26, .58), (.22, .72), (.25, .72), (.3, .58), (.28, .4), (.22, .27)], 4)
        parts.append(flat('tail', m(tail), lambda x, y: .55 + abs(x) * .18 - .12 * max(0, y - .3), green))
        for (ex, ey, er, z) in ((.3, -.07, .03, .56 + .3 * .2), (.2, .17, .026, .55 + .2 * .18)):  # eyespots: dark rim, pale centre
            parts.append(sphere('ring', (sx * ex, ey, z + .006), er, (1.1, 1, .12), '#4a3a2a', 12))
            glow.append(sphere('spot', (sx * ex, ey, z + .01), er * .5, (1.1, 1, .12), '#a8b888', 10))
        ant = curve_pts((.03 * sx, -.18, .62), (.12 * sx, -.34, .74), (0, 0, .04), 8)
        parts.append(tube('ant', ant, [.006] * 8, '#c8a050', 5))
        for i in range(1, 8):
            p = ant[i]; w = .045 * math.sin(math.pi * i / 8)
            for d in (-1, 1):
                parts.append(tube('barb', [p, p + V(w * sx, -.01 * d - .01, .015 * d)], [.003, .002], '#d8b060', 4, cap=False))
        for y in (-.06, .02, .1):
            parts.append(tube('leg', curve_pts((.03 * sx, y, .5), (.09 * sx, y + .03, .4), (.03 * sx, 0, .02), 5), [.008] * 5, '#e0d0b8', 5))
    return finish('lunamoth', parts, glow)


# Eleven builders. The sheet and game read the real size (metres, longest dimension) from here too.
SIZES = dict(lunamoth=.3, gillfinch=.3, mossback=1.3, lampwing=.45, thistlehound=1.7, puffhopper=.35, tallowslug=.45, capcrab=.5,
             veilwing=4.0, whistlewhorl=2.6, petalfish=.16, burrowling=.1)
built = [lunamoth(), gillfinch(), mossback(), lampwing(), thistlehound(), puffhopper(), tallowslug(), capcrab(), veilwing(), whistlewhorl(), petalfish(), burrowling()]
bodies = [b for b, g in built]
for o in bpy.data.objects:
    if o.data and hasattr(o.data, 'materials') and not o.data.materials:
        o.data.materials.append(bpy.data.materials.new(o.name))
bake_ao(bodies, gap=4)
bpy.ops.object.select_all(action='DESELECT')
keep = [o for pair in built for o in pair if o]
for o in keep:
    o.select_set(True)
path = os.path.join(OUT, 'creatures.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)
print('EXPORTED', path, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in keep})
