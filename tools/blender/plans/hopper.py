"""Body plan: HOPPER (round hoppers on big hind feet: puffhopper, and new species built on
it). Builds assets/src/models/creatures/kit-hopper.glb. Built by lh.plan (see tools/blender/lh/plan.py
for the plan contract).

- morphs: round, long, legs (hind legs), head, snout, tail
- coat: fur (dense, lying along the body)
- parts: frond.leaf (on swaying frond bones), tail.puff, + common (eyes, caps, claws, feelers)
- clips: idle, hop, puff

Run: blender -b -P tools/blender/plans/hopper.py -- <out_dir> <texture_dir>
"""
import math, os, sys
from mathutils import noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import lh as L
from lh import V, sst, paint, join, ease, wave

# set by lh.plan.build as each step finishes (see tools/blender/lh/plan.py)
OUT = TEX = rnd = SK = MORPHS = lo = arm = S = None
PLAN = 'hopper'
SEED = 31
FEET = ['toeL', 'toeR']
EXTRA = dict(neutralLength=.8, legs=2)

# ---------- neutral skeleton (faces -Y) ----------
nodes = [('tail', (0, .38, .36), .05, .05), ('rump', (0, .15, .42), .29, .27), ('belly', (0, -.02, .44), .3, .28),
         ('chest', (0, -.12, .48), .22, .2), ('head', (0, -.2, .52), .19, .17), ('snout', (0, -.36, .52), .08, .07)]
edges = [('tail', 'rump'), ('rump', 'belly'), ('belly', 'chest'), ('chest', 'head'), ('head', 'snout')]
for sx, s in ((-1, 'L'), (1, 'R')):
    nodes += [('hip' + s, (.18 * sx, .12, .3), .13, .13), ('knee' + s, (.22 * sx, .14, .18), .1, .1), ('ankle' + s, (.22 * sx, .1, .06), .06, .05),
              ('toe' + s, (.22 * sx, -.1, .04), .045, .03), ('shoulder' + s, (.1 * sx, -.2, .32), .05, .05), ('paw' + s, (.12 * sx, -.25, .2), .05, .045)]
    edges += [('rump', 'hip' + s), ('hip' + s, 'knee' + s), ('knee' + s, 'ankle' + s), ('ankle' + s, 'toe' + s), ('chest', 'shoulder' + s), ('shoulder' + s, 'paw' + s)]


def skeleton():
    return L.Skeleton(nodes, edges)


HIND = lambda: [n + s for n in ('hip', 'knee', 'ankle', 'toe') for s in 'LR']
FRONT = ['head', 'snout']


def m_round(t):
    L.scale_rad(t, ['rump', 'belly', 'chest'], 1.35); L.scale_rad(t, ['head'], 1.1)
    for n in HIND():
        L.shift(t, [n], (.06 * (1 if n.endswith('R') else -1), 0, 0))
    for s in 'LR':
        L.shift(t, ['shoulder' + s, 'paw' + s], (.03 * (1 if s == 'R' else -1), 0, 0))


def m_long(t):
    b = {n: t[n].copy() for n in SK.names}
    for n in ('rump', 'belly', 'chest', 'tail'):
        t.pos[t.idx[n]] = V(t[n].x, t[n].y * 1.45, t[n].z)
    L.shift(t, FRONT + ['shoulderL', 'shoulderR', 'pawL', 'pawR'], t['chest'] - b['chest'])
    L.shift(t, HIND(), t['rump'] - b['rump'])


def m_legs(t):
    for s in 'LR':
        h = t['hip' + s]
        for n in ('knee', 'ankle', 'toe'):
            t.pos[t.idx[n + s]] = h + (t[n + s] - h) * 1.5
    L.scale_rad(t, HIND(), 1.3)


def m_head(t):
    L.scale_rad(t, ['head'], 1.4); L.scale_rad(t, ['snout'], 1.2); L.shift(t, ['head'], (0, -.03, .03)); L.shift(t, ['snout'], (0, -.07, .02))


