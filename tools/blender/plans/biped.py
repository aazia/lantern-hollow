"""Body plan: BIPED (settlers, goblins, warden fairies, and the cast: npcs.md §5.8).
Builds assets/src/models/creatures/kit-biped.glb. Built by lh.plan (see tools/blender/lh/plan.py).

- body: a settler 1.0 tall in chibi proportions (head about as tall as the body), our own
  shapes (reference: docs/reference/base-character-proportions.obj for proportions only)
- morphs: head, girth, belly, shoulders, arm_length, hand_size, leg_length, stoop, slender,
  brow, jowls, nose_length, forehead, age
- clothes (skinned layers, tinted from the cloth palette): tunic, trousers, boots, coat.long,
  waistcoat, neckcloth, cloak, dress.wrap, apron, hood, cap.velvet; hair: short, bun, long, combed_forward
- parts: eye.almond (lids on their own bones), ears (round, goblin, ogre, fae), tusk.small,
  wings.fae, hat.flower, props (lanterns, staff, seed pouch, knife, book, keys) and
  keepsakes (quill, medal, flower, feather, stone) + common parts
- sockets: eye, lid, ear, jaw, head_top, scalp, neck, back, wing, hand, hip, pocket,
  arm_tuck, ground; keepsakes: lapel, belt, neck_pin, keepsake_wrist
- clips: idle, walk, run, talk, carry, sit, crouch, dance, think, plant, hover, wave;
  expressions expr_* (face bones only, played over any clip)

Run: blender -b -P tools/blender/plans/biped.py -- <out_dir> <texture_dir>
"""
import json, math, os, sys
from mathutils import Matrix, Quaternion, noise
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import lh as L
from lh import V, sst, paint, join, ease, wave

# set by lh.plan.build as each step finishes (see tools/blender/lh/plan.py)
OUT = TEX = rnd = SK = MORPHS = lo = arm = S = None
PLAN = 'biped'
SEED = 41
FEET = ['toeL', 'toeR']
FACE = ['browL', 'browR', 'lidL', 'lidR', 'lidloL', 'lidloR', 'mouthL', 'mouthR', 'jaw']
EXTRA = dict(neutralLength=1.0, legs=2, faceBones=FACE)
MORPH_EXTRA_BONES = True  # face and wing bones follow head and body morphs
SIDES = ((-1, 'L'), (1, 'R'))
EYE_SURF = {s: V(.085 * sx, -.178, .71) for sx, s in SIDES}   # where the eyes sit on the face (the body faces -Y)
EYE_N = {s: V(.3 * sx, -1, .05).normalized() for sx, s in SIDES}
EYE_R = .084  # a big ball set deep in the head: only a shallow cap shows, so eyes don't bulge
EYE = {s: EYE_SURF[s] + EYE_N[s] * (.024 - EYE_R) for sx, s in SIDES}   # eyeball centres (lid bones pivot here)
EYE_FRONT = {s: EYE[s] + EYE_N[s] * EYE_R for sx, s in SIDES}   # the front of each eye, on the face
FREE_BONE_AT = {b + s: EYE_FRONT[s] for _, s in SIDES for b in ('lid', 'lidlo')}
EYE_CAP = .55  # cos of the visible cap's half-angle, with margin: everything further back is cut

# ---------- neutral skeleton: a settler 1.0 tall ----------
nodes = [('pelvis', (0, 0, .27), .105, .09), ('belly', (0, -.005, .34), .11, .095), ('chest', (0, 0, .41), .1, .085),
         ('neck', (0, 0, .48), .045, .045), ('head', (0, -.01, .73), .23, .21), ('crown', (0, .01, .86), .15, .14),
         ('brow', (0, -.17, .79), .07, .05), ('nose', (0, -.225, .7), .03, .03), ('chin', (0, -.15, .58), .1, .07)]
edges = [('pelvis', 'belly'), ('belly', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'crown'),
         ('head', 'brow'), ('head', 'nose'), ('head', 'chin')]
for sx, s in SIDES:
    nodes += [('shoulder' + s, (.11 * sx, 0, .44), .045, .045), ('elbow' + s, (.17 * sx, 0, .36), .038, .038),
              ('wrist' + s, (.2 * sx, -.01, .28), .033, .033), ('hand' + s, (.21 * sx, -.02, .235), .045, .04),
              ('hip' + s, (.055 * sx, 0, .23), .055, .055), ('knee' + s, (.06 * sx, 0, .13), .048, .048),
              ('ankle' + s, (.06 * sx, 0, .045), .043, .043), ('toe' + s, (.06 * sx, -.06, .025), .04, .028)]
    edges += [('chest', 'shoulder' + s), ('shoulder' + s, 'elbow' + s), ('elbow' + s, 'wrist' + s), ('wrist' + s, 'hand' + s),
              ('pelvis', 'hip' + s), ('hip' + s, 'knee' + s), ('knee' + s, 'ankle' + s), ('ankle' + s, 'toe' + s)]

HEAD = ['head', 'crown', 'brow', 'nose', 'chin']
ARM = lambda s: [n + s for n in ('shoulder', 'elbow', 'wrist', 'hand')]
LEG = lambda s: [n + s for n in ('hip', 'knee', 'ankle', 'toe')]


def skeleton():
    return L.Skeleton(nodes, edges)


# ---------- morphs (weights -1..1.2 in the genome) ----------
def scale_about(t, names, c, k):
    for n in names:
        i = t.idx[n]; t.pos[i] = c + (t[n] - c) * k; t.rad[i] = (t.rad[i][0] * k, t.rad[i][1] * k)


def m_head(t):  # a bigger head (the settler's head is already about half the height)
    scale_about(t, HEAD, t['neck'].copy(), 1.3)


def m_girth(t):
    L.scale_rad(t, ['pelvis', 'belly', 'chest'], 1.45); L.scale_rad(t, ['neck'], 1.4)
    for sx, s in SIDES:
        L.shift(t, ARM(s), (.045 * sx, 0, 0)); L.shift(t, LEG(s), (.025 * sx, 0, 0))
        L.scale_rad(t, ARM(s) + LEG(s), 1.3)


def m_belly(t):
    i = t.idx['belly']; t.rad[i] = (t.rad[i][0] * 1.45, t.rad[i][1] * 1.6); t.pos[i] = t['belly'] + V(0, -.04, .01)


def m_shoulders(t):
    i = t.idx['chest']; t.rad[i] = (t.rad[i][0] * 1.5, t.rad[i][1] * 1.15)
    for sx, s in SIDES:
        L.shift(t, ARM(s), (.06 * sx, 0, .01)); L.scale_rad(t, ['shoulder' + s], 1.4)


def m_arm_length(t):
    for sx, s in SIDES:
        sh = t['shoulder' + s].copy()
        for n in ('elbow', 'wrist', 'hand'):
            t.pos[t.idx[n + s]] = sh + (t[n + s] - sh) * 1.55


def m_hand_size(t):
    for sx, s in SIDES:
        L.scale_rad(t, ['hand' + s], 1.6); L.scale_rad(t, ['wrist' + s], 1.25)


def m_leg_length(t):  # longer legs; the feet go down and the runtime lifts the body back up
    for sx, s in SIDES:
        h = t['hip' + s].copy()
        for n in ('knee', 'ankle', 'toe'):
            t.pos[t.idx[n + s]] = h + (t[n + s] - h) * 1.7


def m_stoop(t):
    L.shift(t, ['chest'], (0, -.02, -.01))
    L.shift(t, ['neck'] + HEAD, (0, -.07, -.03))
    for sx, s in SIDES:
        L.shift(t, ARM(s), (0, -.025, -.01))


def m_slender(t):
    L.scale_rad(t, ['pelvis', 'belly', 'chest'], .7); L.scale_rad(t, ['neck'], .8)
    for sx, s in SIDES:
        L.scale_rad(t, ARM(s) + LEG(s), .72); L.shift(t, ARM(s), (-.02 * sx, 0, 0))


def m_brow(t):
    i = t.idx['brow']; t.rad[i] = (t.rad[i][0] * 1.7, t.rad[i][1] * 1.6); t.pos[i] = t['brow'] + V(0, -.035, -.005)


def m_jowls(t):
    i = t.idx['chin']; t.rad[i] = (t.rad[i][0] * 1.5, t.rad[i][1] * 1.4); t.pos[i] = t['chin'] + V(0, -.01, -.03)


def m_nose_length(t):
    i = t.idx['nose']; t.pos[i] = t['nose'] + V(0, -.05, -.012); t.rad[i] = (t.rad[i][0] * 1.15, t.rad[i][1] * 1.1)


def m_forehead(t):
    i = t.idx['crown']; t.pos[i] = t['crown'] + V(0, -.04, .05); t.rad[i] = (t.rad[i][0] * 1.15, t.rad[i][1] * 1.2)


def m_age(t):  # toward elder: a little stoop, the belly drops, a narrower chest
    m_stoop_part = .5
    L.shift(t, ['neck'] + HEAD, (0, -.035 * m_stoop_part * 2, -.02))
    i = t.idx['belly']; t.pos[i] = t['belly'] + V(0, -.015, -.025)
    L.scale_rad(t, ['chest'], .92)


def m_neck_length(t):  # a longer, slimmer neck (elegant wardens)
    L.shift(t, HEAD, (0, 0, .075)); L.shift(t, ['neck'], (0, 0, .04)); L.scale_rad(t, ['neck'], .8)


MORPH_FNS = [('head', m_head), ('girth', m_girth), ('belly', m_belly), ('shoulders', m_shoulders), ('arm_length', m_arm_length),
             ('hand_size', m_hand_size), ('leg_length', m_leg_length), ('stoop', m_stoop), ('slender', m_slender),
             ('brow', m_brow), ('jowls', m_jowls), ('nose_length', m_nose_length), ('forehead', m_forehead), ('age', m_age),
             ('neck_length', m_neck_length)]


# ---------- body ----------
def disp(co, n):
    out = 0.0  # (the mouth is painted, not sculpted: see MOUTH below)
    for s in 'LR':  # eye sockets, so the eyes sit in the face
        d = (co - EYE_SURF[s]).length
        out -= .008 * sst(.07, .03, d)
    return out


