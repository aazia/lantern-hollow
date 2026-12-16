"""Body plan: HEXAPOD (six-legged walkers: mossback, thistlehound, capcrab, and any new
species built on them). Builds assets/src/models/creatures/kit-hexapod.glb:

- the neutral body (skinned) with skeleton morphs: long, girth, legs, neck, head, snout, tail
- a baked detail map (R = ambient occlusion, G = painted edge light, B = belly mask) and a
  normal map; the runtime colours it from the species palette and pattern
- layers that morph with the body: coat:fur, coat:moss, layer:spines, layer:teeth
- parts (rigid, socket space): shell.dome_moss, shell.dome, burst.thistle, feeler.whip,
  feeler.feather, claw.hook, eye.round, eye.glow, cap.glow
- motion templates: idle, walk, stalk, lunge
- extras.kit: plan, bone morph deltas, sockets (bone, position, normal, morph deltas)

Built by lh.plan (see tools/blender/lh/plan.py for the plan contract).
Run: blender -b -P tools/blender/plans/hexapod.py -- <out_dir> <texture_dir>
"""
import math, os, sys, random
from mathutils import noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import lh as L
from lh import V, hexc, ramp, sst, paint, join, ease, wave

# set by lh.plan.build as each step finishes (see tools/blender/lh/plan.py)
OUT = TEX = rnd = SK = MORPHS = lo = arm = S = None
PLAN = 'hexapod'
SEED = 7
FEET = [f'foot{k}{s}' for k in range(3) for s in 'LR']
EXTRA = dict(legs=6)
LEGY = {0: (-.2, 'chest'), 1: (.04, 'mid'), 2: (.28, 'hips')}

# ---------- neutral skeleton ----------
nodes = [('tail3', (0, .92, .22), .015, .015), ('tail2', (0, .74, .26), .03, .03), ('tail1', (0, .54, .31), .06, .055),
         ('hips', (0, .3, .36), .15, .13), ('mid', (0, .05, .37), .17, .14), ('chest', (0, -.2, .39), .17, .15),
         ('neck', (0, -.4, .43), .1, .1), ('head', (0, -.53, .46), .13, .11), ('snout', (0, -.71, .44), .075, .06),
         ('nose', (0, -.82, .43), .05, .04), ('jaw1', (0, -.66, .37), .055, .03), ('jaw2', (0, -.79, .37), .035, .022)]
edges = [('tail3', 'tail2'), ('tail2', 'tail1'), ('tail1', 'hips'), ('hips', 'mid'), ('mid', 'chest'), ('chest', 'neck'),
         ('neck', 'head'), ('head', 'snout'), ('snout', 'nose'), ('head', 'jaw1'), ('jaw1', 'jaw2')]
for k, (y, par) in LEGY.items():
    for sx, s in ((-1, 'L'), (1, 'R')):
        nodes += [(f'hip{k}{s}', (.12 * sx, y, .33), .065, .065), (f'knee{k}{s}', (.2 * sx, y + .08, .18), .04, .04), (f'foot{k}{s}', (.22 * sx, y - .02, .03), .035, .028)]
        edges += [(par, f'hip{k}{s}'), (f'hip{k}{s}', f'knee{k}{s}'), (f'knee{k}{s}', f'foot{k}{s}')]


def skeleton():
    return L.Skeleton(nodes, edges)


SPINE = ['tail1', 'hips', 'mid', 'chest', 'neck']
FRONT = ['head', 'snout', 'nose', 'jaw1', 'jaw2']
TAIL = ['tail2', 'tail3']


def legs_of(spine_node):
    return [n for n in SK.names if n[:-2] in ('hip', 'knee', 'foot') and LEGY[int(n[-2])][1] == spine_node]



shift, scale_rad = L.shift, L.scale_rad


def morph_long(t):
    before = {n: t[n].copy() for n in SK.names}
    for n in SPINE:
        t.pos[t.idx[n]] = V((t[n].x, t[n].y * 1.4, t[n].z))
    shift(t, TAIL, t['tail1'] - before['tail1']); shift(t, FRONT, t['neck'] - before['neck'])
    for sn in ('chest', 'mid', 'hips'):
        shift(t, legs_of(sn), t[sn] - before[sn])


