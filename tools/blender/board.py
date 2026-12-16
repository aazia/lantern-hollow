"""The Forum board (npcs.md §5.7): a noticeboard in Palm Court, by the ancient hall, where the town reads its paper.

Two meshes, so the board is two draw calls:
  forum_board       posts, planks, a small mushroom-cap roof, the pinned papers and pins, in vertex colours
                    (the game draws it with the painted look)
  forum_board_glow  the core of the lamp hanging under the roof's lip, so the board reads at night
plus forum_board_lod1 at about a third of the triangles.

Units: a settler is about 1 unit tall; the board stands about 1.7, its papers at a settler's eye height.
+Y is the front (the side you read), Z up, origin on the ground at the board's centre.

Run: blender -b -P tools/blender/board.py -- assets/src/models
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lh import hexc, mix, sst, paint, decimate, from_bmesh, join, bake_ao
from lh.mesh import tube

OUT = os.path.abspath(sys.argv[sys.argv.index('--') + 1:][0])
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(5)
V = Vector

WOOD = hexc('#5a3e28'); WOOD_LIGHT = hexc('#9a7048'); PLANK = hexc('#7a5636')
PAPER = hexc('#fff4dc'); PAPER_OLD = hexc('#ecd8ae'); INK = hexc('#3a2e3a')
CAP = hexc('#9a86d8'); CAP_TOP = hexc('#c8b8f4'); GILL = hexc('#f09a70')
PIN = [hexc('#c8304a'), hexc('#d8a040'), hexc('#4a8ac8')]
W, H0, H1 = 1.1, .62, 1.42   # board width, bottom and top of the planks


def box(name, c, s):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = V((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    ob = from_bmesh(name, bm)
    bev = ob.modifiers.new('b', 'BEVEL'); bev.width = min(s) * .25; bev.segments = 2
    from lh import apply_mods
    apply_mods(ob)
    return ob


def wood(col):
    return lambda co, n: mix(col, [c * 1.3 for c in col], .5 + .5 * noise.noise(V((co.x * 3, co.y * 3, co.z * 40))))


def board():
    parts = []
    for side in (-1, 1):  # two posts, a little rough, set into the ground
        p = tube('post', [V((side * (W / 2 + .04), 0, -.05)), V((side * (W / 2 + .04), 0, 1.62))], [.045, .04], seg=8)
        paint(p, wood(WOOD)); parts.append(p)
    planks = []
    n = 5
    for k in range(n):  # the planks, each a little uneven
        z = H0 + (H1 - H0) * (k + .5) / n
        pl = box('plank', (0, 0, z), (W + .02, .035, (H1 - H0) / n * .94))
        pl.rotation_euler = (0, rnd.uniform(-.012, .012), 0)
        planks.append(pl)
    pj = join(planks, 'planks')
    paint(pj, lambda co, n: mix(PLANK, [c * 1.25 for c in PLANK], .5 + .5 * noise.noise(V((co.x * 2, co.y * 2, co.z * 30)))) if abs(n.y) > .5
          else [c * .7 for c in PLANK])
    parts.append(pj)
    # the roof: a small lavender mushroom cap over the board, salmon gills under its lip (the hollow's look)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=1)
    for v in bm.verts:  # a domed top over a shallow gill bowl, the lip curled down a little
        x, y, z = v.co
        r = math.hypot(x, y)
        z = z * .34 if z > 0 else z * .1 - .04 * r
        v.co = V((x * .74 + .03 * noise.noise(v.co * 3), y * .4, z + 1.62))
    cap = from_bmesh('cap', bm)
    paint(cap, lambda co, n: mix(GILL, [c * .7 for c in GILL], .5 + .5 * math.sin(math.atan2(co.y, co.x) * 40)) if n.z < -.15
          else mix(CAP, CAP_TOP, sst(1.66, 1.94, co.z + .06 * noise.noise(co * 8))))
    parts.append(cap)
    # papers: The Forum's masthead sheet, notes and a torn one, pinned at angles
    sheets = [(-.18, 1.12, .32, .38, .02, True)]
    for _ in range(7):
        sheets.append((rnd.uniform(-.42, .42), rnd.uniform(.74, 1.3), rnd.uniform(.12, .2), rnd.uniform(.14, .24), rnd.uniform(-.18, .18), False))
    for i, (x, z, w, h, a, head) in enumerate(sheets):
        bm = bmesh.new()
        q = [V((-w / 2, 0, -h / 2)), V((w / 2, 0, -h / 2)), V((w / 2, 0, h / 2)), V((-w / 2, 0, h / 2))]
        ca, sa = math.cos(a), math.sin(a)
        vs = [bm.verts.new(V((x + p.x * ca - p.z * sa, .022 + .002 * i, z + p.x * sa + p.z * ca))) for p in q]
        bm.faces.new(vs)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=22 if head else 12, use_grid_fill=True)
        for v in bm.verts:  # the paper curls off the board a little at its loose corners
            lz = (v.co.z - z)
            v.co.y += .015 * max(0, -lz / h) ** 2
        sh = from_bmesh('sheet', bm)
        base = PAPER if (head or i % 3) else PAPER_OLD

        def ink(co, n, x=x, z=z, w=w, h=h, head=head, base=base, ca=ca, sa=sa):
            u = (co.x - x) * ca + (co.z - z) * sa
            v = -(co.x - x) * sa + (co.z - z) * ca
            if head and h * .24 < v < h * .42 and abs(u) < w * .42:
                return mix(base, INK, .9)  # the masthead band
            if head and abs(u) < .012 and v < h * .2:
                return mix(base, INK, .35)  # the column rule
            line = abs(((v + h) / (.032 if head else .026)) % 1 - .5) < .2 and abs(u) < w * .4 and v < (h * .18 if head else h * .36)
            return mix(base, INK, .5 if line else 0)
        paint(sh, ink)
        parts.append(sh)
        pin = tube('pin', [V((x - sa * h * .42, .03, z + ca * h * .42)), V((x - sa * h * .42, .055, z + ca * h * .42))], [.012, .012], seg=6)
        col = PIN[i % 3]
        paint(pin, lambda co, n, col=col: col)
        parts.append(pin)
    # the lamp: a bracket off the right post, a small cage hanging under the cap's lip
    lx, ly = W / 2 + .2, .14
    br = tube('bracket', [V((W / 2 + .04, 0, 1.47)), V((W / 2 + .14, .08, 1.5)), V((lx, ly, 1.47))], [.013] * 3, seg=5, cap=False)
    paint(br, lambda co, n: [c * .6 for c in WOOD])
    cage = [tube('top', [V((lx, ly, 1.47)), V((lx, ly, 1.42))], [.012, .05], seg=8, cap=True),
            tube('base', [V((lx, ly, 1.28)), V((lx, ly, 1.25))], [.045, .03], seg=8, cap=True)]
    for k in range(4):
        a = k * math.pi / 2 + .4
        d = V((math.cos(a), math.sin(a), 0)) * .043
        cage.append(tube('bar', [V((lx, ly, 1.42)) + d, V((lx, ly, 1.35)) + d * 1.1, V((lx, ly, 1.28)) + d], [.006] * 3, seg=4, cap=False))
    for c in cage:
        paint(c, lambda co, n: hexc('#3a2e24'))
    parts += [br] + cage
    ob = join(parts, 'forum_board')
    glow = tube('core', [V((lx, ly, 1.405)), V((lx, ly, 1.35)), V((lx, ly, 1.295))], [.022, .034, .022], seg=10)
    paint(glow, lambda co, n: hexc('#ffc070'))
    return ob, join([glow], 'forum_board_glow')


ob, glow = board()
objs = [ob, glow]
for o in objs:
    if not o.data.materials:
        o.data.materials.append(bpy.data.materials.new(o.name))
bake_ao([ob])
lod = ob.copy(); lod.data = ob.data.copy(); lod.name = 'forum_board_lod1'
bpy.context.collection.objects.link(lod)
decimate(lod, max(120, int(sum(len(p.vertices) - 2 for p in ob.data.polygons) * .3)))
objs.append(lod)
bpy.ops.object.select_all(action='DESELECT')
for o in objs:
    o.select_set(True)
path = os.path.join(OUT, 'board.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)
print('EXPORTED', path, 'tris', sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs))
