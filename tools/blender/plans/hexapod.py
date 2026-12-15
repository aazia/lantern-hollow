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

Run: blender -b -P tools/blender/plans/hexapod.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys, random
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from kit import hexc, mix, ramp, sst, paint, join
import creature_kit as ck
import genkit as gk
def V(*a):  # V(x, y, z) or V((x, y, z)) or V(vector)
    return Vector(a[0] if len(a) == 1 else a)
ease, wave = ck.ease, ck.wave

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
PLAN = 'hexapod'
rnd = random.Random(7)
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
SK = gk.Skeleton(nodes, edges)
SPINE = ['tail1', 'hips', 'mid', 'chest', 'neck']
FRONT = ['head', 'snout', 'nose', 'jaw1', 'jaw2']
TAIL = ['tail2', 'tail3']


def legs_of(spine_node):
    return [n for n in SK.names if n[:-2] in ('hip', 'knee', 'foot') and LEGY[int(n[-2])][1] == spine_node]


def shift(t, names, d):
    for n in names:
        t.pos[t.idx[n]] = t[n] + V(d)


def scale_rad(t, names, k):
    for n in names:
        i = t.idx[n]; t.rad[i] = (t.rad[i][0] * k, t.rad[i][1] * k)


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


MORPHS = {}
for name, fn in (('long', morph_long), ('girth', morph_girth), ('legs', morph_legs), ('neck', morph_neck), ('head', morph_head), ('snout', morph_snout), ('tail', morph_tail)):
    t = SK.copy(); fn(t); MORPHS[name] = t

# ---------- body, detail and bake ----------
body = ck.skin_mesh('body', SK.nodes(), SK.edge_index_pairs(), root=SK.idx['mid'], subdiv=2, smooth=.6)
lo = ck.light_copy(body)
ck.densify(body, 2)


def disp(co, n):
    out = .0006 * noise.noise(co * 90)  # fine leathery grain
    out += .0035 * math.sin(co.y * 150) * sst(-.36, -.42, co.y) * sst(-.5, -.44, co.y)  # neck folds
    for k, (y, _) in LEGY.items():  # folds where legs meet the body
        for sx in (-1, 1):
            d = (co - V(.13 * sx, y, .3)).length
            out += .003 * math.sin(d * 160) * sst(.09, .05, d)
    return out


ck.displace(body, disp)
paint(body, lambda co, n: (1, 1, 1))
ck.bake_vertex_ao([body], distance=.15)
cv = ck.curvature(body)
ca = body.data.color_attributes['col']
for i, v in enumerate(body.data.vertices):
    ao = ca.data[i].color[0]
    co, n = v.co, v.normal
    belly = sst(.0, -.55, n.z) * sst(.38, .3, co.z) * sst(.17, .11, abs(co.x)) * sst(.1, .17, co.z)  # torso underside only, not legs
    ca.data[i].color = (ao, sst(.0, .5, cv[i]), belly, 1)
lo = ck.bake_to_game([body], [lo], 'kit_' + PLAN, TEX, 1024)
lo.name = 'body'

# ---------- rig ----------
BONES = [('hips', 'hips', 'mid', None), ('chest', 'mid', 'chest', 'hips'), ('neck', 'chest', 'head', 'chest'), ('head', 'head', 'nose', 'neck'),
         ('jaw', 'jaw1', 'jaw2', 'head'), ('tail1', 'hips', 'tail1', 'hips'), ('tail2', 'tail1', 'tail2', 'tail1'), ('tail3', 'tail2', 'tail3', 'tail2')]
for k, (y, par) in LEGY.items():
    for s in 'LR':
        BONES += [(f'thigh{k}{s}', f'hip{k}{s}', f'knee{k}{s}', 'chest' if k == 0 else 'hips'), (f'shin{k}{s}', f'knee{k}{s}', f'foot{k}{s}', f'thigh{k}{s}')]
bones = [(bn, SK[h], SK[t], par) for bn, h, t, par in BONES]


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


arm = ck.rig('kit_' + PLAN, bones, [lo], {'idle': idle, 'walk': walk, 'stalk': stalk, 'lunge': lunge})

# ---------- layers (skinned, morphing): fur, moss, spines, teeth ----------
fur_mat = gk.slot_material('coat', os.path.join(TEX, 'fur.png'), alpha=True); fur_mat.name = 'coat:fur'
moss_mat = gk.slot_material('coat', os.path.join(TEX, 'moss.png'), alpha=True); moss_mat.name = 'coat:moss'
layers = []
items = []
for co, n in ck.surface_samples(lo, 2200, lambda c, n: c.z > .1 and c.y < .7, seed=3):
    d = (V(0, 1, -.15) - n * V(0, 1, -.15).dot(n)).normalized()
    items.append((co - n * .006, (d * .7 + n).normalized(), d.cross(n), .045, .055, (1, 1, 1), .25, rnd.random(), max(0, n.z)))
