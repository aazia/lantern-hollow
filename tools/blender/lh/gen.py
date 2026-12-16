"""The generator core: skeleton lattices and the morph targets made from them, morphing layers
(coats, spines, teeth) with their runtime attributes, sockets, and kit export.
"""


import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from .base import *
import lh as L  # other modules, looked up at call time



class Skeleton:
    def __init__(self, nodes, edges):
        self.names = [n[0] for n in nodes]
        self.pos = [V(n[1]) for n in nodes]
        self.rad = [(n[2], n[3]) for n in nodes]
        self.edges = list(edges)
        self.idx = {n: i for i, n in enumerate(self.names)}

    def copy(self):
        s = Skeleton([], self.edges); s.names = list(self.names); s.idx = dict(self.idx)
        s.pos = [p.copy() for p in self.pos]; s.rad = list(self.rad)
        return s

    def __getitem__(self, name):
        return self.pos[self.idx[name]]

    def nodes(self):
        return [(self.pos[i], self.rad[i][0], self.rad[i][1]) for i in range(len(self.pos))]

    def edge_index_pairs(self):
        return [(self.idx[a], self.idx[b]) for a, b in self.edges]


def _closest_on_edge(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-12)))
    return t, a + ab * t


def lattice_bind(sk, points):
    """For each point: the two nearest edges with (edge, t, offset, radius, weight)."""
    E = sk.edge_index_pairs()
    out = []
    for p in points:
        p = V(p)
        cand = []
        for ei, (a, b) in enumerate(E):
            t, q = _closest_on_edge(p, sk.pos[a], sk.pos[b])
            r = (max((1 - t) * sk.rad[a][0] + t * sk.rad[b][0], 1e-4), max((1 - t) * sk.rad[a][1] + t * sk.rad[b][1], 1e-4))
            cand.append(((p - q).length, ei, t, p - q, r))
        cand.sort(key=lambda c: c[0])
        two = cand[:2]
        ws = [1 / (c[0] + 1e-3) ** 4 for c in two]; tot = sum(ws)
        out.append([(c[1], c[2], c[3], c[4], w / tot) for c, w in zip(two, ws)])
    return out


def lattice_apply(sk_target, binding):
    E = sk_target.edge_index_pairs()
    res = []
    for b in binding:
        p = V((0, 0, 0))
        for ei, t, off, r, w in b:
            a, c = E[ei]
            q = sk_target.pos[a].lerp(sk_target.pos[c], t)
            r2 = ((1 - t) * sk_target.rad[a][0] + t * sk_target.rad[c][0], (1 - t) * sk_target.rad[a][1] + t * sk_target.rad[c][1])
            kx, kz = r2[0] / r[0], r2[1] / r[1]  # width scales x, height scales z (y with their mean)
            p += (q + V(off.x * kx, off.y * (kx + kz) / 2, off.z * kz)) * w
        res.append(p)
    return res


def add_morphs(ob, sk, morphs):
    """Shape keys on ob from skeleton morphs {name: target_skeleton}. Call after weights."""
    pts = [v.co.copy() for v in ob.data.vertices]
    bind = lattice_bind(sk, pts)
    if not ob.data.shape_keys:
        ob.shape_key_add(name='Basis', from_mix=False)
    for name, tsk in morphs.items():
        key = ob.shape_key_add(name=name, from_mix=False)
        for i, p in enumerate(lattice_apply(tsk, bind)):
            key.data[i].co = p