def morph_girth(t):
    scale_rad(t, ['hips', 'mid', 'chest'], 1.45); scale_rad(t, ['neck', 'tail1'], 1.2)
    for n in SK.names:
        if n[:-2] in ('hip', 'knee', 'foot'):
            shift(t, [n], (.07 * (1 if n.endswith('R') else -1), 0, 0))


def morph_legs(t):
    for n in SK.names:
        if n.startswith('knee') or n.startswith('foot'):
            h = t['hip' + n[-2:]]
            t.pos[t.idx[n]] = h + (t[n] - h) * 1.7
    scale_rad(t, [n for n in SK.names if n[:-2] in ('hip', 'knee', 'foot')], 1.15)


def morph_neck(t):
    shift(t, FRONT, (0, -.18, .05)); scale_rad(t, ['neck'], .9)


def morph_head(t):
    scale_rad(t, ['head'], 1.45); scale_rad(t, ['snout', 'nose', 'jaw1', 'jaw2'], 1.25)
    shift(t, ['snout', 'nose', 'jaw1', 'jaw2'], (0, -.05, 0))


def morph_snout(t):
    shift(t, ['snout'], (0, -.12, 0)); shift(t, ['nose'], (0, -.25, -.01)); shift(t, ['jaw2'], (0, -.22, 0)); shift(t, ['jaw1'], (0, -.08, 0))
    scale_rad(t, ['snout', 'nose'], .85)


def morph_tail(t):
    h = t['hips']
    for n in ['tail1', 'tail2', 'tail3']:
        t.pos[t.idx[n]] = h + (t[n] - h) * 2.0 - V((0, 0, .06 if n == 'tail3' else 0))
    scale_rad(t, ['tail1', 'tail2'], 1.4)


MORPH_FNS = [('long', morph_long), ('girth', morph_girth), ('legs', morph_legs), ('neck', morph_neck), ('head', morph_head), ('snout', morph_snout), ('tail', morph_tail)]

# ---------- body, detail and bake ----------
def disp(co, n):
    out = .0006 * noise.noise(co * 90)  # fine leathery grain
    out += .0035 * math.sin(co.y * 150) * sst(-.36, -.42, co.y) * sst(-.5, -.44, co.y)  # neck folds
    for k, (y, _) in LEGY.items():  # folds where legs meet the body
        for sx in (-1, 1):
            d = (co - V(.13 * sx, y, .3)).length
            out += .003 * math.sin(d * 160) * sst(.09, .05, d)
    return out




def body():
    hi = L.skin_mesh('body', SK.nodes(), SK.edge_index_pairs(), root=SK.idx['mid'], subdiv=2, smooth=.6)
    lo = L.light_copy(hi)
    L.densify(hi, 2)
    L.displace(hi, disp)
    paint(hi, lambda co, n: (1, 1, 1))
    L.bake_vertex_ao([hi], distance=.15)
    cv = L.curvature(hi)
    ca = hi.data.color_attributes['col']
    for i, v in enumerate(hi.data.vertices):
        ao = ca.data[i].color[0]
        co, n = v.co, v.normal
        belly = sst(.0, -.55, n.z) * sst(.38, .3, co.z) * sst(.17, .11, abs(co.x)) * sst(.1, .17, co.z)  # torso underside only, not legs
        ca.data[i].color = (ao, sst(.0, .5, cv[i]), belly, 1)
    lo = L.bake_to_game([hi], [lo], 'kit_' + PLAN, TEX, 1024)
    return lo


# ---------- rig ----------
BONES = [('hips', 'hips', 'mid', None), ('chest', 'mid', 'chest', 'hips'), ('neck', 'chest', 'head', 'chest'), ('head', 'head', 'nose', 'neck'),
         ('jaw', 'jaw1', 'jaw2', 'head'), ('tail1', 'hips', 'tail1', 'hips'), ('tail2', 'tail1', 'tail2', 'tail1'), ('tail3', 'tail2', 'tail3', 'tail2')]