def skin_mask(co, n):  # B: warm flush (cheeks, nose tip, knuckles, palms)
    m = 0
    for sx in (-1, 1):
        m = max(m, .8 * sst(.06, .015, (co - V(.12 * sx, -.17, .645)).length))
        m = max(m, .5 * sst(.05, .01, (co - V(.21 * sx, -.03, .235)).length))
    m = max(m, .6 * sst(.035, .0, (co - V(0, -.25, .695)).length))
    return m


# The mouth is a painted shape the runtime swaps per expression (src/assembly/mouths.js), seen
# through a second UV set: a front projection of the mouth box onto the face, so it rides the
# morphs and the jaw. Outside the box (and off the front of the face) the UV is far outside 0..1.
MOUTH = dict(cx=0.0, cz=.622, w=.15, h=.1)


def mouth_uv(ob):
    me = ob.data
    uv = me.uv_layers.new(name='mouth')
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        u = (co.x - MOUTH['cx']) / MOUTH['w'] + .5
        v = (co.z - MOUTH['cz']) / MOUTH['h'] + .5 if co.y < -.1 else 6.0
        uv.data[loop.index].uv = (u, v)
    me.uv_layers.active_index = 0


def body():
    balls = [((0, -.01, .73), .235, (1.06, 1, .93)), ((0, .01, .84), .17), ((0, -.12, .6), .12, (1, 1, .8)), ((0, -.225, .7), .03),
             ((0, 0, .27), .11, (1.1, .9, 1)), ((0, -.005, .34), .115), ((0, 0, .41), .105, (1.05, .85, 1)), ((0, 0, .48), .05)]
    for sx, s in SIDES:
        balls += L.balls_from_skeleton(SK, ARM(s), 3) + L.balls_from_skeleton(SK, LEG(s), 3)
    lo = L.detail_body(SK, 'chest', disp, skin_mask, 'kit_' + PLAN, TEX, balls=balls, voxel=.016, ao_dist=.08, size=1024, relax=12, soften=6, lo_tris=5200)
    mouth_uv(lo)
    return lo


# ---------- rig ----------
BONES = [('hips', 'pelvis', 'belly', None), ('spine', 'belly', 'chest', 'hips'), ('chest', 'chest', 'neck', 'spine'),
         ('neck', 'neck', 'head', 'chest'), ('head', 'head', 'crown', 'neck')]
for sx, s in SIDES:
    BONES += [('clav' + s, 'chest', 'shoulder' + s, 'chest'), ('arm' + s, 'shoulder' + s, 'elbow' + s, 'clav' + s),
              ('fore' + s, 'elbow' + s, 'wrist' + s, 'arm' + s), ('hand' + s, 'wrist' + s, 'hand' + s, 'fore' + s),
              ('thigh' + s, 'hip' + s, 'knee' + s, 'hips'), ('shin' + s, 'knee' + s, 'ankle' + s, 'thigh' + s),
              ('foot' + s, 'ankle' + s, 'toe' + s, 'shin' + s)]
WING = {s: V(.05 * sx, .1, .44) for sx, s in SIDES}
# Shipped bone names (the rig contract, tools/blender/README.md): humanoid-standard (VRM style), sides ANATOMICAL.
# The body faces -Y, so working side 'L' (-X) is the character's RIGHT. Socket names keep the working letters
# (handR, eyeL...): content and the runtime's mirror rule use them, and a socket is a place, not a bone.
_ANAT = {'L': 'right', 'R': 'left'}
BONE_NAMES = {}
for _, s in SIDES:
    a = _ANAT[s]
    BONE_NAMES.update({'clav' + s: a + 'Shoulder', 'arm' + s: a + 'UpperArm', 'fore' + s: a + 'LowerArm', 'hand' + s: a + 'Hand',
                       'thigh' + s: a + 'UpperLeg', 'shin' + s: a + 'LowerLeg', 'foot' + s: a + 'Foot',
                       'brow' + s: a + 'Brow', 'lid' + s: a + 'Lid', 'lidlo' + s: a + 'LidLower', 'mouth' + s: a + 'MouthCorner', 'wing' + s: a + 'Wing'})


def extra_bones():
    out = [('jaw', V(0, -.04, .64), V(0, -.17, .585), 'head')]
    for sx, s in SIDES:
        out += [('brow' + s, V(.08 * sx, -.2, .775), V(.08 * sx, -.26, .775), 'head'),
                ('lid' + s, EYE[s], EYE[s] + V(0, -.06, 0), 'head'),
                ('lidlo' + s, EYE[s], EYE[s] + V(0, -.06, 0), 'head'),
                ('mouth' + s, V(.05 * sx, -.2, .625), V(.05 * sx, -.25, .625), 'head'),
                ('wing' + s, WING[s], WING[s] + V(.12 * sx, .06, .1), 'chest')]
    return out


def after_rig():
    specs = []
    for sx, s in SIDES:
        specs += [('brow' + s, (.08 * sx, -.21, .78), .06, .9)]
    # no jaw on the skin: the painted mouth does the opening (a moving chin smears it)
    L.face_weights(lo, specs, clear=['jaw', 'lidL', 'lidR', 'lidloL', 'lidloR', 'mouthL', 'mouthR', 'wingL', 'wingR'])


# ---------- clips (one loop each; t in 0..1) ----------
def legs(pb, a, lift=.0, k=1.0):
    """Walk-cycle legs: a = phase angle. Thigh swings, the shin folds on the back swing."""
    for s, ph in (('L', 0), ('R', math.pi)):
        sw = math.sin(a + ph)
        pb['thigh' + s].rotation_euler = (-.5 * k * sw - lift, 0, 0)
        pb['shin' + s].rotation_euler = (.7 * k * max(0, math.sin(a + ph - 1.2)) + lift * 1.6, 0, 0)
        pb['foot' + s].rotation_euler = (-.2 * k * sw, 0, 0)


def arms_swing(pb, a, k=1.0, out=.12):
    for s, ph, sg in (('L', math.pi, -1), ('R', 0, 1)):
        pb['arm' + s].rotation_euler = (.45 * k * math.sin(a + ph), 0, sg * out)
        pb['fore' + s].rotation_euler = (-.25 * k - .15 * k * max(0, math.sin(a + ph)), 0, 0)


def idle(pb, t):
    br = wave(t * 2)
    pb['chest'].scale = (1 + .015 * br, 1 + .02 * br, 1 + .015 * br)
    pb['hips'].location = (.006 * math.sin(2 * math.pi * t), 0, 0)
    look = ease(min(1, max(0, (t - .45) / .1))) - ease(min(1, max(0, (t - .8) / .1)))
    pb['head'].rotation_euler = (.03 * br, .0, .25 * look)
    for s, sg in (('L', -1), ('R', 1)):
        pb['arm' + s].rotation_euler = (.04 * br, 0, sg * .1)
        pb['fore' + s].rotation_euler = (-.15, 0, 0)


def walk(pb, t):
    a = 2 * math.pi * t
    legs(pb, a)
    arms_swing(pb, a)
    pb['hips'].location = (0, .012 * abs(math.cos(a)), 0)
    pb['spine'].rotation_euler = (0, .08 * math.sin(a), 0)
    pb['head'].rotation_euler = (.03 * math.cos(2 * a), -.06 * math.sin(a), 0)


def run(pb, t):
    a = 2 * math.pi * t
    legs(pb, a, lift=.25, k=1.5)
    arms_swing(pb, a, k=1.6, out=.18)
    for s in 'LR':
        pb['fore' + s].rotation_euler = (-1.1, 0, 0)
    pb['hips'].location = (0, .03 * abs(math.cos(a)), 0)
    pb['spine'].rotation_euler = (.18, .12 * math.sin(a), 0)
    pb['head'].rotation_euler = (-.12, -.08 * math.sin(a), 0)


def talk(pb, t):
    """The three-beat gesture: palm out, palm turns, both hands lift; the jaw moves with words."""
    b1, b2, b3 = (ease(min(1, max(0, (t - t0) / .1))) for t0 in (.05, .35, .62))
    back = ease(min(1, max(0, (t - .85) / .12)))
    up = (b1 - back)
    pb['armR'].rotation_euler = (-.6 * up - .3 * b3 * (1 - back), 0, .25 * up)
    pb['foreR'].rotation_euler = (-.9 * up, .9 * (b2 - back), 0)
    pb['armL'].rotation_euler = (-.5 * b3 * (1 - back), 0, -.2 * b3 * (1 - back) - .08)
    pb['foreL'].rotation_euler = (-.8 * b3 * (1 - back) - .15, 0, 0)
    pb['jaw'].rotation_euler = (.12 * max(0, math.sin(2 * math.pi * t * 7)) * (1 - back), 0, 0)
    pb['head'].rotation_euler = (.06 * math.sin(2 * math.pi * t * 2), .04 * up, .08 * b2)
    pb['chest'].scale = (1, 1 + .015 * wave(t), 1)


def carry(pb, t):
    br = wave(t * 2)
    for s, sg in (('L', -1), ('R', 1)):
        pb['arm' + s].rotation_euler = (-.75, 0, sg * -.12)
        pb['fore' + s].rotation_euler = (-.9, 0, sg * .3)
    pb['spine'].rotation_euler = (-.06, 0, 0)
    pb['chest'].scale = (1, 1 + .015 * br, 1)
    pb['head'].rotation_euler = (.12, 0, 0)


def sit(pb, t):
    br = wave(t * 2)
    pb['hips'].location = (0, -.13, 0)  # hips local y points up the spine: down toward the ground
    for s, sg in (('L', -1), ('R', 1)):
        pb['thigh' + s].rotation_euler = (-1.45, 0, sg * -.12)
        pb['shin' + s].rotation_euler = (1.45, 0, 0)
        pb['arm' + s].rotation_euler = (-.35, 0, sg * .05)
        pb['fore' + s].rotation_euler = (-.6, 0, 0)
    pb['chest'].scale = (1 + .015 * br, 1 + .02 * br, 1)
    pb['head'].rotation_euler = (.05, 0, .1 * math.sin(2 * math.pi * t))


def crouch(pb, t):
    br = wave(t * 2)
    pb['hips'].location = (0, -.09, 0)
    pb['spine'].rotation_euler = (.35, 0, 0)
    pb['head'].rotation_euler = (-.3, .15 * math.sin(2 * math.pi * t), 0)
    for s, sg in (('L', -1), ('R', 1)):
        pb['thigh' + s].rotation_euler = (-1.1, 0, sg * -.15)
        pb['shin' + s].rotation_euler = (1.7, 0, 0)
        pb['foot' + s].rotation_euler = (-.5, 0, 0)
        pb['arm' + s].rotation_euler = (-.5, 0, sg * .1)
        pb['fore' + s].rotation_euler = (-.7, 0, 0)
    pb['chest'].scale = (1, 1 + .02 * br, 1)


