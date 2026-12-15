"""Thistlehound (predator, dangerous): a low, long, sinewy six-legged ambusher. Slate-teal
skin with rib ridges and a pale belly, a long head with a half-open jaw of pale teeth, four
glowing amber eyes that give it away at night, thistle spines down its back and purple
thistle bursts on its shoulders and tail tip. It lies still in tall grass and lunges.
Design size: about 1.7 m long. Faces -Y.

Run: blender -b -P tools/blender/creatures/thistlehound.py -- <out_dir> <texture_dir>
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
NAME = 'thistlehound'
rnd = random.Random(41)

# ---------- skeleton body ----------
spine = [((0, .98, .2), .015, .015), ((0, .78, .25), .035, .035), ((0, .54, .31), .065, .06), ((0, .3, .36), .14, .12), ((0, .05, .37), .15, .13),
         ((0, -.2, .4), .17, .15), ((0, -.4, .45), .09, .09), ((0, -.53, .47), .12, .1), ((0, -.72, .44), .07, .055), ((0, -.84, .43), .045, .038)]
nodes = list(spine); edges = [(i, i + 1) for i in range(len(spine) - 1)]
a = len(nodes)  # lower jaw hangs from the head, slightly open
nodes += [((0, -.66, .37), .055, .03), ((0, -.8, .37), .035, .022)]
edges += [(7, a), (a, a + 1)]
LEGS = []
for k, (y, si) in enumerate(((-.2, 5), (.04, 4), (.28, 3))):
    for sx in (-1, 1):
        a = len(nodes)
        hip, knee, foot = V(.12 * sx, y, .33), V(.2 * sx, y + .1, .18), V(.22 * sx, y - .02, .03)
        nodes += [(hip, .06, .06), (knee, .034, .034), (foot, .03, .024)]
        edges += [(si, a), (a, a + 1), (a + 1, a + 2)]
        LEGS.append((k, sx, hip, knee, foot))
body = ck.skin_mesh('body', nodes, edges, root=4, subdiv=2, smooth=.6)
lo_body = ck.light_copy(body)
ck.densify(body, 2)


def disp(co, n):
    out = .0004 * noise.noise(co * 80)  # leathery grain
    side = sst(.3, .7, abs(n.x)) * sst(-.3, .3, co.y) * (1 - sst(.4, .5, co.y))
    out += .01 * side * max(0, math.sin(co.y * 55)) ** 2  # ribs showing through
    out += .004 * math.sin(co.y * 150) * sst(-.36, -.42, co.y) * sst(-.5, -.44, co.y)  # neck folds
    for sx in (-1, 1):  # brow ridges over the eyes
        out += .012 * math.exp(-((co - V(.06 * sx, -.6, .5)).length / .03) ** 2)
    out += .006 * sst(.6, .9, n.z) * max(0, math.sin(co.x * 120))  # ridge lines along the back
    return out


ck.displace(body, disp)


def col(co, n):
    c = ramp([(0, '#7a7488'), (.45, '#2a4048'), (1, '#132028')], .5 + .5 * n.z)
    c = mix(c, hexc('#3a2a4a'), .55 * sst(.1, .5, noise.noise(co * V(4, 14, 4))) * sst(.3, .8, n.z))  # dusky stripes
    c = mix(c, hexc('#0a1218'), .5 * sst(-.66, -.8, co.y))  # dark muzzle
    c = mix(c, hexc('#5a2a3a'), .8 * sst(.395, .38, co.z) * sst(.36, .372, co.z) * sst(-.6, -.66, co.y))  # gums at the mouth line
    return c


paint(body, col)
ck.paint_edges(body, .4, .45)
ck.bake_vertex_ao([body], distance=.15)
lo = ck.bake_to_game([body], [lo_body], NAME, TEX, 1024)

# ---------- spines, thistle bursts, teeth, claws, eyes ----------
parts, glow = [], []
for i in range(54):  # thistle spines down the back, raked backward
    t = rnd.random(); y = -.3 + .78 * t; a_ = rnd.uniform(-1.0, 1.0)
    r = (.15 - .08 * t)
    base = V(math.sin(a_) * r * .9, y, .37 + math.cos(a_) * r * .85 - .04 * t)
    d = V(math.sin(a_) * .7, .7, math.cos(a_) * 1.1).normalized()
    L = rnd.uniform(.08, .18) * (1 - .4 * t)
    sp = ck.tube('sp', [base - d * .02, base + d * L * .5, base + d * L], [.016, .008, .0015], seg=6)
    paint(sp, lambda co, n, b=base, L=L: ramp([(0, '#2a1838'), (.6, '#7a4aa0'), (1, '#f0d8ff')], (co - b).length / L))
    parts.append(sp)
fmat = ck.textured_material('fur', os.path.join(TEX, 'fur.png'))
bursts = []
for centre, R_ in ((V(-.1, -.16, .55), .07), (V(.1, -.16, .55), .07), (V(0, .14, .52), .06), (V(0, .99, .2), .055)):
    for k in range(40):  # a round thistle head: florets bursting outward
        d = V(rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, 1)) + .3).normalized()
        side = d.cross(V(0, 0, 1)) if abs(d.z) < .95 else d.cross(V(1, 0, 0))
        bursts.append((centre, d, side.normalized(), .04, R_ * rnd.uniform(.8, 1.2), ramp([(0, '#8a4ac0'), (1, '#f0a8e8')], rnd.random()), 0))
    base = ck.tube('bud', [centre - V(0, 0, .03), centre], [.03, .035], seg=10)
    paint(base, lambda c, n: hexc('#3a5048')); parts.append(base)
parts.append(ck.cards('thistle', bursts, fmat, segs=1))
for row, z, top in ((-1, .418, True), (1, .385, False)):  # teeth along upper and lower jaw
    for sx in (-1, 1):
        for k in range(6):
            y = -.64 - .035 * k; x = sx * (.045 - .004 * k)
            p0 = V(x * .9, y, z); p1 = p0 + V(0, -.004, -.022 if top else .016) * (1.4 if k == 1 else 1)  # a longer fang
            tt = ck.tube('tooth', [p0, p1], [.0055, .0008], seg=5); paint(tt, lambda c, n: hexc('#ece4d8')); parts.append(tt)
for k, sx, hip, knee, foot in LEGS:
    for a_ in (-.5, 0, .5):  # three dark claws per foot
        d = V(math.sin(a_) * .6 + .2 * sx, -1, -.25).normalized()
        cl = ck.tube('claw', [foot + V(0, -.025, .02), foot + V(0, -.025, .02) + d * .06], [.012, .002], seg=5)
        paint(cl, lambda c, n: hexc('#1a1418')); parts.append(cl)
for sx in (-1, 1):  # four amber eyes, two pairs, glowing, with dark slit pupils
    for (ex, ey, ez, r) in ((.052, -.66, .465, .022), (.064, -.585, .485, .016)):
        c = V(ex * sx, ey, ez); look = V(sx, -.8, .25).normalized()
        e = ck.tube('eye', [c - look * r, c - look * r * .5, c + look * r * .5, c + look * r], [r * .3, r * .9, r * .9, r * .3], seg=12)
        paint(e, lambda co, n: hexc('#ffa040')); glow.append(e)
        up = look.cross(V(0, 1, 0)).cross(look).normalized() if abs(look.y) < .99 else V(0, 0, 1)
        up = V(0, 0, 1) - look * look.z; up.normalize()
        f = c + look * r * 1.02  # a dark vertical slit pupil on the front of the eye
        pu = ck.tube('pupil', [f - up * r * .6, f + up * r * .6], [r * .14, r * .14], seg=6)
        paint(pu, lambda co, n: hexc('#140808')); parts.append(pu)
for o in parts + glow:
    ck.vc_material(o)
model = join(parts, NAME + '_parts')
glow_ob = join(glow, NAME + '_glow')

# ---------- rig ----------
bones = [('hips', (0, .4, .35), (0, .05, .37), None), ('chest', (0, .05, .37), (0, -.3, .42), 'hips'), ('neck', (0, -.3, .42), (0, -.5, .47), 'chest'),
         ('head', (0, -.5, .47), (0, -.86, .43), 'neck'), ('jaw', (0, -.58, .4), (0, -.82, .37), 'head'),
         ('tail1', (0, .4, .35), (0, .62, .29), 'hips'), ('tail2', (0, .62, .29), (0, .82, .24), 'tail1'), ('tail3', (0, .82, .24), (0, 1.0, .2), 'tail2')]
for k, sx, hip, knee, foot in LEGS:
    s = 'L' if sx < 0 else 'R'
    par = 'chest' if k == 0 else 'hips'
    bones += [(f'thigh{k}{s}', hip, knee, par), (f'shin{k}{s}', knee, foot, f'thigh{k}{s}')]


def parts_bone(co):  # spines, bursts, teeth, claws, eyes ride the nearest body part
    if co.z < .12:
        k = min(range(3), key=lambda i: abs(co.y - LEGS[2 * i][2].y))
        return f'shin{k}' + ('L' if co.x < 0 else 'R')
    if co.y < -.6 and co.z < .385 and abs(co.x) < .07:
        return 'jaw'
    if co.y < -.5:
        return 'head'
    if co.y < -.3:
        return 'neck'
    if co.y > .9:
        return 'tail3'
    if co.y > .45:
        return 'tail2'
    return 'chest' if co.y < .05 else 'hips'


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


def tail(pb, t, amp, ph=0):  # each segment follows the one before, late: a whip, not a stick
    for i, b in enumerate(('tail1', 'tail2', 'tail3')):
        pb[b].rotation_euler = (0, 0, amp * (1 + .5 * i) * wave(t, ph - .1 * i))


def idle(pb, t):
    # crouched and watching: slow breath, head low and still, then a sharp look; tail tip twitches like a cat's
    br = wave(t)
    pb['chest'].scale = (1 + .03 * br, 1, 1 + .03 * br)
    look = ease(min(1, max(0, (t - .4) / .05))) - ease(min(1, max(0, (t - .75) / .12)))
    pb['neck'].rotation_euler = (.05 * br, 0, .25 * look)
    pb['head'].rotation_euler = (0, 0, .2 * look)
    pb['jaw'].rotation_euler = (.04 + .03 * br, 0, 0)
    for i, b in enumerate(('tail1', 'tail2')):
        pb[b].rotation_euler = (0, 0, .05 * wave(t, -.1 * i))
    tw = sum(math.sin(math.pi * min(1, max(0, (t - t0) / .05))) for t0 in (.15, .22, .6))
    pb['tail3'].rotation_euler = (.3 * tw, 0, .4 * tw)


def stalk(pb, t):
    # slow, low creep: the body flows, the head stays dead level and locked on
    legs(pb, t, .3, .6)
    pb['hips'].location = (0, .012 * wave(t * 2), 0)
    pb['hips'].rotation_euler = (0, .03 * wave(t, .1), .03 * wave(t, .35))
    pb['chest'].rotation_euler = (0, -.03 * wave(t, .15), -.04 * wave(t, .35))
    pb['neck'].rotation_euler = (0, 0, .05 * wave(t, .35))  # counters the body sway
    pb['head'].rotation_euler = (0, 0, -.02 * wave(t, .35))
    pb['jaw'].rotation_euler = (.05, 0, 0)
    tail(pb, t, .12, .45)


def lunge(pb, t):
    # wind up (sink back, coil), explode forward, jaws wide, recover
    coil = ease(min(1, t / .3)) - ease(min(1, max(0, (t - .3) / .05)))
    strike = ease(min(1, max(0, (t - .3) / .07))) - ease(min(1, max(0, (t - .55) / .3)))
    pb['hips'].location = (0, -.08 * coil + .35 * strike, .06 * coil)  # this bone points -y: local y is forward... sign checked in renders
    pb['chest'].rotation_euler = (.15 * coil - .12 * strike, 0, 0)
    pb['neck'].rotation_euler = (.2 * coil - .3 * strike, 0, 0)
    pb['head'].rotation_euler = (-.15 * strike, 0, 0)
    pb['jaw'].rotation_euler = (.05 + .7 * strike, 0, 0)
    for s in 'LR':
        pb[f'thigh0{s}'].rotation_euler = (.3 * coil - .8 * strike, 0, 0)  # front legs reach
        pb[f'thigh2{s}'].rotation_euler = (-.3 * coil + .7 * strike, 0, 0)  # back legs push
        pb[f'shin2{s}'].rotation_euler = (-.5 * coil, 0, 0)
    tail(pb, t, .1 + .2 * strike, .2)


# the body skins with automatic weights; the loose parts ride their bones
arm = ck.rig(NAME, bones, [lo], {'idle': idle, 'stalk': stalk, 'lunge': lunge}, rigid={model: parts_bone, glow_ob: parts_bone})
ck.export(os.path.join(OUT, NAME + '.glb'), [arm, lo, model, glow_ob])
