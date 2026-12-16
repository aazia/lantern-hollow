"""Body plan: SWIMMER (river and reef swimmers: whistlewhorl, petalfish, burrowling, veilwing,
and new species built on them). Builds assets/src/models/creatures/kit-swimmer.glb.
Built by lh.plan (see tools/blender/lh/plan.py).

- body: a smooth spindle along a spine chain (metaballs from the skeleton)
- morphs: long, flat (tall and thin like a petal; negative = wide and flat like a veil),
  round, head (broad head), tail
- parts: fin.tail, fin.fluke, fin.dorsal, fin.anal, fin.paddle (pectoral, on fin bones),
  veil.lobes (a broad four-lobed veil on the fin bones, with a lattice of light),
  gills.crown (feathery gills with glowing tips), whiskers, spots.glow (glowing freckles),
  filaments (trailing, glowing tips), + common (eyes, caps)
- clips: swim, idle

Run: blender -b -P tools/blender/plans/swimmer.py -- <out_dir> <texture_dir>
"""
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import lh as L
from lh import V, sst, paint, join, wave

# set by lh.plan.build as each step finishes (see tools/blender/lh/plan.py)
OUT = TEX = rnd = SK = MORPHS = lo = arm = S = None
PLAN = 'swimmer'
SEED = 17
EXTRA = dict(neutralLength=.9, legs=0, swims=True)
Z = .5

# ---------- neutral skeleton: a spine along y, facing -Y ----------
SPINE = ['nose', 'head', 'chest', 'mid', 'rear', 'tailA', 'tailB']
nodes = [('nose', (0, -.48, Z), .05, .045), ('head', (0, -.36, Z), .13, .12), ('chest', (0, -.18, Z), .16, .15), ('mid', (0, 0, Z), .15, .14),
         ('rear', (0, .18, Z), .1, .095), ('tailA', (0, .32, Z), .055, .05), ('tailB', (0, .42, Z), .03, .03)]
edges = list(zip(SPINE, SPINE[1:]))


def skeleton():
    return L.Skeleton(nodes, edges)


def m_long(t):
    for n in SPINE:
        t.pos[t.idx[n]] = V(0, t[n].y * 1.45, Z)


def m_flat(t):  # tall and thin (petal); negative weights give wide and flat (veil)
    for n in SPINE:
        i = t.idx[n]; t.rad[i] = (t.rad[i][0] * .4, t.rad[i][1] * 1.6)


def m_round(t):
    L.scale_rad(t, ['head', 'chest', 'mid', 'rear'], 1.45)
    for n in SPINE:
        t.pos[t.idx[n]] = V(0, t[n].y * .8, Z)


def m_head(t):
    i = t.idx['head']; t.rad[i] = (t.rad[i][0] * 1.6, t.rad[i][1] * 1.15)
    i = t.idx['nose']; t.rad[i] = (t.rad[i][0] * 2.2, t.rad[i][1] * 1.3)
    L.shift(t, ['nose'], (0, -.04, 0))


def m_tail(t):
    L.shift(t, ['tailA'], (0, .1, 0)); L.shift(t, ['tailB'], (0, .22, 0)); L.scale_rad(t, ['tailA', 'rear'], 1.3)


MORPH_FNS = [('long', m_long), ('flat', m_flat), ('round', m_round), ('head', m_head), ('tail', m_tail)]


def belly(co, n):  # pale underside (countershading)
    return sst(.1, -.55, n.z)


def body():
    return L.detail_body(SK, 'mid', None, belly, 'kit_' + PLAN, TEX, balls=L.balls_from_skeleton(SK, SPINE, 3), voxel=.02, ao_dist=.1, size=512)


# ---------- rig ----------
BONES = [('body', 'mid', 'chest', None), ('head', 'chest', 'nose', 'body'), ('tail1', 'mid', 'rear', 'body'), ('tail2', 'rear', 'tailA', 'tail1'), ('tail3', 'tailA', 'tailB', 'tail2')]


def extra_bones():
    bones = []
    for sx, s in ((-1, 'L'), (1, 'R')):
        bones += [('fin' + s, V(.1 * sx, -.2, Z - .03), V(.3 * sx, -.2, Z - .03), 'body'), ('finB' + s, V(.08 * sx, .1, Z - .03), V(.25 * sx, .1, Z - .03), 'tail1')]
    return bones


def tailwave(pb, t, amp, cycles=1):
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (0, 0, amp * (.5 + .6 * i) * math.sin(2 * math.pi * (t * cycles - .12 * i)))


def fins(pb, a):
    for s, sg in (('L', 1), ('R', -1)):
        pb['fin' + s].rotation_euler = (a, 0, 0)
        pb['finB' + s].rotation_euler = (a * .8, 0, 0)


def swim(pb, t):
    tailwave(pb, t, .32, 2)
    pb['head'].rotation_euler = (0, 0, -.06 * math.sin(2 * math.pi * (t * 2 + .1)))  # the head counters the tail
    pb['body'].location = (.01 * math.sin(2 * math.pi * t * 2), 0, 0)
    fins(pb, .35 * math.sin(2 * math.pi * (t * 2 - .2)))