for k, (y, par) in LEGY.items():
    for s in 'LR':
        BONES += [(f'thigh{k}{s}', f'hip{k}{s}', f'knee{k}{s}', 'chest' if k == 0 else 'hips'), (f'shin{k}{s}', f'knee{k}{s}', f'foot{k}{s}', f'thigh{k}{s}')]


def legs(pb, t, stride, lift, speed=1):
    for k in range(3):
        for s, ph in (('L', 0), ('R', .5)):
            q = (t * speed + ph + (.5 if k == 1 else 0)) % 1
            if q < .5:
                sw = stride - 2 * stride * (q / .5); up = 0
            else:
                u = (q - .5) / .5; sw = -stride + 2 * stride * ease(u); up = math.sin(math.pi * u)
            pb[f'thigh{k}{s}'].rotation_euler = (sw, 0, 0)
            pb[f'shin{k}{s}'].rotation_euler = (-lift * up, 0, 0)


def tail(pb, t, amp, ph=0):
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (0, 0, amp * (1 + .5 * i) * wave(t, ph - .1 * i))


def idle(pb, t):
    br = wave(t)
    pb['chest'].scale = (1 + .03 * br, 1, 1 + .03 * br)
    look = ease(min(1, max(0, (t - .4) / .06))) - ease(min(1, max(0, (t - .75) / .12)))
    pb['neck'].rotation_euler = (.05 * br, 0, .25 * look)
    pb['head'].rotation_euler = (.04 * wave(t, .3), 0, .15 * look)
    pb['jaw'].rotation_euler = (.03 + .02 * br, 0, 0)
    tail(pb, t, .06, .2)
    tw = sum(math.sin(math.pi * min(1, max(0, (t - t0) / .05))) for t0 in (.15, .22, .6))
    pb['tail3'].rotation_euler = (.3 * tw, 0, .35 * tw)


def walk(pb, t):
    legs(pb, t, .35, .75)
    b = wave(t * 2)
    pb['hips'].location = (0, .015 * b, 0)
    pb['hips'].rotation_euler = (0, .06 * wave(t, .1), .04 * wave(t, .35))
    pb['neck'].rotation_euler = (.08 * wave(t * 2, -.1), 0, -.06 * wave(t, .25))
    pb['head'].rotation_euler = (.1 * wave(t * 2, -.2), 0, -.05 * wave(t, .35))
    tail(pb, t, .2, .45)


def stalk(pb, t):
    legs(pb, t, .3, .6)
    pb['hips'].location = (0, .012 * wave(t * 2), 0)
    pb['hips'].rotation_euler = (0, .03 * wave(t, .1), .03 * wave(t, .35))
    pb['chest'].rotation_euler = (0, -.03 * wave(t, .15), -.04 * wave(t, .35))
    pb['neck'].rotation_euler = (0, 0, .05 * wave(t, .35))
    pb['head'].rotation_euler = (0, 0, -.02 * wave(t, .35))
    pb['jaw'].rotation_euler = (.05, 0, 0)
    tail(pb, t, .12, .45)


def lunge(pb, t):
    coil = ease(min(1, t / .3)) - ease(min(1, max(0, (t - .3) / .05)))
    strike = ease(min(1, max(0, (t - .3) / .07))) - ease(min(1, max(0, (t - .55) / .3)))
    pb['hips'].location = (0, -.08 * coil + .35 * strike, .06 * coil)
    pb['chest'].rotation_euler = (.15 * coil - .12 * strike, 0, 0)
    pb['neck'].rotation_euler = (.2 * coil - .3 * strike, 0, 0)
    pb['head'].rotation_euler = (-.15 * strike, 0, 0)
    pb['jaw'].rotation_euler = (.05 + .7 * strike, 0, 0)
    for s in 'LR':
        pb[f'thigh0{s}'].rotation_euler = (.3 * coil - .8 * strike, 0, 0)
        pb[f'thigh2{s}'].rotation_euler = (-.3 * coil + .7 * strike, 0, 0)
        pb[f'shin2{s}'].rotation_euler = (-.5 * coil, 0, 0)
    tail(pb, t, .1 + .2 * strike, .2)