layers.append(gk.card_layer('coat:fur', items, fur_mat, segs=1))
items = []
for co, n in ck.surface_samples(lo, 1400, lambda c, n: n.z > .3 and c.z > .3, seed=5):
    for k in range(2):
        dd = V((math.cos(k * 1.57 + co.x * 9), math.sin(k * 1.57 + co.x * 9), 0))
        g = .65 + .35 * noise.noise(co * 20)
        items.append((co - n * .004, n, dd.cross(n), .06, .05, (g, g, g), 0, rnd.random(), n.z))
layers.append(gk.card_layer('coat:moss', items, moss_mat, segs=1))
sp_items = []
for i in range(70):  # spines raked back along the ridge of the back
    t_ = rnd.random(); y = -.3 + .8 * t_; a_ = rnd.uniform(-1.0, 1.0)
    base, nrm = gk.surface_point(lo, V(0, y, .36), V(math.sin(a_) * .8, 0, math.cos(a_)))
    d = (nrm * 1.1 + V(0, .7, 0)).normalized()
    L = rnd.uniform(.08, .18)
    sp_items.append(([base - d * .02, base + d * L * .5, base + d * L], [.016, .008, .0015], rnd.random(), nrm.z))
spines = gk.tube_layer('layer:spines', sp_items, (1, 1, 1))
# spines are painted dark at the root and pale at the tip (value painting), tinted by "accent"
ca = spines.data.color_attributes['col']; roots = spines.data.attributes['_root']
for i, v in enumerate(spines.data.vertices):
    L = (v.co - V(roots.data[i].vector)).length
    val = ramp([(0, '#404040'), (.6, '#9a9a9a'), (1, '#ffffff')], min(1, L / .14))
    ca.data[i].color = tuple(val) + (1,)
spines.data.materials.append(gk.slot_material('accent')); spines.data.materials[0].name = 'layer:spines'
layers.append(spines)
th_items = []
for top, z in ((True, .418), (False, .385)):
    for sx in (-1, 1):
        for k in range(6):
            y = -.64 - .035 * k; x = sx * (.04 - .004 * k)
            p0 = V(x, y, z); p1 = p0 + V(0, -.004, -.022 if top else .016) * (1.4 if k == 1 else 1)
            th_items.append(([p0, p1], [.0055, .0008], rnd.random(), 1))
teeth = gk.tube_layer('layer:teeth', th_items, hexc('#ece4d8'))
teeth.data.materials.append(gk.slot_material('bone')); teeth.data.materials[0].name = 'layer:teeth'
layers.append(teeth)
for L in layers:
    gk.transfer_weights(lo, L, arm)

# ---------- morphs on the body and every layer ----------
for ob in [lo] + layers:
    gk.add_morphs(ob, SK, MORPHS)

# ---------- sockets ----------
def bone_for(point):
    b = gk.lattice_bind(SK, [point])[0][0]
    a, c = SK.edges[b[0]]
    for bn, h, t_, par in BONES:
        if {h, t_} == {a, c}:
            return bn
    for bn, h, t_, par in BONES:  # edges from the spine to the hip belong to the thigh's parent
        if t_ in (a, c) or h in (a, c):
            return bn
    return 'hips'


SOCKETS = {}


def socket(name, origin, direction, bone=None, fwd=(0, -1, 0)):
    p, n = gk.surface_point(lo, V(origin), V(direction))
    SOCKETS[name] = dict(bone=bone or bone_for(p), pos=list(p), normal=list(n.normalized()), fwd=list(fwd), morph=gk.point_deltas(SK, MORPHS, p))


socket('back', SK['mid'] + V(0, 0, .02), (0, 0, 1))
socket('back_front', SK['chest'], (0, -.1, 1))
for sx, s in ((-1, 'L'), (1, 'R')):
    socket('shoulder' + s, SK['chest'] + V(.03 * sx, 0, 0), (.6 * sx, 0, 1))
    socket('head_top' + s, SK['head'] + V(.03 * sx, -.04, 0), (.4 * sx, -.4, 1), bone='head')
    socket('eyeA' + s, SK['head'], (sx, -.85, .35), bone='head', fwd=(sx * .5, -1, 0))
    socket('eyeB' + s, SK['head'] + V(0, .05, 0), (sx, -.35, .6), bone='head', fwd=(sx * .5, -1, 0))
    for k in range(3):
        f = SK[f'foot{k}{s}']
        SOCKETS[f'foot{k}{s}'] = dict(bone=f'shin{k}{s}', pos=list(f + V(0, -.025, -.005)), normal=[0, 0, 1], fwd=[0, -1, 0], morph=gk.point_deltas(SK, MORPHS, f))
