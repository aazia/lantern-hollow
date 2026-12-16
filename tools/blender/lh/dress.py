"""Dressing a body: clothes and hair as skinned layers that morph with it, and hand-set face
weights for expression bones.

A garment is a shell of the body over a region, pushed out a little, optionally with a skirt
(a flared tube hanging from a ring), painted with soft folds and darker hems. It carries the
layer attributes (_root, _rand, _region), so the runtime treats it like a coat: it is kept
or dropped per character and tinted from the character's cloth palette.
"""
import bpy, bmesh, math, random
from mathutils import Vector, noise
from .base import *
import lh as L  # other modules, looked up at call time


def _fresh_copy(lo, name):
    """A plain copy of the body mesh: no modifiers, groups, parent or shape keys."""
    me = lo.data.copy(); me.name = name
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    if me.shape_keys:
        ob.shape_key_clear()
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    me.materials.clear()
    return ob


def skirt(name, z_top, z_bottom, r_top, flare=1.3, centre=(0, 0), seg=32, rings=8, back_only=False, front_only=False):
    """An elliptical flared tube from z_top down to z_bottom. r_top: (rx, ry) at the top."""
    bm = bmesh.new(); rows = []
    a0, a1 = (0, 2 * math.pi)
    if back_only:
        a0, a1 = 0, math.pi        # +Y half (the back: the body faces -Y)
    if front_only:
        a0, a1 = math.pi, 2 * math.pi
    closed = not (back_only or front_only)
    n = seg if closed else seg + 1
    for j in range(rings + 1):
        t = j / rings
        z = z_top + (z_bottom - z_top) * t
        k = 1 + (flare - 1) * t ** 1.3
        row = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg
            wob = 1 + .03 * math.sin(a * 7 + t * 3) * t  # soft folds toward the hem
            row.append(bm.verts.new((centre[0] + math.cos(a) * r_top[0] * k * wob, centre[1] + math.sin(a) * r_top[1] * k * wob, z)))
        rows.append(row)
    for j in range(rings):
        for i in range(seg if closed else n - 1):
            i2 = (i + 1) % n
            bm.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
    return from_bmesh(name, bm)


def relax_edges(bm, iters=8, k=.5):
    """Smooth open edges along themselves: a garment cut from the body's faces has a sawtooth
    edge; this turns it into a clean hem or collar line."""
    edge_vs = [v for v in bm.verts if any(e.is_boundary for e in v.link_edges)]
    nbr = {v: [e.other_vert(v) for e in v.link_edges if e.is_boundary] for v in edge_vs}
    for _ in range(iters):
        new = {v: v.co.lerp(sum((u.co for u in ns), Vector()) / len(ns), k) for v, ns in nbr.items() if len(ns) == 2}
        for v, c in new.items():
            v.co = c


def garment(lo, name, where, thick=.01, extra=(), tris=1400, seed=0, hem=None, value=None):
    """A clothing layer named name ('cloth:<type>' or 'hair:<type>'): the body's faces where
    where(co, n) holds, pushed out by thick, joined with extra meshes (skirts, buns), painted
    with folds (value only; the runtime tints it), with layer attributes. hem(co) -> 0..1 darkens
    toward edges and hems. value(co, n) -> 0..1 replaces the fold painting (hair locks)."""
    ob = _fresh_copy(lo, name)
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bm.normal_update()
    drop = [f for f in bm.faces if not all(where(v.co, v.normal) for v in f.verts)]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    for v in bm.verts:
        v.co += v.normal * thick
    relax_edges(bm)
    bm.to_mesh(ob.data); bm.free()
    obs = [ob] + list(extra)
    ob = join(obs, name) if len(obs) > 1 else ob
    L.decimate(ob, tris)
    nz = Vector((seed * 3.1, seed * 1.7, 0))

    def col(co, n):
        v = value(co, n) if value else .78 + .16 * n.z + .1 * noise.noise(co * 14 + nz) + .06 * noise.noise(co * 40 + nz)
        if hem:
            v *= 1 - .3 * hem(co)
        return (v, v, v)
    paint(ob, col)
    ob.data.materials.append(slot_material('coat'))
    ob.data.materials[0].name = name
    L.set_layer_attrs(ob, [v.co.copy() for v in ob.data.vertices], [0.0] * len(ob.data.vertices), [1.0] * len(ob.data.vertices))
    return ob


def face_weights(ob, specs, base='head', clear=()):
    """Hand-set weights for small face bones (automatic weights don't find them inside a big
    head). specs: [(bone, centre, radius, strength)]. Inside radius the bone takes up to
    strength (smooth falloff) and the base bone gives the same amount up. clear: bones that
    must not move the skin at all (eyelids carry their own lid parts); their weight goes back
    to the base bone."""
    hb0 = ob.vertex_groups.get(base)
    for bn in clear:
        g = ob.vertex_groups.get(bn)
        if not g:
            continue
        for v in ob.data.vertices:
            try:
                w = g.weight(v.index)
            except RuntimeError:
                continue
            if hb0 and w > 0:
                try:
                    hw = hb0.weight(v.index)
                except RuntimeError:
                    hw = 0.0
                hb0.add([v.index], min(1.0, hw + w), 'REPLACE')
        ob.vertex_groups.remove(g)
    for bn, *_ in specs:
        g = ob.vertex_groups.get(bn)
        if g:
            ob.vertex_groups.remove(g)
    groups = {bn: ob.vertex_groups.new(name=bn) for bn, *_ in specs}
    hb = ob.vertex_groups.get(base)
    for v in ob.data.vertices:
        taken = 0
        for bn, c, r, s in specs:
            d = (v.co - Vector(c)).length
            if d < r:
                w = s * sst(r, r * .25, d)
                if w > .01:
                    groups[bn].add([v.index], w, 'REPLACE'); taken += w
        if hb and taken:
            try:
                hw = hb.weight(v.index)
            except RuntimeError:
                continue
            hb.add([v.index], max(0.0, hw * (1 - min(1, taken))), 'REPLACE')


def locks(lo, n, where, flow, length, width, seed=0, lift=.008):
    """Chunky sculpted hair locks: n flattened, tapering tubes rooted on lo's surface where
    where(co, n) holds, each lying along flow(co, n) (projected onto the surface) and curling
    down at the tip. Joined into one mesh to pass as a garment's extra (hair layers)."""
    r = random.Random(seed)
    obs = []
    for co, nn in L.surface_samples(lo, n, where, seed=seed):
        f = Vector(flow(co, nn))
        d = (f - nn * f.dot(nn))
        if d.length < 1e-4:
            d = nn.orthogonal()
        d.normalize()
        ln = length * r.uniform(.7, 1.25)
        pts = []
        for k in range(5):
            s = k / 4
            # along the surface, lifted a little, the tip curling in toward the head
            pts.append(co + nn * (lift * (1 - .5 * s) - .004 * s) + d * ln * s + Vector((0, 0, -.15 * ln * s * s)))
        w = width * r.uniform(.8, 1.25)
        t = L.tube('lock', pts, [w * .9, w, w * .9, w * .7, w * .4], seg=6)
        for v in t.data.vertices:  # flatten across the lock: a ribbon of hair, not a noodle
            rel = v.co - co
            v.co = co + rel - nn * rel.dot(nn) * .45
        obs.append(t)
    return join(obs, 'locks') if obs else L.blob_mesh('locks', [((0, 0, -5), .001)])