def idle(pb, t):
    tailwave(pb, t, .1, 1)
    pb['body'].location = (0, 0, .015 * wave(t))  # hovering, bobbing slowly
    pb['body'].scale = (1 + .015 * wave(t, .2), 1, 1 + .015 * wave(t, .2))
    fins(pb, .25 * math.sin(2 * math.pi * t * 2))


# ---------- the server's modes (src/sim/creatures.ts Mode; content/plans/swimmer.json modeClips) ----------
# Axes: +x pitches the body and head down (the other way round on this body: +x pitches it up).

def dart(pb, t):
    """Flee: a fast, wide tail beat, fins tucked."""
    tailwave(pb, t, .45, 4)
    pb['head'].rotation_euler = (0, 0, -.08 * math.sin(2 * math.pi * (t * 4 + .1)))
    fins(pb, -.5)


def graze(pb, t):
    """Feeding: nose down, nibbling at weed, fins sculling to hold still."""
    tailwave(pb, t, .08, 1)
    nib = max(0, math.sin(2 * math.pi * t * 5))
    pb['body'].rotation_euler = (-.35, 0, 0)
    pb['head'].rotation_euler = (-.1 - .06 * nib, 0, 0)
    fins(pb, .3 * math.sin(2 * math.pi * t * 3))


def sleep(pb, t):
    """Resting: hanging almost still, the tail barely moving, fins slow."""
    tailwave(pb, t, .04, 1)
    pb['body'].location = (0, 0, .01 * wave(t))
    fins(pb, .12 * math.sin(2 * math.pi * t))


def alert(pb, t):
    """Holding still, watching: fins fanning fast and small, the tail braced. The client turns the head."""
    tailwave(pb, t, .03, 2)
    fins(pb, .15 * math.sin(2 * math.pi * t * 6))
    pb['body'].scale = (1, 1, 1 + .01 * math.sin(2 * math.pi * t * 4))


def curl(pb, t):
    """Gone (hunted): it curves into a soft crescent, fins folded, and drifts; the client fades it out. Never belly up."""
    k = min(1, t / .6)
    k = k * k * (3 - 2 * k)
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (0, 0, .35 * k * (.6 + .3 * i))
    pb['head'].rotation_euler = (0, 0, .25 * k)
    fins(pb, -.4 * k)


CLIPS = {'swim': swim, 'idle': idle, 'dart': dart, 'graze': graze, 'sleep': sleep, 'alert': alert, 'curl': curl}

# ---------- sockets ----------
def sockets(S):
    for sx, s in ((-1, 'L'), (1, 'R')):
        S.add('fin' + s, L.surface_point(lo, V(0, -.2, Z - .03), V(sx, 0, -.15))[0], (0, 0, 1), 'fin' + s)
        S.add('finB' + s, L.surface_point(lo, V(0, .1, Z - .03), V(sx, 0, -.15))[0], (0, 0, 1), 'finB' + s)
        S.surface('eyeA' + s, SK['head'], (sx, -.6, .3), bone='head', fwd=(sx * .5, -1, 0))
        S.add('flank' + s, L.surface_point(lo, V(0, 0, Z), V(sx, 0, .2))[0], (0, 0, 1), 'body')
    S.add('tail_tip', SK['tailB'], (0, 0, 1), 'tail3')
    S.add('dorsal', L.surface_point(lo, V(0, -.02, Z), V(0, 0, 1))[0], (0, 0, 1), 'body')
    S.add('anal', L.surface_point(lo, V(0, .14, Z), V(0, 0, -1))[0], (0, 0, 1), 'tail1')
    S.add('head_top', L.surface_point(lo, V(0, -.3, Z), V(0, .3, 1))[0], (0, 0, 1), 'head')
    S.add('nose', L.surface_point(lo, SK['nose'], V(0, -1, 0))[0], (0, 0, 1), 'head')
    S.add('back', L.surface_point(lo, V(0, -.1, Z), V(0, 0, 1))[0], (0, 0, 1), 'body')


