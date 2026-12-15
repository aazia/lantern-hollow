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


# ---------- shared by every body plan ----------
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


def detail_body(sk, root, disp, belly, name, tex, subdiv=2, smooth=.6, ao_dist=.15, size=1024, balls=None, voxel=.034):
    """Neutral body: Skin hull around the skeleton, detailed (disp) and baked to a light mesh.
    Its 'colour' map holds masks the runtime paints with: R ambient occlusion, G edge light
    (curvature), B belly (belly(co, n) -> 0..1). balls: build a round metaball body instead
    (round plans: a skin hull makes them boxy); it is still bound to the skeleton by the lattice."""
    import creature_kit as ck
    from kit import paint, sst
    if balls:
        body = ck.blob_mesh('body', balls, voxel=voxel, smooth=8)
    else:
        body = ck.skin_mesh('body', sk.nodes(), sk.edge_index_pairs(), root=sk.idx[root], subdiv=subdiv, smooth=smooth)
    lo = ck.light_copy(body)
    ck.densify(body, 2)
    if disp:
        ck.displace(body, disp)
    paint(body, lambda co, n: (1, 1, 1))
    ck.bake_vertex_ao([body], distance=ao_dist)
    cv = ck.curvature(body)
    ca = body.data.color_attributes['col']
    for i, v in enumerate(body.data.vertices):
        ca.data[i].color = (ca.data[i].color[0], sst(.0, .5, cv[i]), belly(v.co, v.normal), 1)
    lo = ck.bake_to_game([body], [lo], name, tex, size)
    lo.name = 'body'
    return lo


def fur_coat(lo, tex, n, where, flow=(0, 1, -.15), size=(.045, .055), lie=.7, curl=.25, seed=3, name='coat:fur', texname='fur.png'):
    """Short cards lying along the body (the pilots' look). flow: the direction fur lies."""
    import creature_kit as ck, os, random
    r = random.Random(seed)
    m = slot_material('coat', os.path.join(tex, texname), alpha=True); m.name = name
    items = []
    for co, nn in ck.surface_samples(lo, n, where, seed=seed):
        f = V(flow)
        d = (f - nn * f.dot(nn)).normalized()
        if d.length < .5:
            d = nn.orthogonal().normalized()
        items.append((co - nn * .006, (d * lie + nn).normalized(), d.cross(nn), size[0], size[1], (1, 1, 1), curl, r.random(), nn.z))  # region: facing up 1, down -1
    return card_layer(name, items, m, segs=1)


def moss_coat(lo, tex, n, where, seed=5, size=(.06, .05)):
    import creature_kit as ck, os, random
    from mathutils import noise
    r = random.Random(seed)
    m = slot_material('coat', os.path.join(tex, 'moss.png'), alpha=True); m.name = 'coat:moss'
    items = []
    for co, nn in ck.surface_samples(lo, n, where, seed=seed):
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

    def surface(self, name, origin, direction, bone=None, fwd=(0, -1, 0)):
        p, n = surface_point(self.lo, V(origin), V(direction))
        self.add(name, p, n, bone or self.bone_for(p), fwd)

    def add(self, name, p, n, bone, fwd=(0, -1, 0)):
        self.d[name] = dict(bone=bone, pos=list(p), normal=list(V(n).normalized()), fwd=list(fwd), morph=point_deltas(self.sk, self.morphs, V(p)))


def finish(plan, arm, lo, layers, parts, sk, morphs, bones, sockets, clips, out, feet=(), extra=None):
    """Write extras.kit and export kit-<plan>.glb (with shape keys and layer attributes)."""
    import creature_kit as ck, os
    feet_drop = {m: (min(morphs[m][f].z - sk[f].z for f in feet) if feet else 0) for m in morphs}
    data = dict(plan=plan, version=1, morphs=list(morphs), feetDrop=feet_drop, bones=bone_deltas(sk, morphs, bones),
                sockets=sockets.d, clips=list(clips))
    data.update(extra or {})
    write_extras(arm, data)
    ck.export(os.path.join(out, f'kit-{plan}.glb'), [arm, lo] + layers + parts, extras=True)


