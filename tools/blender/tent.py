"""Tents (survival.md §16.2, §16.11): the three shapes a settler can pick (ridge, dome, lean-to).

Each shape exports two meshes, so a tent is two draw calls:
  tent_<shape>_canvas  greyscale painted detail in vertex colours (seams, a patch, sun-bleached
                       top, damp dark hem); the game multiplies it by the settler's canvas colour
  tent_<shape>_gear    poles, pegs, cords and the bedroll inside, in their own colours
plus a *_lod1 copy of each at about a third of the triangles, and two small pieces for the
claim marker that stands until dawn: claim_peg (gear) and claim_flag (canvas, tinted).

Units: a settler is about 1 unit tall; a tent is about 1.5 long and a settler can sit inside.
+Y is the door side (the game turns it), Z up, origin on the ground at the tent's centre.

Run: blender -b -P tools/blender/tent.py -- assets/src/models
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lh import hexc, mix, sst, apply_mods, paint, decimate, from_bmesh, join, bake_ao
from lh.mesh import tube, curve_pts

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1:][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(11)
V = Vector

WOOD = hexc('#6b4a2e'); WOOD_LIGHT = hexc('#a07a4e'); CORD = hexc('#c9b68e'); WOOL = hexc('#8a4a3a'); WOOL2 = hexc('#d0b070')


def grid(name, fn, nu, nv):
    """A surface from fn(u, v) -> Vector, u and v in 0..1, as quads."""
    bm = bmesh.new()
    vs = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    return from_bmesh(name, bm)


def thicken(ob, t=.012):
    m = ob.modifiers.new('s', 'SOLIDIFY'); m.thickness = t; m.offset = 0
    apply_mods(ob)
    return ob


def canvas_paint(ob, seams_along='x', seam_every=.38, patch=None):
    """Greyscale canvas: sun-bleached top, damp darker hem, stitched seams, one patch, soft cloth noise."""
    def f(co, n):
        g = .78 + .12 * sst(.1, .9, co.z) - .22 * sst(.18, 0, co.z)
        s = co.x if seams_along == 'x' else co.y
        d = abs((s / seam_every) - round(s / seam_every)) * seam_every
        g -= .14 * sst(.012, .0, d) - .05 * sst(.03, .012, d)  # a stitched seam with a lighter fold beside it
        if patch:
            (px, pz, pw, ph) = patch
            if abs(co.x - px) < pw and abs(co.z - pz) < ph:
                g = g * .86 + .04 * math.sin(co.x * 400)  # a darker patch with its own weave
        g += .05 * noise.noise(co * 14) + .025 * noise.noise(co * 60)
        g *= .85 + .15 * max(0, n.z)  # tops catch the light
        return (g, g, g)
    paint(ob, f)


def gear_paint(ob, col):
    paint(ob, lambda co, n: mix(col, [c * 1.25 for c in col], .5 + .5 * noise.noise(co * 30)))


def pole(a, b, r=.022):
    ob = tube('pole', [a, b], [r, r * .85], seg=7)
    gear_paint(ob, WOOD)
    return ob


def peg(at, lean=(0, 0)):
    p = V(at)
    ob = tube('peg', [p + V((lean[0] * .05, lean[1] * .05, .07)), p + V((0, 0, -.02))], [.014, .006], seg=6)
    gear_paint(ob, WOOD_LIGHT)
    return ob


def cord(a, b, sag=.04):
    ob = tube('cord', curve_pts(a, b, (0, 0, -sag), 8), [.005] * 8, seg=5, cap=False)
    gear_paint(ob, CORD)
    return ob


def bedroll(at, length=.9, along='y'):
    """A blanket roll and a flat bedroll inside the tent: warm wool, a lighter stripe."""
    x, y = at
    d = V((0, 1, 0)) if along == 'y' else V((1, 0, 0))
    side = V((1, 0, 0)) if along == 'y' else V((0, 1, 0))
    mat = grid('roll', lambda u, v: V((x, y, .012)) + d * (u - .5) * length + side * (v - .5) * .42 + V((0, 0, .02 * math.sin(v * math.pi))), 8, 4)
    thicken(mat, .02)
    pillow = tube('pillow', [V((x, y, .06)) + d * (length * .5 - .08) - side * .2, V((x, y, .06)) + d * (length * .5 - .08) + side * .2], [.06, .06], seg=10)
    ob = join([mat, pillow], 'bed')
    paint(ob, lambda co, n: WOOL2 if abs(((co - V((x, y, 0))).dot(d)) % .2 - .1) < .025 else mix(WOOL, [c * 1.2 for c in WOOL], .5 + .5 * noise.noise(co * 20)))
    return ob


# ---------------- the three shapes ----------------
def ridge():
    """An A-frame on two poles: the ridge sags between them, the panels belly in a little, the
    back is closed and the front flaps are tied open to the sides."""
    L, W, Hr = 1.5, .62, 1.0

    def at(u, v):
        y = (u - .5) * L
        sag = .07 * (1 - (2 * u - 1) ** 2)
        side = -1 if v < .5 else 1
        t = abs(v - .5) * 2  # 0 at the ridge, 1 at the ground
        z = (Hr - sag) * (1 - t)
        x = side * W * t
        belly = .05 * math.sin(math.pi * t) * (1 - (2 * u - 1) ** 4)  # cloth bellies in between pole and ground
        return V((x - side * belly, y, z + .01 * noise.noise(V((x, y, z)) * 6)))
    roof = grid('roof', at, 16, 14)
    # the back wall: a triangle under the ridge at -Y
    bm = bmesh.new()
    rows = []
    for j in range(7):
        t = j / 6
        z = Hr * (1 - t)
        rows.append([bm.verts.new(V((-W * t + 2 * W * t * k / 6, -L / 2, z))) for k in range(7)])
    for j in range(6):
        for k in range(6):
            bm.faces.new((rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]))
    back = from_bmesh('back', bm)
    # the front flaps, folded back against the outside of each panel and tied
    flaps = []
    for side in (-1, 1):
        def fl(u, v, side=side):
            t = .15 + .85 * v
            z = Hr * (1 - t) * (.95 - .2 * u)
            x = side * (W * t + .02 + .05 * u)
            return V((x, L / 2 - .02 - .22 * u * (1 - .5 * v), z))
        flaps.append(grid('flap', fl, 4, 8))
    canvas = join([roof, back] + flaps, 'tent_ridge_canvas')
    thicken(canvas)
    canvas_paint(canvas, seams_along='y', patch=(.33, .45, .09, .07))
    gear = [pole(V((0, L / 2 + .02, 0)), V((0, L / 2 + .02, Hr + .06))), pole(V((0, -L / 2 - .02, 0)), V((0, -L / 2 - .02, Hr + .06)))]
    for y in (L / 2 + .02, -L / 2 - .02):
        out = 1 if y > 0 else -1
        gear += [cord(V((0, y, Hr + .03)), V((0, y + out * .38, 0)), .02), peg(V((0, y + out * .38, 0)), (0, out))]
    for side in (-1, 1):
        for y in (-L / 2 + .05, 0, L / 2 - .05):
            gear.append(peg(V((side * (W + .06), y, 0)), (side, 0)))
    for side in (-1, 1):  # the ties holding the flaps open
        gear.append(cord(V((side * (W * .55), L / 2 - .1, Hr * .45)), V((side * (W * .62), L / 2 - .14, Hr * .38)), .005))
    gear.append(bedroll((0, -.05), 1.0, 'y'))
    return canvas, join(gear, 'tent_ridge_gear')


def dome():
    """A squashed dome over three bowed poles, a round door rolled up above it."""
    R, Hd = .78, .92

    def at(u, v):
        a = u * 2 * math.pi
        e = v * math.pi / 2  # 0 at the ground, pi/2 at the top
        r = R * math.cos(e) * (1 + .04 * math.sin(a * 6) * math.cos(e))  # panels between poles sag a little
        return V((r * math.sin(a), r * math.cos(a), Hd * math.sin(e)))
    bm_ob = grid('dome', at, 30, 10)
    # cut the door: faces facing +Y below a height
    bm = bmesh.new(); bm.from_mesh(bm_ob.data)
    door = [f for f in bm.faces if f.calc_center_median().y > R * .55 and f.calc_center_median().z < Hd * .62 and abs(f.calc_center_median().x) < R * .42]
    bmesh.ops.delete(bm, geom=door, context='FACES')
    bm.to_mesh(bm_ob.data); bm.free()
    roll = tube('roll', [V((-R * .36, R * .72, Hd * .66)), V((R * .36, R * .72, Hd * .66))], [.045, .05, .045], seg=10)
    canvas = join([bm_ob, roll], 'tent_dome_canvas')
    thicken(canvas)
    canvas_paint(canvas, seams_along='x', seam_every=.3, patch=(-.4, .3, .08, .06))
    gear = []
    for k in range(3):
        a = k * math.pi / 3 + math.pi / 6
        d = V((math.sin(a), math.cos(a), 0))
        pts = [d * R * math.cos(e) * 1.02 + V((0, 0, Hd * math.sin(e) + .015)) for e in [i / 10 * math.pi for i in range(11)]]
        ob = tube('arc', pts, [.016] * len(pts), seg=6, cap=True)
        gear_paint(ob, WOOD)
        gear += [ob, peg(d * (R + .05), (d.x, d.y)), peg(-d * (R + .05), (-d.x, -d.y))]
    for side in (-1, 1):  # the ties holding the roll
        gear.append(cord(V((side * R * .3, R * .76, Hd * .75)), V((side * R * .3, R * .76, Hd * .6)), .004))
    gear.append(bedroll((0, -.1), .95, 'y'))
    return canvas, join(gear, 'tent_dome_gear')


def lean_to():
    """One slanted sheet: pegged to the ground at the back, held up at the front on two poles and
    guyed forward. Open at the front and sides: the bedroll shows."""
    W, D, Hf = 1.4, 1.1, 1.02

    def at(u, v):
        x = (u - .5) * W
        y = (v - .5) * D
        z = Hf * v * (1 - .06 * math.sin(math.pi * v))  # sags between back and front
        z -= .05 * math.sin(math.pi * u) * math.sin(math.pi * v)
        return V((x, y, z + .008 * noise.noise(V((x, y, z)) * 8)))
    sheet = grid('sheet', at, 16, 14)
    # a short valance hanging off the front edge
    val = grid('valance', lambda u, v: V(((u - .5) * W * 1.01, D / 2 + .01, Hf - .14 * v - .02 * math.sin(u * 40) * v)), 16, 2)
    canvas = join([sheet, val], 'tent_lean-to_canvas')
    thicken(canvas)
    canvas_paint(canvas, seams_along='x', seam_every=.35, patch=(.3, .55, .08, .07))
    gear = []
    for side in (-1, 1):
        x = side * (W / 2 - .04)
        gear += [pole(V((x, D / 2 + .02, 0)), V((x, D / 2 + .02, Hf + .05))),
                 cord(V((x, D / 2 + .02, Hf + .02)), V((x * 1.15, D / 2 + .5, 0)), .03), peg(V((x * 1.15, D / 2 + .5, 0)), (0, 1))]
        gear.append(peg(V((x, -D / 2 - .03, 0)), (0, -1)))
    gear.append(peg(V((0, -D / 2 - .03, 0)), (0, -1)))
    gear.append(bedroll((0, -.05), .95, 'x'))
    return canvas, join(gear, 'tent_lean-to_gear')


def claim_pieces():
    """The marker that stands on a claim until dawn: a peg (repeated round the circle by the
    game, with a ribbon between) and a small flag on a stick, tinted the settler's canvas."""
    p = tube('claim_peg', [V((0, 0, .26)), V((0, 0, .1)), V((0, 0, -.03))], [.02, .017, .007], seg=6)
    gear_paint(p, WOOD_LIGHT)
    stick = tube('stick', [V((0, 0, 0)), V((0, 0, .55))], [.012, .01], seg=6)
    gear_paint(stick, WOOD)
    flag = grid('claim_flag', lambda u, v: V((.01, .02 + .2 * u, .55 - .14 * v + .015 * math.sin(u * 7))), 6, 3)
    thicken(flag, .008)
    canvas_paint(flag)
    return join([p], 'claim_peg'), join([stick], 'claim_stick'), flag


objs = []
for fn in (ridge, dome, lean_to):
    c, g = fn()
    objs += [c, g]
objs += list(claim_pieces())
for o in objs:
    if not o.data.materials:
        o.data.materials.append(bpy.data.materials.new(o.name))
bake_ao(objs)
lods = []
for o in list(objs):
    if o.name.startswith('tent_'):
        c = o.copy(); c.data = o.data.copy(); c.name = o.name + '_lod1'
        bpy.context.collection.objects.link(c)
        decimate(c, max(80, int(sum(len(p.vertices) - 2 for p in o.data.polygons) * .3)))
        lods.append(c)
objs += lods
bpy.ops.object.select_all(action='DESELECT')
for o in objs:
    o.select_set(True)
path = os.path.join(OUT, 'tents.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)
print('EXPORTED', path, {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