def m_snout(t):
    L.shift(t, ['snout'], (0, -.12, -.01)); L.scale_rad(t, ['snout'], .85)


def m_tail(t):
    L.shift(t, ['tail'], (0, .25, .12)); L.scale_rad(t, ['tail'], 1.8)


MORPH_FNS = [('round', m_round), ('long', m_long), ('legs', m_legs), ('head', m_head), ('snout', m_snout), ('tail', m_tail)]

# ---------- body ----------
def disp(co, n):
    return .0005 * noise.noise(co * 80)


def belly(co, n):  # pale underside, muzzle and chest
    return max(sst(.0, -.5, n.z) * sst(.12, .2, co.z) * sst(.2, .12, abs(co.x)), sst(-.2, -.36, co.y) * sst(.58, .4, co.z) * sst(.5, .2, n.z + .5))


BALLS = [((0, .02, .44), .32, (1, 1.05, .92)), ((0, -.2, .52), .2), ((0, .3, .38), .07)]  # the pilot's shape
for sx in (-1, 1):
    BALLS += [((.22 * sx, .12, .22), .14, (.85, 1.1, 1)), ((.22 * sx, -.02, .05), .075, (.85, 2, .5)), ((.12 * sx, -.24, .22), .055)]


def body():
    return L.detail_body(SK, 'belly', disp, belly, 'kit_' + PLAN, TEX, balls=BALLS, voxel=.034)



# ---------- rig ----------
BONES = [('body', 'rump', 'chest', None), ('head', 'chest', 'snout', 'body'), ('tail', 'rump', 'tail', 'body')]
for s in 'LR':
    BONES += [('thigh' + s, 'hip' + s, 'knee' + s, 'body'), ('shin' + s, 'knee' + s, 'ankle' + s, 'thigh' + s), ('foot' + s, 'ankle' + s, 'toe' + s, 'shin' + s),
              ('arm' + s, 'shoulder' + s, 'paw' + s, 'body')]
FR = {}  # frond bone roots, set by extra_bones and used by sockets


def extra_bones():
    """Frond bones (no skin; parts at head_top sockets ride them, so fronds sway and lag)."""
    out = []
    for sx, s in ((-1, 'L'), (1, 'R')):
        h = SK['head'] + V(.05 * sx, .06, .16); FR[s] = h
        out.append(('frond' + s, h, h + V(.06 * sx, .12, .06), 'head'))
    return out



def fronds(pb, a0, a1=0, side=0):
    for s, sg in (('L', 1), ('R', -1)):
        pb['frond' + s].rotation_euler = (a0, 0, sg * side)


def idle(pb, t):
    br = wave(t * 2)
    pb['body'].scale = (1 + .03 * br, 1, 1 + .03 * br)
    sniff = sum(math.sin(math.pi * min(1, max(0, (t - t0) / .05))) for t0 in (.2, .27, .34))
    look = ease(min(1, max(0, (t - .5) / .08))) - ease(min(1, max(0, (t - .8) / .08)))
    pb['head'].rotation_euler = (-.08 * sniff, .15 * look, .3 * look)
    pb['tail'].rotation_euler = (.2 * wave(t, .3), 0, 0)
    fronds(pb, .12 * wave(t, -.1), side=.04 * wave(t, .15))


def hop(pb, t):
    crouch = ease(min(1, t / .2)) - ease(min(1, max(0, (t - .2) / .06)))
    air = math.sin(math.pi * min(1, max(0, (t - .24) / .42)))
    land = ease(min(1, max(0, (t - .64) / .05))) - ease(min(1, max(0, (t - .7) / .2)))
    stretch = air * (1 - air) * 4 * sst(.24, .4, t) * (1 - sst(.5, .62, t))
    pb['body'].location = (0, 0, .06 * crouch + .05 * land - .32 * air)  # this bone's local z points down
    pb['body'].scale = (1 + .12 * crouch + .16 * land - .08 * stretch, 1 + .15 * stretch, 1 - .14 * crouch - .18 * land + .1 * stretch)
    pb['body'].rotation_euler = (.25 * crouch - .3 * stretch + .2 * land, 0, 0)
    for s in 'LR':
        pb['thigh' + s].rotation_euler = (-.5 * air - .3 * stretch + .35 * crouch, 0, 0)
        pb['foot' + s].rotation_euler = (.6 * stretch, 0, 0)
        pb['arm' + s].rotation_euler = (.5 * stretch - .3 * land, 0, 0)
    pb['head'].rotation_euler = (-.15 * stretch + .2 * land, 0, 0)
    pb['tail'].rotation_euler = (-.4 * stretch + .5 * land, 0, 0)
    fronds(pb, -.5 * stretch + .5 * land + .2 * air)


