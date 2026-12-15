"""Body plan: SLUG (soft crawlers: tallowslug, and new species built on it).
Builds assets/src/models/creatures/kit-slug.glb. See plans/hexapod.py and genkit.py.

- body: a glossy arched crawler with a mantle frill (metaballs bound to the skeleton)
- morphs: long, plump, flat (low and wide), tail
- parts: eye.stalk (wobbling eye stalks on their own bones), beads.tallow (glowing beads
  along the back), horns.soft, + common (caps, feelers)
- clips: crawl (a wave of contraction runs forward), idle

Run: blender -b -P tools/blender/plans/slug.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys, random
from mathutils import noise
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from kit import sst, paint, join
import creature_kit as ck
import genkit as gk
V = gk.V
wave = ck.wave

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
PLAN = 'slug'
rnd = random.Random(23)

SPINE = ['head', 'front', 'mid', 'rear', 'tail']
nodes = [('head', (0, -.38, .11), .15, .1), ('front', (0, -.2, .15), .17, .12), ('mid', (0, 0, .16), .16, .12), ('rear', (0, .2, .13), .11, .08), ('tail', (0, .42, .07), .045, .03)]
edges = list(zip(SPINE, SPINE[1:]))
SK = gk.Skeleton(nodes, edges)


def m_long(t):
    for n in SPINE:
        t.pos[t.idx[n]] = V(0, t[n].y * 1.45, t[n].z)


def m_plump(t):
    gk.scale_rad(t, ['front', 'mid', 'rear'], 1.4); gk.scale_rad(t, ['head'], 1.2)
    for n in SPINE:
        i = t.idx[n]; t.pos[i] = V(0, t[n].y, t[n].z + .03)


def m_flat(t):
    for n in SPINE:
        i = t.idx[n]; t.rad[i] = (t.rad[i][0] * 1.4, t.rad[i][1] * .6); t.pos[i] = V(0, t[n].y, t[n].z * .75)


def m_tail(t):
    gk.shift(t, ['tail'], (0, .2, -.02)); gk.scale_rad(t, ['rear'], 1.2)


MORPHS = gk.make_morphs(SK, [('long', m_long), ('plump', m_plump), ('flat', m_flat), ('tail', m_tail)])

balls = gk.balls_from_skeleton(SK, SPINE, 3)
for sx in (-1, 1):  # the mantle frill along the sides
    balls.append(((.12 * sx, -.02, .05), .16, (.6, 2.2, .25)))


def disp(co, n):  # glossy skin with soft tubercles
    return .004 * max(0, noise.noise(co * 18)) * sst(.0, .5, n.z)


def belly(co, n):  # the foot (underside) and the frill edge
    return max(sst(.0, -.6, n.z), sst(.045, .02, co.z))


lo = gk.detail_body(SK, 'mid', disp, belly, 'kit_' + PLAN, TEX, balls=balls, voxel=.02, ao_dist=.1, size=512)

# ---------- rig ----------
BONES = [('body', 'mid', 'front', None), ('head', 'front', 'head', 'body'), ('rearb', 'mid', 'rear', 'body'), ('tailb', 'rear', 'tail', 'rearb')]
bones = [(bn, SK[h], SK[t], par) for bn, h, t, par in BONES]
ST = {}
for sx, s in ((-1, 'L'), (1, 'R')):
    h = V(.06 * sx, -.36, .2); ST[s] = h
    bones.append(('stalk' + s, h, h + V(.06 * sx, -.14, .22), 'head'))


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


CLIPS = {'crawl': crawl, 'idle': idle}
arm = ck.rig('kit_' + PLAN, bones, [lo], CLIPS)
layers = []
gk.add_morphs(lo, SK, MORPHS)

# ---------- sockets ----------
S = gk.Sockets(SK, MORPHS, lo, BONES)
for sx, s in ((-1, 'L'), (1, 'R')):
    S.add('stalk' + s, ST[s], (.3 * sx, -.45, 1), 'stalk' + s)  # leaning out and forward
    S.add('horn' + s, gk.surface_point(lo, SK['head'] + V(.05 * sx, -.02, 0), V(.5 * sx, -1, .4))[0], (0, 0, 1), 'head')
S.add('back', gk.surface_point(lo, V(0, -.05, .16), V(0, 0, 1))[0], (0, 0, 1), 'body')
S.add('back_rear', gk.surface_point(lo, V(0, .18, .13), V(0, 0, 1))[0], (0, 0, 1), 'rearb')
S.add('tail_tip', SK['tail'], (0, 0, 1), 'tailb')
S.add('nose', gk.surface_point(lo, SK['head'], V(0, -1, 0))[0], (0, 0, 1), 'head')

# ---------- parts ----------
PARTS = gk.common_parts(TEX)
# tallow beads along the back (glowing), from the back socket toward the tail
bd = []
back0 = V(S.d['back']['pos'])
for i in range(7):  # set into the skin along the arch of the back, shrinking toward the tail
    t = i / 6
    p, n = gk.surface_point(lo, V(rnd.uniform(-.03, .03), -.25 + .6 * t, .1), V(0, 0, 1))
    r = .03 - .014 * t
    b = ck.tube('bead', [p - n * r * .4 - back0, p + n * r * 1.1 - back0], [r, r * .7], seg=10)
    paint(b, lambda c, n: (1, 1, 1)); b.data.materials.append(gk.slot_material('glow')); bd.append(b)
PARTS.append(join(bd, 'part:beads.tallow:glow'))
# soft horns (head): short tentacles
hn = ck.tube('horn', ck.curve_pts((0, 0, 0), (0, -.08, .05), (0, -.02, .02), 5), [.016, .013, .01, .007, .004], seg=8)
paint(hn, lambda c, n: (1, 1, 1)); hn.data.materials.append(gk.slot_material('accent'))
PARTS.append(join([hn], 'part:horns.soft'))

gk.finish(PLAN, arm, lo, layers, PARTS, SK, MORPHS, BONES, S, CLIPS, OUT, extra=dict(neutralLength=.85, legs=0))