def dance(pb, t):
    a = 2 * math.pi * t
    sway = math.sin(a)
    pb['hips'].location = (.03 * sway, .02 * abs(math.sin(a)), 0)
    pb['hips'].rotation_euler = (0, .2 * sway, 0)
    pb['spine'].rotation_euler = (0, 0, -.12 * sway)
    pb['head'].rotation_euler = (.05, 0, .2 * sway)
    for s, ph, sg in (('L', 0, -1), ('R', math.pi, 1)):
        u = .5 + .5 * math.sin(a * 2 + ph)
        pb['arm' + s].rotation_euler = (-.6 * u, 0, sg * (.4 + .9 * u))
        pb['fore' + s].rotation_euler = (-.6 - .4 * u, 0, 0)
        pb['thigh' + s].rotation_euler = (-.25 * max(0, math.sin(a + ph)), 0, 0)
        pb['shin' + s].rotation_euler = (.5 * max(0, math.sin(a + ph)), 0, 0)


def think(pb, t):
    br = wave(t)
    pb['armR'].rotation_euler = (-.9, 0, .35)
    pb['foreR'].rotation_euler = (-2.0, 0, .2)   # hand to the chin
    pb['armL'].rotation_euler = (-.35, 0, -.3)
    pb['foreL'].rotation_euler = (-1.3, 0, -.5)  # arm across the waist
    pb['head'].rotation_euler = (.12, .05 * br, -.12)
    pb['chest'].scale = (1, 1 + .015 * br, 1)


def plant(pb, t):
    """Kneel, press a seed into the ground, rise: the wardens' ring-planting."""
    down = ease(min(1, t / .3)) - ease(min(1, max(0, (t - .7) / .25)))
    press = math.sin(math.pi * min(1, max(0, (t - .35) / .3)))
    pb['hips'].location = (0, -.1 * down, 0)
    pb['spine'].rotation_euler = (.55 * down, 0, 0)
    pb['chest'].rotation_euler = (.25 * down, 0, 0)
    pb['head'].rotation_euler = (.2 * down, 0, 0)
    for s, sg in (('L', -1), ('R', 1)):
        pb['thigh' + s].rotation_euler = (-1.0 * down, 0, sg * -.1 * down)
        pb['shin' + s].rotation_euler = (1.5 * down, 0, 0)
    pb['armR'].rotation_euler = (-.9 * down - .15 * press, 0, .1)
    pb['foreR'].rotation_euler = (-.3 * down + .2 * press, 0, 0)
    pb['armL'].rotation_euler = (-.4 * down, 0, -.25 * down)
    pb['foreL'].rotation_euler = (-.9 * down, 0, 0)


def hover(pb, t):
    a = 2 * math.pi * t * 4
    for s, sg in (('L', -1), ('R', 1)):
        pb['wing' + s].rotation_euler = (0, sg * (.5 + .55 * math.sin(a)), .15 * math.cos(a))
        pb['thigh' + s].rotation_euler = (-.15 + .05 * math.sin(2 * math.pi * t + (0 if s == 'L' else 1)), 0, 0)
        pb['shin' + s].rotation_euler = (.35, 0, 0)
        pb['foot' + s].rotation_euler = (.5, 0, 0)
        pb['arm' + s].rotation_euler = (.1, 0, sg * .35)
        pb['fore' + s].rotation_euler = (-.3, 0, 0)
    pb['hips'].location = (0, .05 + .02 * math.sin(2 * math.pi * t), 0)
    pb['head'].rotation_euler = (-.05, 0, .1 * math.sin(2 * math.pi * t))


def wave_hello(pb, t):
    a = 2 * math.pi * t * 3
    up = ease(min(1, t / .15)) - ease(min(1, max(0, (t - .85) / .15)))
    pb['armR'].rotation_euler = (-.2 * up, 0, 2.3 * up)
    pb['foreR'].rotation_euler = (0, 0, (.5 + .35 * math.sin(a)) * up)
    pb['head'].rotation_euler = (0, 0, .15 * up)
    pb['armL'].rotation_euler = (0, 0, -.1)


def ramp(t, t0, d):
    """0 before t0, eased to 1 over d."""
    return ease(min(1, max(0, (t - t0) / d)))


def hold(t, t0, t1, d=.12):
    """Up from t0, down again at t1: a pose held between them."""
    return ramp(t, t0, d) - ramp(t, t1, d)


def breathe(pb, t, k=1.0):
    pb['chest'].scale = (1, 1 + .015 * k * wave(t * 2), 1)


def book_hold(pb, k=1.0):
    """Left forearm out flat in front, the book open on it."""
    pb['armL'].rotation_euler = (-.55 * k, 0, -.1 * k)
    pb['foreL'].rotation_euler = (-1.25 * k, 0, -.35 * k)


def write(pb, t):
    """Big hand, tiny pencil: paper or book on the left forearm, small scribbles, head down."""
    book_hold(pb)
    a = 2 * math.pi * t * 6
    pb['armR'].rotation_euler = (-.6, 0, .2)
    pb['foreR'].rotation_euler = (-1.35 + .05 * math.sin(a), .1 * math.sin(a * .5), .25)
    pb['head'].rotation_euler = (.28, 0, -.05)
    pb['jaw'].rotation_euler = (.03, 0, 0)  # tongue at the corner of the mouth, concentrating
    breathe(pb, t)


def book_open(pb, t):
    book_hold(pb, ramp(t, 0, .3))
    lift = hold(t, .25, .75)
    pb['armR'].rotation_euler = (-.6 * lift, 0, .15 * lift)
    pb['foreR'].rotation_euler = (-1.2 * lift, .9 * ramp(t, .45, .2) * lift, 0)
    pb['head'].rotation_euler = (.22 * ramp(t, .1, .3), 0, 0)
    breathe(pb, t)


def book_page_turn(pb, t):
    book_hold(pb)
    turn = math.sin(math.pi * min(1, max(0, (t - .3) / .4)))
    pb['armR'].rotation_euler = (-.6, 0, .15)
    pb['foreR'].rotation_euler = (-1.2, .5 + .9 * turn, -.3 * turn)
    pb['head'].rotation_euler = (.22, 0, .06 * turn)
    breathe(pb, t)


def book_close(pb, t):
    book_hold(pb, 1 - ramp(t, .55, .35))
    clap = hold(t, .1, .5)
    pb['armR'].rotation_euler = (-.6 * clap, 0, .15 * clap)
    pb['foreR'].rotation_euler = (-1.2 * clap, .9 * (1 - ramp(t, .25, .15)) * clap, 0)
    pb['head'].rotation_euler = (.22 * (1 - ramp(t, .4, .3)), 0, 0)
    breathe(pb, t)


def snuff(pb, t):
    """Pinch from the pocket, sniff, a small satisfied blink."""
    reach = hold(t, .05, .3, .1)   # to the waistcoat pocket
    nose = hold(t, .3, .7, .12)    # to the nose
    pb['armR'].rotation_euler = (-.25 * reach - .9 * nose, 0, -.2 * reach + .3 * nose)
    pb['foreR'].rotation_euler = (-1.0 * reach - 2.0 * nose, 0, .3 * nose)
    sniff = math.sin(math.pi * min(1, max(0, (t - .5) / .12)))
    pb['head'].rotation_euler = (-.12 * sniff, 0, 0)
    pb['chest'].scale = (1, 1 + .04 * sniff, 1)
    pb['armL'].rotation_euler = (0, 0, -.1)


def stove_grumble(pb, t):
    """Crouches at the cold stove, pokes it twice, gives up with a shake of the head."""
    down = hold(t, 0, .8, .18)
    pb['hips'].location = (0, -.08 * down, 0)
    pb['spine'].rotation_euler = (.4 * down, 0, 0)
    for s, sg in (('L', -1), ('R', 1)):
        pb['thigh' + s].rotation_euler = (-1.0 * down, 0, sg * -.15 * down)
        pb['shin' + s].rotation_euler = (1.5 * down, 0, 0)
        pb['foot' + s].rotation_euler = (-.45 * down, 0, 0)
    poke = max(0, math.sin(2 * math.pi * min(1, max(0, (t - .2) / .4)) * 2))
    pb['armR'].rotation_euler = (-.9 * down, 0, .1)
    pb['foreR'].rotation_euler = (-.3 * down - .4 * poke * down, 0, 0)
    pb['armL'].rotation_euler = (-.4 * down, 0, -.1)
    pb['foreL'].rotation_euler = (-.6 * down, 0, 0)
    shake = math.sin(2 * math.pi * min(1, max(0, (t - .62) / .2)) * 2) * hold(t, .6, .82, .04)
    pb['head'].rotation_euler = (-.2 * down, 0, .25 * shake)


def keys_unlock(pb, t):
    """Picks the right key on the second try."""
    up = hold(t, .05, .85)
    pb['armR'].rotation_euler = (-.8 * up, 0, .15 * up)
    pb['foreR'].rotation_euler = (-.7 * up, 0, 0)
    try1 = math.sin(math.pi * min(1, max(0, (t - .2) / .15)))     # wrong key: a twist that stops
    try2 = ramp(t, .5, .15) * (1 - ramp(t, .8, .1))               # right key: turns all the way
    pb['handR'].rotation_euler = (0, .5 * try1 + 1.3 * try2, 0)
    pb['head'].rotation_euler = (.15 * up, 0, -.12 * (try1 > .1) * up)
    pb['armL'].rotation_euler = (0, 0, -.1)
    breathe(pb, t)


def cards_deal(pb, t):
    """Whist at the fire: the left hand holds the deck, the right flicks a card out four times."""
    pb['armL'].rotation_euler = (-.6, 0, .05)
    pb['foreL'].rotation_euler = (-1.1, 0, .3)
    a = 2 * math.pi * t * 4
    flick = max(0, math.sin(a)) ** 2
    pb['armR'].rotation_euler = (-.6, 0, .15 + .35 * flick)
    pb['foreR'].rotation_euler = (-1.1 + .5 * flick, 0, -.2)
    pb['head'].rotation_euler = (.18, 0, .15 * math.sin(a / 4))
    breathe(pb, t)


