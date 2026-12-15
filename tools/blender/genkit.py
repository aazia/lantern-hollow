"""Creature generator kit helpers (assets §18.3a): one neutral body per body plan, whose
proportions change at runtime through morph targets made by moving its SKELETON.

- skeleton: nodes [(name, pos, rx, ry)] + edges [(a, b)]; the body is a Skin-modifier hull
  around it (creature_kit.skin_mesh).
- lattice: every point (mesh vertex, socket, card root) is tied to its two nearest skeleton
  edges (position along the edge + offset from it). Move or fatten the skeleton and the
  point follows: that gives morph targets for the body, its coat layers, the bones and the
  sockets, all consistent with each other.
- layers (coats, spines, teeth): skinned like the body, morphing with it, with per-vertex
  attributes the runtime uses: _root (rest root point), _rand (0..1 per strand), _region
  (how much the root faces up). Density and length are set at runtime from those.
- parts (shells, bursts, feelers, claws, eyes): rigid meshes built in SOCKET space (origin at
  the socket, +Z out of the surface, -Y forward), attached at runtime to socket bones. Their
  material name says which palette slot tints them: "slot:<name>".
- everything the runtime needs that is not a mesh (bones' morph deltas, sockets, plan info)
  goes in the armature's extras as JSON ("kit").
"""
import bpy, bmesh, json, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from kit import link

def V(*a):  # V(x, y, z) or V((x, y, z)) or V(vector)
    return Vector(a[0] if len(a) == 1 else a)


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
            r = (1 - t) * sum(sk.rad[a]) / 2 + t * sum(sk.rad[b]) / 2
            cand.append(((p - q).length, ei, t, p - q, max(r, 1e-4)))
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
            r2 = (1 - t) * sum(sk_target.rad[a]) / 2 + t * sum(sk_target.rad[c]) / 2
            p += (q + off * (r2 / r)) * w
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


def point_deltas(sk, morphs, point):
    b = lattice_bind(sk, [point])
    return {n: list(lattice_apply(t, b)[0] - V(point)) for n, t in morphs.items()}


def surface_point(ob, origin, direction):
    """Where a ray from origin along direction leaves ob's surface (and the normal there)."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
    tree = BVHTree.FromBMesh(bm); bm.free()
    d = V(direction).normalized()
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
    import creature_kit as ck
    ob = ck.cards(name, [it[:7] for it in items], mat, segs=segs)
    per = (segs + 1) * 2
    roots, rands, regions = [], [], []
    for it in items:
        for _ in range(per):
            roots.append(V(it[0])); rands.append(it[7]); regions.append(it[8])
    set_layer_attrs(ob, roots, rands, regions)
    return ob


def tube_layer(name, items, col):
    """Tubes (spines, teeth) as one layer. items: (points, radii, rand, region)."""
    import creature_kit as ck
    from kit import paint, join
    obs = []
    for pts, radii, rnd, reg in items:
        t = ck.tube(name, pts, radii, seg=6)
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


def slot_material(slot, tex=None, alpha=False):
    """A material whose name tells the runtime which palette slot tints this part. Vertex
    colour carries the painted light and dark (value painting); tex is optional detail."""
    import creature_kit as ck
    if tex:
        m = ck.textured_material('slot:' + slot, tex, alpha=alpha)
        return m
    m = bpy.data.materials.new('slot:' + slot); m.use_nodes = True
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
    m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def part(name, objs, slot_mats):
    """Join a part's pieces; slot_mats: for each object the material to use. Name 'part:<type>.<variant>'."""
    from kit import join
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


def write_extras(arm, data):
    arm['kit'] = json.dumps(data)
