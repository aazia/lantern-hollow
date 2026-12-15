"""Mossback (grazer): a slow, gentle six-legged walker with a plated shell that carries a
garden of moss and tiny glowing caps. Design size: about 1.3 m long. Faces -Y.

Run: blender -b -P tools/blender/creatures/mossback.py -- <out_dir> <texture_dir>
"""
import bpy, math, os, sys
from mathutils import Vector, noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import hexc, mix, ramp, sst, paint, join
import creature_kit as ck
V = ck.V

OUT, TEX = [os.path.abspath(a) for a in sys.argv[sys.argv.index('--') + 1:][:2]]
ck.scene_reset()
NAME = 'mossback'

# ---------- body from a skeleton ----------
spine = [((0, .52, .26), .05, .05), ((0, .3, .31), .25, .19), ((0, .02, .33), .3, .21), ((0, -.26, .31), .26, .19),
         ((0, -.48, .32), .13, .13), ((0, -.64, .36), .2, .18), ((0, -.8, .32), .13, .11)]
nodes = list(spine); edges = [(i, i + 1) for i in range(len(spine) - 1)]
LEGS = []
for k, (y, si) in enumerate(((.26, 1), (0, 2), (-.24, 3))):
    for sx in (-1, 1):
        a = len(nodes)
        nodes += [((.2 * sx, y, .25), .12, .12), ((.3 * sx, y - .02, .14), .08, .08), ((.32 * sx, y - .04, .04), .1, .07)]
        edges += [(si, a), (a, a + 1), (a + 1, a + 2)]
        LEGS.append((k, sx, [Vector(n[0]) for n in nodes[a:a + 3]]))
body = ck.skin_mesh('body', nodes, edges, root=2, subdiv=2, smooth=.8)
shell = ck.dome('shell', (0, .06, .37), (.46, .52, .27), seg=64, rings=24, flare=.14, bottom=-.18)
# light copies for the game mesh (clean UVs); the dense ones are only for baking
lo_parts = []
for ob in (body, shell):
    c = ob.copy(); c.data = ob.data.copy(); bpy.context.collection.objects.link(c); lo_parts.append(c)

# ---------- dense copies with sculpted detail ----------
ck.densify(body, 2)
ck.densify(shell, 2)


def plates(co):
    d, _ = noise.voronoi(co * 5.5, distance_metric='DISTANCE')
    return d[0], d[1]


def body_disp(co, n):
    pebble = noise.voronoi(co * 70, distance_metric='DISTANCE')[0]
    out = .0012 * (1 - min(1, (pebble[1] - pebble[0]) * 6))  # tiny pebbled skin
    for sx in (-1, 1):  # nostrils
        out -= .012 * math.exp(-((co - V(.04 * sx, -.92, .32)).length / .013) ** 2)
    # wrinkles where the neck folds
    out += .004 * math.sin(co.y * 140) * sst(-.4, -.47, co.y) * sst(-.6, -.52, co.y)
    # toes: three bumps on the front of each foot
    if co.z < .07:
        out += .012 * sst(.07, .02, co.z) * (.5 + .5 * math.cos(math.atan2(co.x, co.y) * 9))
    return out


def moss_mask(co, n):
    return sst(.25, .65, n.z) * sst(-.15, .25, noise.noise(co * 6) + .25)


def shell_disp(co, n):
    d0, d1 = plates(co)
    groove = 1 - sst(0, .07, d1 - d0)
    rings = .0018 * math.sin(d0 * 90)
    m = moss_mask(co, n)
    moss = .02 * m * (.6 + .4 * noise.noise(co * 40)) if n.z > 0 else 0
    return (-.011 * groove + .008 * (1 - min(1, d0 * 2.2)) + rings) * (1 - .7 * m) + moss


ck.displace(body, body_disp)
ck.displace(shell, shell_disp)

# ---------- paint ----------
SKIN = [(0, '#5a3a40'), (.35, '#b87a6a'), (.7, '#e0aa88'), (1, '#f4d0b0')]


def body_col(co, n):
    c = ramp(SKIN, .45 + .4 * n.z - .25 * sst(.2, .05, co.z))
    c = mix(c, hexc('#f6dcc4'), sst(-.1, -.6, n.z) * .6)  # pale belly
    for sx in (-1, 1):  # cheek blush
        c = mix(c, hexc('#e8908a'), .55 * math.exp(-((co - V(.14 * sx, -.78, .3)).length / .05) ** 2))
    c = mix(c, hexc('#3a2028'), .75 * math.exp(-((co.x / .06) ** 2 + ((co.z - .26) / .007) ** 2)) * sst(-.82, -.9, co.y))  # mouth line
    c = mix(c, hexc('#6a4040'), .6 * sst(.07, .03, co.z))  # darker foot pads
    sp = sst(.35, .5, noise.noise(co * 30))  # freckles on the back
    return mix(c, hexc('#9a5a50'), sp * .2 * sst(0, .6, n.z))