# ---------- the server's modes (src/sim/creatures.ts Mode; content/plans/hexapod.json modeClips) ----------
# Small animals read as small by quick short steps, a level body and stop-start: flee is short dashes with alert
# freezes between (the server times them). Axes here: +x pitches a spine bone down and swings a thigh back; the hips'
# local z points down; +x lifts the tail.
def ripple(pb, t, stride, lift):
    """Slow insect gait: one leg at a time, back to front on one side, then the other (a metachronal wave)."""
    for j, (k, s) in enumerate(((2, 'L'), (1, 'L'), (0, 'L'), (2, 'R'), (1, 'R'), (0, 'R'))):
        q = (t - j / 6) % 1
        if q < 1 / 6:
            u = q * 6; sw = stride - 2 * stride * ease(u); up = math.sin(math.pi * u)
        else:
            u = (q - 1 / 6) / (5 / 6); sw = -stride + 2 * stride * u; up = 0
        pb[f'thigh{k}{s}'].rotation_euler = (sw, 0, 0)
        pb[f'shin{k}{s}'].rotation_euler = (-lift * up, 0, 0)


def run(pb, t):
    """Flee: the tripod at four steps a loop, short and quick, the body low and level, the tail streaming."""
    legs(pb, t, .42, .9, speed=4)
    pb['hips'].location = (0, 0, .03 + .012 * wave(t * 8))
    pb['chest'].rotation_euler = (.04, 0, .03 * wave(t * 4, .2))
    pb['neck'].rotation_euler = (-.1, 0, 0)
    pb['head'].rotation_euler = (.12 + .04 * wave(t * 8, -.15), 0, 0)
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (-.05 * i, 0, .06 * (1 + i) * wave(t * 4, -.12 * i))


def graze(pb, t):
    """Feeding: a slow shuffle, head down at the ground, nibbling in quick bursts."""
    ripple(pb, t, .1, .5)
    pb['hips'].location = (0, 0, .02)
    pb['neck'].rotation_euler = (.38, 0, .12 * wave(t, .3))
    nib = max(0, math.sin(2 * math.pi * t * 5)) * (sst(.1, .2, t) - sst(.45, .55, t) + sst(.65, .72, t) - sst(.9, .97, t))
    pb['head'].rotation_euler = (.3 + .1 * nib, 0, -.06 * wave(t, .3))
    pb['jaw'].rotation_euler = (.04 + .22 * nib, 0, 0)
    tail(pb, t, .08, .2)


def fold(pb, k):
    """Settle down: legs folded under, the body lowered onto them, k from 0 (standing) to 1."""
    pb['hips'].location = (0, 0, .13 * k)
    for i in range(3):
        for s in 'LR':
            pb[f'thigh{i}{s}'].rotation_euler = ((-.25, 0, .3)[i] * k, 0, 0)
            pb[f'shin{i}{s}'].rotation_euler = (-1.25 * k, 0, 0)


def sleep(pb, t):
    """Asleep: folded down, the head resting forward, the tail curled round, slow deep breaths."""
    fold(pb, 1)
    br = wave(t)
    pb['chest'].scale = (1 + .05 * br, 1, 1 + .05 * br)
    pb['neck'].rotation_euler = (.3, 0, .25)
    pb['head'].rotation_euler = (.25 + .03 * br, 0, .15)
    pb['jaw'].rotation_euler = (.02, 0, 0)
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (-.1, 0, .45 + .02 * br)


def alert(pb, t):
    """Frozen, watching: up on its legs, neck raised, tail stiff; only a fast small breath moves. The client turns
    the head toward whoever it watches."""
    pb['hips'].location = (0, 0, -.035)
    pb['chest'].rotation_euler = (-.06, 0, 0)
    pb['neck'].rotation_euler = (-.3, 0, 0)
    pb['head'].rotation_euler = (.15, 0, 0)
    br = math.sin(2 * math.pi * t * 4)
    pb['chest'].scale = (1 + .02 * br, 1, 1 + .02 * br)
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (.25 - .05 * i, 0, 0)
    for s in 'LR':
        pb[f'thigh0{s}'].rotation_euler = (-.12, 0, 0)