def puff(pb, t):
    up = ease(min(1, max(0, (t - .1) / .06)))
    down = ease(min(1, max(0, (t - .6) / .35)))
    k = up * (1 - down)
    pb['body'].scale = (1 + .35 * k, 1 + .3 * k, 1 + .35 * k)
    pb['head'].rotation_euler = (-.2 * k, 0, 0)
    pb['tail'].rotation_euler = (-.6 * k, 0, 0)
    fronds(pb, -.9 * k, side=.4 * k)


# ---------- the server's modes (src/sim/creatures.ts Mode; content/plans/hopper.json modeClips) ----------
# Axes: +x pitches the body and head down; the body's local z points down.

def run(pb, t):
    """Flee: two quick low hops a loop, fronds flat, no float at the top."""
    u = (t * 2) % 1
    air = math.sin(math.pi * min(1, max(0, (u - .1) / .55)))
    land = ease(min(1, max(0, (u - .62) / .06))) - ease(min(1, max(0, (u - .7) / .25)))
    pb['body'].location = (0, 0, .03 * land - .18 * air)
    pb['body'].scale = (1 + .1 * land, 1 + .1 * air, 1 - .12 * land + .06 * air)
    pb['body'].rotation_euler = (-.2 * air + .15 * land, 0, 0)
    for s in 'LR':
        pb['thigh' + s].rotation_euler = (-.6 * air + .3 * land, 0, 0)
        pb['foot' + s].rotation_euler = (.5 * air, 0, 0)
        pb['arm' + s].rotation_euler = (.4 * air, 0, 0)
    pb['tail'].rotation_euler = (-.3 * air + .3 * land, 0, 0)
    fronds(pb, -.7)


def graze(pb, t):
    """Feeding: nose down in the flowers, nibbling, fronds twitching."""
    nib = max(0, math.sin(2 * math.pi * t * 6)) * (sst(.05, .15, t) - sst(.5, .6, t) + sst(.7, .78, t) - sst(.92, .99, t))
    pb['body'].rotation_euler = (.2, 0, 0)
    pb['head'].rotation_euler = (.35 + .08 * nib, 0, .1 * wave(t, .3))
    pb['body'].scale = (1 + .02 * wave(t * 2), 1, 1 + .02 * wave(t * 2))
    pb['tail'].rotation_euler = (.15, 0, 0)
    fronds(pb, .1 + .1 * nib, side=.05 * wave(t, .2))


def sleep(pb, t):
    """Asleep: sunk into a round ball, head tucked, fronds laid back, slow breath."""
    br = wave(t)
    pb['body'].location = (0, 0, .1)
    pb['body'].scale = (1.12 + .03 * br, .92, .88 + .03 * br)
    pb['head'].rotation_euler = (.45, 0, 0)
    for s in 'LR':
        pb['thigh' + s].rotation_euler = (.4, 0, 0)
        pb['arm' + s].rotation_euler = (-.5, 0, 0)
    pb['tail'].rotation_euler = (-.2, 0, 0)
    fronds(pb, -.9)


