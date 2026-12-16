"""Body plan: SLUG (soft crawlers: tallowslug, and new species built on it).
Builds assets/src/models/creatures/kit-slug.glb. Built by lh.plan (see tools/blender/lh/plan.py for the plan contract).

- body: a glossy arched crawler with a mantle frill (metaballs bound to the skeleton)
- morphs: long, plump, flat (low and wide), tail
- parts: eye.stalk (wobbling eye stalks on their own bones), beads.tallow (glowing beads
  along the back), horns.soft, + common (caps, feelers)
- clips: crawl (a wave of contraction runs forward), idle

Run: blender -b -P tools/blender/plans/slug.py -- <out_dir> <texture_dir>
"""
import math, os, sys
from mathutils import noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import lh as L
from lh import V, sst, paint, join, wave, ease

# set by lh.plan.build as each step finishes (see tools/blender/lh/plan.py)
OUT = TEX = rnd = SK = MORPHS = lo = arm = S = None
PLAN = 'slug'
SEED = 23
EXTRA = dict(neutralLength=.85, legs=0)

SPINE = ['head', 'front', 'mid', 'rear', 'tail']
nodes = [('head', (0, -.38, .11), .15, .1), ('front', (0, -.2, .15), .17, .12), ('mid', (0, 0, .16), .16, .12), ('rear', (0, .2, .13), .11, .08), ('tail', (0, .42, .07), .045, .03)]
edges = list(zip(SPINE, SPINE[1:]))


def skeleton():
    return L.Skeleton(nodes, edges)


def m_long(t):
    for n in SPINE:
        t.pos[t.idx[n]] = V(0, t[n].y * 1.45, t[n].z)


def m_plump(t):
    L.scale_rad(t, ['front', 'mid', 'rear'], 1.4); L.scale_rad(t, ['head'], 1.2)
    for n in SPINE:
        i = t.idx[n]; t.pos[i] = V(0, t[n].y, t[n].z + .03)


def m_flat(t):
    for n in SPINE:
        i = t.idx[n]; t.rad[i] = (t.rad[i][0] * 1.4, t.rad[i][1] * .6); t.pos[i] = V(0, t[n].y, t[n].z * .75)


def m_tail(t):
    L.shift(t, ['tail'], (0, .2, -.02)); L.scale_rad(t, ['rear'], 1.2)


MORPH_FNS = [('long', m_long), ('plump', m_plump), ('flat', m_flat), ('tail', m_tail)]


def disp(co, n):  # glossy skin with soft tubercles
    return .004 * max(0, noise.noise(co * 18)) * sst(.0, .5, n.z)


def belly(co, n):  # the foot (underside) and the frill edge
    return max(sst(.0, -.6, n.z), sst(.045, .02, co.z))


def body():
    balls = L.balls_from_skeleton(SK, SPINE, 3)
    for sx in (-1, 1):  # the mantle frill along the sides
        balls.append(((.12 * sx, -.02, .05), .16, (.6, 2.2, .25)))
    return L.detail_body(SK, 'mid', disp, belly, 'kit_' + PLAN, TEX, balls=balls, voxel=.02, ao_dist=.1, size=512)


# ---------- rig ----------
BONES = [('body', 'mid', 'front', None), ('head', 'front', 'head', 'body'), ('rearb', 'mid', 'rear', 'body'), ('tailb', 'rear', 'tail', 'rearb')]
ST = {s: V(.06 * sx, -.36, .2) for sx, s in ((-1, 'L'), (1, 'R'))}  # eye-stalk roots


def extra_bones():
    return [('stalk' + s, ST[s], ST[s] + V(.06 * sx, -.14, .22), 'head') for sx, s in ((-1, 'L'), (1, 'R'))]


def stalks(pb, t, amp):
    for s, sg in (('L', 1), ('R', -1)):
        pb['stalk' + s].rotation_euler = (amp * wave(t, .1 * sg), 0, sg * amp * .7 * wave(t, .3))


def crawl(pb, t):
    # a wave of contraction travels forward: the tail bunches, then the middle, then the head reaches
    for i, b in enumerate(('tailb', 'rearb', 'body', 'head')):
        u = math.sin(2 * math.pi * (t - .18 * i))
        pb[b].scale = (1 - .04 * u, 1 + .1 * u, 1 + .05 * u)
    pb['head'].rotation_euler = (.05 * math.sin(2 * math.pi * (t - .5)), 0, .06 * math.sin(2 * math.pi * t * .5))
    stalks(pb, t * 2, .15)


def idle(pb, t):
    pb['body'].scale = (1 + .02 * wave(t), 1, 1 + .03 * wave(t))
    look = math.sin(2 * math.pi * t)
    pb['head'].rotation_euler = (.08 * wave(t, .2), 0, .15 * look)
    stalks(pb, t * 3, .25)


# ---------- the server's modes (src/sim/creatures.ts Mode; content/plans/slug.json modeClips) ----------
# Axes: +x pitches the body and head down; +x droops an eye stalk forward and down.