def stomp_off(pb, t):
    """The run-away exit: heavy, purposeful, coat swinging, head forward."""
    a = 2 * math.pi * t
    legs(pb, a, lift=.06, k=1.25)
    arms_swing(pb, a, k=1.4, out=.15)
    pb['hips'].location = (0, .02 * abs(math.cos(a)), 0)
    pb['spine'].rotation_euler = (.14, .14 * math.sin(a), 0)
    pb['head'].rotation_euler = (.1, -.08 * math.sin(a), 0)


def recognise(pb, t):
    """When he likes you: straightens, looks at you directly, one small nod. Short, and the most
    important beat he has."""
    up = hold(t, .05, .9, .2)
    nod = math.sin(math.pi * min(1, max(0, (t - .45) / .2)))
    pb['spine'].rotation_euler = (-.06 * up, 0, 0)
    pb['head'].rotation_euler = (-.08 * up + .2 * nod, 0, 0)
    for s, sg in (('L', -1), ('R', 1)):
        pb['arm' + s].rotation_euler = (.05 * up, 0, sg * .1)
        pb['fore' + s].rotation_euler = (-.15, 0, 0)
    breathe(pb, t, .6)


def lecture(pb, t):
    """"Again. Slower.": weight back on the heels, one hand up with the index finger raised, the
    other behind his back, head down, eyes up from under the brow."""
    br = wave(t * 2)
    pb['hips'].location = (0, 0, .015)
    pb['spine'].rotation_euler = (-.08, 0, 0)
    pb['armR'].rotation_euler = (-1.25, 0, .2)
    pb['foreR'].rotation_euler = (-1.1, .2 + .08 * math.sin(2 * math.pi * t * 2), 0)
    pb['armL'].rotation_euler = (.45, 0, -.15)   # behind his back
    pb['foreL'].rotation_euler = (-1.0, 0, .5)
    pb['head'].rotation_euler = (.16, 0, .05 * br)
    breathe(pb, t)


def lean_down(pb, t):
    """The ogre joke: leans down toward a tiny settler, hands on his knees, looking up at them."""
    br = wave(t * 2)
    pb['spine'].rotation_euler = (.5, 0, 0)
    pb['chest'].rotation_euler = (.15, 0, 0)
    pb['hips'].location = (0, -.015, .02)
    for s, sg in (('L', -1), ('R', 1)):
        pb['thigh' + s].rotation_euler = (-.25, 0, sg * -.08)
        pb['shin' + s].rotation_euler = (.35, 0, 0)
        pb['arm' + s].rotation_euler = (-.45, 0, sg * .15)
        pb['fore' + s].rotation_euler = (-.25, 0, 0)
    pb['head'].rotation_euler = (-.45 + .03 * br, .08, 0)
    pb['chest'].scale = (1, 1 + .015 * br, 1)


# ---- Hank's (character-sheets/hank.md §6): woodcraft. Hidden props: knife and whittle in the hands, bow.held ----
def give_knife(pb, t):
    """Pose 1: leaning in, the knife offered handle first, a half smile. "Don't thank me." """
    out = hold(t, .08, .88, .22)
    pb['spine'].rotation_euler = (.14 * out, 0, 0)
    pb['armR'].rotation_euler = (-1.2 * out, 0, .08 * out + .08)
    pb['foreR'].rotation_euler = (-.3 * out - .15, .7 * out, 0)  # turned so the handle points at them
    pb['armL'].rotation_euler = (.04, 0, -.12)
    pb['foreL'].rotation_euler = (-.2, 0, 0)
    pb['head'].rotation_euler = (.1 * out, .1 * out, 0)  # a small tilt: the crooked half smile
    breathe(pb, t, .7)


def track(pb, t):
    """Pose 2, "Look.": low on his heels, a hand on the ground by the track, then along the trail and point."""
    down = hold(t, 0, .94, .15)
    look = ramp(t, .4, .2)
    pb['hips'].location = (0, -.13 * down, .02 * down)
    pb['spine'].rotation_euler = (.5 * down, 0, 0)
    for s, sg in (('L', -1), ('R', 1)):
        pb['thigh' + s].rotation_euler = (-1.35 * down, 0, sg * -.28 * down)
        pb['shin' + s].rotation_euler = (1.95 * down, 0, 0)
        pb['foot' + s].rotation_euler = (-.55 * down, 0, 0)
    pb['armL'].rotation_euler = (-.75 * down, 0, -.05)  # hand flat by the print
    pb['foreL'].rotation_euler = (-.15 * down, 0, 0)
    pb['armR'].rotation_euler = (-.4 * down - 1.0 * look, 0, .15 + .2 * look)  # then points along the trail
    pb['foreR'].rotation_euler = (-.6 * down * (1 - look) - .05, 0, 0)
    pb['head'].rotation_euler = ((.15 - .55 * look) * down, 0, .3 * look * down)


def whittle(pb, t):
    """Hands only, over idle, sit or talk: the stick in the left hand, small strokes away from him."""
    stroke = max(0, math.sin(2 * math.pi * t * 3))
    pb['armL'].rotation_euler = (-.45, 0, -.12)
    pb['foreL'].rotation_euler = (-1.15, 0, -.45)
    pb['armR'].rotation_euler = (-.5 - .1 * stroke, 0, .12)
    pb['foreR'].rotation_euler = (-1.05 + .25 * stroke, .15, .4)
    pb['head'].rotation_euler = (.32, 0, -.04)
    breathe(pb, t)


def play_banjo(pb, t):
    """Seated by the fire, head down, playing for himself: small strums, the fretting hand shifting now and
    then, an occasional foot tap. The banjo hangs from the fretting fist (working R: his left), across his lap."""
    sit(pb, t)
    strum = math.sin(2 * math.pi * t * 8) * .5 + .5
    shift = .06 * math.sin(2 * math.pi * t * 2)
    pb['spine'].rotation_euler = (.12, 0, 0)
    pb['head'].rotation_euler = (.6, 0, .1)                # eyes on the strings: playing, not performing
    pb['armR'].rotation_euler = (-.8, 0, 1.3)              # fretting arm out to his left: the neck rises ~40 degrees
    pb['foreR'].rotation_euler = (-.9 + shift, 0, 0)
    pb['handR'].rotation_euler = (-.5, .4, 0)
    pb['armL'].rotation_euler = (-.55, 0, -.05)            # strumming arm over the pot in his lap
    pb['foreL'].rotation_euler = (-1.0 - .12 * strum, 0, -.6)
    pb['handL'].rotation_euler = (.25 * strum, 0, 0)
    tap = max(0, math.sin(2 * math.pi * t * 4)) ** 4 if (t % .5) < .25 else 0  # a tap on two beats in four
    pb['footL'].rotation_euler = (-.25 * tap, 0, 0)
    breathe(pb, t)


def stop_banjo(pb, t):
    """The tune runs out: a last soft strum, then the banjo lowers to his lap and he looks up."""
    k = ramp(t, .2, .6)
    play_banjo(pb, .02 * (1 - k))
    pb['foreL'].rotation_euler = (-1.0 + .5 * k, 0, -.6 * (1 - k))
    pb['armR'].rotation_euler = (-.8 + .4 * k, 0, 1.3 - .7 * k)  # the neck comes down across his lap
    pb['foreR'].rotation_euler = (-.9 - .3 * k, 0, 0)
    pb['head'].rotation_euler = (.6 - .65 * ramp(t, .55, .4), .0, .1)  # and he looks up


def bow_hold(pb, draw):
    """Side-on, bow arm out front; the right hand comes back to the cheek as `draw` goes 0 to 1."""
    pb['spine'].rotation_euler = (0, 0, -.35)  # side-on to the target
    pb['head'].rotation_euler = (0, 0, .35)    # but eyes on it
    pb['armL'].rotation_euler = (-1.5, 0, -.05)
    pb['foreL'].rotation_euler = (0, 0, 0)
    pb['armR'].rotation_euler = (-1.45, 0, .2 + .95 * draw)
    pb['foreR'].rotation_euler = (-.2 - 2.0 * draw, 0, 0)
    pb['chest'].scale = (1 + .03 * draw, 1 + .03 * draw, 1)  # breath held


def bow_draw(pb, t):
    """Slow, careful draw, breath held at the end."""
    up = ramp(t, 0, .25)
    pb['armL'].rotation_euler = (-1.5 * up, 0, -.05)
    bow_hold(pb, ramp(t, .25, .55))
    pb['armL'].rotation_euler = (-1.5 * up, 0, -.05)


def bow_loose(pb, t):
    """Release: the right hand flies back, the bow arm stays a beat, then drops."""
    rel = ramp(t, .08, .06)
    bow_hold(pb, 1 - .25 * rel)
    pb['armR'].rotation_euler = (-1.45, 0, 1.15 + .25 * rel)
    drop = ramp(t, .6, .3)
    pb['armL'].rotation_euler = (-1.5 * (1 - drop), 0, -.05)
    pb['armR'].rotation_euler = (-1.45 * (1 - drop), 0, (1.15 + .25 * rel) * (1 - drop) + .1 * drop)
    pb['foreR'].rotation_euler = (-1.7 * (1 - drop) - .15, 0, 0)


def read(pb, t):
    """Pose 3, at the spring: sitting back, one knee up, the small book on it; turns a page now and then."""
    pb['hips'].location = (0, -.13, .03)
    pb['spine'].rotation_euler = (-.12, 0, 0)
    pb['thighL'].rotation_euler = (-1.9, 0, .1)   # the knee up
    pb['shinL'].rotation_euler = (2.1, 0, 0)
    pb['thighR'].rotation_euler = (-1.45, 0, .35)
    pb['shinR'].rotation_euler = (1.1, 0, 0)
    turn = math.sin(math.pi * min(1, max(0, (t - .6) / .25)))
    pb['armL'].rotation_euler = (-.75, 0, .05)
    pb['foreL'].rotation_euler = (-1.0, 0, -.2)
    pb['armR'].rotation_euler = (-.7, 0, -.05)
    pb['foreR'].rotation_euler = (-1.05, .4 * turn, .15)
    pb['head'].rotation_euler = (.38, 0, .04 * turn)
    breathe(pb, t, .6)


