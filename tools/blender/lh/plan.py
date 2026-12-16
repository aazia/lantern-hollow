"""The body-plan builder: every kit (creature or character) is built by the same steps, in
the same order, from a plan module that only declares what is specific to it.

A plan module (tools/blender/plans/<plan>.py) defines:

    PLAN = 'slug'             kit name -> assets/src/models/creatures/kit-<PLAN>.glb
    SEED = 23                 seeds `rnd` (layers and parts scatter with it)
    skeleton()                -> L.Skeleton: the lattice the body, morphs and bones hang on
    MORPH_FNS = [(name, fn)]  fn(t) edits a copy of the skeleton (t.pos / t.rad)
    body()                    -> the light game body mesh (usually L.detail_body(...))
    BONES = [(bone, head_node, tail_node, parent)]   bones between skeleton nodes
    extra_bones()             optional -> [(bone, head_vec, tail_vec, parent)] (stalks, fronds)
    CLIPS = {name: fn(pose_bones, t)}                one loop each, t in 0..1
    after_rig()               optional: adjust the body's weights (e.g. L.face_weights)
    MORPH_EXTRA_BONES = True  optional: extra bones follow the morphs (face bones), not just their parent
    layers()                  optional -> skinned layer meshes (coats, spines, teeth)
    sockets(S)                adds named attachment points to S (L.Sockets)
    parts(common)             -> every part object ('part:<type>[@socket][:glow]'): usually
                              common + the plan's own (common = L.common_parts, shared by all)
    EYE_TEX                   optional eye texture for the common parts
    FEET                      optional skeleton nodes that touch the ground (for feetDrop)
    EXTRA                     optional extras merged into the kit descriptor (neutralLength, legs...)

and ends with `if __name__ == '__main__': L.plan.build(globals())`.

As each step finishes, the builder publishes its product into the plan module (OUT, TEX,
rnd, SK, MORPHS, lo, arm, S), so later hooks use them like constants. The step order is
fixed: it decides the random stream, so changing it changes every kit.
"""
import os, sys, random


def build(g):
    import lh as L
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if len(args) < 2:
        raise SystemExit('usage: blender -b -P <plan>.py -- <out_dir> <texture_dir>')
    g['OUT'], g['TEX'] = [os.path.abspath(a) for a in args[:2]]
    plan = g['PLAN']
    L.scene_reset()
    g['rnd'] = random.Random(g.get('SEED', 0))
    SK = g['SK'] = g['skeleton']()
    MORPHS = g['MORPHS'] = L.make_morphs(SK, g['MORPH_FNS'])
    lo = g['lo'] = g['body']()
    lo.name = 'body'
    BONES = g['BONES']
    bones = [(bn, SK[h], SK[t], par) for bn, h, t, par in BONES]
    extra = g['extra_bones']() if 'extra_bones' in g else []
    bones += extra
    arm = g['arm'] = L.rig('kit_' + plan, bones, [lo], g['CLIPS'])
    if 'after_rig' in g:
        g['after_rig']()
    layers = g['layers']() if 'layers' in g else []
    for ly in layers:
        L.transfer_weights(lo, ly, arm)
    L.add_morphs(lo, SK, MORPHS)
    for ob in layers:  # people's clothes and hair ride on the body's surface; creature coats use the lattice
        if ob.name.startswith(('cloth:', 'hair:')):
            L.follow_morphs(lo, ob, SK, MORPHS)
        else:
            L.add_morphs(ob, SK, MORPHS)
    S = g['S'] = L.Sockets(SK, MORPHS, lo, BONES)
    g['sockets'](S)
    parts = g['parts'](L.common_parts(g['TEX'], g.get('EYE_TEX', 'eye_mossback.png')))
    for o in parts:  # parts are authored in socket space; the runtime places them
        o.location = (0, 0, 0)
    L.finish(plan, arm, lo, layers, parts, SK, MORPHS, BONES, S, g['CLIPS'], g['OUT'],
             feet=g.get('FEET', ()), extra=g.get('EXTRA'), free_bones=extra if g.get('MORPH_EXTRA_BONES') else (),
             free_at=g.get('FREE_BONE_AT'), rename=g.get('BONE_NAMES'))
