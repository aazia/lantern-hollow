"""Body plan: FLUTTER (four-winged night fliers: luna moth, lampwing, and new species built on
them). Builds assets/src/models/creatures/kit-flutter.glb. See plans/hexapod.py and genkit.py.

- body: fuzzy thorax, abdomen and head (metaballs, bound to the skeleton)
- morphs: plump, long (abdomen), head
- coat: fur (short, dense)
- parts: wings.luna and wings.round (fore + hind on flapping bones; tintable mask paintings:
  R value, G leading edge, B eyespot rings; glowing spots), lure.lamp (a three-bone swinging
  lure), legs.tucked, + common (eyes, feathery antennae, caps)
- clips: rest, fly

Run: blender -b -P tools/blender/plans/flutter.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys, random
from mathutils import noise
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from kit import sst, paint, join
import creature_kit as ck
import genkit as gk
V = gk.V
ease, wave = ck.ease, ck.wave

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
PLAN = 'flutter'
rnd = random.Random(11)
Z0 = .56  # wing root height

# ---------- neutral skeleton (faces -Y) ----------
nodes = [('tip', (0, .3, .51), .03, .03), ('abd', (0, .14, .525), .05, .045), ('waist', (0, .06, .54), .055, .05),
         ('thorax', (0, -.02, .55), .07, .065), ('neck', (0, -.08, .55), .05, .05), ('head', (0, -.12, .56), .045, .045), ('face', (0, -.15, .57), .03, .03)]
edges = [('tip', 'abd'), ('abd', 'waist'), ('waist', 'thorax'), ('thorax', 'neck'), ('neck', 'head'), ('head', 'face')]
SK = gk.Skeleton(nodes, edges)


def m_plump(t):
    gk.scale_rad(t, ['abd', 'waist', 'thorax'], 1.45); gk.scale_rad(t, ['tip', 'neck', 'head'], 1.3)


def m_long(t):
    for n, k in (('abd', 1.5), ('tip', 1.6)):
        w = t['waist']; t.pos[t.idx[n]] = w + (t[n] - w) * k


def m_head(t):
    gk.scale_rad(t, ['head', 'face'], 1.5); gk.shift(t, ['face'], (0, -.015, 0))


MORPHS = gk.make_morphs(SK, [('plump', m_plump), ('long', m_long), ('head', m_head)])

BALLS = [((0, -.03, .55), .07), ((0, .05, .54), .06), ((0, .14, .525), .055, (.9, 1.5, .85)), ((0, .25, .515), .035), ((0, -.11, .56), .045)]


def belly(co, n):  # the collar between thorax and head, and the underside
    return max(sst(-.07, -.095, co.y) * sst(-.125, -.105, co.y), .7 * sst(-.1, -.6, n.z))


lo = gk.detail_body(SK, 'thorax', None, belly, 'kit_' + PLAN, TEX, balls=BALLS, voxel=.014, ao_dist=.06, size=512)

# ---------- rig ----------
BONES = [('body', 'waist', 'neck', None), ('abdomen', 'waist', 'tip', 'body'), ('head', 'neck', 'face', 'body')]
bones = [(bn, SK[h], SK[t], par) for bn, h, t, par in BONES]
for sx, s in ((-1, 'L'), (1, 'R')):
    # wing bones point forward along the root, so rolling them (Y rotation) is the flap hinge
    bones += [('fore' + s, V(.03 * sx, .02, Z0), V(.03 * sx, -.1, Z0), 'body'), ('hind' + s, V(.03 * sx, .12, Z0 - .008), V(.03 * sx, .02, Z0 - .008), 'body'),
              ('ant' + s, V(.025 * sx, -.14, .59), V(.13 * sx, -.38, .77), 'head')]
LURE = [V(p) for p in ck.curve_pts((0, -.14, .6), (0, -.34, .56), (0, -.02, .16), 10)]
bones += [('lure1', LURE[0], LURE[5], 'head'), ('lure2', LURE[5], LURE[9], 'lure1'), ('bulb', LURE[9], LURE[9] + V(0, -.01, -.08), 'lure2')]


def set_wings(pb, fore, hind):
    for s, sg in (('L', -1), ('R', 1)):
        pb['fore' + s].rotation_euler = (0, sg * fore, 0)
        pb['hind' + s].rotation_euler = (0, sg * hind, 0)


def lure(pb, t, amp):  # the bulb swings like a lantern on a string, lagging the head
    pb['lure1'].rotation_euler = (amp * .3 * wave(t, -.05), 0, amp * .2 * wave(t, .2))
    pb['lure2'].rotation_euler = (amp * .5 * wave(t, -.15), 0, amp * .3 * wave(t, .1))
    pb['bulb'].rotation_euler = (amp * .7 * wave(t, -.25), 0, amp * .4 * wave(t, 0))


def rest(pb, t):
    b = wave(t)
    set_wings(pb, .06 + .1 * b, .04 + .08 * wave(t, -.06))
    pb['abdomen'].rotation_euler = (.04 * wave(t, -.1), 0, 0)
    pb['body'].scale = (1 + .02 * b, 1, 1 + .02 * b)
    tw = 0
    for t0 in (.3, .36, .72):  # antennae: still, a quick twitch, still again
        u = (t - t0) / .06
        if 0 < u < 1:
            tw += math.sin(math.pi * u)
    for s, sg in (('L', 1), ('R', -1)):
        pb['ant' + s].rotation_euler = (.25 * tw, 0, sg * .1 * tw)
    lure(pb, t * 2, .6)


def fly(pb, t):
    a = 2 * math.pi * t * 2  # two slow, floaty wingbeats per loop
    stroke = math.sin(a) + .25 * math.sin(2 * a)  # quick downstroke, slower lift
    set_wings(pb, .25 + .8 * stroke, .2 + .7 * math.sin(a - .5))  # hindwings lag
    pb['body'].location = (0, 0, .03 * math.sin(a + 1.4))
    pb['body'].rotation_euler = (.12 * math.sin(a + 2), 0, .05 * math.sin(a / 2))
    pb['abdomen'].rotation_euler = (.12 * math.sin(a - 1), 0, 0)
    for s in 'LR':
        pb['ant' + s].rotation_euler = (-.15 + .08 * math.sin(a - .8), 0, 0)
    lure(pb, t * 2, 1.0)


CLIPS = {'rest': rest, 'fly': fly}
arm = ck.rig('kit_' + PLAN, bones, [lo], CLIPS)

# ---------- coat ----------
fur = gk.fur_coat(lo, TEX, 1000, lambda c, n: True, flow=(0, 1, -.2), size=(.034, .032), lie=.6, curl=.1, seed=4)
layers = [fur]
for L in layers:
    gk.transfer_weights(lo, L, arm)
for ob in [lo] + layers:
    gk.add_morphs(ob, SK, MORPHS)

# ---------- sockets ----------
S = gk.Sockets(SK, MORPHS, lo, BONES)
for sx, s in ((-1, 'L'), (1, 'R')):
    S.add('fore' + s, V(0, 0, Z0), (0, 0, 1), 'fore' + s)
    S.add('hind' + s, V(0, 0, Z0 - .008), (0, 0, 1), 'hind' + s)
    S.add('ant' + s, V(.025 * sx, -.14, .59), (0, 0, 1), 'ant' + s, fwd=(.4 * sx, -1, 0))
    S.surface('eyeA' + s, SK['head'], (sx, -.7, .1), bone='head', fwd=(sx * .5, -1, 0))
S.add('under', V(0, -.02, .5), (0, 0, 1), 'body')
S.add('lure', LURE[0], (0, 0, 1), 'lure1'); S.add('lure2', LURE[5], (0, 0, 1), 'lure2'); S.add('bulb', LURE[9], (0, 0, 1), 'bulb')
S.surface('back', SK['thorax'], (0, 0, 1))
S.surface('tail_tip', SK['tip'], (0, 1, -.1), bone='abdomen', fwd=(0, 1, 0))
S.surface('nose', SK['face'], (0, -1, .2), bone='head')

# ---------- parts (socket space: +Z up out of the surface, -Y forward; built for the right side) ----------
PARTS = gk.common_parts(TEX, eye_tex='eye_moth.png')
WINGS = {
    'luna': (dict(box=(0, -.24, .56, .12), spot=(.3, -.07, .036)), dict(box=(0, .0, .37, .82), spot=(.19, .16, .03)),
             lambda x, y: -.05 * (x / .5) ** 2 - .05 * max(0, y - .3) ** 2 + .01 * math.sin(min(1, x / .5) * math.pi), .5),
    'round': (dict(box=(0, -.3, .6, .12), spot=(.38, -.13, .055)), dict(box=(0, 0, .43, .43), spot=(.25, .22, .035)),
              lambda x, y: .22 * x - .12 * (x / .55) ** 3, .55),
}
for shape, (FORE, HIND, zf, spot_k) in WINGS.items():
    for kind, spec, dz, glow_slot in (('fore', FORE, 0, 'glow'), ('hind', HIND, -.008, 'glow2')):
        w = ck.wing_plane(kind, spec['box'], 1, os.path.join(TEX, f'wingmask_{shape}_{kind}.png'), lambda x, y: zf(x, y))
        w.data.materials.clear(); w.data.materials.append(gk.slot_material('wing', os.path.join(TEX, f'wingmask_{shape}_{kind}.png'), alpha=True))
        x, y, r = spec['spot']; z = zf(x, y)
        spots = [ck.disc('spot', (x, y, z + .0025 * side), r * spot_k, col=(1, 1, 1)) for side in (1, -1)]
        for d in spots:
            d.data.materials.append(gk.slot_material(glow_slot))
        at = '' if kind == 'fore' else '@hind'
        PARTS.append(join([w], f'part:wings.{shape}{at}'))
        PARTS.append(join(spots, f'part:wings.{shape}{at}:glow'))

# tucked legs (three pairs under the thorax)
legs = []
for sx in (-1, 1):
    for y in (-.07, -.02, .03):
        lg = ck.tube('leg', ck.curve_pts((.025 * sx, y + .02, .015), (.065 * sx, y - .01, -.035), (.025 * sx, 0, .02), 5), [.007, .006, .005, .004, .003], seg=6)
        paint(lg, lambda c, n: (.6 + .4 * max(0, n.z),) * 3); lg.data.materials.append(gk.slot_material('accent')); legs.append(lg)
PARTS.append(join(legs, 'part:legs.tucked'))

# the lamp lure: stalk in two pieces on lure1/lure2, glowing bulb on its own bone
s1 = ck.tube('lure', [p - LURE[0] for p in LURE[:6]], [.012 - .0007 * i for i in range(6)], seg=8, cap=False)
s2 = ck.tube('lure', [p - LURE[5] for p in LURE[5:]], [.012 - .0007 * i for i in range(5, 10)], seg=8)
for s_ in (s1, s2):
    paint(s_, lambda c, n: (.75 + .25 * max(0, n.z),) * 3); s_.data.materials.append(gk.slot_material('belly'))
bulb = ck.tube('bulb', ck.curve_pts(V(0, -.005, -.015), V(0, -.01, -.075), (0, 0, 0), 5), [.02, .034, .036, .028, .01], seg=14)
paint(bulb, lambda c, n: (1, 1, 1)); bulb.data.materials.append(gk.slot_material('glow'))
PARTS += [join([s1], 'part:lure.lamp'), join([s2], 'part:lure.lamp@lure2'), join([bulb], 'part:lure.lamp@bulb:glow')]

gk.finish(PLAN, arm, lo, layers, PARTS, SK, MORPHS, BONES, S, CLIPS, OUT, extra=dict(neutralLength=.5, legs=6, flies=True))