def graze(pb, t):
    """Feeding: head down on a mushroom, rasping in a slow rhythm, stalks low."""
    r = math.sin(2 * math.pi * t * 3)
    pb['head'].rotation_euler = (.3 + .05 * r, 0, .05 * wave(t, .2))
    pb['head'].scale = (1, 1 + .04 * r, 1)
    pb['body'].scale = (1 + .02 * wave(t), 1, 1 + .02 * wave(t))
    for s in 'LR':
        pb['stalk' + s].rotation_euler = (.3 + .05 * wave(t * 2), 0, 0)


def shrink(pb, t):
    """Flee, as a slug can: it draws in, stalks pulled down, and stays small until the danger passes."""
    k = ease(min(1, t / .3))
    pb['body'].scale = (1 + .1 * k, 1 - .25 * k, 1 + .08 * k)
    pb['tailb'].scale = (1, 1 - .25 * k, 1)
    pb['head'].scale = (1, 1 - .35 * k, 1)
    for s in 'LR':
        pb['stalk' + s].rotation_euler = (1.2 * k, 0, 0)
        pb['stalk' + s].scale = (1, 1 - .6 * k, 1)


def sleep(pb, t):
    """Asleep: flat and still, stalks drawn in, a slow swell."""
    br = wave(t)
    pb['body'].scale = (1.06 + .02 * br, 1, .9 + .02 * br)
    pb['head'].rotation_euler = (.15, 0, 0)
    for s in 'LR':
        pb['stalk' + s].rotation_euler = (1.1, 0, 0)
        pb['stalk' + s].scale = (1, .5, 1)


def alert(pb, t):
    """Watching: head up, both stalks stretched tall and turning a little, still."""
    pb['head'].rotation_euler = (-.2, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):
        pb['stalk' + s].rotation_euler = (-.25, 0, sg * .15 * wave(t, .25 * sg))
        pb['stalk' + s].scale = (1, 1.15, 1)
    pb['body'].scale = (1, 1, 1 + .01 * math.sin(2 * math.pi * t * 2))


def curl(pb, t):
    """Gone (hunted): it draws in and rounds up, stalks tucked, and stays; the client fades it out."""
    k = ease(min(1, t / .6))
    pb['body'].scale = (1 + .1 * k, 1 - .2 * k, 1 + .05 * k)
    pb['tailb'].rotation_euler = (0, 0, .5 * k)
    pb['rearb'].rotation_euler = (0, 0, .3 * k)
    pb['head'].rotation_euler = (.2 * k, 0, -.4 * k)
    for s in 'LR':
        pb['stalk' + s].rotation_euler = (1.1 * k, 0, 0)
        pb['stalk' + s].scale = (1, 1 - .5 * k, 1)


CLIPS = {'crawl': crawl, 'idle': idle, 'graze': graze, 'shrink': shrink, 'sleep': sleep, 'alert': alert, 'curl': curl}


# ---------- sockets ----------
def sockets(S):
    for sx, s in ((-1, 'L'), (1, 'R')):
        S.add('stalk' + s, ST[s], (.3 * sx, -.45, 1), 'stalk' + s)  # leaning out and forward
        S.add('horn' + s, L.surface_point(lo, SK['head'] + V(.05 * sx, -.02, 0), V(.5 * sx, -1, .4))[0], (0, 0, 1), 'head')
    S.add('back', L.surface_point(lo, V(0, -.05, .16), V(0, 0, 1))[0], (0, 0, 1), 'body')
    S.add('back_rear', L.surface_point(lo, V(0, .18, .13), V(0, 0, 1))[0], (0, 0, 1), 'rearb')
    S.add('tail_tip', SK['tail'], (0, 0, 1), 'tailb')
    S.add('nose', L.surface_point(lo, SK['head'], V(0, -1, 0))[0], (0, 0, 1), 'head')


# ---------- parts ----------
def parts(P):
    # tallow beads along the back (glowing), from the back socket toward the tail
    bd = []
    back0 = V(S.d['back']['pos'])
    for i in range(7):  # set into the skin along the arch of the back, shrinking toward the tail
        t = i / 6
        p, n = L.surface_point(lo, V(rnd.uniform(-.03, .03), -.25 + .6 * t, .1), V(0, 0, 1))
        r = .03 - .014 * t
        b = L.tube('bead', [p - n * r * .4 - back0, p + n * r * 1.1 - back0], [r, r * .7], seg=10)
        paint(b, lambda c, n: (1, 1, 1)); b.data.materials.append(L.slot_material('glow')); bd.append(b)
    P.append(join(bd, 'part:beads.tallow:glow'))
    # soft horns (head): short tentacles
    hn = L.tube('horn', L.curve_pts((0, 0, 0), (0, -.08, .05), (0, -.02, .02), 5), [.016, .013, .01, .007, .004], seg=8)
    paint(hn, lambda c, n: (1, 1, 1)); hn.data.materials.append(L.slot_material('accent'))
    P.append(join([hn], 'part:horns.soft'))
    return P


if __name__ == '__main__':
    L.plan.build(globals())