def curl(pb, t):
    """Gone (hunted): a soft fold-down and curl, as if at rest, then held, while the client fades it out. Never a
    death: no twitching, nothing limp."""
    k = ease(min(1, t / .6))
    fold(pb, k)
    pb['neck'].rotation_euler = (.35 * k, 0, .45 * k)
    pb['head'].rotation_euler = (.3 * k, 0, .35 * k)
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (-.1 * k, 0, .55 * k)


CLIPS = {'idle': idle, 'walk': walk, 'stalk': stalk, 'lunge': lunge,
         'run': run, 'graze': graze, 'sleep': sleep, 'alert': alert, 'curl': curl}


# ---------- layers (skinned, morphing): fur, moss, spines, teeth ----------
def layers():
    fur_mat = L.slot_material('coat', os.path.join(TEX, 'fur.png'), alpha=True); fur_mat.name = 'coat:fur'
    moss_mat = L.slot_material('coat', os.path.join(TEX, 'moss.png'), alpha=True); moss_mat.name = 'coat:moss'
    layers = []
    items = []
    for co, n in L.surface_samples(lo, 2200, lambda c, n: c.z > .1 and c.y < .7, seed=3):
        d = (V(0, 1, -.15) - n * V(0, 1, -.15).dot(n)).normalized()
        items.append((co - n * .006, (d * .7 + n).normalized(), d.cross(n), .045, .055, (1, 1, 1), .25, rnd.random(), max(0, n.z)))
    layers.append(L.card_layer('coat:fur', items, fur_mat, segs=1))
    items = []
    for co, n in L.surface_samples(lo, 1400, lambda c, n: n.z > .3 and c.z > .3, seed=5):
        for k in range(2):
            dd = V((math.cos(k * 1.57 + co.x * 9), math.sin(k * 1.57 + co.x * 9), 0))
            g = .65 + .35 * noise.noise(co * 20)
            items.append((co - n * .004, n, dd.cross(n), .06, .05, (g, g, g), 0, rnd.random(), n.z))
    layers.append(L.card_layer('coat:moss', items, moss_mat, segs=1))
    sp_items = []
    for i in range(70):  # spines raked back along the ridge of the back
        t_ = rnd.random(); y = -.3 + .8 * t_; a_ = rnd.uniform(-1.0, 1.0)
        base, nrm = L.surface_point(lo, V(0, y, .36), V(math.sin(a_) * .8, 0, math.cos(a_)))
        d = (nrm * 1.1 + V(0, .7, 0)).normalized()
        ln = rnd.uniform(.08, .18)
        sp_items.append(([base - d * .02, base + d * ln * .5, base + d * ln], [.016, .008, .0015], rnd.random(), nrm.z))
    spines = L.tube_layer('layer:spines', sp_items, (1, 1, 1))
    # spines are painted dark at the root and pale at the tip (value painting), tinted by "accent"
    ca = spines.data.color_attributes['col']; roots = spines.data.attributes['_root']
    for i, v in enumerate(spines.data.vertices):
        ln = (v.co - V(roots.data[i].vector)).length
        val = ramp([(0, '#404040'), (.6, '#9a9a9a'), (1, '#ffffff')], min(1, ln / .14))
        ca.data[i].color = tuple(val) + (1,)
    spines.data.materials.append(L.slot_material('accent')); spines.data.materials[0].name = 'layer:spines'
    layers.append(spines)
    th_items = []
    for top, z in ((True, .418), (False, .385)):
        for sx in (-1, 1):
            for k in range(6):
                y = -.64 - .035 * k; x = sx * (.04 - .004 * k)
                p0 = V(x, y, z); p1 = p0 + V(0, -.004, -.022 if top else .016) * (1.4 if k == 1 else 1)
                th_items.append(([p0, p1], [.0055, .0008], rnd.random(), 1))
    teeth = L.tube_layer('layer:teeth', th_items, hexc('#ece4d8'))
    teeth.data.materials.append(L.slot_material('bone')); teeth.data.materials[0].name = 'layer:teeth'
    layers.append(teeth)
    return layers


