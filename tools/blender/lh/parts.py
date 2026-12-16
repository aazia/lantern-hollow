"""Parts every body plan can use (eyes, feelers, caps, claws, eye stalks, fronds), built in
socket space: +Z out of the surface, -Y forward, right side (the runtime mirrors the left).
"""


import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from .base import *
import lh as L  # other modules, looked up at call time



def eye(name, centre, r, look, tex, lid_col=None, lid=.35, lid_tilt=0.0, uvs=False, seg=(24, 16)):
    """A textured eyeball facing `look`, an optional upper lid (skin colour) covering `lid`
    of it, and a catch-light (returned separately for the glow mesh).
    uvs: give the ball real UVs so the painted iris shows. The creature kits were built
    without (their eyes show one texel of the painting); turning it on for them changes
    every creature's look, so it waits for Azia's approval."""
    look = Vector(look).normalized()
    bm = bmesh.new()
    if uvs:
        bm.loops.layers.uv.new('UVMap')
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r, calc_uvs=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name)
    rot = V(0, 0, 1).rotation_difference(look).to_matrix().to_4x4()
    ob.data.transform(Matrix.Translation(centre) @ rot)
    m = textured_material(name + '_m', tex, alpha=False, rough=.2)
    me.materials.append(m)
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i in range(len(me.vertices)):
        ca.data[i].color = (1, 1, 1, 1)
    for p in me.polygons:
        p.use_smooth = True
    parts = [ob]
    if lid_col:
        # upper lid: a shell slightly bigger than the eye, covering its top
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=r * 1.12)
        up = V(0, 0, 1)
        side = look.cross(up).normalized(); lup = side.cross(look).normalized()
        lup = (lup * math.cos(lid_tilt) + side * math.sin(lid_tilt)).normalized()
        cut = 1 - 2 * lid
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co.normalized().dot(Matrix.Identity(3) @ V(0, 0, 1)) < cut)], context='VERTS')
        lm = bpy.data.meshes.new(name + '_lid'); bm.to_mesh(lm); bm.free()
        lo = link(lm, name + '_lid')
        lo.data.transform(Matrix.Translation(centre) @ V(0, 0, 1).rotation_difference(lup).to_matrix().to_4x4())
        paint(lo, lambda co, n: lid_col)
        sol = lo.modifiers.new('t', 'SOLIDIFY'); sol.thickness = r * .12; apply_mods(lo)
        parts.append(lo)
    # catch-light, up and to the side of the pupil
    hl = bmesh.new()
    bmesh.ops.create_uvsphere(hl, u_segments=8, v_segments=6, radius=r * .2)
    hm = bpy.data.meshes.new(name + '_hl'); hl.to_mesh(hm); hl.free()
    h = link(hm, name + '_hl')
    side = look.cross(V(0, 0, 1)).normalized()
    p = Vector(centre) + (look * .78 + V(0, 0, .45) + side * .25).normalized() * r * 1.02
    h.data.transform(Matrix.Translation(p))
    paint(h, lambda co, n: (1, 1, 1))
    return parts, h