def common_parts(tex, eye_tex='eye_mossback.png'):
    """Parts every plan can use: eye.round, eye.glow, cap.glow, claw.hook, feeler.whip,
    feeler.feather. Built in socket space (+Z out of the surface, -Y forward)."""
    import creature_kit as ck, os
    from kit import paint, join, hexc
    P = []
    eparts, hl = ck.eye('eye', V((0, 0, 0)), .05, V((0, 0, 1)), os.path.join(tex, eye_tex), lid_col=(1, 1, 1), lid=.35)
    for o in eparts:
        if o.data.materials:
            o.data.materials[0].name = 'slot:eye'
        else:
            o.data.materials.append(slot_material('back'))
    hl.data.materials.append(slot_material('white'))
    P += [join(eparts, 'part:eye.round'), join([hl], 'part:eye.round:glow')]
    r = .022
    e = ck.tube('eye', [V((0, 0, -r)), V((0, 0, -r * .5)), V((0, 0, r * .5)), V((0, 0, r))], [r * .3, r * .9, r * .9, r * .3], seg=12)
    paint(e, lambda co, n: (1, 1, 1)); e.data.materials.append(slot_material('eyeglow'))
    pu = ck.tube('pupil', [V((0, -r * .6, r * 1.02)), V((0, r * .6, r * 1.02))], [r * .14, r * .14], seg=6)
    paint(pu, lambda co, n: hexc('#140808')); pu.data.materials.append(slot_material('dark'))
    P += [join([pu], 'part:eye.glow'), join([e], 'part:eye.glow:glow')]
    st = ck.tube('stalk', [V((0, 0, -.01)), V((0, 0, .1))], [.01, .008], seg=6, cap=False); paint(st, lambda c, n: (1, 1, 1)); st.data.materials.append(slot_material('bone'))
    cp = ck.tube('cap', ck.curve_pts(V((0, 0, .095)), V((0, 0, .13)), (0, 0, 0), 3), [.035, .03, .014], seg=12); paint(cp, lambda c, n: (1, 1, 1)); cp.data.materials.append(slot_material('glow'))
    P += [join([st], 'part:cap.glow'), join([cp], 'part:cap.glow:glow')]
    cl = ck.tube('claw', [V((0, 0, 0)), V((0, -.06, -.015))], [.012, .002], seg=5); paint(cl, lambda c, n: (1, 1, 1)); cl.data.materials.append(slot_material('dark'))
    P.append(join([cl], 'part:claw.hook'))
    f = ck.tube('feeler', ck.curve_pts((0, 0, 0), (0, -.3, .15), (0, -.06, .14), 10), [.016 - .0011 * i for i in range(10)], seg=8)
    paint(f, lambda co, n: (.6 + .4 * n.z,) * 3); f.data.materials.append(slot_material('belly'))
    P.append(join([f], 'part:feeler.whip'))
    amat = slot_material('accent', os.path.join(tex, 'antenna_feather.png'), alpha=True)
    af = ck.cards('antenna', [(V((0, 0, 0)), V((0, -1, .8)).normalized(), nrm, .085, .25, (1, 1, 1), -.12) for nrm in (V((0, .55, .8)).normalized(), V((1, 0, .2)).normalized())], amat, segs=4)
    P.append(join([af], 'part:feeler.feather'))
    # eye stalk: a soft stalk with a dark glossy eyeball and a highlight
    st = ck.tube('stalk', ck.curve_pts((0, 0, -.03), (0, -.06, .24), (0, -.03, .02), 6), [.022 - .002 * i for i in range(6)], seg=8)
    paint(st, lambda c, n: (1, 1, 1)); st.data.materials.append(slot_material('accent'))
    tip = V(0, -.06, .24)
    eb = ck.tube('eb', [tip + V(0, .025, 0), tip + V(0, -.025, 0)], [.026, .026], seg=12); paint(eb, lambda c, n: (1, 1, 1)); eb.data.materials.append(slot_material('dark'))
    hl = ck.tube('eh', [tip + V(.008, -.025, .012), tip + V(.008, -.03, .012)], [.008, .008], seg=6); paint(hl, lambda c, n: (1, 1, 1)); hl.data.materials.append(slot_material('white'))
    P += [join([st, eb], 'part:eye.stalk'), join([hl], 'part:eye.stalk:glow')]
    return P


def frond_part(tex, name='part:frond.leaf', length=.5, width=.2, tip_glow=True, spread=.25):
    """A leafy frond arching back from its socket, with an optional glowing tip."""
    import creature_kit as ck, os
    from kit import paint, join
    m = slot_material('accent', os.path.join(tex, 'feather.png'), alpha=True)
    d = V((spread, .75, .55)).normalized(); nrm = V((0, -.4, 1)).normalized()  # the left socket mirrors x
    fr = ck.cards('frond', [(V((0, 0, 0)), d, nrm, width, length, (1, 1, 1), .55)], m, segs=5)
    out = [join([fr], name)]
    if tip_glow:
        tip = d * length - nrm * .55 * length
        g = ck.tube('tip', [tip, tip + d * .02], [.022, .016], seg=10); paint(g, lambda c, n: (1, 1, 1)); g.data.materials.append(slot_material('glow'))
        out.append(join([g], name + ':glow'))
    return out


def balls_from_skeleton(sk, names, per_edge=3):
    """Metaballs along a chain of skeleton nodes (radius = mean of rx, ry; squashed to rx/ry):
    a smooth fish or slug body that the lattice can morph."""
    out = []
    for a, b in zip(names, names[1:]):
        for k in range(per_edge):
            t = k / per_edge
            p = sk[a].lerp(sk[b], t)
            rx = (1 - t) * sk.rad[sk.idx[a]][0] + t * sk.rad[sk.idx[b]][0]
            rz = (1 - t) * sk.rad[sk.idx[a]][1] + t * sk.rad[sk.idx[b]][1]
            r = (rx + rz) / 2
            out.append((tuple(p), r, (rx / r, 1, rz / r)))
    last = names[-1]; rx, rz = sk.rad[sk.idx[last]]; r = (rx + rz) / 2
    out.append((tuple(sk[last]), r, (rx / r, 1, rz / r)))
    return out


def fin_sheet(name, outline, plane, slot, root=(0, 0), tex=None, light=(.55, 1.0)):
    """A flat fin from a 2D outline. plane 'yz': x = 0, y = u, z = v (upright fins);
    'xy': x = u, y = v, z = 0 (flat fins, flukes). Value painted darker at the root."""
    import bmesh as _bm
    from kit import link
    me = bpy.data.meshes.new(name); bm = _bm.new(); cl = bm.verts.layers.float_color.new('col')
    to3 = (lambda u, v: (0, u, v)) if plane == 'yz' else (lambda u, v: (u, v, 0))
    far = max(math.hypot(u - root[0], v - root[1]) for u, v in outline) or 1
    vs = []
    for u, v in outline:
        vt = bm.verts.new(to3(u, v)); k = light[0] + (light[1] - light[0]) * math.hypot(u - root[0], v - root[1]) / far
        vt[cl] = (k, k, k, 1); vs.append(vt)
    bm.faces.new(vs)
    _bm.ops.triangulate(bm, faces=bm.faces[:])
    _bm.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
    bm.to_mesh(me); bm.free()
    ob = link(me, name)
    me.materials.append(slot_material(slot, tex, alpha=bool(tex)))
    return ob