socket('tail_tip', SK['tail3'], (0, 1, .2), bone='tail3', fwd=(0, 1, 0))
socket('nose', SK['nose'], (0, -1, 0), bone='head')

# ---------- parts (socket space: +Z out of the surface, -Y forward) ----------
PARTS = []


def shell_base():
    shell = ck.dome('shell', (0, 0, -.12), (.46, .52, .27), seg=64, rings=24, flare=.14, bottom=-.18)
    lo_s = ck.light_copy(shell); ck.densify(shell, 2)

    def plates(co):
        d, _ = noise.voronoi(co * 5.5, distance_metric='DISTANCE')
        return d[0], d[1]

    def sdisp(co, n):
        d0, d1 = plates(co)
        groove = 1 - sst(0, .07, d1 - d0)
        return -.011 * groove + .008 * (1 - min(1, d0 * 2.2)) + .0018 * math.sin(d0 * 90)
    ck.displace(shell, sdisp)

    def scol(co, n):  # value painting: plates light, grooves dark, growth rings
        d0, d1 = plates(co)
        groove = 1 - sst(0, .06, d1 - d0)
        v = .55 + .35 * n.z + .15 * (1 - d0 * 2) + .08 * math.sin(d0 * 90)
        v *= 1 - .75 * groove
        return (v, v, v)
    paint(shell, scol)
    ck.paint_edges(shell, .35, .4)
    ck.bake_vertex_ao([shell], distance=.2)
    sh = ck.bake_to_game([shell], [lo_s], 'kit_shell', TEX, 1024)
    sh.data.materials[0].name = 'slot:accent'
    return sh


def shell_part(sh, moss):
    if not moss:  # the bare shell shares the baked maps
        c = ck.light_copy(sh); c.name = 'part:shell.dome'; PARTS.append(c)
        return
    objs = [sh]
    glow = []
    if moss:
        items = []
        for co, n in ck.surface_samples(sh, 900, lambda c, n: n.z > .35 and c.z > 0, seed=3):
            if noise.noise(co * 6) + .25 < -.1:
                continue
            for k in range(2):
                dd = V((math.cos(k * 1.57 + co.x * 9), math.sin(k * 1.57 + co.x * 9), 0))
                g = .65 + .35 * noise.noise(co * 20)
                items.append((co - n * .004, n, dd.cross(n), .07, .055, (g, g, g), 0))
        mc = ck.cards('moss', items, gk.slot_material('coat', os.path.join(TEX, 'moss.png'), alpha=True), segs=1)
        objs.append(mc)
        r2 = random.Random(4)
        for co, n in ck.surface_samples(sh, 7, lambda c, n: n.z > .7, seed=9):
            st = ck.tube('stalk', [co - n * .01, co + n * .11], [.01, .008], seg=6, cap=False)
            paint(st, lambda c, nn: (1, 1, 1)); st.data.materials.append(gk.slot_material('bone')); objs.append(st)
            cap = ck.tube('cap', ck.curve_pts(co + n * .1, co + n * .135, (0, 0, 0), 3), [.035, .03, .014], seg=12)
            g_ = r2.choice([1, .8, .6]); paint(cap, lambda c, nn, g_=g_: (g_, g_, g_)); glow.append(cap)
    ob = join(objs, 'part:shell.' + ('dome_moss' if moss else 'dome'))
    PARTS.append(ob)
    if glow:
        for g in glow:
            g.data.materials.append(gk.slot_material('glow'))
        PARTS.append(join(glow, 'part:shell.dome_moss:glow'))


SH = shell_base()
shell_part(SH, False)
shell_part(SH, True)

# thistle burst: florets bursting out of a bud (value painted, tinted by accent)
fmat = gk.slot_material('accent', os.path.join(TEX, 'fur.png'), alpha=True)
items = []
for k in range(40):
    d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, 1)) + .3)).normalized()
    side = d.cross(V((0, 0, 1))) if abs(d.z) < .95 else d.cross(V((1, 0, 0)))
    g = .6 + .4 * rnd.random()
    items.append((V((0, 0, .03)), d, side.normalized(), .04, .07 * rnd.uniform(.8, 1.2), (g, g, g), 0))