def common_parts(tex, eye_tex='eye_mossback.png'):
    """Parts every plan can use: eye.round, eye.glow, cap.glow, claw.hook, feeler.whip,
    feeler.feather. Built in socket space (+Z out of the surface, -Y forward)."""
    P = []
    eparts, hl = L.eye('eye', V((0, 0, 0)), .05, V((0, 0, 1)), os.path.join(tex, eye_tex), lid_col=(1, 1, 1), lid=.35, uvs=True)
    for o in eparts:
        if o.data.materials:
            o.data.materials[0].name = 'slot:eye'
        else:
            o.data.materials.append(slot_material('back'))
    hl.data.materials.append(slot_material('white'))
    P += [join(eparts, 'part:eye.round'), join([hl], 'part:eye.round:glow')]
    r = .022
    e = L.tube('eye', [V((0, 0, -r)), V((0, 0, -r * .5)), V((0, 0, r * .5)), V((0, 0, r))], [r * .3, r * .9, r * .9, r * .3], seg=12)
    paint(e, lambda co, n: (1, 1, 1)); e.data.materials.append(slot_material('eyeglow'))
    pu = L.tube('pupil', [V((0, -r * .6, r * 1.02)), V((0, r * .6, r * 1.02))], [r * .14, r * .14], seg=6)
    paint(pu, lambda co, n: hexc('#140808')); pu.data.materials.append(slot_material('dark'))
    P += [join([pu], 'part:eye.glow'), join([e], 'part:eye.glow:glow')]
    st = L.tube('stalk', [V((0, 0, -.01)), V((0, 0, .1))], [.01, .008], seg=6, cap=False); paint(st, lambda c, n: (1, 1, 1)); st.data.materials.append(slot_material('bone'))
    cp = L.tube('cap', L.curve_pts(V((0, 0, .095)), V((0, 0, .13)), (0, 0, 0), 3), [.035, .03, .014], seg=12); paint(cp, lambda c, n: (1, 1, 1)); cp.data.materials.append(slot_material('glow'))
    P += [join([st], 'part:cap.glow'), join([cp], 'part:cap.glow:glow')]
    cl = L.tube('claw', [V((0, 0, 0)), V((0, -.06, -.015))], [.012, .002], seg=5); paint(cl, lambda c, n: (1, 1, 1)); cl.data.materials.append(slot_material('dark'))
    P.append(join([cl], 'part:claw.hook'))
    f = L.tube('feeler', L.curve_pts((0, 0, 0), (0, -.3, .15), (0, -.06, .14), 10), [.016 - .0011 * i for i in range(10)], seg=8)
    paint(f, lambda co, n: (.6 + .4 * n.z,) * 3); f.data.materials.append(slot_material('belly'))
    P.append(join([f], 'part:feeler.whip'))
    amat = slot_material('accent', os.path.join(tex, 'antenna_feather.png'), alpha=True)
    af = L.cards('antenna', [(V((0, 0, 0)), V((0, -1, .8)).normalized(), nrm, .085, .25, (1, 1, 1), -.12) for nrm in (V((0, .55, .8)).normalized(), V((1, 0, .2)).normalized())], amat, segs=4)
    P.append(join([af], 'part:feeler.feather'))
    # eye stalk: a soft stalk with a dark glossy eyeball and a highlight
    st = L.tube('stalk', L.curve_pts((0, 0, -.03), (0, -.06, .24), (0, -.03, .02), 6), [.022 - .002 * i for i in range(6)], seg=8)
    paint(st, lambda c, n: (1, 1, 1)); st.data.materials.append(slot_material('accent'))
    tip = V(0, -.06, .24)
    eb = L.tube('eb', [tip + V(0, .025, 0), tip + V(0, -.025, 0)], [.026, .026], seg=12); paint(eb, lambda c, n: (1, 1, 1)); eb.data.materials.append(slot_material('dark'))
    hl = L.tube('eh', [tip + V(.008, -.025, .012), tip + V(.008, -.03, .012)], [.008, .008], seg=6); paint(hl, lambda c, n: (1, 1, 1)); hl.data.materials.append(slot_material('white'))
    P += [join([st, eb], 'part:eye.stalk'), join([hl], 'part:eye.stalk:glow')]
    return P


def frond_part(tex, name='part:frond.leaf', length=.5, width=.2, tip_glow=True, spread=.25):
    """A leafy frond arching back from its socket, with an optional glowing tip."""
    m = slot_material('accent', os.path.join(tex, 'feather.png'), alpha=True)
    d = V((spread, .75, .55)).normalized(); nrm = V((0, -.4, 1)).normalized()  # the left socket mirrors x
    fr = L.cards('frond', [(V((0, 0, 0)), d, nrm, width, length, (1, 1, 1), .55)], m, segs=5)
    out = [join([fr], name)]
    if tip_glow:
        tip = d * length - nrm * .55 * length
        g = L.tube('tip', [tip, tip + d * .02], [.022, .016], seg=10); paint(g, lambda c, n: (1, 1, 1)); g.data.materials.append(slot_material('glow'))
        out.append(join([g], name + ':glow'))
    return out