def count_moth(pb, t):
    """Looks up, a quiet smile; a small mark on the bow's limb at his shoulder (the luna-moth tally)."""
    up = hold(t, .05, .55, .2)
    mark = hold(t, .55, .9, .12)
    pb['head'].rotation_euler = (-.55 * up + .15 * mark, .05 * up, .1 * mark)
    pb['spine'].rotation_euler = (-.08 * up, 0, 0)
    pb['armR'].rotation_euler = (-1.25 * mark, 0, -.35 * mark + .1)  # across to the bow tip at the left shoulder
    pb['foreR'].rotation_euler = (-1.4 * mark - .15, 0, -.3 * mark)
    pb['armL'].rotation_euler = (.04, 0, -.12)
    breathe(pb, t, .8)


def slip_away(pb, t):
    """The run-away exit: low, quiet, a step back into the trees and gone."""
    a = 2 * math.pi * t
    legs(pb, a, k=.8)
    arms_swing(pb, a, k=.5, out=.08)
    pb['hips'].location = (0, -.02 + .008 * abs(math.cos(a)), 0)
    pb['spine'].rotation_euler = (.18, .05 * math.sin(a), 0)
    pb['head'].rotation_euler = (.05, 0, .25 * math.sin(math.pi * t))  # one look back


def butcher(pb, t):
    """At his rack: hands and the knife at work at waist height, nothing shown (framed off the body)."""
    a = 2 * math.pi * t * 2
    pb['spine'].rotation_euler = (.2, 0, 0)
    pb['armL'].rotation_euler = (-.7, 0, -.1)
    pb['foreL'].rotation_euler = (-.9, 0, -.2)
    pb['armR'].rotation_euler = (-.65 + .1 * math.sin(a), 0, .15)
    pb['foreR'].rotation_euler = (-.9 + .2 * max(0, math.sin(a)), 0, .25)
    pb['head'].rotation_euler = (.3, 0, 0)
    breathe(pb, t)


# Expressions: face-only loops (the runtime plays them over any body clip, at a quarter speed:
# about four seconds a loop). Each has a pose for the brows, both eyelids and the mouth, a
# little life (brows lift and settle) and a blink, so a face never freezes.
#   u: upper lid closing (0 open .. 1 shut), lo: lower lid rising (happy eyes), b: brow height,
#   tilt: brow tilt (+ inner ends up: worry; - inner ends down: frown), jaw: open (the mouth
#   shape itself is painted and swapped by the runtime: src/assembly/mouths.js)
FACE_POSES = {  # big, readable shapes: a face is read from across the room
    'neutral':    dict(u=.12, lo=.05, b=0, tilt=0, jaw=0, life=.006),
    'interested': dict(u=-.2, lo=0, b=.024, tilt=.12, jaw=0, life=.01),
    'surprised':  dict(u=-.5, lo=-.25, b=.042, tilt=.12, jaw=.22, life=.006),
    'sceptical':  dict(u=.15, lo=.1, b=0, tilt=0, jaw=0, life=.006,
                       side=dict(L=dict(u=.58, lo=.38, b=-.035, tilt=-.4), R=dict(u=-.12, b=.036, tilt=.15))),
    'pleased':    dict(u=.2, lo=.75, b=.024, tilt=.12, jaw=0, life=.006),
    'delighted':  dict(u=.55, lo=1.3, b=.032, tilt=.22, jaw=0, life=.012, blink=False),  # closed along an arch: ^ ^
    'hurt':       dict(u=.45, lo=.12, b=-.012, tilt=.65, jaw=0, life=.008),
    'tender':     dict(u=.38, lo=.55, b=.018, tilt=.35, jaw=0, life=.006),
    'angry':      dict(u=.38, lo=.35, b=-.04, tilt=-.7, jaw=0, life=.006),
    'asleep':     dict(u=1.0, lo=.25, b=-.012, tilt=.05, jaw=.04, life=0, blink=False),
}

def face_loop(u=0, lo=0, b=0, tilt=0, jaw=0, life=0, blink=True, side=None):
    def fn(pb, t):
        lift = life * (math.sin(2 * math.pi * t) * .6 + math.sin(4 * math.pi * t + 1) * .4)
        bl = math.sin(math.pi * min(1, max(0, (t - .82) / .07))) if blink else 0  # one blink a loop
        for sx, s in SIDES:
            o = {**dict(u=u, lo=lo, b=b, tilt=tilt), **(side or {}).get(s, {})}  # per-side overrides
            close = max(o['u'], bl) if o['u'] < 1 else o['u']
            pb['lid' + s].rotation_euler = (-.66 * close, 0, 0)          # upper lid rolls down over the eye (1 = shut)
            pb['lidlo' + s].rotation_euler = (.45 * o['lo'] - .08, 0, 0)  # lower lid: tucked at rest, rolls up for happy eyes
            pb['brow' + s].location = (0, 0, o['b'] + lift)              # brows up and down (local Z is up)
            pb['brow' + s].rotation_euler = (0, -sx * o['tilt'], 0)      # tilt: inner end up or down
        pb['jaw'].rotation_euler = (jaw * (1 + .25 * math.sin(2 * math.pi * t)), 0, 0)
    return fn


# ---------- clips baked from Quaternius' Universal Animation Library (CC0; tools/blender/retarget.py) ----------
UAL = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'clips', 'ual-biped.json')))
WORKING = {v: k for k, v in BONE_NAMES.items()}  # standard bone name -> the name the build works with
# lean damping: the library's people lean and swing their whole torso; on our big-headed little bodies that reads
# as flailing, so the spine, chest and neck keep this share of their turn (1 = all of it)
LEAN = {'spine': .7, 'chest': .7, 'neck': .8}


def ual_clip(name, lean=LEAN):
    """A baked clip as an ordinary clip function, at its own length (fn.frames at 24 fps). Each bone's world turn
    from rest D (retarget.py) becomes a local rotation against this rig's rest Q: B = Q⁻¹ · (D_parent⁻¹ · D) · Q."""
    fr = UAL['clips'][name]['frames']
    n = len(fr)
    q = lambda c: Quaternion((c[3], c[0], c[1], c[2]))

    def fn(pb, t):
        f = fr[min(n - 1, int(round(t * (n - 1))))]
        D = {WORKING.get(b, b): q(c) for b, c in f['D'].items()}
        for wn, d in D.items():
            b = pb[wn]
            par = b.parent.name if b.parent else None
            rel = (D[par].inverted() @ d) if par in D else d
            if wn in lean:
                rel = Quaternion().slerp(rel, lean[wn])
            Q = b.bone.matrix_local.to_quaternion()
            b.rotation_euler = (Q.inverted() @ rel @ Q).to_euler('XYZ')
            if wn == 'hips':
                b.location = Q.inverted() @ V(f['hips'])
    fn.frames = n
    return fn


UAL_CLIPS = {k: ual_clip(k) for k in ('sit_enter', 'sit_exit', 'sit_talk', 'interact', 'pick_up', 'kneel_fix', 'swim',
                                       'swim_idle', 'torch_idle', 'crouch_walk')}

CLIPS = {'idle': idle, 'walk': walk, 'run': run, 'talk': talk, 'carry': carry, 'sit': sit, 'crouch': crouch, 'dance': dance,
         'think': think, 'plant': plant, 'hover': hover, 'wave': wave_hello,
         # shared, then Bagel's (character-sheets/bagel.md §6); any biped can play them
         'write': write, 'book_open': book_open, 'book_page_turn': book_page_turn, 'book_close': book_close,
         'snuff': snuff, 'stove_grumble': stove_grumble, 'keys_unlock': keys_unlock, 'cards_deal': cards_deal,
         'stomp_off': stomp_off, 'recognise': recognise, 'lecture': lecture, 'lean_down': lean_down,
         # Hank's (character-sheets/hank.md §6)
         'give_knife': give_knife, 'track': track, 'whittle': whittle, 'play_banjo': play_banjo, 'stop_banjo': stop_banjo, 'bow_draw': bow_draw, 'bow_loose': bow_loose,
         'read': read, 'count_moth': count_moth, 'slip_away': slip_away, 'butcher': butcher,
         **UAL_CLIPS}


def with_wings(fn, amp=.12):
    """Any body clip plus a slow, gentle wing flutter (people without wings don't show it)."""
    def clip(pb, t):
        fn(pb, t)
        a = 2 * math.pi * t
        for sx, s in SIDES:
            pb['wing' + s].rotation_euler = (0, sx * (.18 + amp * math.sin(a)), .05 * math.cos(a))
    clip.frames = getattr(fn, 'frames', 25)
    return clip


CLIPS = {k: (v if k == 'hover' else with_wings(v)) for k, v in CLIPS.items()}
CLIPS.update({'expr_' + k: face_loop(**v) for k, v in FACE_POSES.items()})