def follow_morphs(body, ob, sk=None, morphs=None):
    """Shape keys on a clothing or hair layer that follow the body's own morphed surface: each
    layer point keeps its place over its nearest body triangle and its height along the body's
    smooth normal there (rest pose -> each morph), so a shell keeps its distance above the skin
    however far the body is morphed (a big belly no longer pokes through the coat), without
    crumpling. Call after add_morphs(body, ...)."""
    from mathutils.geometry import barycentric_transform
    keys = body.data.shape_keys.key_blocks
    bm = bmesh.new(); bm.from_mesh(body.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
    tris = [tuple(v.index for v in f.verts) for f in bm.faces]
    tree = BVHTree.FromBMesh(bm)
    # points not skinned to an arm (a coat skirt beside a hand) ride only on the rest of the body,
    # or an arm morph would drag them along
    ARMY = ('arm', 'fore', 'hand')
    TORSO = ('hips', 'spine', 'chest')

    def weight(obj, vi, names):
        gi = {g.index: g.name for g in obj.vertex_groups}
        return sum(g.weight for g in obj.data.vertices[vi].groups if gi.get(g.group, '') in names or gi.get(g.group, '').startswith(names))

    nb = len(body.data.vertices)
    body_arm = [weight(body, i, ARMY) > .5 for i in range(nb)]
    body_torso = [weight(body, i, TORSO) > .5 for i in range(nb)]
    keep = [fi for fi, t in enumerate(tris) if not any(body_arm[i] for i in t)]
    tree_noarm = BVHTree.FromPolygons([v.co for v in bm.verts], [tris[fi] for fi in keep])
    torso = [fi for fi, t in enumerate(tris) if all(body_torso[i] for i in t)]
    tree_torso = BVHTree.FromPolygons([v.co for v in bm.verts], [tris[fi] for fi in torso])
    gx = ob.vertex_groups.get('_extra')
    extra = set()
    if gx is not None:  # added pieces (skirts) hang from the torso: they ride on it, never on a leg
        extra = {v.index for v in ob.data.vertices if any(g.group == gx.index and g.weight > .5 for g in v.groups)}

    def normals(coords):
        for v, c in zip(bm.verts, coords):
            v.co = c
        bm.normal_update()
        return [v.normal.copy() for v in bm.verts]

    rest = [v.co.copy() for v in body.data.vertices]
    n_rest = normals(rest)
    E = (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
    bind = []
    for v in ob.data.vertices:
        if v.index in extra and torso:
            loc, _, k, _ = tree_torso.find_nearest(v.co)
            fi = torso[k]
        elif weight(ob, v.index, ARMY) > .3:
            loc, _, fi, _ = tree.find_nearest(v.co)
        else:
            loc, _, k, _ = tree_noarm.find_nearest(v.co)
            fi = keep[k]
        a, b, c = tris[fi]
        w = barycentric_transform(loc, rest[a], rest[b], rest[c], *E)
        n = (n_rest[a] * w.x + n_rest[b] * w.y + n_rest[c] * w.z).normalized()
        off = v.co - loc
        h = off.dot(n)
        bind.append(((a, b, c), w, h, off - n * h))
    if not ob.data.shape_keys:
        ob.shape_key_add(name='Basis', from_mix=False)
    for key in keys[1:]:
        co = [d.co.copy() for d in key.data]
        nk = normals(co)
        kb = ob.shape_key_add(name=key.name, from_mix=False)
        for i, ((a, b, c), w, h, tan) in enumerate(bind):
            p = co[a] * w.x + co[b] * w.y + co[c] * w.z
            n = (nk[a] * w.x + nk[b] * w.y + nk[c] * w.z).normalized()
            kb.data[i].co = p + n * h + tan
    bm.free()


def point_deltas(sk, morphs, point):
    b = lattice_bind(sk, [point])
    return {n: list(lattice_apply(t, b)[0] - V(point)) for n, t in morphs.items()}


def surface_point(ob, origin, direction, inside=False):
    """Where a ray from origin along direction leaves ob's surface (and the normal there).
    inside: the first surface out from origin (a hip under a hanging arm), not the outermost."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
    tree = BVHTree.FromBMesh(bm); bm.free()
    d = V(direction).normalized()
    if inside:
        hit = tree.ray_cast(V(origin), d)
        if hit[0] is not None:
            return hit[0], (hit[1] if hit[1].dot(d) > 0 else -hit[1])
    far = V(origin) + d * 3
    hit = tree.ray_cast(far, -d)  # from outside back toward the inside: the outer surface
    if hit[0] is None:
        return V(origin), d
    return hit[0], hit[1]


def set_layer_attrs(ob, roots, rands, regions):
    """Per-vertex _root (vec3), _rand, _region for a layer (lists per vertex)."""
    me = ob.data
    for nm, kind in (('_root', 'FLOAT_VECTOR'), ('_rand', 'FLOAT'), ('_region', 'FLOAT')):
        if nm in me.attributes:
            me.attributes.remove(me.attributes[nm])
        me.attributes.new(nm, kind, 'POINT')
    for i in range(len(me.vertices)):
        me.attributes['_root'].data[i].vector = roots[i]
        me.attributes['_rand'].data[i].value = rands[i]
        me.attributes['_region'].data[i].value = regions[i]


def card_layer(name, items, mat, segs=2):
    """Cards (creature_kit.cards) plus layer attributes. items: (base, dir, normal, width,
    length, colour, curl, rand, region)."""
    ob = L.cards(name, [it[:7] for it in items], mat, segs=segs)
    per = (segs + 1) * 2
    roots, rands, regions = [], [], []
    for it in items:
        for _ in range(per):
            roots.append(V(it[0])); rands.append(it[7]); regions.append(it[8])
    set_layer_attrs(ob, roots, rands, regions)
    return ob


def tube_layer(name, items, col):
    """Tubes (spines, teeth) as one layer. items: (points, radii, rand, region)."""
    obs = []
    for pts, radii, rnd, reg in items:
        t = L.tube(name, pts, radii, seg=6)
        paint(t, lambda c, n: col)
        n = len(t.data.vertices)
        set_layer_attrs(t, [V(pts[0])] * n, [rnd] * n, [reg] * n)
        obs.append(t)
    return join(obs, name)


def transfer_weights(src, dst, arm):
    """Give a layer the body's bone weights (nearest face, interpolated), then skin it."""
    for g in src.vertex_groups:
        if g.name not in dst.vertex_groups:
            dst.vertex_groups.new(name=g.name)
    m = dst.modifiers.new('dt', 'DATA_TRANSFER')
    m.object = src; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}
    m.vert_mapping = 'POLYINTERP_NEAREST'; m.layers_vgroup_select_src = 'ALL'; m.layers_vgroup_select_dst = 'NAME'
    bpy.context.view_layer.objects.active = dst
    bpy.ops.object.modifier_apply(modifier=m.name)
    dst.parent = arm
    a = dst.modifiers.new('arm', 'ARMATURE'); a.object = arm


def part(name, objs, slot_mats):
    """Join a part's pieces; slot_mats: for each object the material to use. Name 'part:<type>.<variant>'."""
    for o, m in zip(objs, slot_mats):
        o.data.materials.clear(); o.data.materials.append(m)
    ob = join(objs, name)
    return ob


def bone_deltas(sk, morphs, bones):
    """{morph: {bone: [head delta, tail delta]}} from skeleton node moves (bones are built
    between named nodes)."""
    out = {}
    for n, t in morphs.items():
        out[n] = {}
        for bn, h, tl, par in bones:
            out[n][bn] = [list(t[h] - sk[h]) if isinstance(h, str) else [0, 0, 0], list(t[tl] - sk[tl]) if isinstance(tl, str) else [0, 0, 0]]
    return out


def action_fcurves(act):
    """Every F-curve of an action, layered (Blender 4.4+) or legacy."""
    for layer in getattr(act, 'layers', ()):
        for strip in layer.strips:
            for bag in getattr(strip, 'channelbags', ()):
                yield from bag.fcurves
    yield from getattr(act, 'fcurves', ())


def rename_bones(arm, data, rename):
    """Export-time bone names (the rig contract, tools/blender/README.md): the plan builds with its
    working names, the kit ships with the standard ones. Clip channels, vertex groups (Blender renames
    those with the bone), the kit's bone deltas, sockets' bones and face bones all follow."""
    for act in bpy.data.actions:
        for fc in action_fcurves(act):
            for old, new in rename.items():
                tag = f'pose.bones["{old}"]'
                if fc.data_path.startswith(tag):
                    fc.data_path = f'pose.bones["{new}"]' + fc.data_path[len(tag):]
                    if getattr(fc, 'group', None) is not None and fc.group.name == old:
                        fc.group.name = new
                    break
    for old, new in rename.items():
        if old in arm.data.bones:
            arm.data.bones[old].name = new
    missing = [n for n in rename.values() if n not in arm.data.bones]
    assert not missing, f'rename: no bone for {missing}'
    for m in data['bones']:
        data['bones'][m] = {rename.get(k, k): v for k, v in data['bones'][m].items()}
    for s in data['sockets'].values():
        s['bone'] = rename.get(s['bone'], s['bone'])
    if data.get('faceBones'):
        data['faceBones'] = [rename.get(n, n) for n in data['faceBones']]


def write_extras(arm, data):
    arm['kit'] = json.dumps(data)


def make_morphs(sk, fns):
    out = {}
    for name, fn in fns:
        t = sk.copy(); fn(t); out[name] = t
    return out


def shift(t, names, d):
    for n in names:
        t.pos[t.idx[n]] = t[n] + V(d)


def scale_rad(t, names, k):
    for n in names:
        i = t.idx[n]; t.rad[i] = (t.rad[i][0] * k, t.rad[i][1] * k)


def fur_coat(lo, tex, n, where, flow=(0, 1, -.15), size=(.045, .055), lie=.7, curl=.25, seed=3, name='coat:fur', texname='fur.png'):
    """Short cards lying along the body (the pilots' look). flow: the direction fur lies."""
    r = random.Random(seed)
    m = slot_material('coat', os.path.join(tex, texname), alpha=True); m.name = name
    items = []
    for co, nn in L.surface_samples(lo, n, where, seed=seed):
        f = V(flow)
        d = (f - nn * f.dot(nn)).normalized()
        if d.length < .5:
            d = nn.orthogonal().normalized()
        items.append((co - nn * .006, (d * lie + nn).normalized(), d.cross(nn), size[0], size[1], (1, 1, 1), curl, r.random(), nn.z))  # region: facing up 1, down -1
    return card_layer(name, items, m, segs=1)


def moss_coat(lo, tex, n, where, seed=5, size=(.06, .05)):
    from mathutils import noise
    r = random.Random(seed)
    m = slot_material('coat', os.path.join(tex, 'moss.png'), alpha=True); m.name = 'coat:moss'
    items = []
    for co, nn in L.surface_samples(lo, n, where, seed=seed):
        for k in range(2):
            dd = V((math.cos(k * 1.57 + co.x * 9), math.sin(k * 1.57 + co.x * 9), 0))
            side = dd.cross(nn)
            if side.length < .1:
                side = nn.orthogonal()
            g = .65 + .35 * noise.noise(co * 20)
            items.append((co - nn * .004, nn, side.normalized(), size[0], size[1], (g, g, g), 0, r.random(), nn.z))
    return card_layer('coat:moss', items, m, segs=1)


class Sockets:
    """Named attachment points on the body: bone, position, surface normal, forward, morph deltas."""

    def __init__(self, sk, morphs, lo, bones):
        self.sk, self.morphs, self.lo, self.bones, self.d = sk, morphs, lo, bones, {}
        self.skin = False  # True: surface sockets morph with the skin's shape keys (people), not the lattice
        self._skin = None

    def skin_deltas(self, p):
        """Morph deltas of the body's own surface at p: a socket on a wide hip stays on the hip."""
        if self._skin is None:
            bm = bmesh.new(); bm.from_mesh(self.lo.data)
            bmesh.ops.triangulate(bm, faces=bm.faces[:])
            tris = [tuple(v.index for v in f.verts) for f in bm.faces]
            self._skin = (BVHTree.FromBMesh(bm), tris, [v.co.copy() for v in bm.verts]); bm.free()
        tree, tris, rest = self._skin
        loc, _, fi, _ = tree.find_nearest(V(p))
        a, b, c = tris[fi]
        from mathutils.geometry import barycentric_transform
        w = barycentric_transform(loc, rest[a], rest[b], rest[c], V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1)))
        keys = self.lo.data.shape_keys.key_blocks
        return {n: list(sum(((keys[n].data[i].co - rest[i]) * w[k] for k, i in enumerate((a, b, c))), V((0, 0, 0)))) for n in self.morphs}

    def bone_for(self, p):
        b = lattice_bind(self.sk, [p])[0][0]
        a, c = self.sk.edges[b[0]]
        for bn, h, t, par in self.bones:
            if {h, t} == {a, c}:
                return bn
        for bn, h, t, par in self.bones:
            if t in (a, c) or h in (a, c):
                return bn
        return self.bones[0][0]

    def surface(self, name, origin, direction, bone=None, fwd=(0, -1, 0), inside=False):
        p, n = surface_point(self.lo, V(origin), V(direction), inside)
        self.add(name, p, n, bone or self.bone_for(p), fwd)
        if self.skin and self.lo.data.shape_keys:
            self.d[name]['morph'] = self.skin_deltas(p)

    def add(self, name, p, n, bone, fwd=(0, -1, 0), at=None):
        """at: where to sample the morph deltas, if not at p (feet: the foot node, not the sole)."""
        self.d[name] = dict(bone=bone, pos=list(p), normal=list(V(n).normalized()), fwd=list(fwd),
                            morph=point_deltas(self.sk, self.morphs, V(at if at is not None else p)))


