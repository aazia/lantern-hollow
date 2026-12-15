"""Puffhopper (small game, eats flowers and seedlings): a round, fluffy hopper with big hind
feet and two leafy fronds with glowing tips. Startled, it puffs up and bounces away,
scattering spores. The easy first hunt. Design size: about 0.35 m. Faces -Y.

Run: blender -b -P tools/blender/creatures/puffhopper.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys, random
from mathutils import Vector, noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import hexc, mix, ramp, sst, paint, join
import creature_kit as ck
V = ck.V
ease, wave = ck.ease, ck.wave

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
NAME = 'puffhopper'
rnd = random.Random(31)

BALLS = [((0, .02, .44), .32, (1, 1.05, .92)), ((0, -.2, .52), .2)]
for sx in (-1, 1):
    BALLS += [((.22 * sx, .12, .22), .14, (.85, 1.1, 1)), ((.22 * sx, -.02, .05), .075, (.85, 2, .5)), ((.12 * sx, -.24, .22), .055)]
body = ck.blob_mesh('body', BALLS, voxel=.034, smooth=8)


def col(co, n):
    c = ramp([(0, '#e8a8a0'), (.5, '#e8d0f0'), (1, '#c8b8f0')], .5 + .5 * n.z)
    c = mix(c, hexc('#fff4f0'), sst(-.2, -.4, co.y) * sst(.55, .35, co.z))  # pale muzzle and chest
    c = mix(c, hexc('#a890d8'), .5 * sst(.55, .75, co.z) * sst(-.1, .2, co.y))  # darker back
    for sx in (-1, 1):  # cheek blush
        c = mix(c, hexc('#ff9aa8'), .6 * math.exp(-((co - V(.17 * sx, -.33, .5)).length / .06) ** 2))
    return [x * (.92 + .14 * noise.noise(co * 30)) for x in c]


paint(body, col)
ck.bake_vertex_ao([body], distance=.15)
fmat = ck.textured_material('fur', os.path.join(TEX, 'fur.png'))
fur = []
for co, n in ck.surface_samples(body, 1800, lambda c, n: c.z > .09, seed=3):
    face = sst(-.3, -.38, co.y) * sst(.42, .56, co.z)  # shorter fur on the face so the eyes read
    d = (V(0, 1, .1) - n * V(0, 1, .1).dot(n)).normalized()
    L = rnd.uniform(.04, .06) * (1 - .55 * face)
    fur.append((co - n * .006, (d + n * .45).normalized(), d.cross(n), L * 1.1, L, col(co, n), .35))  # lying along the body
parts = [body, ck.cards('fluff', fur, fmat, segs=1)]
glow = []
for sx in (-1, 1):
    eparts, hl = ck.eye('eye', (.095 * sx, -.345, .585), .055, (.45 * sx, -1, .15), os.path.join(TEX, 'eye_mossback.png'), lid_col=hexc('#e8c8e8'), lid=.2)
    parts += eparts; glow.append(hl)
    # leafy fronds from the top of the head, arching back and drooping (green leaf cards)
parts.append(ck.tube('nose', [V(0, -.405, .525), V(0, -.425, .52)], [.022, .016], seg=10))
paint(parts[-1], lambda c, n: hexc('#8a4a5a'))
lmat = ck.textured_material('leaf', os.path.join(TEX, 'feather.png'))
fronds = []
TIPS = {}
for sx in (-1, 1):
    for k, (spread, L) in enumerate(((.25, .55), (.6, .4))):
        base = V(.05 * sx, -.16, .74); d = V(spread * sx, .75, .55).normalized(); nrm = V(0, -.4, 1).normalized()
        fronds.append((base, d, nrm, .2, L, ramp([(0, '#5a9a5a'), (1, '#b8e890')], .7 - .2 * k), .55))
        tip = base + d * L - nrm * .55 * L
        TIPS[(sx, k)] = tip
        glow.append(ck.tube('tip', [tip, tip + d * .02], [.022, .016], seg=10)); paint(glow[-1], lambda c, n: hexc('#d0ff9a'))
parts.append(ck.cards('fronds', fronds, lmat, segs=5))
for o in parts + glow:
    ck.vc_material(o)
model = join(parts, NAME)
glow_ob = join(glow, NAME + '_glow')

# ---------- rig ----------
bones = [('body', (0, .25, .4), (0, -.05, .45), None), ('head', (0, -.05, .45), (0, -.42, .55), 'body'), ('frondL', (-.05, -.16, .74), (-.2, .1, .82), 'head'),
         ('frondR', (.05, -.16, .74), (.2, .1, .82), 'head'), ('frondL2', (-.2, .1, .82), (-.3, .35, .6), 'frondL'), ('frondR2', (.2, .1, .82), (.3, .35, .6), 'frondR')]
for sx, s in ((-1, 'L'), (1, 'R')):
    bones += [(f'foot{s}', (.22 * sx, .1, .26), (.22 * sx, -.12, .04), 'body')]


def bone_of(co):
    s = 'L' if co.x < 0 else 'R'
    if co.z > .72 and co.y > -.2 or co.z > .6 and co.y > .1 and abs(co.x) > .12:  # fronds
        t = sst(-.1, .25, co.y)
        return {'frond' + s: 1 - t, 'frond' + s + '2': t}
    if co.z < .2 and abs(co.x) > .1:
        return 'foot' + s
    if co.y < -.12:
        return 'head'
    return 'body'


def fronds_follow(pb, t, amp, lag=.1):  # fronds trail the body's motion (overlap)
    for s, sg in (('L', 1), ('R', -1)):
        pb['frond' + s].rotation_euler = (amp * wave(t, -lag), 0, sg * amp * .3 * wave(t, -lag + .25))
        pb['frond' + s + '2'].rotation_euler = (amp * 1.4 * wave(t, -2 * lag), 0, 0)


def idle(pb, t):
    # sniff, sniff, look, settle; breathing
    br = wave(t * 2)
    pb['body'].scale = (1 + .03 * br, 1, 1 + .03 * br)
    sniff = sum(math.sin(math.pi * min(1, max(0, (t - t0) / .05))) for t0 in (.2, .27, .34))
    look = ease(min(1, max(0, (t - .5) / .08))) - ease(min(1, max(0, (t - .8) / .08)))
    pb['head'].rotation_euler = (-.08 * sniff, .15 * look, .3 * look)
    fronds_follow(pb, t, .12)


def hop(pb, t):
    # anticipation (crouch and squash), launch (stretch), air, land (squash), recover
    crouch = ease(min(1, t / .2)) - ease(min(1, max(0, (t - .2) / .06)))
    air = math.sin(math.pi * min(1, max(0, (t - .24) / .42)))
    land = ease(min(1, max(0, (t - .64) / .05))) - ease(min(1, max(0, (t - .7) / .2)))
    stretch = air * (1 - air) * 4 * sst(.24, .4, t) * (1 - sst(.5, .62, t))
    pb['body'].location = (0, 0, .06 * crouch + .05 * land - .32 * air)  # this bone's local z points down (checked in renders)
    pb['body'].scale = (1 + .12 * crouch + .16 * land - .08 * stretch, 1 + .15 * stretch, 1 - .14 * crouch - .18 * land + .1 * stretch)
    pb['body'].rotation_euler = (.25 * crouch - .3 * stretch + .2 * land, 0, 0)
    for s in 'LR':
        pb['foot' + s].rotation_euler = (-.6 * air - .3 * stretch + .3 * crouch, 0, 0)
    pb['head'].rotation_euler = (-.15 * stretch + .2 * land, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):  # fronds lag: down on take-off, up on landing, then settle
        pb['frond' + s].rotation_euler = (-.5 * stretch + .5 * land + .2 * air, 0, 0)
        pb['frond' + s + '2'].rotation_euler = (-.6 * stretch + .7 * land, 0, 0)


def puff(pb, t):
    # startled: freeze, PUFF up big, hold, slowly deflate
    up = ease(min(1, max(0, (t - .1) / .06)))
    down = ease(min(1, max(0, (t - .6) / .35)))
    k = up * (1 - down)
    pb['body'].scale = (1 + .35 * k, 1 + .3 * k, 1 + .35 * k)
    pb['head'].rotation_euler = (-.2 * k, 0, 0)
    for s, sg in (('L', 1), ('R', -1)):
        pb['frond' + s].rotation_euler = (-.9 * k, 0, sg * .4 * k)  # fronds stand straight up
        pb['frond' + s + '2'].rotation_euler = (-.6 * k, 0, 0)


arm = ck.rig(NAME, bones, [], {'idle': idle, 'hop': hop, 'puff': puff}, rigid={model: bone_of, glow_ob: bone_of})
ck.export(os.path.join(OUT, NAME + '.glb'), [arm, model, glow_ob])
