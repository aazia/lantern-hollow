"""Gillfinch (the bird): a round little seed eater with a glowing crest and tail plume. It
nests in the gills of the giant caps. Design size: about 0.3 m long. Faces -Y.

Feathers are real cards: contour feathers over the body, layered flight feathers on the
folded wings, a fanned tail plume and a crest, all painted from feather.png / flight.png.

Run: blender -b -P tools/blender/creatures/gillfinch.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys, random
from mathutils import Vector, noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import hexc, mix, ramp, sst, paint, join
import creature_kit as ck
V = ck.V

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
NAME = 'gillfinch'
rnd = random.Random(8)

# ---------- body ----------
BALLS = [((0, .02, .44), .2, (1, 1.2, .95)), ((0, -.12, .5), .16), ((0, .2, .41), .12, (1, 1.3, .8)), ((0, .32, .39), .05),
         ((0, -.18, .6), .11), ((0, -.2, .7), .135)]
body = ck.blob_mesh('body', BALLS, voxel=.006)          # dense, for baking
lo_body = ck.blob_mesh('lo', BALLS, voxel=.025, smooth=10)  # light game mesh with clean UV islands

BACK = [(0, '#2a2a72'), (.5, '#4e56b8'), (1, '#9aa6f0')]


def region_col(co, n):
    c = ramp(BACK, .5 + .5 * n.z)
    breast = sst(-.02, -.16, co.y) * sst(.25, -.2, n.z) * sst(.62, .5, co.z)
    c = mix(c, ramp([(0, '#e8a080'), (1, '#ffe2c8')], .5 + .5 * n.z), breast)
    c = mix(c, hexc('#f4ece8'), sst(.0, -.6, n.z) * .7)  # pale belly
    c = mix(c, hexc('#1e1a5a'), sst(.72, .8, co.z) * .6)  # dark cap on the head
    return c


paint(body, region_col)
ck.bake_vertex_ao([body], distance=.15)
lo = lo_body; lo.name = NAME + '_skin'
ck.bake_maps(body, lo, NAME, TEX, 512)

# ---------- feathers ----------
fmat = ck.textured_material('feather', os.path.join(TEX, 'feather.png'))
flmat = ck.textured_material('flight', os.path.join(TEX, 'flight.png'))


def flow(co, n):
    f = V(0, 1, -.3) if co.z < .62 else V(0, .55, .9)  # body feathers lie back and down; head feathers back and up
    d = f - n * f.dot(n)
    return d.normalized() if d.length > 1e-4 else V(0, 1, 0)


contour = []
# layered feathers on the back, shoulders and flanks (the face and breast stay smooth and soft)
for co, n in ck.surface_samples(lo, 900, lambda c, n: (n.z > .1 or abs(n.x) > .55) and c.y > -.2 and c.z < .66, seed=2):
    L = rnd.uniform(.08, .11) * (1.15 if abs(n.x) > .55 else 1)
    c = [x * rnd.uniform(.9, 1.1) for x in region_col(co, n)]
    contour.append((co + n * .004, flow(co, n), n, L * .6, L, c, -.05))
parts = [lo, ck.cards('contour', contour, fmat, segs=2)]

# folded wings: coverts in rows, then long primaries sweeping back over the rump
wing = []
for sx in (-1, 1):
    out = V(sx, 0, .25).normalized()
    for row, (y0, z0, L, w, cnt) in enumerate(((-.04, .52, .1, .06, 6), (.0, .47, .15, .065, 7), (.04, .42, .3, .07, 8))):
        for k in range(cnt):
            t = k / (cnt - 1)
            base = V(sx * (.19 - .03 * t), y0 + .12 * t, z0 - .06 * t)
            d = V(sx * -.12, 1, -.18 - .08 * t).normalized()
            col = ramp([(0, '#1e2060'), (.6, '#4e56b8'), (1, '#b8c0ff')], .25 + .35 * row + .2 * t)
            wing.append((base, d, out, w, L * (1 + .15 * t), col, .06))
parts.append(ck.cards('wing', wing, flmat, segs=3))

# tail plume and crest: long feathers with glowing tips
tail, glow = [], []
for k in range(7):
    a = (k - 3) * .14
    d = V(math.sin(a), 1, .32).normalized()
    L = .48 - .05 * abs(k - 3)
    base = V(0, .27, .39)
    tail.append((base, d, V(0, -.3, 1).normalized(), .07, L, ramp([(0, '#2a2a72'), (1, '#b8a8ff')], .6), -.08))
    tip = base + d * L - V(0, -.3, 1).normalized() * (-.08) * L
    g = ck.tube('tt', [tip, tip + d * .01], [.018, .014], seg=8); paint(g, lambda c, nn, k=k: hexc('#ffd08a' if k % 2 else '#9af0ff')); glow.append(g)
for k in range(3):
    a = (k - 1) * .25
    d = V(math.sin(a), .35, 1).normalized()
    base = V(0, -.24 + .04 * k, .8)
    tail.append((base, d, V(0, -1, .2).normalized(), .05, .17 - .02 * abs(k - 1), ramp([(0, '#2a2a72'), (1, '#9aa6f0')], .7), .15))
    tip = base + d * (.17 - .02 * abs(k - 1))
    g = ck.tube('ct', [tip, tip + d * .01], [.014, .01], seg=8); paint(g, lambda c, nn: hexc('#ffd08a')); glow.append(g)
parts.append(ck.cards('plume', tail, flmat, segs=4))

# beak, legs, eyes
for k, (L, z, r) in enumerate(((.12, .66, .04), (.09, .635, .028))):
    b = ck.tube('beak', ck.curve_pts((0, -.31, z), (0, -.31 - L, z - .02 - .015 * k), (0, 0, -.006 * (1 - k)), 5), [r, r * .8, r * .55, r * .3, r * .08], seg=10)
    paint(b, lambda c, n: ramp([(0, '#9a4a2a'), (1, '#ffb878')], .5 + .5 * n.z)); parts.append(b)
for sx in (-1, 1):
    leg = ck.tube('leg', [(.06 * sx, 0, .3), (.065 * sx, -.01, .2), (.065 * sx, -.02, .12)], [.03, .02, .017], seg=8, cap=False)
    paint(leg, lambda c, n: hexc('#c8784a')); parts.append(leg)
    for a in (-.6, 0, .6):
        toe = ck.tube('toe', [(.065 * sx, -.02, .12), (.065 * sx + math.sin(a) * .07, -.02 - math.cos(a) * .07, .1)], [.014, .008], seg=6)
        paint(toe, lambda c, n: hexc('#b8683a')); parts.append(toe)
    toe = ck.tube('toe', [(.065 * sx, -.02, .12), (.065 * sx, .04, .1)], [.012, .008], seg=6); paint(toe, lambda c, n: hexc('#b8683a')); parts.append(toe)
    eparts, hl = ck.eye('eye', (.07 * sx, -.29, .725), .032, (.65 * sx, -1, .1), os.path.join(TEX, 'eye_gillfinch.png'))
    parts += eparts; glow.append(hl)
for o in parts:
    if not o.data.materials:
        m = bpy.data.materials.new(o.name + '_vc'); m.use_nodes = True
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
        m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.append(m)
ca = lo.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
for i in range(len(lo.data.vertices)):
    ca.data[i].color = (1, 1, 1, 1)
model = join(parts, NAME)
glow_ob = join(glow, NAME + '_glow')

# ---------- rig: every part rides one bone (feathers stay neat) ----------
bones = [('body', (0, .2, .42), (0, -.12, .48), None), ('neck', (0, -.12, .48), (0, -.18, .62), 'body'),
         ('head', (0, -.18, .62), (0, -.24, .82), 'neck'), ('tail', (0, .22, .4), (0, .6, .52), 'body')]
for sx, s in ((-1, 'L'), (1, 'R')):
    bones += [(f'wing{s}', (.18 * sx, -.04, .5), (.17 * sx, .34, .38), 'body'), (f'leg{s}', (.06 * sx, 0, .3), (.065 * sx, -.02, .12), 'body')]


def bone_of(co):
    if co.z < .27:
        return 'legL' if co.x < 0 else 'legR'
    if co.y > .26 and co.z < .7:
        return 'tail'
    if abs(co.x) > .13 and -.08 < co.y < .5 and .3 < co.z < .58:
        return 'wingL' if co.x < 0 else 'wingR'
    if co.z > .6 or co.y < -.3:
        return 'head'
    if co.z > .55:
        return 'neck'
    return 'body'


def ease(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def snap(t, t0, d=.04):  # birds move in quick snaps between still holds
    return ease((t - t0) / d)


def idle(pb, t):
    # beats: look left, look right, peck the ground, look up, settle. Fast moves, long holds.
    turn = .7 * (snap(t, .05) - 2 * snap(t, .25) + snap(t, .45))
    tilt = .35 * (snap(t, .1) - snap(t, .3))  # head cock, curious
    peck = snap(t, .55, .05) - snap(t, .62, .05) + snap(t, .66, .04) - snap(t, .72, .05)
    up = snap(t, .8) - snap(t, .95)
    pb['body'].rotation_euler = (.55 * peck, 0, 0)
    pb['neck'].rotation_euler = (.5 * peck - .25 * up, 0, 0)
    pb['head'].rotation_euler = (.3 * peck - .35 * up, tilt, turn)
    br = math.sin(2 * math.pi * t * 3)
    pb['body'].scale = (1 + .03 * br, 1 + .02 * br, 1 + .03 * br)
    # tail flicks up with overshoot right after each move, then settles
    fl = 0
    for t0 in (.05, .25, .55, .8):
        u = (t - t0) / .12
        if 0 < u < 1:
            fl += math.sin(math.pi * u) * (1 - u) * 2.2
    pb['tail'].rotation_euler = (-.5 * fl, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):
        pb['wing' + s].rotation_euler = (0, sg * .25 * fl, 0)  # wings twitch with the tail


def hop(pb, t):
    # anticipation (crouch), launch (stretch), hang, land (squash), recover
    c = ease(t / .25) - ease((t - .25) / .08)
    air = math.sin(math.pi * min(1, max(0, (t - .3) / .4)))
    land = ease((t - .68) / .06) - ease((t - .76) / .2)
    pb['body'].location = (0, .06 * c + .05 * land, -.25 * air)
    pb['body'].scale = (1 + .12 * c + .15 * land, 1, 1 - .15 * c + .2 * air - .2 * land)
    pb['body'].rotation_euler = (-.3 * air + .2 * c, 0, 0)
    pb['tail'].rotation_euler = (.6 * air - .3 * land, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):
        pb['leg' + s].rotation_euler = (1.0 * air, 0, 0)
        pb['wing' + s].rotation_euler = (0, sg * 1.3 * air, 0)


def flap(pb, t):
    a = 2 * math.pi * t * 3
    for s, sg in (('L', 1), ('R', -1)):
        # fast powerful downstroke, slower recovery, wingtips lag (overlap)
        d = math.sin(a) + .3 * math.sin(2 * a)
        pb['wing' + s].rotation_euler = (.3 * math.cos(a), sg * (1.1 + 1.1 * d), 0)
    pb['body'].location = (0, 0, .03 * math.sin(a + 1.2))  # body lifts on each downstroke
    pb['body'].rotation_euler = (-.25, 0, 0)
    pb['tail'].rotation_euler = (.2 * math.sin(a + 2), 0, 0)
    pb['head'].rotation_euler = (.15 - .05 * math.sin(a + 1.5), 0, 0)  # head stays steady
    for s in 'LR':
        pb['leg' + s].rotation_euler = (1.2, 0, 0)


arm = ck.rig(NAME, bones, [], {'idle': idle, 'hop': hop, 'flap': flap}, rigid={model: bone_of, glow_ob: bone_of})
ck.export(os.path.join(OUT, NAME + '.glb'), [arm, model, glow_ob])