# ---------- parts (socket space, plain frame: +Z up, -Y forward; right side) ----------
def parts(P):
    P.append(join([L.fin_sheet('tail', [(0, 0), (.26, .24), (.2, 0), (.28, -.22)], 'yz', 'accent')], 'part:fin.tail'))
    P.append(join([L.fin_sheet('fluke', [(.0, -.03), (.12, -.2), (.2, -.12), (.16, 0), (.2, .12), (.12, .2), (0, .03)], 'xy', 'accent', root=(0, 0))], 'part:fin.fluke'))
    # fluke outline was drawn with u along y: swap to (x across, y back)
    fl = P[-1]
    for v in fl.data.vertices:
        v.co.x, v.co.y = v.co.y, v.co.x
    P.append(join([L.fin_sheet('dorsal', [(-.12, 0), (.0, .2), (.15, .16), (.3, -.02)], 'yz', 'accent')], 'part:fin.dorsal'))
    P.append(join([L.fin_sheet('anal', [(-.08, 0), (.05, -.16), (.2, -.1), (.18, 0)], 'yz', 'accent')], 'part:fin.anal'))
    P.append(join([L.fin_sheet('paddle', [(0, -.04), (.12, -.07), (.22, -.02), (.2, .05), (.08, .06), (0, .03)], 'xy', 'accent')], 'part:fin.paddle'))
    # the veil: one half of a broad four-lobed veil (the left half mirrors), with a lattice of light
    lobe = lambda a: .34 + .16 * math.cos(2 * a) ** 2 * (1 if math.sin(a) < .3 else .7) + .05 * math.cos(4 * a)
    pts = []
    for i in range(25):
        a = -math.pi / 2 + math.pi * i / 24
        pts.append((math.cos(a) * lobe(a) * 1.4, math.sin(a) * lobe(a)))
    veil = L.fin_sheet('veil', [(0, -.3)] + pts + [(0, .3)], 'xy', 'back', root=(0, 0), light=(.35, 1.0))
    for v in veil.data.vertices:  # drape: the edges curl down a little
        r = math.hypot(v.co.x / 1.4, v.co.y)
        v.co.z = -.05 * r * r + .03 * (1 - r)
    glowv = []
    for k in range(5):
        a = -math.pi / 2 + math.pi * (k + .5) / 5
        line = [V(math.cos(a) * lobe(a) * u * 1.4, math.sin(a) * lobe(a) * u, -.05 * u * u + .03 * (1 - u) + .006) for u in [.2 + .75 * i / 7 for i in range(8)]]
        g = L.tube('lat', line, [.006] * 8, seg=5); paint(g, lambda c, n: (1, 1, 1)); g.data.materials.append(L.slot_material('glow')); glowv.append(g)
    ring = [V(math.cos(a) * lobe(a) * .6 * 1.4, math.sin(a) * lobe(a) * .6, -.05 * .36 + .03 * .4 + .007) for a in [-math.pi / 2 + math.pi * i / 24 for i in range(25)]]
    g = L.tube('ring', ring, [.005] * 25, seg=5, cap=False); paint(g, lambda c, n: (1, 1, 1)); g.data.materials.append(L.slot_material('glow2')); glowv.append(g)
    P += [join([veil], 'part:veil.lobes'), join(glowv, 'part:veil.lobes:glow')]
    # feathery gill crown (head_top): golden gills fanning around the head, glowing tips
    gp, gg = [], []
    for k in range(16):
        a = -1.2 + 2.4 * k / 15
        base = V(math.sin(a) * .2, .02, -.12 + math.cos(a) * .2)
        tip = base + V(math.sin(a) * .16, .08, math.cos(a) * .16)
        tb = L.tube('gill', L.curve_pts(base, tip, (0, .03, 0), 5), [.016, .014, .012, .009, .006], seg=6); paint(tb, lambda c, n: (1, 1, 1)); tb.data.materials.append(L.slot_material('accent')); gp.append(tb)
        if k % 3 == 0:
            s_ = L.tube('gt', [tip, tip + V(math.sin(a), .3, math.cos(a)).normalized() * .02], [.016, .012], seg=8); paint(s_, lambda c, n: (1, 1, 1)); s_.data.materials.append(L.slot_material('glow')); gg.append(s_)
    P += [join(gp, 'part:gills.crown'), join(gg, 'part:gills.crown:glow')]
    # whisker frills (nose)
    wh = []
    for sx in (-1, 1):
        for k in range(3):
            w_ = L.tube('wh', L.curve_pts((.08 * sx, 0, -.02 * k), (.22 * sx, -.06 + .05 * k, -.06 - .04 * k), (0, -.03, .02), 5), [.006] * 5, seg=5)
            paint(w_, lambda c, n: (1, 1, 1)); w_.data.materials.append(L.slot_material('belly')); wh.append(w_)
    P.append(join(wh, 'part:whiskers'))
    # glowing freckles (flank): a loose row of dots
    fr = []
    for i in range(8):
        y = -.2 + .42 * i / 7
        d = L.disc('fr', (0, y, .02 * math.sin(i * 1.7)), .012, normal=(1, 0, 0), seg=10)
        d.data.materials.append(L.slot_material('glow')); fr.append(d)
    P.append(join(fr, 'part:spots.glow:glow'))
    # trailing filaments (tail_tip), glowing tips
    fp, fg = [], []
    for k in range(5):
        x = (k - 2) * .05
        line = [V(x, .1 * i, -.02 * i + .02 * math.sin(i + k)) for i in range(10)]
        t_ = L.tube('fil', line, [.008 - .0006 * i for i in range(10)], seg=5); paint(t_, lambda c, n: (1, 1, 1)); t_.data.materials.append(L.slot_material('back')); fp.append(t_)
        e = L.tube('ft', [line[-1], line[-1] + V(0, .02, 0)], [.014, .01], seg=8); paint(e, lambda c, n: (1, 1, 1)); e.data.materials.append(L.slot_material('glow')); fg.append(e)
    P += [join(fp, 'part:filaments'), join(fg, 'part:filaments:glow')]
    return P


if __name__ == '__main__':
    L.plan.build(globals())
