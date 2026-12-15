"""Lampwing (pollinator): a plump, dusky-violet night flier with round wings, glowing lamp
spots, and a glowing lure that dangles from its head on a stalk, like a tiny lantern. It
carries spores between the giant caps. Useful alive: a few in a jar make a lamp. Design
size: about 0.45 m wingspan. Faces -Y.

Run: blender -b -P tools/blender/creatures/lampwing.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys, random
from mathutils import Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import hexc, mix, ramp, sst, paint, join
import creature_kit as ck
V = ck.V
ease, wave = ck.ease, ck.wave

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
NAME = 'lampwing'
rnd = random.Random(21)
Z0 = .6

FORE = dict(box=(0, -.3, .6, .12), spot=(.38, -.13, .055), z=Z0)   # = LAMP_FORE / LAMP_HIND in creature_tex.py
HIND = dict(box=(0, 0, .43, .43), spot=(.25, .22, .035), z=Z0 - .01)


def zf(spec):  # wings held up in a shallow V, tips curling down a touch
    return lambda x, y: spec['z'] + .22 * x - .12 * (x / .55) ** 3


wings, glow = {}, []
for sx, s in ((-1, 'L'), (1, 'R')):
    wings['fore' + s] = ck.wing_plane('fore' + s, FORE['box'], sx, os.path.join(TEX, 'lamp_fore.png'), zf(FORE))
    wings['hind' + s] = ck.wing_plane('hind' + s, HIND['box'], sx, os.path.join(TEX, 'lamp_hind.png'), zf(HIND))
    for spec, col in ((FORE, '#ffc070'), (HIND, '#7ff0e0')):
        x, y, r = spec['spot']; z = zf(spec)(x, y)
        for side in (1, -1):
            glow.append(ck.disc('spot', (sx * x, y, z + .003 * side), r * .55, col=hexc(col)))

# ---------- plump fuzzy body ----------
BALLS = [((0, -.03, .58), .1), ((0, .08, .56), .1), ((0, .2, .54), .085, (.95, 1.3, .9)), ((0, .32, .52), .05), ((0, -.14, .6), .075)]
body = ck.blob_mesh('body', BALLS, voxel=.016, smooth=6)
FUR = lambda co: mix(ramp([(0, '#3a2848'), (1, '#c8a0c0')], sst(.45, .7, co.z)), hexc('#f0c8a8'), .6 * sst(-.1, -.16, co.y))  # peach face
for_body = lambda co: [c * (.85 + .3 * ((math.sin(co.y * 60) + 1) / 2)) if co.y > .05 else c for c in FUR(co)]  # banded abdomen
paint(body, lambda co, n: for_body(co))
fmat = ck.textured_material('fur', os.path.join(TEX, 'fur.png'))
fur = []
for co, n in ck.surface_samples(body, 1000, lambda c, n: True, seed=6):
    d = (V(0, 1, -.2) - n * V(0, 1, -.2).dot(n)).normalized()
    fur.append((co - n * .008, (d * .6 + n).normalized(), d.cross(n), .045, rnd.uniform(.035, .05) * (1.4 if co.y < .0 else 1), for_body(co), .12))
parts = [body, ck.cards('fuzz', fur, fmat, segs=2)]
amat = ck.textured_material('antenna', os.path.join(TEX, 'antenna_feather.png'))
ants = []
for sx in (-1, 1):
    base = V(.035 * sx, -.18, .64); d = V(.6 * sx, -1, .5).normalized()
    for nrm in (V(0, .4, .9), V(sx, 0, .3)):
        ants.append((base, d, nrm.normalized(), .1, .17, hexc('#e8b8a0'), -.2))
    eparts, hl = ck.eye('eye', (.05 * sx, -.19, .595), .026, (sx, -.6, .1), os.path.join(TEX, 'eye_moth.png'))
    parts += eparts; glow.append(hl)
    for y in (-.08, -.01, .06):
        lg = ck.tube('leg', ck.curve_pts((.04 * sx, y, .5), (.1 * sx, y - .03, .43), (.03 * sx, 0, .03), 5), [.01, .008, .007, .005, .004], seg=6)
        paint(lg, lambda c, n: ramp([(0, '#2a1a38'), (1, '#8a6a98')], .5 + .5 * n.z)); parts.append(lg)
parts.append(ck.cards('antennae', ants, amat, segs=3))
# the lure: a soft stalk arching forward from the top of the head, ending in a glowing bulb
LURE = ck.curve_pts((0, -.16, .66), (0, -.36, .62), (0, -.02, .16), 10)
stalk = ck.tube('lure', LURE, [.012 - .0007 * i for i in range(10)], seg=8)
paint(stalk, lambda c, n: ramp([(0, '#6a4a7a'), (1, '#f0c8a8')], sst(-.2, -.36, c.y)))
parts.append(stalk)
bulb = ck.tube('bulb', ck.curve_pts(LURE[-1] + V(0, -.005, -.015), LURE[-1] + V(0, -.01, -.075), (0, 0, 0), 5), [.02, .034, .036, .028, .01], seg=14)
paint(bulb, lambda c, n: hexc('#ffd890')); glow.append(bulb)
for o in parts + glow:
    ck.vc_material(o)
model = join(parts, NAME)
glow_ob = join(glow, NAME + '_glow')

# ---------- rig ----------
bones = [('body', (0, .12, .56), (0, -.1, .58), None), ('abdomen', (0, .08, .56), (0, .36, .52), 'body'), ('head', (0, -.1, .58), (0, -.2, .62), 'body'),
         ('lure1', (0, -.16, .66), (0, -.27, .7), 'head'), ('lure2', (0, -.27, .7), (0, -.36, .62), 'lure1'), ('bulb', (0, -.36, .62), (0, -.37, .54), 'lure2')]
for sx, s in ((-1, 'L'), (1, 'R')):
    bones += [(f'fore{s}', (.04 * sx, .02, Z0), (.04 * sx, -.1, Z0), 'body'), (f'hind{s}', (.04 * sx, .12, Z0 - .01), (.04 * sx, .02, Z0 - .01), 'body'),
              (f'ant{s}', (.035 * sx, -.18, .64), (.13 * sx, -.34, .72), 'head')]


def body_bone(co):
    if co.z > .62 and co.y < -.2 and abs(co.x) < .03 or co.y < -.3:  # lure stalk and bulb
        t = sst(-.16, -.36, co.y)
        return {'lure1': max(0, 1 - 2 * t), 'lure2': 1 - abs(2 * t - 1), 'bulb': max(0, 2 * t - 1)} if co.y > -.34 else 'bulb'
    if abs(co.x) > .09 and co.y < -.14:
        return 'antL' if co.x < 0 else 'antR'
    if co.y < -.12:
        return 'head'
    return 'abdomen' if co.y > .1 else 'body'


def glow_bone(co):
    if abs(co.x) < .1:
        return body_bone(co)
    s = 'L' if co.x < 0 else 'R'
    return ('fore' if co.y < .02 else 'hind') + s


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
    set_wings(pb, .05 + .12 * b, .03 + .1 * wave(t, -.07))
    pb['abdomen'].rotation_euler = (.05 * wave(t, -.1), 0, 0)
    pb['body'].scale = (1 + .02 * b, 1, 1 + .02 * b)
    lure(pb, t * 2, .6)
    for s, sg in (('L', 1), ('R', -1)):
        pb['ant' + s].rotation_euler = (.1 * wave(t * 2, .3), 0, sg * .06 * wave(t, .1))


def fly(pb, t):
    a = 2 * math.pi * t * 3
    stroke = math.sin(a) + .25 * math.sin(2 * a)
    set_wings(pb, .2 + .9 * stroke, .15 + .75 * math.sin(a - .5))
    pb['body'].location = (0, 0, .035 * math.sin(a + 1.4))
    pb['body'].rotation_euler = (.1 * math.sin(a + 2), 0, 0)
    pb['abdomen'].rotation_euler = (.15 * math.sin(a - 1), 0, 0)
    lure(pb, t * 3, 1.0)


rigid = {model: body_bone, glow_ob: glow_bone}
for k, ob in wings.items():
    rigid[ob] = (lambda bn: (lambda co: bn))(k)
arm = ck.rig(NAME, bones, [], {'rest': rest, 'fly': fly}, rigid=rigid)
ck.export(os.path.join(OUT, NAME + '.glb'), [arm, model, glow_ob] + list(wings.values()))