# ---------- sockets ----------
def sockets(S):
    S.surface('back', SK['mid'] + V(0, 0, .02), (0, 0, 1))
    S.surface('back_front', SK['chest'], (0, -.1, 1))
    for sx, s in ((-1, 'L'), (1, 'R')):
        S.surface('shoulder' + s, SK['chest'] + V(.03 * sx, 0, 0), (.6 * sx, 0, 1))
        S.surface('head_top' + s, SK['head'] + V(.03 * sx, -.04, 0), (.4 * sx, -.4, 1), bone='head')
        S.surface('eyeA' + s, SK['head'], (sx, -.85, .35), bone='head', fwd=(sx * .5, -1, 0))
        S.surface('eyeB' + s, SK['head'] + V(0, .05, 0), (sx, -.35, .6), bone='head', fwd=(sx * .5, -1, 0))
        for k in range(3):
            f = SK[f'foot{k}{s}']
            S.add(f'foot{k}{s}', f + V(0, -.025, -.005), (0, 0, 1), f'shin{k}{s}', at=f)
    S.surface('tail_tip', SK['tail3'], (0, 1, .2), bone='tail3', fwd=(0, 1, 0))
    S.surface('nose', SK['nose'], (0, -1, 0), bone='head')


# ---------- parts (socket space: +Z out of the surface, -Y forward) ----------
PARTS = []  # filled by parts(); shell_part appends to it


def shell_base():
    shell = L.dome('shell', (0, 0, -.12), (.46, .52, .27), seg=64, rings=24, flare=.14, bottom=-.18)
    lo_s = L.light_copy(shell); L.densify(shell, 2)

    def plates(co):
        d, _ = noise.voronoi(co * 5.5, distance_metric='DISTANCE')
        return d[0], d[1]

    def sdisp(co, n):
        d0, d1 = plates(co)
        groove = 1 - sst(0, .07, d1 - d0)
        return -.011 * groove + .008 * (1 - min(1, d0 * 2.2)) + .0018 * math.sin(d0 * 90)
    L.displace(shell, sdisp)

    def scol(co, n):  # value painting: plates light, grooves dark, growth rings
        d0, d1 = plates(co)
        groove = 1 - sst(0, .06, d1 - d0)
        v = .55 + .35 * n.z + .15 * (1 - d0 * 2) + .08 * math.sin(d0 * 90)
        v *= 1 - .75 * groove
        return (v, v, v)
    paint(shell, scol)
    L.paint_edges(shell, .35, .4)
    L.bake_vertex_ao([shell], distance=.2)
    sh = L.bake_to_game([shell], [lo_s], 'kit_shell', TEX, 1024)
    sh.data.materials[0].name = 'slot:accent'
    return sh


def shell_part(sh, moss):
    if not moss:  # the bare shell shares the baked maps
        c = L.light_copy(sh); c.name = 'part:shell.dome'; PARTS.append(c)
        return
    objs = [sh]
    glow = []
    if moss:
        items = []
        for co, n in L.surface_samples(sh, 900, lambda c, n: n.z > .35 and c.z > 0, seed=3):
            if noise.noise(co * 6) + .25 < -.1:
                continue
            for k in range(2):
                dd = V((math.cos(k * 1.57 + co.x * 9), math.sin(k * 1.57 + co.x * 9), 0))
                g = .65 + .35 * noise.noise(co * 20)
                items.append((co - n * .004, n, dd.cross(n), .07, .055, (g, g, g), 0))
        mc = L.cards('moss', items, L.slot_material('coat', os.path.join(TEX, 'moss.png'), alpha=True), segs=1)
        objs.append(mc)
        r2 = random.Random(4)
        for co, n in L.surface_samples(sh, 7, lambda c, n: n.z > .7, seed=9):
            st = L.tube('stalk', [co - n * .01, co + n * .11], [.01, .008], seg=6, cap=False)
            paint(st, lambda c, nn: (1, 1, 1)); st.data.materials.append(L.slot_material('bone')); objs.append(st)
            cap = L.tube('cap', L.curve_pts(co + n * .1, co + n * .135, (0, 0, 0), 3), [.035, .03, .014], seg=12)
            g_ = r2.choice([1, .8, .6]); paint(cap, lambda c, nn, g_=g_: (g_, g_, g_)); glow.append(cap)
    ob = join(objs, 'part:shell.' + ('dome_moss' if moss else 'dome'))
    PARTS.append(ob)
    if glow:
        for g in glow:
            g.data.materials.append(L.slot_material('glow'))
        PARTS.append(join(glow, 'part:shell.dome_moss:glow'))