burst = ck.cards('florets', items, fmat, segs=1)
bud = ck.tube('bud', [V((0, 0, -.01)), V((0, 0, .03))], [.03, .035], seg=10); paint(bud, lambda c, n: (1, 1, 1))
bud.data.materials.append(gk.slot_material('back'))
PARTS.append(join([burst, bud], 'part:burst.thistle'))

# feelers: a soft whip, and a feathery antenna (two crossed cards)
f = ck.tube('feeler', ck.curve_pts((0, 0, 0), (0, -.3, .15), (0, -.06, .14), 10), [.016 - .0011 * i for i in range(10)], seg=8)
paint(f, lambda co, n: (.6 + .4 * n.z,) * 3); f.data.materials.append(gk.slot_material('belly'))
PARTS.append(join([f], 'part:feeler.whip'))
amat = gk.slot_material('accent', os.path.join(TEX, 'antenna_feather.png'), alpha=True)
af = ck.cards('antenna', [(V((0, 0, 0)), V((0, -1, .8)).normalized(), nrm, .085, .25, (1, 1, 1), -.12) for nrm in (V((0, .55, .8)).normalized(), V((1, 0, .2)).normalized())], amat, segs=4)
PARTS.append(join([af], 'part:feeler.feather'))

# claw
cl = ck.tube('claw', [V((0, 0, 0)), V((0, -.06, -.015))], [.012, .002], seg=5); paint(cl, lambda c, n: (1, 1, 1))
cl.data.materials.append(gk.slot_material('dark'))
PARTS.append(join([cl], 'part:claw.hook'))

# eyes: a round textured eye with a lid (in socket space it looks along -Y... we use +Z: out of the surface)
eparts, hl = ck.eye('eye', V((0, 0, 0)), .05, V((0, 0, 1)), os.path.join(TEX, 'eye_mossback.png'), lid_col=(1, 1, 1), lid=.35)
for o in eparts:
    if not o.data.materials or o.data.materials[0].name.startswith('eye'):
        if o.data.materials:
            o.data.materials[0].name = 'slot:eye'
    else:
        pass
for o in eparts:
    if not o.data.materials:
        o.data.materials.append(gk.slot_material('back'))
hl.data.materials.append(gk.slot_material('white'))
PARTS.append(join(eparts, 'part:eye.round'))
PARTS.append(join([hl], 'part:eye.round:glow'))
r = .022
e = ck.tube('eye', [V((0, 0, -r)), V((0, 0, -r * .5)), V((0, 0, r * .5)), V((0, 0, r))], [r * .3, r * .9, r * .9, r * .3], seg=12)
paint(e, lambda co, n: (1, 1, 1)); e.data.materials.append(gk.slot_material('eyeglow'))
pu = ck.tube('pupil', [V((0, -r * .6, r * 1.02)), V((0, r * .6, r * 1.02))], [r * .14, r * .14], seg=6)
paint(pu, lambda co, n: hexc('#140808')); pu.data.materials.append(gk.slot_material('dark'))
PARTS.append(join([pu], 'part:eye.glow'))
PARTS.append(join([e], 'part:eye.glow:glow'))

# a single glowing cap (sprinkle on backs)
st = ck.tube('stalk', [V((0, 0, -.01)), V((0, 0, .1))], [.01, .008], seg=6, cap=False); paint(st, lambda c, n: (1, 1, 1)); st.data.materials.append(gk.slot_material('bone'))
cp = ck.tube('cap', ck.curve_pts(V((0, 0, .095)), V((0, 0, .13)), (0, 0, 0), 3), [.035, .03, .014], seg=12); paint(cp, lambda c, n: (1, 1, 1)); cp.data.materials.append(gk.slot_material('glow'))
PARTS.append(join([st], 'part:cap.glow'))
PARTS.append(join([cp], 'part:cap.glow:glow'))

for o in PARTS:  # park parts away from the body in the file; the runtime re-places them
    o.location = (0, 0, 0)

# ---------- extras and export ----------
feet_drop = {m: min(MORPHS[m][f'foot{k}{s}'].z - SK[f'foot{k}{s}'].z for k in range(3) for s in 'LR') for m in MORPHS}
gk.write_extras(arm, dict(plan=PLAN, version=1, morphs=list(MORPHS), feetDrop=feet_drop,
                          bones=gk.bone_deltas(SK, MORPHS, BONES), sockets=SOCKETS,
                          clips=['idle', 'walk', 'stalk', 'lunge'], legs=6))
ck.export(os.path.join(OUT, f'kit-{PLAN}.glb'), [arm, lo] + layers + PARTS, extras=True)