# ---------- clothes and hair (skinned layers; tinted per character) ----------
def layers():
    G = L.garment
    ax = lambda c: abs(c.x)
    torso = lambda c: .2 < c.z < .47
    sleeves_short = lambda c: c.z > .34 and ax(c) < .2
    sleeves_long = lambda c: c.z > .27 and ax(c) < .23
    hem = lambda lo_z, hi_z: (lambda c: max(sst(lo_z + .02, lo_z, c.z), sst(hi_z - .02, hi_z, c.z)))
    out = [
        G(lo, 'cloth:tunic', lambda c, n: torso(c) and (ax(c) < .135 or sleeves_short(c)), .008, hem=hem(.2, .47), seed=1),
        G(lo, 'cloth:trousers', lambda c, n: .06 < c.z < .27 and ax(c) < .13, .007, hem=hem(.06, .27), seed=2),
        G(lo, 'cloth:boots', lambda c, n: c.z < .085, .011, hem=hem(-.1, .085), seed=3),
        G(lo, 'cloth:waistcoat', lambda c, n: .29 < c.z < .46 and ax(c) < .118, .016, tris=3000, hem=hem(.29, .46), seed=4),
        G(lo, 'cloth:neckcloth', lambda c, n: .44 < c.z < .53 and math.hypot(c.x, c.y) < .095, .02, tris=500, seed=5),
        # open down the chest (waistcoat and neckcloth show), closed in the skirt; thick enough to clear a waistcoat
        G(lo, 'cloth:coat.long', lambda c, n: .29 < c.z < .47 and (ax(c) < .14 or (sleeves_long(c) and c.z > .315)) and not (c.y < -.04 and ax(c) < .045 and c.z > .33), .032,
          extra=[L.skirt('coat_skirt', .32, .1, (.14, .125), flare=1.3), L.skirt('coat_waist', .345, .285, (.152, .137), flare=1.04)], tris=6000, hem=hem(.07, .47), seed=6),
        G(lo, 'cloth:cloak', lambda c, n: .25 < c.z < .5 and c.y > -.03 and ax(c) < .2, .026,
          extra=[L.skirt('cloak_skirt', .44, .08, (.15, .11), flare=1.25, back_only=True)], tris=1800, seed=7),
        G(lo, 'cloth:dress.wrap', lambda c, n: .24 < c.z < .46 and ax(c) < .13, .012,
          extra=[L.skirt('dress_skirt', .29, .04, (.12, .105), flare=1.45)], tris=2000, hem=hem(.04, .46), seed=8),
        G(lo, 'cloth:apron', lambda c, n: .26 < c.z < .42 and c.y < -.04 and ax(c) < .1, .03,
          extra=[L.skirt('apron_skirt', .28, .12, (.12, .11), flare=1.12, front_only=True)], tris=900, hem=hem(.12, .42), seed=9),
        G(lo, 'cloth:hood', lambda c, n: c.z > .6 and c.y > -.15, .03, tris=1400, hem=hem(.6, 2), seed=10),
        G(lo, 'cloth:cap.velvet', lambda c, n: c.z > .87 and c.y > -.12, .016, tris=600, hem=hem(.87, 2), seed=11),
    ]
    top = lambda c, n: (c.z > .79 or (c.z > .64 and c.y > -.06)) and not (c.z < .7 and abs(c.x) > .18 and c.y < .04)
    bun = L.blob_mesh('bun', [((0, .2, .86), .09)], voxel=.012, smooth=4)
    long_fall = L.skirt('hair_fall', .74, .44, (.2, .18), flare=.95, back_only=True)
    def combed(c, n):
        side = abs(c.x) > .15 and .64 < c.z < .8 and c.y > -.1  # temples and above the ears
        back = c.y > .08 and .62 + .025 * math.sin(c.x * 60) < c.z < .8  # a low band round the back, ragged below
        return side or back

    def combed_strands(co, n):  # fine strands brushed forward, a little thin and see-through in value
        a = math.atan2(co.z - .72, co.y)
        k = math.sin(a * 14 + 2 * noise.noise(co * 6))
        return .62 + .26 * max(0, k) ** .6 + .06 * n.z

    def strands(co, n):  # painted locks flowing from the crown
        a = math.atan2(co.x, co.y + .02)
        return .8 + .07 * math.sin(a * 14 + 2 * noise.noise(co * 5)) + .1 * n.z
    out += [
        G(lo, 'hair:short', top, .014, tris=1500, seed=12, value=strands),
        G(lo, 'hair:bun', top, .012, extra=[bun], tris=1800, seed=13, value=strands),
        G(lo, 'hair:long', lambda c, n: (c.z > .62 and c.y > -.16 and not (c.y < -.1 and c.z < .74)), .016, extra=[long_fall], tris=2000, seed=14, value=strands),
        # thin hair round the sides and back, combed forward at the temples; the high domed
        # forehead and crown stay bare (Bagel: the velvet cap sits on skin)
        G(lo, 'hair:combed_forward', combed, .01, tris=1800, seed=15, value=combed_strands),
    ]
    return out


# ---------- sockets ----------
def sockets(S):
    S.skin = True  # hip, pocket, belt, lapel... stay on the skin however wide the morphs make the body
    for sx, s in SIDES:
        # the eye rides the face surface (sampled at its front), not its deep centre
        S.add('eye' + s, EYE[s], (.3 * sx, -1, .05), 'head', fwd=(0, 0, -1), at=EYE_FRONT[s])
        S.add('lid' + s, EYE[s], (.3 * sx, -1, .05), 'lid' + s, fwd=(0, 0, -1), at=EYE_FRONT[s])
        S.add('lidlo' + s, EYE[s], (.3 * sx, -1, .05), 'lidlo' + s, fwd=(0, 0, -1), at=EYE_FRONT[s])
        S.surface('brow' + s, V(.085 * sx, -.1, .758), (.2 * sx, -1, 0), bone='brow' + s, fwd=(0, 0, -1))
        S.surface('ear' + s, SK['head'] + V(0, .01, 0), (sx, .05, .1), bone='head', fwd=(0, -1, 0))
        jp, _ = L.surface_point(lo, V(.04 * sx, -.1, .598), (0, -1, 0))  # on the face at the mouth corner, pointing up
        S.add('jaw' + s, jp + V(0, .003, 0), (0, 0, 1), 'jaw', fwd=(0, -1, 0))
        S.add('hand' + s, SK['hand' + s] + V(0, 0, -.02), (0, 0, -1), 'hand' + s, fwd=(0, -1, 0))  # +Z down along the fingers
        S.surface('hip' + s, SK['pelvis'] + V(0, 0, .01), (sx, 0, 0), bone='hips', fwd=(0, -1, 0), inside=True)  # not on the hanging arm
        S.surface('pocket' + s, SK['belly'] + V(.06 * sx, 0, -.02), (0, -1, 0), bone='spine', fwd=(0, 0, 1))
        S.surface('arm_tuck' + s, SK['elbow' + s] + V(0, 0, .04), (sx, 0, 0), bone='arm' + s, fwd=(0, -1, 0))
        S.add('wing' + s, WING[s], (0, 1, .2), 'wing' + s, fwd=(0, 0, 1))
        S.surface('keepsake_wrist' + s, SK['wrist' + s], (sx * .3, -1, 0), bone='fore' + s, fwd=(0, 0, 1))
    S.surface('head_top', SK['crown'] + V(0, -.02, 0), (0, -.1, 1), bone='head')
    S.surface('scalp', SK['crown'], (0, .2, 1), bone='head')
    S.surface('neck', SK['neck'] + V(0, 0, .01), (0, -1, 0), bone='chest', fwd=(0, 0, 1))
    S.surface('back', SK['chest'], (0, 1, 0), bone='chest', fwd=(0, 0, 1))
    S.surface('lapel', SK['chest'] + V(-.05, 0, .01), (-.2, -1, .2), bone='chest', fwd=(0, 0, 1))
    S.surface('neck_pin', SK['neck'] + V(0, 0, -.03), (0, -1, 0), bone='chest', fwd=(0, 0, 1))
    S.surface('belt', SK['pelvis'] + V(0, 0, .04), (0, -1, 0), bone='hips', fwd=(0, 0, 1))
    S.add('ground', V(.14, -.06, 0), (0, 0, 1), 'hips', fwd=(0, -1, 0))


# ---------- parts (socket space: +Z out of the surface, -Y forward, right side) ----------
MATS = {}


def solid(ob, slot, value=lambda c, n: (.7 + .3 * max(0, n.z),) * 3):
    """Paint a part piece and give it its slot's material: one shared material per slot, so a
    part made of many pieces exports as one mesh per slot (one draw call), not one per piece."""
    paint(ob, value)
    if slot not in MATS:
        MATS[slot] = L.slot_material(slot)
    ob.data.materials.append(MATS[slot]); return ob