def shell_col(co, n):
    d0, d1 = plates(co)
    groove = 1 - sst(0, .06, d1 - d0)
    c = ramp([(0, '#251f42'), (.5, '#4e4280'), (1, '#8678b8')], .5 + .45 * n.z + .15 * (1 - d0 * 2))
    c = mix(c, hexc('#a898d8'), .25 * (.5 + .5 * math.sin(d0 * 90)))  # growth rings
    c = mix(c, hexc('#140f24'), groove * .7)
    m = moss_mask(co, n)
    moss = ramp([(0, '#1a3a22'), (.5, '#3e7a3a'), (1, '#8ac060')], .5 + .5 * noise.noise(co * 35))
    return mix(c, moss, sst(.2, .5, m) if n.z > 0 else 0)


paint(body, body_col)
paint(shell, shell_col)
for ob in (body, shell):  # painted light on edges, darker creases
    cv = ck.curvature(ob)
    ca = ob.data.color_attributes['col']
    for i, k in enumerate(cv):
        c = ca.data[i].color
        hi = sst(.05, .5, k) * .35; lo_ = sst(-.05, -.5, k) * .4
        ca.data[i].color = tuple(c[j] * (1 - lo_) + (1 - (1 - c[j]) * .55 - c[j]) * hi + c[j] * 0 for j in range(3)) + (1,)
ck.bake_vertex_ao([body, shell], distance=.2)

# ---------- light game meshes + baked maps ----------
hi = join([body, shell], 'hi')
lo = join(lo_parts, NAME)
for a in list(lo.data.color_attributes):
    lo.data.color_attributes.remove(a)
ck.bake_maps(hi, lo, NAME, TEX, 1024)

# ---------- extras: moss tufts, eyes, feelers, glowing caps ----------
mat_moss = ck.textured_material('moss', os.path.join(TEX, 'moss.png'))
tufts = []
for co, n in ck.surface_samples(lo, 900, lambda c, n: n.z > .35 and c.z > .45, seed=3):
    if moss_mask(co, n) < .3:
        continue
    for k in range(2):  # crossed pair
        d = Vector((math.cos(k * 1.57 + co.x * 9), math.sin(k * 1.57 + co.x * 9), 0))
        g = .65 + .35 * noise.noise(co * 20)
        tufts.append((co - n * .004, n, d.cross(n), .07, .055, mix(hexc('#4a8a3a'), hexc('#a8d870'), g), 0))
parts = [lo]
if tufts:
    parts.append(ck.cards('moss', tufts, mat_moss, segs=1))

glow = []
lid = hexc('#c88a74')
for sx in (-1, 1):
    eparts, hl = ck.eye('eye', (.1 * sx, -.8, .43), .058, (.5 * sx, -1, .25), os.path.join(TEX, 'eye_mossback.png'), lid_col=lid, lid=.4)
    parts += eparts; glow.append(hl)
    f = ck.tube('feeler', ck.curve_pts((.06 * sx, -.76, .5), (.2 * sx, -1.05, .32), (0, -.06, .16), 10), [.016 - .0011 * i for i in range(10)], seg=8)
    paint(f, lambda co, n: ramp([(0, '#9a6a6a'), (1, '#f0c8b0')], .5 + .5 * n.z))
    parts.append(f)
import random
rnd = random.Random(4)
for co, n in ck.surface_samples(lo, 7, lambda c, n: n.z > .7, seed=9):
    st = ck.tube('stalk', [co - n * .01, co + n * .11], [.01, .008], seg=6, cap=False)
    paint(st, lambda c, nn: hexc('#ece4ff')); parts.append(st)
    cap = ck.tube('cap', ck.curve_pts(co + n * .1, co + n * .135, (0, 0, 0), 3), [.035, .03, .014], seg=12)
    colr = hexc(rnd.choice(['#ffb070', '#7ff0e0', '#ffd080']))
    paint(cap, lambda c, nn, colr=colr: colr); glow.append(cap)
for o in parts[1:]:
    if not o.data.materials:
        m = bpy.data.materials.new(o.name + '_vc'); m.use_nodes = True
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
        m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.append(m)