def finish(plan, arm, lo, layers, parts, sk, morphs, bones, sockets, clips, out, feet=(), extra=None, free_bones=(), free_at=None, rename=None):
    """Write extras.kit and export kit-<plan>.glb (with shape keys and layer attributes).
    free_bones: extra bones [(name, head, tail, parent)] that follow the morphs through the
    lattice like sockets do (face bones), instead of riding their parent unchanged.
    free_at: {bone: point} to move a free bone rigidly with that point instead (eyelids follow
    the face surface at the eye, not the eyeball's deep centre)."""
    feet_drop = {m: (min(morphs[m][f].z - sk[f].z for f in feet) if feet else 0) for m in morphs}
    data = dict(plan=plan, version=1, morphs=list(morphs), feetDrop=feet_drop, bones=bone_deltas(sk, morphs, bones),
                sockets=sockets.d, clips=list(clips))
    for bn, h, tl, par in free_bones:
        at = (free_at or {}).get(bn)
        dh = point_deltas(sk, morphs, V(at if at is not None else h))
        dt = dh if at is not None else point_deltas(sk, morphs, V(tl))
        for m in morphs:
            data['bones'][m][bn] = [list(dh[m]), list(dt[m])]
    data.update(extra or {})
    if rename:
        rename_bones(arm, data, rename)
    write_extras(arm, data)
    L.export(os.path.join(out, f'kit-{plan}.glb'), [arm, lo] + layers + parts, extras=True)