def parts(P):
    T = L.tube
    # eye (socket space: +Z out of the face, +Y up): an almond eyeball with a tintable iris,
    # an upper lid on the lid bone (rotating it closes the eye), and a catch-light
    r = EYE_R
    eyes, _ = L.eye('eye', V(0, 0, 0), r, V(0, 0, 1), os.path.join(TEX, 'eye_mask.png'), uvs=True, seg=(40, 40))
    ball = eyes[0]
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ball.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < EYE_CAP * r], context='VERTS')  # only the front cap shows
    bm.to_mesh(ball.data); bm.free()
    for v in ball.data.vertices:
        v.co.y *= .88  # a touch almond
    ball.data.materials[0].name = 'slot:iris'
    # lids in the skin colour, each with a dark lash line along its edge so it reads at a glance
    lash = lambda c, w, open_, R, dark, arch=LID_ARCH: dark + (1 - dark) * sst(.0, w * R, abs(c.y) - lid_edge(c.x / 1.04, R, open_, arch))
    R1, R2 = r * 1.036, r * 1.03
    lid = lid_shell(R1, open_=.15)  # rests across the top of the iris
    solid(lid, 'back', lambda c, n: (lash(c, .09, .15, R1, .15) * (.7 + .12 * max(0, n.y)),) * 3)  # as dark as the shaded face
    lidlo = lid_shell(R2, open_=.36, lower=True)  # tucked under the eye until a smile rolls it up
    solid(lidlo, 'back', lambda c, n: (lash(c, .07, .36, R2, .3, -LID_ARCH) * .74,) * 3)
    hz = lambda x, y: math.sqrt(max(0, 1 - x * x - y * y)) * r * 1.004
    hl = solid(L.disc('hl', (r * .16, r * .19, hz(.16, .19)), r * .1, normal=(0, 0, 1), seg=10), 'white')
    hl2 = solid(L.disc('hl2', (-r * .12, -r * .15, hz(.12, .15)), r * .04, normal=(0, 0, 1), seg=8), 'white')
    P += [join([ball], 'part:eye.almond'), join([lid], 'part:eye.almond@lid'), join([lidlo], 'part:eye.almond@lidlo'), join([hl, hl2], 'part:eye.almond:glow')]

    # brows (socket space: +Z out of the face, +Y up, +X outward): a soft tapered arc
    bp = [V(-.035 + .07 * k / 6, .006 * math.sin(math.pi * k / 6), .004) for k in range(7)]
    brow = T('brow', bp, [.004, .008, .009, .009, .008, .006, .003], seg=8)
    for v in brow.data.vertices:
        v.co.z = .004 + (v.co.z - .004) * .45  # flat against the brow
    P.append(join([solid(brow, 'pattern', lambda c, n: (1, 1, 1))], 'part:brow.soft'))

    # ears (socket space: +Z out of the head, -Y forward, -X up): built straight, flattened,
    # then bent up and back toward the tip
    def ear(length, width, up, back, cup=.3):
        e = T('ear', [V(0, 0, -.012 + length * k) for k in (0, .15, .35, .55, .75, .9, 1)], [width * k for k in (.75, 1, .95, .8, .55, .3, .04)], seg=12)
        for v in e.data.vertices:
            t = max(0, v.co.z / length)
            v.co.y *= .3
            v.co.y += cup * width * (v.co.x / width) ** 2  # a little cupped
            v.co += V(-up * t ** 1.4, back * t ** 1.4, 0)
        return solid(e, 'back')
    P += [join([ear(.06, .032, .0, .01)], 'part:ear.round'), join([ear(.2, .05, .06, .07)], 'part:ear.goblin'),
          join([ear(.075, .04, -.015, .015)], 'part:ear.ogre'), join([ear(.13, .032, .07, .04)], 'part:ear.fae')]
    tusk = T('tusk', L.curve_pts((0, 0, -.006), (0, -.006, .034), (0, -.008, 0), 4), [.01, .009, .006, .002], seg=8)
    P.append(join([solid(tusk, 'bone')], 'part:tusk.small'))

    # warden wings: two painted wing planes on the wing bone (tinted like moth wings)
    wl = []
    for kind, box, dz in (('fore', (0, -.25, .55, .1), 0), ('hind', (0, 0, .4, .4), -.006)):
        w = L.wing_plane(kind, box, 1, os.path.join(TEX, f'wingmask_round_{kind}.png'), lambda x, y, dz=dz: .06 * x + dz)
        w.data.materials.clear(); w.data.materials.append(L.slot_material('wing', os.path.join(TEX, f'wingmask_round_{kind}.png'), alpha=True))
        wl.append(w)
    P.append(join(wl, 'part:wings.fae'))
    # fairy-folk wings (Simone, Augie): two long narrow glassy blades a side, dragonfly-like, the forewing raised a little
    # and the hindwing lowered, on the same wing bone as the wardens' (so every wing clip drives them)
    dl = []
    for kind, box, rot, dz in (('fore', (0, -.07, .6, .05), -.24, .004), ('hind', (0, -.02, .56, .1), .2, -.004)):
        tex = os.path.join(TEX, f'wingmask_dragon_{kind}.png')
        w = L.wing_plane(kind, box, 1, tex, lambda x, y, dz=dz: .05 * x + dz, nx=16)
        w.data.materials.clear(); w.data.materials.append(L.slot_material('wing', tex, alpha=True))
        c, s_ = math.cos(rot), math.sin(rot)
        for v in w.data.vertices:
            x, y = v.co.x, v.co.y
            v.co.x, v.co.y = c * x - s_ * y, s_ * x + c * y
        dl.append(w)
    P.append(join(dl, 'part:wings.dragonfly'))
    spots = []  # eyespots that glow at night (glow2: per warden)
    for (x, y, rr), dz in (((.38, -.13, .05), 0), ((.25, .22, .032), -.006)):
        z = .06 * x + dz
        spots += [solid(L.disc('spot', (x, y, z + .0025 * k), rr, seg=14), 'glow2') for k in (1, -1)]
    P.append(join(spots, 'part:wings.fae:glow'))

    # flower crown (head_top)
    fl, cg = [], []
    for k in range(7):
        a = 2 * math.pi * k / 7
        c = V(math.cos(a) * .12, math.sin(a) * .11, -.02)
        for j in range(5):
            b = a + 2 * math.pi * j / 5
            p = T('petal', [c, c + V(math.cos(b), math.sin(b), .6).normalized() * .03], [.012, .004], seg=6)
            fl.append(solid(p, 'accent'))
        cg.append(solid(T('fc', [c, c + V(0, 0, .01)], [.008, .006], seg=6), 'glow'))
    P += [join(fl, 'part:hat.flower'), join(cg, 'part:hat.flower:glow')]

    # Simone's flowers (scalp): small flowers stuck into the hair at odd angles, untidy, never a crown; coral, violet,
    # cream and salmon from her palette and cloth slots (DRAFT for the design sheet: one fixed scatter)
    import random
    rnd = random.Random(7)
    fl, cg = [], []
    for k, slot in enumerate(['accent', 'outer', 'belly', 'glow2', 'accent', 'outer', 'lining']):
        th, ph = rnd.uniform(.55, 1.45), 2 * math.pi * k / 7 + rnd.uniform(-.4, .4)
        nrm = V(math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))
        nrm = (nrm + V(rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), rnd.uniform(-.2, .3))).normalized()  # at odd angles
        c = V(0, 0, -.2) + V(math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)) * .25
        size = rnd.uniform(.8, 1.3) * .042
        t1 = nrm.orthogonal().normalized(); t2 = nrm.cross(t1)
        for j in range(5):
            b_ = 2 * math.pi * j / 5 + rnd.uniform(0, 1)
            d = (t1 * math.cos(b_) + t2 * math.sin(b_) + nrm * .35).normalized()
            fl.append(solid(T('petal', [c, c + d * size * 1.5], [size * .55, size * .2], seg=6), slot))
        cg.append(solid(T('fc', [c, c + nrm * size * .3], [size * .22, size * .18], seg=6), 'glow2'))
    P += [join(fl, 'part:flowers.scatter'), join(cg, 'part:flowers.scatter:glow')]

    # Augie's scarf (back): the long red end hanging from the neck down his back and trailing on the ground behind
    # him (DRAFT for the design sheet: rigid; the game version gets a short bone chain so it swings and drags)
    sp = [V(0, -.1, .03), V(.01, -.02, .06), V(0, .15, .09), V(-.01, .32, .13), V(0, .43, .2), V(.01, .45, .34)]  # socket +Y is down
    scarf = T('scarf', sp, [.032, .034, .034, .033, .032, .03], seg=8)
    for v in scarf.data.vertices:  # flatten the tube into a strip: keep its width (x), squash its thickness
        c = min(sp, key=lambda q: (q - v.co).length)
        off = v.co - c
        v.co = c + V(off.x, off.y * .22, off.z * .22)
    P.append(join([solid(scarf, 'accent')], 'part:scarf.long'))

    # props held in the hand (socket +Z points down along the fingers)
    def lantern(name, s, glow_slot='glow'):
        bail = solid(T('bail', L.curve_pts((-.025 * s, 0, 0), (.025 * s, 0, 0), (0, 0, -.03 * s), 6), [.004 * s] * 6, seg=5, cap=False), 'metal')
        frame = solid(T('frame', [V(0, 0, .03 * s), V(0, 0, .04 * s), V(0, 0, .1 * s), V(0, 0, .11 * s)], [.02 * s, .035 * s, .035 * s, .02 * s], seg=8), 'metal')
        core = solid(T('core', [V(0, 0, .045 * s), V(0, 0, .095 * s)], [.026 * s, .026 * s], seg=10), glow_slot)
        return [join([bail, frame], f'part:{name}'), join([core], f'part:{name}:glow')]
    P += lantern('lantern.goblin', 1.0) + lantern('lantern.candle', .8)
    staff = solid(T('staff', L.curve_pts((0, 0, .12), (0, 0, -.62), (.02, 0, 0), 8), [.012, .011, .011, .01, .01, .011, .012, .01], seg=8), 'lining',
                  lambda c, n: (.6 + .3 * max(0, n.x) + .1 * noise.noise(c * 40),) * 3)
    curl = solid(T('curl', [V(0, 0, -.62)] + [V(math.cos(a) * .035, 0, -.66 - math.sin(a) * .035) for a in [i * .5 for i in range(9)]], [.01] * 10, seg=6), 'lining')
    orb = solid(T('orb', [V(.0, 0, -.645), V(0, 0, -.685)], [.022, .022], seg=12), 'glow')
    P += [join([staff, curl], 'part:staff.warden'), join([orb], 'part:staff.warden:glow')]
    book = solid(T('book', [V(0, -.09, 0), V(0, .09, 0)], [.07, .07], seg=4), 'accent')
    for v in book.data.vertices:  # flat against the side under the arm (+Z is out of the body)
        v.co.z = v.co.z * .35 + .03
        v.co.x *= 1.25
    P.append(join([book], 'part:book.huge'))
    # at the hip and belt (+Z out of the body)
    pouch = solid(T('pouch', L.curve_pts((0, 0, .0), (0, 0, -.06), (0, 0, .0), 5), [.02, .032, .035, .03, .015], seg=10), 'lining')
    for v in pouch.data.vertices:
        v.co.z, v.co.x = v.co.z * .6 + .02, v.co.x
    P.append(join([pouch], 'part:pouch.seeds'))
    knife = [solid(T('grip', [V(0, 0, .01), V(0, 0, -.04)], [.008, .008], seg=6), 'dark'), solid(T('blade', [V(0, 0, -.04), V(0, 0, -.11)], [.01, .001], seg=4), 'metal')]
    P.append(join(knife, 'part:knife'))
    # Hank's knife: sheathed at the hip (hangs down the thigh, -X in hip socket space), and held in the fist
    # (+Y along the fist like bow.held; the blade out past the thumb, so 'give_knife' offers the handle)
    sh = [solid(T('sheath', [V(-.035, 0, .018), V(-.12, 0, .02)], [.014, .006], seg=6), 'lining'),
          solid(T('grip', [V(.012, 0, .018), V(-.035, 0, .018)], [.008, .009], seg=6), 'dark'),
          solid(T('pommel', [V(.02, 0, .018), V(.012, 0, .018)], [.004, .009], seg=6), 'metal')]
    P.append(join(sh, 'part:knife.sheathed'))
    hk = [solid(T('grip', [V(0, -.035, 0), V(0, .03, 0)], [.009, .009], seg=6), 'dark'),
          solid(T('guard', [V(0, .03, 0), V(0, .036, 0)], [.014, .014], seg=6), 'metal'),
          solid(T('blade', [V(0, .036, 0), V(0, .11, 0)], [.011, .001], seg=4), 'metal')]
    P.append(join(hk, 'part:knife.held'))
    keys = [solid(T('ring', [V(math.cos(a) * .02, 0, math.sin(a) * .02) for a in [i * .7 for i in range(10)]], [.003] * 10, seg=4, cap=False), 'metal')]
    for k in range(5):
        a = -.6 + .3 * k
        keys.append(solid(T('key', [V(math.sin(a) * .02, 0, -.02), V(math.sin(a) * .06, 0, -.02 - math.cos(a) * .05)], [.004, .003], seg=4), 'metal'))
    P.append(join(keys, 'part:keys.ring'))
    # small things for hands and pockets (Bagel first; Bernardo and Simone share the pencil)
    snuff = solid(T('snuff', [V(0, 0, .0), V(0, 0, .014)], [.022, .022], seg=12), 'metal')
    for v in snuff.data.vertices:
        v.co.y *= .7
    P.append(join([snuff], 'part:snuffbox'))
    pencil = [solid(T('pencil', [V(0, 0, 0), V(0, 0, .07)], [.005, .005], seg=6), 'accent'),
              solid(T('lead', [V(0, 0, .07), V(0, 0, .085)], [.005, .0008], seg=6), 'dark')]
    P.append(join(pencil, 'part:pencil'))
    stick = [solid(T('stick', L.curve_pts((0, 0, .06), (0, 0, -.5), (.01, 0, 0), 8), [.011, .011, .01, .01, .01, .01, .011, .012], seg=7), 'lining',
                   lambda c, n: (.55 + .3 * max(0, n.x) + .12 * noise.noise(c * 50),) * 3),
             solid(T('knob', [V(0, 0, .06), V(0, 0, .085)], [.018, .014], seg=8), 'metal')]
    P.append(join(stick, 'part:stick'))
    # a fan of playing cards, for whist
    cards = []
    for k in range(5):
        a = -.5 + .25 * k
        c = solid(T('card', [V(0, 0, 0), V(math.sin(a) * .05, 0, math.cos(a) * .05)], [.016, .016], seg=4), 'bone')
        for v in c.data.vertices:
            v.co.y = v.co.y * .08 + .001 * k
        cards.append(c)
    P.append(join(cards, 'part:cards'))

    # Hank's woodcraft: the bow across his back (back socket: +Z out of the back, -Y up, X across),
    # the same bow in the left fist for bow_draw, a quiver of creature-feather arrows, a whittling
    # stick and a coil of snare cord. Wood is slot accent so a part colour paints it.
    def bow(name, a, b, bulge, z0):
        wood = solid(T('bow', L.curve_pts(a, b, bulge, 9), [.004, .007, .009, .011, .013, .011, .009, .007, .004], seg=7), 'accent',
                     lambda c, n: (.6 + .3 * max(0, n.z) + .12 * noise.noise(c * 60),) * 3)
        grip = solid(T('grip', [(V(a) + V(b)) / 2 + V(bulge) - (V(b) - V(a)).normalized() * .03, (V(a) + V(b)) / 2 + V(bulge) + (V(b) - V(a)).normalized() * .03], [.015, .015], seg=7), 'lining')
        string = solid(T('string', [V(a) + V(0, 0, z0), V(b) + V(0, 0, z0)], [.0018, .0018], seg=4, cap=False), 'bone')
        return join([wood, grip, string], name)
    P.append(bow('part:bow', (.15, -.25, .03), (-.15, .25, .03), (0, 0, .05), 0))
    P.append(bow('part:bow.held', (0, -.27, .03), (0, .27, .03), (0, 0, -.06), 0))  # in the fist: +Y along the bow
    qv = [solid(T('quiver', [V(-.04, -.13, .04), V(-.1, .14, .035)], [.03, .024], seg=10), 'lining',
                lambda c, n: (.55 + .3 * max(0, n.z) + .1 * noise.noise(c * 40),) * 3)]
    for k in range(4):
        x0, y0 = -.045 + .012 * (k - 1.5), -.12
        top = V(x0 + .01 * (k - 1.5), y0 - .1, .045)
        qv.append(solid(T('shaft', [V(x0, y0, .04), top], [.0025, .0025], seg=4), 'bone'))
        qv.append(solid(T('fletch', [top + V(0, .035, 0), top], [.009, .002], seg=3), 'accent'))
    P.append(join(qv, 'part:quiver'))
    # Hank's banjo: old, open-backed, hand-made; the rim worn pale where his forearm rests, one string missing
    # (four of five; he plays around the gap). 'banjo' is authored lying flat (head up +Z, neck along +Y):
    # on the back socket and as camp set dressing. 'banjo.held' has the neck through the fist (+Y, like bow.held).
    def banjo(name, place):
        worn = place(V(.07, -.03, .012))  # where his forearm rests on the rim
        wood = lambda c, n: (.58 + .3 * max(0, n.z) + .1 * noise.noise(c * 50) + .3 * sst(.06, .015, (c - worn).length),) * 3
        rim = solid(T('rim', [place(V(0, 0, -.016)), place(V(0, 0, .014))], [.078, .078], seg=18, cap=False), 'accent', wood)
        head = solid(L.disc('head', place(V(0, 0, .012)), .072, normal=place(V(0, 0, 1)) - place(V(0, 0, 0)), seg=18), 'bone')
        neck = solid(T('neck', [place(V(0, .07, .012)), place(V(0, .3, .012))], [.012, .01], seg=6), 'accent', wood)
        peghead = solid(T('peghead', [place(V(0, .3, .012)), place(V(0, .35, .012))], [.02, .017], seg=6), 'accent', wood)
        bits = [rim, head, neck, peghead]
        for k in range(4):  # pegs, and a fifth on the side of the neck (its string is the missing one)
            bits.append(solid(T('peg', [place(V((.017 * (1 if k % 2 else -1), .315 + .02 * (k // 2), .012))), place(V((.03 * (1 if k % 2 else -1), .315 + .02 * (k // 2), .012)))], [.004, .004], seg=4), 'dark'))
        bits.append(solid(T('peg5', [place(V(.012, .2, .012)), place(V(.024, .2, .012))], [.004, .004], seg=4), 'dark'))
        for k, x in enumerate((-.006, -.002, .002, .006, .009)):
            if k == 3:
                continue  # the missing string
            bits.append(solid(T('string', [place(V(x * .8, -.05, .0145)), place(V(x, .3, .0215))], [.0012, .0012], seg=3, cap=False), 'metal'))
        bits.append(solid(T('bridge', [place(V(-.012, -.035, .015)), place(V(.012, -.035, .015))], [.003, .003], seg=4), 'dark'))
        return join(bits, name)
    P.append(banjo('part:banjo', lambda v: v + V(.05, -.05, .02)))  # on the back: neck up past the shoulder, beside the quiver
    # held: the neck through the fist, the pot down past the little finger toward his lap
    rot = Matrix.Rotation(math.pi / 2, 3, 'Y')
    P.append(banjo('part:banjo.held', lambda v: rot @ V(-v.x, .22 - v.y, v.z - .012)))  # fist high on the neck, pot toward the lap
    wh = [solid(T('whittle', [V(0, 0, -.03), V(0, 0, .06)], [.009, .008], seg=6), 'bone',
                lambda c, n: (.85 + .15 * max(0, n.x),) * 3),
          solid(T('shaving', L.curve_pts((0, .008, .045), (.004, .025, .07), (.01, 0, 0), 4), [.004, .004, .003, .001], seg=3), 'bone')]
    P.append(join(wh, 'part:whittle'))
    coil = [solid(T('loop', [V(math.cos(a2) * (.03 + .002 * k), math.sin(a2) * (.03 + .002 * k) - .01, .012 + .004 * k) for a2 in [j * .52 for j in range(13)]],
                    [.004] * 13, seg=5, cap=False), 'lining',
                     lambda c, n: (.75 + .25 * noise.noise(c * 90),) * 3) for k in range(3)]  # hemp
    P.append(join(coil, 'part:cord.coil'))

    # keepsakes (small, on lapel / belt / neck_pin / keepsake_wrist; set by code from memories)
    P.append(join([solid(T('quill', L.curve_pts((0, 0, 0), (0, .01, .09), (.01, 0, 0), 5), [.002, .008, .01, .008, .002], seg=6), 'white')], 'part:keepsake.quill'))
    md = [solid(T('ribbon', [V(0, 0, .002), V(0, .0, -.03)], [.008, .008], seg=4), 'accent'), solid(L.disc('medal', (0, 0, -.035), .014, normal=(0, 0, 1), seg=14), 'metal')]
    P.append(join(md, 'part:keepsake.medal'))
    fw = [solid(T('fp', [V(0, 0, 0), V(math.cos(a) * .015, math.sin(a) * .015, .004)], [.006, .002], seg=5), 'accent') for a in [i * 1.256 for i in range(5)]]
    P += [join(fw, 'part:keepsake.flower'), join([solid(L.disc('fc', (0, 0, .004), .004, seg=8), 'glow')], 'part:keepsake.flower:glow')]
    P.append(join([solid(T('feather', L.curve_pts((0, 0, 0), (0, -.01, .06), (.008, 0, 0), 5), [.002, .009, .01, .006, .001], seg=6), 'accent')], 'part:keepsake.feather'))
    P.append(join([solid(L.blob_mesh('stone', [((0, 0, .006), .012, (1.2, .9, .7))], voxel=.004, smooth=2), 'pattern')], 'part:keepsake.stone'))
    return P


LID_ARCH = .55  # lid edges arch over the iris (an upper lid closing still reads as a curve: a happy eye)


def lid_edge(x, R, open_, arch=LID_ARCH):
    """Height of a lid's edge at x (socket space): with arch > 0 highest over the middle, lower at
    the corners. The lower lid is cut with a negative arch, so once mirrored its edge also arches
    up: rising, it leaves a happy crescent of eye (^ ^) rather than a slit."""
    return open_ * R - arch * R * (x / R) ** 2


def lid_shell(R, open_=.3, thick=.004, lower=False):
    """An upper eyelid in socket space (+Z out, +Y up): a sphere shell over the top of the eye,
    covering it down to height open_*R in front, thickened inward. lower: the same, mirrored
    to sit under the eye (the lower lid)."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=40, radius=R)
    arch = -LID_ARCH if lower else LID_ARCH
    drop = [v for v in bm.verts if v.co.y < lid_edge(v.co.x, R, open_, arch) or v.co.z < EYE_CAP * R]  # the visible cap, above the arched lid line
    bmesh.ops.delete(bm, geom=drop, context='VERTS')
    L.relax_edges(bm, iters=3, k=.5)
    for v in bm.verts:  # back onto the sphere after relaxing, so the rim hugs the eye
        v.co = v.co.normalized() * R
    bm.normal_update()
    for v in bm.verts:
        v.co.x *= 1.04
        if lower:
            v.co.y = -v.co.y
    if lower:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    ob = L.from_bmesh('lid', bm)
    m = ob.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; m.offset = -1
    L.apply_mods(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


if __name__ == '__main__':
    L.plan.build(globals())