def parts(common):
    global PARTS
    PARTS = []
    SH = shell_base()
    shell_part(SH, False)
    shell_part(SH, True)

    # thistle burst: florets bursting out of a bud (value painted, tinted by accent)
    fmat = L.slot_material('accent', os.path.join(TEX, 'fur.png'), alpha=True)
    items = []
    for k in range(40):
        d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, 1)) + .3)).normalized()
        side = d.cross(V((0, 0, 1))) if abs(d.z) < .95 else d.cross(V((1, 0, 0)))
        g = .6 + .4 * rnd.random()
        items.append((V((0, 0, .03)), d, side.normalized(), .04, .07 * rnd.uniform(.8, 1.2), (g, g, g), 0))
    burst = L.cards('florets', items, fmat, segs=1)
    bud = L.tube('bud', [V((0, 0, -.01)), V((0, 0, .03))], [.03, .035], seg=10); paint(bud, lambda c, n: (1, 1, 1))
    bud.data.materials.append(L.slot_material('back'))
    PARTS.append(join([burst, bud], 'part:burst.thistle'))

    PARTS.extend(common)  # eyes (round, glow, stalk), cap, claw, feelers

    # borrowed mushroom cap (capcrab): a lavender dome with pale spots, glowing gills underneath
    cap = L.dome('cap', (0, 0, -.02), (.4, .4, .2), seg=48, rings=18, flare=.05, bottom=-.02)
    paint(cap, lambda co, n: (lambda v: (v, v, v))(min(1.6, (.55 + .35 * n.z) * (1 + 1.1 * sst(.3, .38, noise.noise(co * 9))))))  # pale spots
    cap.data.materials.append(L.slot_material('accent'))
    gill = L.disc('gill', (0, 0, -.022), .41, normal=(0, 0, -1), seg=40)  # the gill rim shows under the cap edge
    gill.data.materials.append(L.slot_material('glow2'))
    PARTS += [join([cap], 'part:shell.cap'), join([gill], 'part:shell.cap:glow')]

    # pincer arm (shoulder socket; reaches forward): arm, then a two-part pincer
    arm_pts = L.curve_pts((0, 0, 0), (.06, -.22, -.04), (.04, 0, .06), 5)
    pa = L.tube('arm', arm_pts, [.045, .042, .04, .038, .036], seg=8)
    pa_tip = V(arm_pts[-1])
    p1 = L.tube('claw1', L.curve_pts(pa_tip, pa_tip + V(.01, -.12, .02), (0, 0, .02), 5), [.06, .065, .05, .03, .008], seg=12)
    p2 = L.tube('claw2', L.curve_pts(pa_tip + V(.015, -.01, -.02), pa_tip + V(.03, -.09, -.04), (0, 0, -.01), 4), [.03, .03, .02, .006], seg=10)
    for o_ in (pa, p1, p2):
        paint(o_, lambda c, n: (.6 + .4 * max(0, n.z),) * 3); o_.data.materials.append(L.slot_material('back'))
    PARTS.append(join([pa, p1, p2], 'part:claw.pincer'))
    return PARTS


if __name__ == '__main__':
    L.plan.build(globals())