def alert(pb, t):
    """Frozen, watching: up tall on its haunches, fronds up, a quick small breath. The client turns the head."""
    br = math.sin(2 * math.pi * t * 4)
    pb['body'].location = (0, 0, -.05)
    pb['body'].rotation_euler = (-.3, 0, 0)
    pb['body'].scale = (1 + .02 * br, 1, 1 + .02 * br)
    pb['head'].rotation_euler = (.15, 0, 0)
    for s in 'LR':
        pb['arm' + s].rotation_euler = (.5, 0, 0)
    pb['tail'].rotation_euler = (.2, 0, 0)
    fronds(pb, .35, side=-.1)


def curl(pb, t):
    """Gone (hunted): it settles into a ball as if to sleep, and stays; the client fades it out."""
    k = ease(min(1, t / .6))
    pb['body'].location = (0, 0, .1 * k)
    pb['body'].scale = (1 + .12 * k, 1 - .08 * k, 1 - .12 * k)
    pb['head'].rotation_euler = (.5 * k, 0, .2 * k)
    for s in 'LR':
        pb['thigh' + s].rotation_euler = (.4 * k, 0, 0)
        pb['arm' + s].rotation_euler = (-.5 * k, 0, 0)
    pb['tail'].rotation_euler = (-.2 * k, 0, 0)
    fronds(pb, -.9 * k)


CLIPS = {'idle': idle, 'hop': hop, 'puff': puff, 'run': run, 'graze': graze, 'sleep': sleep, 'alert': alert, 'curl': curl}

# ---------- coats ----------
def layers():
    fur = L.fur_coat(lo, TEX, 1800, lambda c, n: c.z > .09, flow=(0, 1, .1), size=(.06, .055), lie=2.2, curl=.35, seed=3)
    moss = L.moss_coat(lo, TEX, 700, lambda c, n: n.z > .35 and c.z > .45)
    return [fur, moss]


# ---------- sockets ----------
def sockets(S):
    S.surface('back', SK['rump'] + V(0, -.05, 0), (0, .2, 1))
    S.surface('back_front', SK['chest'], (0, -.1, 1))
    for sx, s in ((-1, 'L'), (1, 'R')):
        S.add('head_top' + s, FR[s], (0, -.2, 1), 'frond' + s, fwd=(0, -1, 0))
        S.surface('eyeA' + s, SK['head'], (.5 * sx, -1, .35), bone='head', fwd=(sx * .5, -1, 0))
        S.surface('eyeB' + s, SK['head'] + V(0, .04, .04), (.8 * sx, -.4, .7), bone='head', fwd=(sx * .5, -1, 0))
        S.surface('cheek' + s, SK['head'] + V(0, -.04, -.04), (sx, -.5, -.1), bone='head', fwd=(0, -1, 0))
        S.add('foot' + s, SK['toe' + s] + V(0, -.03, -.01), (0, 0, 1), 'foot' + s)
    S.surface('tail_tip', SK['tail'], (0, 1, .3), bone='tail', fwd=(0, 1, 0))
    S.surface('nose', SK['snout'], (0, -1, 0), bone='head')


# ---------- parts ----------
def parts(P):
    P += L.frond_part(TEX, length=.55, width=.2, spread=.25)
    P += L.frond_part(TEX, 'part:frond.short', length=.4, width=.2, spread=.6)
    # tail puff: a ball of fur cards (tinted by the coat colour)
    fm = L.slot_material('coat', os.path.join(TEX, 'fur.png'), alpha=True)
    items = []
    for k in range(120):
        d = V(rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1)).normalized()
        if d.z < -.3:
            d.z = -d.z
        side = d.orthogonal().normalized()
        g = .8 + .2 * rnd.random()
        items.append((d * .03 + V(0, 0, .04), d, side, .05, .07, (g, g, g), .2))
    P.append(join([L.cards('puff', items, fm, segs=1)], 'part:tail.puff'))
    nz = L.tube('nose', [V(0, 0, -.006), V(0, 0, .012)], [.022, .016], seg=10); paint(nz, lambda c, n: (1, 1, 1)); nz.data.materials.append(L.slot_material('pattern'))
    P.append(join([nz], 'part:nose.button'))
    return P


if __name__ == '__main__':
    L.plan.build(globals())
