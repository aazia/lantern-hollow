"""Body plan: BIRD (round little perching birds: gillfinch, and new species built on it).
Builds assets/src/models/creatures/kit-bird.glb. Built by lh.plan (see tools/blender/lh/plan.py).

- body: round metaball body bound to the skeleton; morphs plump, long, head, neck
- coat: feathers (contour feathers on the back and flanks; the breast stays smooth)
- parts: wings.folded (on wing bones), plume.fan (tail, glowing tips), crest.plume (glowing
  tips), beak.seed, beak.long, legs.bird, + common (eyes, caps, feelers)
- clips: idle (quick snaps and long holds), hop, flap

Run: blender -b -P tools/blender/plans/bird.py -- <out_dir> <texture_dir>
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import lh as L
from lh import V, sst, paint, join, ramp, ease, wave

# set by lh.plan.build as each step finishes (see tools/blender/lh/plan.py)
OUT = TEX = rnd = SK = MORPHS = lo = arm = S = None
PLAN = 'bird'
SEED = 8
EYE_TEX = 'eye_gillfinch.png'
EXTRA = dict(neutralLength=.75, legs=2, flies=True)

nodes = [('tail', (0, .33, .39), .05, .05), ('rump', (0, .2, .41), .12, .1), ('mid', (0, .02, .44), .2, .19), ('chest', (0, -.12, .5), .16, .16),
         ('neck', (0, -.18, .6), .11, .11), ('head', (0, -.2, .7), .135, .135), ('crown', (0, -.24, .82), .06, .06)]
edges = [('tail', 'rump'), ('rump', 'mid'), ('mid', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'crown')]


def skeleton():
    return L.Skeleton(nodes, edges)


FRONT = ['neck', 'head', 'crown']


def m_plump(t):
    L.scale_rad(t, ['mid', 'chest', 'rump'], 1.35)


def m_long(t):
    b = {n: t[n].copy() for n in SK.names}
    for n in ('tail', 'rump', 'mid', 'chest'):
        t.pos[t.idx[n]] = V(t[n].x, (t[n].y - .02) * 1.45 + .02, t[n].z)
    L.shift(t, FRONT, t['chest'] - b['chest'])


def m_head(t):
    L.scale_rad(t, ['head', 'crown'], 1.4); L.shift(t, ['head'], (0, -.02, .03)); L.shift(t, ['crown'], (0, -.03, .07))


def m_neck(t):
    L.shift(t, ['head', 'crown'], (0, -.04, .14)); L.shift(t, ['neck'], (0, -.02, .07)); L.scale_rad(t, ['neck'], .85)


MORPH_FNS = [('plump', m_plump), ('long', m_long), ('head', m_head), ('neck', m_neck)]

BALLS = [((0, .02, .44), .2, (1, 1.2, .95)), ((0, -.12, .5), .16), ((0, .2, .41), .12, (1, 1.3, .8)), ((0, .32, .39), .05),
         ((0, -.18, .6), .11), ((0, -.2, .7), .135)]


def belly(co, n):  # the breast and belly (the coat leaves them smooth), not the head
    return max(sst(-.02, -.16, co.y) * sst(.25, -.2, n.z) * sst(.62, .5, co.z), .8 * sst(.0, -.6, n.z))


def body():
    return L.detail_body(SK, 'mid', None, belly, 'kit_' + PLAN, TEX, balls=BALLS, voxel=.025, ao_dist=.12, size=512)


# ---------- rig ----------
BONES = [('body', 'rump', 'chest', None), ('neck', 'chest', 'neck', 'body'), ('head', 'neck', 'crown', 'neck'), ('tail', 'rump', 'tail', 'body')]


def extra_bones():
    bones = []
    for sx, s in ((-1, 'L'), (1, 'R')):
        bones += [('wing' + s, V(.18 * sx, -.04, .5), V(.17 * sx, .34, .38), 'body'), ('leg' + s, V(.06 * sx, 0, .3), V(.065 * sx, -.02, .12), 'body')]
    return bones


def snap(t, t0, d=.04):  # birds move in quick snaps between still holds
    x = min(1, max(0, (t - t0) / d))
    return x * x * (3 - 2 * x)


def cl(x):
    return snap(x, 0, 1)


def idle(pb, t):
    turn = .7 * (snap(t, .05) - 2 * snap(t, .25) + snap(t, .45))
    tilt = .35 * (snap(t, .1) - snap(t, .3))
    peck = snap(t, .55, .05) - snap(t, .62, .05) + snap(t, .66, .04) - snap(t, .72, .05)
    up = snap(t, .8) - snap(t, .95)
    pb['body'].rotation_euler = (.55 * peck, 0, 0)
    pb['neck'].rotation_euler = (.5 * peck - .25 * up, 0, 0)
    pb['head'].rotation_euler = (.3 * peck - .35 * up, tilt, turn)
    br = math.sin(2 * math.pi * t * 3)
    pb['body'].scale = (1 + .03 * br, 1 + .02 * br, 1 + .03 * br)
    fl = 0
    for t0 in (.05, .25, .55, .8):
        u = (t - t0) / .12
        if 0 < u < 1:
            fl += math.sin(math.pi * u) * (1 - u) * 2.2
    pb['tail'].rotation_euler = (-.5 * fl, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):
        pb['wing' + s].rotation_euler = (0, sg * .25 * fl, 0)


def hop(pb, t):
    c = cl(t / .25) - cl((t - .25) / .08)
    air = math.sin(math.pi * min(1, max(0, (t - .3) / .4)))
    land = cl((t - .68) / .06) - cl((t - .76) / .2)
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
        d = math.sin(a) + .3 * math.sin(2 * a)  # fast downstroke, slower recovery
        pb['wing' + s].rotation_euler = (.3 * math.cos(a), sg * (1.1 + 1.1 * d), 0)
    pb['body'].location = (0, 0, .03 * math.sin(a + 1.2))
    pb['body'].rotation_euler = (-.25, 0, 0)
    pb['tail'].rotation_euler = (.2 * math.sin(a + 2), 0, 0)
    pb['head'].rotation_euler = (.15 - .05 * math.sin(a + 1.5), 0, 0)
    for s in 'LR':
        pb['leg' + s].rotation_euler = (1.2, 0, 0)


# ---------- the server's modes (src/sim/creatures.ts Mode; content/plans/bird.json modeClips) ----------
# Axes: +x pitches the body and head down; +x on the neck and head nods them forward.

def peck(pb, t):
    """Feeding: quick pecks at the ground between short still looks (birds move in snaps)."""
    pk = 0
    for t0 in (.1, .22, .34, .62, .74):
        pk += snap(t, t0, .04) - snap(t, t0 + .06, .05)
    up = snap(t, .45) - snap(t, .58)
    pb['body'].rotation_euler = (.45 * pk + .1, 0, 0)
    pb['neck'].rotation_euler = (.55 * pk - .2 * up, 0, 0)
    pb['head'].rotation_euler = (.35 * pk - .25 * up, 0, .5 * up)
    pb['tail'].rotation_euler = (-.3 * pk, 0, 0)


def sleep(pb, t):
    """Asleep: fluffed round, head drawn in, legs folded, a slow breath."""
    br = wave(t)
    pb['body'].location = (0, 0, .06)
    pb['body'].scale = (1.12 + .03 * br, 1.05, 1.08 + .03 * br)
    pb['neck'].rotation_euler = (-.4, 0, .5)
    pb['head'].rotation_euler = (.6, 0, .6)
    pb['tail'].rotation_euler = (.15, 0, 0)
    for s in 'LR':
        pb['leg' + s].rotation_euler = (1.1, 0, 0)


def alert(pb, t):
    """Frozen, watching: stretched tall and thin, neck up, tail flicking once. The client turns the head."""
    pb['body'].rotation_euler = (-.2, 0, 0)
    pb['body'].scale = (.94, 1, 1.06)
    pb['neck'].rotation_euler = (-.3, 0, 0)
    pb['head'].rotation_euler = (-.1, 0, 0)
    fl = math.sin(math.pi * min(1, max(0, (t - .6) / .1)))
    pb['tail'].rotation_euler = (-.4 * fl, 0, 0)


def curl(pb, t):
    """Gone (hunted): it settles, fluffs up and tucks its head under, and stays; the client fades it out."""
    k = ease(min(1, t / .6))
    pb['body'].location = (0, 0, .06 * k)
    pb['body'].scale = (1 + .1 * k, 1 + .05 * k, 1 + .05 * k)
    pb['neck'].rotation_euler = (-.4 * k, 0, .6 * k)
    pb['head'].rotation_euler = (.7 * k, 0, .8 * k)
    for s in 'LR':
        pb['leg' + s].rotation_euler = (1.1 * k, 0, 0)


CLIPS = {'idle': idle, 'hop': hop, 'flap': flap, 'peck': peck, 'sleep': sleep, 'alert': alert, 'curl': curl}

# ---------- coat: contour feathers on the back, shoulders and flanks ----------
def layers():
    fmat = L.slot_material('coat', os.path.join(TEX, 'feather.png'), alpha=True); fmat.name = 'coat:feathers'
    items = []
    for co, n in L.surface_samples(lo, 900, lambda c, n: (n.z > .1 or abs(n.x) > .55) and c.y > -.2 and c.z < .66, seed=2):
        f = V(0, 1, -.3) if co.z < .62 else V(0, .55, .9)
        d = f - n * f.dot(n); d = d.normalized() if d.length > 1e-4 else V(0, 1, 0)
        ln = rnd.uniform(.08, .11) * (1.15 if abs(n.x) > .55 else 1)
        g = rnd.uniform(.85, 1.1)
        items.append((co + n * .004, d, n, ln * .6, ln, (g, g, g), -.05, rnd.random(), n.z))
    return [L.card_layer('coat:feathers', items, fmat, segs=2)]


# ---------- sockets ----------
def sockets(S):
    for sx, s in ((-1, 'L'), (1, 'R')):
        S.add('wing' + s, V(.18 * sx, -.04, .5), (0, 0, 1), 'wing' + s)  # pieces are built in body axes: plain frame
        S.add('foot' + s, V(.06 * sx, 0, .3), (0, 0, 1), 'leg' + s)
        S.surface('eyeA' + s, SK['head'], (.65 * sx, -1, .1), bone='head', fwd=(sx * .5, -1, 0))
    S.add('tail_tip', V(0, .27, .39), (0, 0, 1), 'tail')
    S.add('head_top', L.surface_point(lo, SK['crown'] + V(0, .02, -.04), V(0, -.1, 1))[0], (0, 0, 1), 'head')
    S.add('nose', V(0, -.31, .66), (0, 0, 1), 'head')
    S.surface('back', SK['mid'], (0, 0, 1))


# ---------- parts (socket space, right side) ----------
def parts(P):
    flm = os.path.join(TEX, 'flight.png')
    # folded wing: rows of coverts, then long primaries sweeping back (value painted, tinted by back)
    wing = []
    out = V(1, 0, .25).normalized(); o = V(.18, -.04, .5)
    for row, (y0, z0, ln, w, cnt) in enumerate(((-.04, .52, .1, .06, 6), (.0, .47, .15, .065, 7), (.04, .42, .3, .07, 8))):
        for k in range(cnt):
            t = k / (cnt - 1)
            base = V(.19 - .03 * t, y0 + .12 * t, z0 - .06 * t) - o
            d = V(-.12, 1, -.18 - .08 * t).normalized()
            v = ramp([(0, '#404040'), (.6, '#9a9a9a'), (1, '#ffffff')], .25 + .35 * row + .2 * t)
            wing.append((base, d, out, w, ln * (1 + .15 * t), v, .06))
    P.append(join([L.cards('wing', wing, L.slot_material('back', flm, alpha=True), segs=3)], 'part:wings.folded'))
    # tail plume: a fan of long feathers with glowing tips (alternating glow colours)
    fan, g1, g2 = [], [], []
    for k in range(7):
        a = (k - 3) * .14
        d = V(math.sin(a), 1, .32).normalized(); Lf = .48 - .05 * abs(k - 3); nrm = V(0, -.3, 1).normalized()
        fan.append((V(0, 0, 0), d, nrm, .07, Lf, (.8, .8, .8), -.08))
        tip = d * Lf + nrm * .08 * Lf
        gt = L.tube('tt', [tip, tip + d * .01], [.018, .014], seg=8); paint(gt, lambda c, nn: (1, 1, 1)); (g2 if k % 2 else g1).append(gt)
    for g in g1:
        g.data.materials.append(L.slot_material('glow'))
    for g in g2:
        g.data.materials.append(L.slot_material('glow2'))
    P += [join([L.cards('plume', fan, L.slot_material('accent', flm, alpha=True), segs=4)], 'part:plume.fan'), join(g1 + g2, 'part:plume.fan:glow')]
    # crest
    cr, cg = [], []
    for k in range(3):
        a = (k - 1) * .25
        d = V(math.sin(a), .35, 1).normalized(); Lc = .17 - .02 * abs(k - 1)
        cr.append((V(0, .04 * k - .04, 0), d, V(0, -1, .2).normalized(), .05, Lc, (.85, .85, .85), .15))
        tip = V(0, .04 * k - .04, 0) + d * Lc
        gt = L.tube('ct', [tip, tip + d * .01], [.014, .01], seg=8); paint(gt, lambda c, nn: (1, 1, 1)); gt.data.materials.append(L.slot_material('glow')); cg.append(gt)
    P += [join([L.cards('crest', cr, L.slot_material('accent', flm, alpha=True), segs=4)], 'part:crest.plume'), join(cg, 'part:crest.plume:glow')]
    # beaks: a short seed-cracker and a long probing beak
    for name, L0, L1 in (('beak.seed', .12, .09), ('beak.long', .26, .22)):
        pcs = []
        for k, (ln, z, r) in enumerate(((L0, 0, .04), (L1, -.025, .028))):
            b = L.tube('beak', L.curve_pts((0, 0, z), (0, -ln, z - .02 - .015 * k), (0, 0, -.006 * (1 - k)), 5), [r, r * .8, r * .55, r * .3, r * .08], seg=10)
            paint(b, lambda c, n: ramp([(0, '#707070'), (1, '#ffffff')], .5 + .5 * n.z)); b.data.materials.append(L.slot_material('accent')); pcs.append(b)
        P.append(join(pcs, 'part:' + name))
    # legs with toes (built at the hip, right side)
    pcs = []
    hip = V(.06, 0, .3)
    leg = L.tube('leg', [V(.06, 0, .3) - hip, V(.065, -.01, .2) - hip, V(.065, -.02, .12) - hip], [.03, .02, .017], seg=8, cap=False); pcs.append(leg)
    for a in (-.6, 0, .6):
        pcs.append(L.tube('toe', [V(.065, -.02, .12) - hip, V(.065 + math.sin(a) * .07, -.02 - math.cos(a) * .07, .1) - hip], [.014, .008], seg=6))
    pcs.append(L.tube('toe', [V(.065, -.02, .12) - hip, V(.065, .04, .1) - hip], [.012, .008], seg=6))
    for p_ in pcs:
        paint(p_, lambda c, n: (.75 + .25 * max(0, n.z),) * 3); p_.data.materials.append(L.slot_material('accent'))
    P.append(join(pcs, 'part:legs.bird'))
    return P


if __name__ == '__main__':
    L.plan.build(globals())