glow_ob = join(glow, NAME + '_glow')
# a 'col' attribute on the body too, so every part exports the same vertex-colour layout
ca = lo.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
for i in range(len(lo.data.vertices)):
    ca.data[i].color = (1, 1, 1, 1)
model = join(parts, NAME)

# ---------- rig and motion ----------
bones = [('body', (0, .32, .32), (0, -.3, .32), None), ('neck', (0, -.3, .32), (0, -.56, .34), 'body'),
         ('head', (0, -.56, .34), (0, -.9, .32), 'neck'), ('tail', (0, .32, .32), (0, .56, .25), 'body')]
for sx, s in ((-1, 'L'), (1, 'R')):
    p0, p1, p2 = V(.06 * sx, -.76, .5), V(.15 * sx, -.93, .44), V(.2 * sx, -1.05, .32)
    bones += [(f'feel{s}1', p0, p1, 'head'), (f'feel{s}2', p1, p2, f'feel{s}1')]
for k, sx, (hip, knee, foot) in LEGS:
    s = 'L' if sx < 0 else 'R'
    bones += [(f'thigh{k}{s}', hip, knee, 'body'), (f'shin{k}{s}', knee, foot, f'thigh{k}{s}')]


def ease(x):  # smooth in/out: weight and settle instead of a constant sine
    x = x % 1
    return x * x * (3 - 2 * x)


def wave(t, ph=0):  # eased back-and-forth, -1..1
    x = (t + ph) % 1
    return 1 - 2 * ease(x * 2) if x < .5 else -1 + 2 * ease(x * 2 - 1)


def feelers(pb, t, amp, lag=.12):  # overlap: the tips follow the head late, like springs
    for s, sg in (('L', 1), ('R', -1)):
        pb[f'feel{s}1'].rotation_euler = (amp * wave(t, -lag), 0, sg * amp * .6 * wave(t, -lag + .25))
        pb[f'feel{s}2'].rotation_euler = (amp * 1.6 * wave(t, -2 * lag), 0, sg * amp * wave(t, -2 * lag + .25))


def idle(pb, t):
    a = 2 * math.pi * t
    br = wave(t)
    pb['body'].scale = (1 + .025 * br, 1, 1 + .035 * br)  # slow, visible breathing
    pb['body'].location = (0, -.01 * br, 0)
    # looks around: turn, hold, turn back (holds make it feel like it is thinking)
    look = ease(min(1, max(0, (t - .1) * 4))) - ease(min(1, max(0, (t - .6) * 4)))
    pb['neck'].rotation_euler = (.08 * br, 0, .35 * look)
    pb['head'].rotation_euler = (.12 * math.sin(a * 2) * look - .06 * br, 0, .2 * look)
    pb['tail'].rotation_euler = (0, 0, .3 * wave(t, .3))
    feelers(pb, t * 2, .25)


def walk(pb, t):
    for k in range(3):
        for s, ph in (('L', 0), ('R', .5)):
            q = (t + ph + (.5 if k == 1 else 0)) % 1  # tripod gait
            if q < .5:  # stance: foot planted, leg sweeps back steadily
                sw = .55 - 1.1 * (q / .5); lift = 0
            else:  # swing: foot lifts high and reaches forward fast
                u = (q - .5) / .5; sw = -.55 + 1.1 * ease(u); lift = math.sin(math.pi * u)
            pb[f'thigh{k}{s}'].rotation_euler = (sw, 0, (.25 if s == 'L' else -.25) * lift)
            pb[f'shin{k}{s}'].rotation_euler = (-.9 * lift, 0, 0)
    b = wave(t * 2)  # two steps per loop: the body dips as weight lands
    pb['body'].location = (0, .025 * b, 0)
    pb['body'].rotation_euler = (0, .07 * wave(t, .1), .04 * wave(t, .35))  # waddle and roll
    pb['neck'].rotation_euler = (.1 * wave(t * 2, -.1), 0, -.08 * wave(t, .25))  # counter-sway
    pb['head'].rotation_euler = (.12 * wave(t * 2, -.2), 0, -.06 * wave(t, .35))  # follows late
    pb['tail'].rotation_euler = (0, 0, .4 * wave(t, .45))
    feelers(pb, t * 2, .35)


arm = ck.rig(NAME, bones, [model, glow_ob], {'idle': idle, 'walk': walk})
ck.export(os.path.join(OUT, NAME + '.glb'), [arm, model, glow_ob])
