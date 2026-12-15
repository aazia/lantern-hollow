"""Luna moth (Azia's pick; Hank Walden's obsession). Pale green wings with a purple leading
edge, ringed eyespots with clear windows, long trailing hindwing tails, a white fuzzy body
and feathery antennae. The adult has no working mouth and lives about a week. Design size:
wingspan about 11 cm in life; ours is a little bigger than life. Faces -Y.

Wings are textured planes painted in tools/paint/creature_tex.py (luna_fore/luna_hind),
using the same wing-space box, so UVs are a straight projection.

Run: blender -b -P tools/blender/creatures/lunamoth.py -- <out_dir> <texture_dir>
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'paint'))
from kit import hexc, mix, ramp, sst, paint, join, link
import creature_kit as ck
V = ck.V

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
NAME = 'lunamoth'
rnd = random.Random(11)
Z0 = .56  # wing root height

# same boxes as LUNA_FORE / LUNA_HIND in creature_tex.py (x0, y0, x1, y1)
FORE = dict(box=(0, -.24, .56, .12), spot=(.3, -.07, .036), z=Z0)
HIND = dict(box=(0, .0, .37, .82), spot=(.19, .16, .03), z=Z0 - .008)


def wing_z(x, y, spec):  # gentle camber: droops toward the tip, tails curl down a little
    return spec['z'] - .05 * (x / .5) ** 2 - .05 * max(0, y - .3) ** 2 + .01 * math.sin(min(1, x / .5) * math.pi)


def wing(name, spec, sx, tex):
    x0, y0, x1, y1 = spec['box']
    nx, ny = 14, max(6, int(14 * (y1 - y0) / (x1 - x0)))
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); cl = bm.verts.layers.float_color.new('col')
    grid = [[None] * (nx + 1) for _ in range(ny + 1)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            x, y = x0 + u * (x1 - x0), y0 + v * (y1 - y0)
            vt = bm.verts.new((sx * x, y, wing_z(x, y, spec))); vt[cl] = (1, 1, 1, 1)
            grid[j][i] = (vt, (u, v))  # the saved image is flipped, so UV v follows wing y
    for j in range(ny):
        for i in range(nx):
            q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            if sx < 0:
                q = q[::-1]
            f = bm.faces.new([a for a, _ in q])
            for lp, (_, uv) in zip(f.loops, q):
                lp[uvl].uv = uv
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name)
    me.materials.append(ck.textured_material(name + '_m', os.path.join(TEX, tex)))
    for p in me.polygons:
        p.use_smooth = True
    return ob


def vc_material(o):
    if not o.data.materials:
        m = bpy.data.materials.new(o.name + '_vc'); m.use_nodes = True
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
        m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.append(m)


wings, glow = {}, []
for sx, s in ((-1, 'L'), (1, 'R')):
    wings['fore' + s] = wing('fore' + s, FORE, sx, 'luna_fore.png')
    wings['hind' + s] = wing('hind' + s, HIND, sx, 'luna_hind.png')
    for spec in (FORE, HIND):  # the clear eyespot windows glow faintly at night
        x, y, r = spec['spot']
        for side in (1, -1):
            d = ck.tube('spot', [V(sx * x, y, wing_z(x, y, spec) + .0025 * side), V(sx * x, y, wing_z(x, y, spec) + .0026 * side)], [r * .5, r * .5], seg=16)
            paint(d, lambda c, n: hexc('#c8f0b0')); glow.append(d)

# ---------- body: thorax, abdomen, head, all fuzzy ----------
BALLS = [((0, -.03, .55), .07), ((0, .05, .54), .06), ((0, .14, .525), .055, (.9, 1.5, .85)), ((0, .25, .515), .035), ((0, -.11, .56), .045)]
body = ck.blob_mesh('body', BALLS, voxel=.014, smooth=6)
FUR = lambda co: mix(hexc('#fbf8f0'), hexc('#d8a8c0'), .55 * sst(-.07, -.095, co.y) * sst(-.125, -.105, co.y))  # white, with a mauve collar
paint(body, lambda co, n: FUR(co))
fmat = ck.textured_material('fur', os.path.join(TEX, 'fur.png'))
fur = []
for co, n in ck.surface_samples(body, 1000, lambda c, n: True, seed=4):  # dense, short, soft: a fuzzy coat
    d = (V(0, 1, -.2) - n * V(0, 1, -.2).dot(n)).normalized()
    fur.append((co - n * .006, (d * .6 + n).normalized(), d.cross(n), .034, rnd.uniform(.026, .036) * (1.3 if co.y < -.02 else 1), FUR(co), .1))
parts = [body, ck.cards('fuzz', fur, fmat, segs=2)]
amat = ck.textured_material('antenna', os.path.join(TEX, 'antenna_feather.png'))
ants = []
for sx in (-1, 1):
    base = V(.025 * sx, -.14, .59); d = V(.4 * sx, -1, .75).normalized()
    for nrm in (V(0, .55, .8), V(sx, 0, .2)):  # two crossed cards: visible from any side
        ants.append((base, d, nrm.normalized(), .085, .25, hexc('#e8c878'), -.12))
    eparts, hl = ck.eye('eye', (.033 * sx, -.14, .555), .016, (sx, -.7, .1), os.path.join(TEX, 'eye_moth.png'))
    parts += eparts; glow.append(hl)
    for y in (-.07, -.02, .03):  # pink legs tucked under
        lg = ck.tube('leg', ck.curve_pts((.025 * sx, y, .515), (.065 * sx, y - .03, .465), (.025 * sx, 0, .02), 5), [.007, .006, .005, .004, .003], seg=6)
        paint(lg, lambda c, n: ramp([(0, '#b06a88'), (1, '#f0b0c0')], .5 + .5 * n.z)); parts.append(lg)
parts.append(ck.cards('antennae', ants, amat, segs=4))
for o in parts:
    vc_material(o)
for o in glow:
    vc_material(o)
model = join(parts, NAME)
glow_ob = join(glow, NAME + '_glow')

# ---------- rig ----------
bones = [('body', (0, .1, .54), (0, -.08, .55), None), ('abdomen', (0, .06, .54), (0, .28, .51), 'body'), ('head', (0, -.08, .55), (0, -.15, .57), 'body')]
for sx, s in ((-1, 'L'), (1, 'R')):
    # wing bones point forward along the root, so rolling them (Y rotation) is the flap hinge
    bones += [(f'fore{s}', (.03 * sx, .02, Z0), (.03 * sx, -.1, Z0), 'body'), (f'hind{s}', (.03 * sx, .12, Z0 - .008), (.03 * sx, .02, Z0 - .008), 'body'),
              (f'tail{s}', (.27 * sx, .32, Z0 - .02), (.27 * sx, .8, Z0 - .05), f'hind{s}'), (f'ant{s}', (.025 * sx, -.14, .59), (.13 * sx, -.38, .77), 'head')]


def body_bone(co):
    if abs(co.x) > .1 or co.y < -.13 and co.z > .58:  # antenna cards
        return 'antL' if co.x < 0 else 'antR'
    if co.y < -.09:
        return 'head'
    if co.y > .07:
        return 'abdomen'
    return 'body'


def wing_bone(s, kind):
    def fn(co):
        if kind == 'fore':
            return 'fore' + s
        t = sst(.3, .5, co.y)  # the tail bends smoothly out of the hindwing
        return {'hind' + s: 1 - t, 'tail' + s: t}
    return fn


def glow_bone(co):
    s = 'L' if co.x < 0 else 'R'
    if abs(co.x) < .1:
        return 'head'
    return ('fore' if co.y < .04 else 'hind') + s


def ease(x):
    x = x % 1
    return x * x * (3 - 2 * x)


def wave(t, ph=0):
    x = (t + ph) % 1
    return 1 - 2 * ease(x * 2) if x < .5 else -1 + 2 * ease(x * 2 - 1)


def set_wings(pb, fore, hind, tail):
    for s, sg in (('L', -1), ('R', 1)):
        pb['fore' + s].rotation_euler = (0, sg * fore, 0)
        pb['hind' + s].rotation_euler = (0, sg * hind, 0)
        pb['tail' + s].rotation_euler = (tail, 0, 0)


def rest(pb, t):
    # resting with wings open; they slowly lift and settle, like breathing
    b = wave(t)
    set_wings(pb, .06 + .1 * b, .04 + .08 * wave(t, -.06), .12 * wave(t, -.15))
    pb['abdomen'].rotation_euler = (.04 * wave(t, -.1), 0, 0)
    # antennae: still, then a quick twitch, still again (smelling the air)
    tw = 0
    for t0 in (.3, .36, .72):
        u = (t - t0) / .06
        if 0 < u < 1:
            tw += math.sin(math.pi * u)
    for s, sg in (('L', 1), ('R', -1)):
        pb['ant' + s].rotation_euler = (.25 * tw, 0, sg * .1 * tw)


def fly(pb, t):
    a = 2 * math.pi * t * 2  # two wingbeats per loop: slow, floaty moth flight
    stroke = math.sin(a) + .25 * math.sin(2 * a)  # quick downstroke, slower lift
    set_wings(pb, .25 + .8 * stroke, .2 + .7 * math.sin(a - .5), .35 * math.sin(a - 1.4))  # hindwings lag, tails trail
    pb['body'].location = (0, 0, .03 * math.sin(a + 1.4))  # rises on each downstroke
    pb['body'].rotation_euler = (.12 * math.sin(a + 2), 0, .05 * math.sin(a / 2))
    pb['abdomen'].rotation_euler = (.12 * math.sin(a - 1), 0, 0)
    for s in 'LR':
        pb['ant' + s].rotation_euler = (-.15 + .08 * math.sin(a - .8), 0, 0)


rigid = {model: body_bone, glow_ob: glow_bone}
for k, ob in wings.items():
    rigid[ob] = wing_bone(k[-1], k[:4])
arm = ck.rig(NAME, bones, [], {'rest': rest, 'fly': fly}, rigid=rigid)
ck.export(os.path.join(OUT, NAME + '.glb'), [arm, model, glow_ob] + list(wings.values()))
