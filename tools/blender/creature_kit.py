"""Creature pipeline for Blender (headless). Builds on kit.py.

1. skin_mesh(): a clean quad base mesh from a skeleton of nodes with radii (Skin modifier
   + subdivision), instead of metaball blobs.
2. detail(): subdivide a copy densely, push detail along normals (displacement function),
   paint vertex colours, add curvature highlights and baked AO.
3. bake_maps(): unwrap a light game mesh and bake the dense copy's colour and normals into
   1024 px textures (hand-painted look, sculpted detail at a low triangle count).
4. cards(): alpha-textured cards for feathers, fur and moss tufts.
5. eye(): textured eyes with painted irises, lids and a catch-light.
6. rig(): an armature from the same skeleton, automatic weights, and looping actions.
7. export(): one .glb per creature ('<name>' + '<name>_glow').
"""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix, noise
from kit import hexc, mix, ramp, sst, link, apply_mods, paint, join

V = lambda x, y, z: Vector((x, y, z))


def scene_reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
    return sc


# ---------- 1. base mesh from a skeleton ----------
def skin_mesh(name, nodes, edges, root=0, subdiv=2, smooth=.5):
    """nodes: [(pos, rx, ry)], edges: [(i, j)]. Returns the applied, subdivided mesh."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(n[0]) for n in nodes], edges, [])
    me.update()
    ob = link(me, name)
    m = ob.modifiers.new('skin', 'SKIN'); m.branch_smoothing = smooth; m.use_smooth_shade = True
    sv = me.skin_vertices[0].data
    for i, n in enumerate(nodes):
        sv[i].radius = (n[1], n[2]); sv[i].use_root = (i == root)
    if subdiv:
        s = ob.modifiers.new('sub', 'SUBSURF'); s.levels = subdiv
    apply_mods(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def blob_mesh(name, balls, voxel=.008, smooth=6):
    """An organic body sculpted from soft blobs [(centre, visible radius[, (sx, sy, sz)])], rebuilt
    as an even mesh (voxel remesh) and relaxed. Good for round bodies a skin hull makes boxy."""
    from kit import from_metaballs
    ob = from_metaballs(name, [(Vector(b[0]), b[1] * 1.5) + tuple(b[2:]) for b in balls], voxel * .8)
    r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    if smooth:
        sm = ob.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = smooth
    apply_mods(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def dome(name, centre, radii, seg=48, rings=20, flare=0.0, bottom=-.1):
    """An ellipsoid cap (shell): only the part above `bottom` (in unit-sphere z), rim flared out."""
    bm = bmesh.new()
    rows = []
    for j in range(rings + 1):
        ph = math.acos(1 - (1 - bottom) * j / rings)  # from the top pole down to z = bottom
        row = []
        for i in range(seg):
            th = 2 * math.pi * i / seg
            n = V(math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph))
            f = 1 + flare * sst(.4, 1, j / rings)
            row.append(bm.verts.new(Vector(centre) + V(n.x * radii[0] * f, n.y * radii[1] * f, n.z * radii[2])))
        rows.append(row)
    top = bm.verts.new(Vector(centre) + V(0, 0, radii[2] * 1.0005))
    for i in range(seg):
        bm.faces.new((top, rows[0][(i + 1) % seg], rows[0][i]))
    for j in range(rings):
        for i in range(seg):
            i2 = (i + 1) % seg
            bm.faces.new((rows[j][i], rows[j][i2], rows[j + 1][i2], rows[j + 1][i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name)
    s = ob.modifiers.new('t', 'SOLIDIFY'); s.thickness = .025; s.offset = -1
    apply_mods(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def tube(name, pts, radii, seg=10, cap=True):
    pts = [Vector(p) for p in pts]
    bm = bmesh.new(); rows = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        s = d.cross(V(0, 0, 1)); s = s.normalized() if s.length > 1e-3 else V(1, 0, 0)
        w = d.cross(s)
        rows.append([bm.verts.new(p + (s * math.cos(2 * math.pi * j / seg) + w * math.sin(2 * math.pi * j / seg)) * radii[i]) for j in range(seg)])
    for i in range(len(rows) - 1):
        for j in range(seg):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % seg], rows[i + 1][(j + 1) % seg], rows[i + 1][j]))
    if cap:
        tip = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * radii[-1] * .8)
        for j in range(seg):
            bm.faces.new((rows[-1][j], rows[-1][(j + 1) % seg], tip))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def curve_pts(a, b, bend, n=6):
    a, b, bend = Vector(a), Vector(b), Vector(bend)
    return [a.lerp(b, t) + bend * 4 * t * (1 - t) for t in [i / (n - 1) for i in range(n)]]


# ---------- 2. dense detail: displacement, colour, curvature, AO ----------
def densify(ob, levels):
    m = ob.modifiers.new('d', 'SUBSURF'); m.levels = levels; m.render_levels = levels
    apply_mods(ob)


def displace(ob, fn):
    """fn(co, normal) -> offset along the normal (metres)."""
    me = ob.data
    offs = [fn(v.co.copy(), v.normal.copy()) for v in me.vertices]
    for v, o in zip(me.vertices, offs):
        v.co += v.normal * o
    me.update()


def curvature(ob, smooth=6):
    """Per-vertex convexity: + on ridges and edges, - in creases (scale-free, roughly -1..1)."""
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    out = []
    for v in bm.verts:
        if not v.link_edges:
            out.append(0); continue
        acc, L = 0, 0
        for e in v.link_edges:
            o = e.other_vert(v); d = v.co - o.co
            acc += v.normal.dot(d); L += d.length
        out.append(acc / max(L, 1e-6) * len(v.link_edges) * 2)
    for _ in range(smooth):  # average with neighbours: broad painted edges, not per-bump specks
        out = [(out[v.index] + sum(out[e.other_vert(v).index] for e in v.link_edges)) / (1 + len(v.link_edges)) for v in bm.verts]
    bm.free()
    return out


def paint_edges(ob, light=.35, dark=.4):
    """Hand-painted look: lighten convex edges, darken creases, from smoothed curvature."""
    cv = curvature(ob)
    ca = ob.data.color_attributes['col']
    for i, k in enumerate(cv):
        c = ca.data[i].color
        hi = sst(.05, .5, k) * light; lo = sst(-.05, -.5, k) * dark
        ca.data[i].color = tuple(c[j] * (1 - lo) + (.45 - .45 * c[j]) * hi for j in range(3)) + (1,)


def light_copy(ob):
    """A copy of a base mesh taken before densifying: it becomes the light game mesh."""
    c = ob.copy(); c.data = ob.data.copy(); bpy.context.collection.objects.link(c)
    return c


def bake_to_game(his, los, name, tex_dir, size=1024):
    """Join the detailed meshes and their light copies, bake colour + normal maps, and give
    the game mesh a white 'col' layer so it exports alongside vertex-coloured parts."""
    from kit import join as _join
    hi = _join(his, name + '_hi'); lo = _join(los, name)
    for a in list(lo.data.color_attributes):
        lo.data.color_attributes.remove(a)
    bake_maps(hi, lo, name, tex_dir, size)
    ca = lo.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i in range(len(lo.data.vertices)):
        ca.data[i].color = (1, 1, 1, 1)
    return lo


def bake_vertex_ao(objs, distance=.25, samples=32):
    """Bake AO into a temporary attribute and multiply it into 'col' (soft, violet-tinted)."""
    sc = bpy.context.scene; sc.cycles.samples = samples
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = distance
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0)); ground = bpy.context.active_object
    for o in objs:
        ca = o.data.color_attributes.new('ao', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color = ca
        if not o.data.materials:
            o.data.materials.append(bpy.data.materials.new(o.name + '_m'))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    sc.render.bake.target = 'VERTEX_COLORS'
    sc.render.bake.use_selected_to_active = False  # an earlier map bake may have left this on
    bpy.ops.object.bake(type='AO')
    shade = hexc('#3a2a5a')
    for o in objs:
        ao, col = o.data.color_attributes['ao'], o.data.color_attributes['col']
        for i in range(len(o.data.vertices)):
            a = ao.data[i].color[0] ** .9
            c = col.data[i].color
            col.data[i].color = tuple(c[k] * (.38 + .62 * a) + shade[k] * .08 * (1 - a) for k in range(3)) + (1,)
        o.data.color_attributes.remove(ao)
        o.data.color_attributes.active_color = o.data.color_attributes['col']
    bpy.data.objects.remove(ground)


# ---------- 3. bake dense -> light game mesh ----------
def unwrap(ob, margin=.01):
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin)
    bpy.ops.object.mode_set(mode='OBJECT')


def _img_node(mat, img):
    nt = mat.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img
    nt.nodes.active = n
    return n


def bake_maps(hi, lo, name, outdir, size=1024):
    """Colour (from hi's 'col' attribute) and tangent-space normals, hi -> lo."""
    sc = bpy.context.scene; sc.cycles.samples = 4
    os.makedirs(outdir, exist_ok=True)
    unwrap(lo)
    # hi emits its painted colour
    hm = bpy.data.materials.new(name + '_hi'); hm.use_nodes = True; nt = hm.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(at.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    hi.data.materials.clear(); hi.data.materials.append(hm)
    imgs = {}
    lm = bpy.data.materials.new(name + '_body'); lm.use_nodes = True
    lo.data.materials.clear(); lo.data.materials.append(lm)
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    sc.render.bake.target = 'IMAGE_TEXTURES'
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.cage_extrusion = .03; sc.render.bake.max_ray_distance = .08
    sc.render.bake.margin = 8
    for kind in ('col', 'nrm'):
        img = bpy.data.images.new(f'{name}_{kind}', size, size, alpha=False)
        if kind == 'nrm':
            img.colorspace_settings.name = 'Non-Color'
        _img_node(lm, img)
        if kind == 'col':
            sc.render.bake.use_pass_direct = False; sc.render.bake.use_pass_indirect = False
            bpy.ops.object.bake(type='EMIT')
        else:
            bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
        img.filepath_raw = os.path.join(outdir, f'{name}_{kind}.png'); img.file_format = 'PNG'; img.save()
        imgs[kind] = img
    # final game material: painted colour + normal map
    nt = lm.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    bs.inputs['Roughness'].default_value = .85
    tc = nt.nodes.new('ShaderNodeTexImage'); tc.image = imgs['col']
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = imgs['nrm']
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tc.outputs['Color'], bs.inputs['Base Color'])
    nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    bpy.data.objects.remove(hi)
    return lo


def game_mesh(hi, name, tris):
    """A light copy of hi for the game (decimated); hi stays for baking."""
    lo = hi.copy(); lo.data = hi.data.copy(); lo.name = name; lo.data.name = name
    bpy.context.collection.objects.link(lo)
    for a in list(lo.data.color_attributes):
        lo.data.color_attributes.remove(a)
    n = sum(len(p.vertices) - 2 for p in lo.data.polygons)
    if n > tris:
        m = lo.modifiers.new('dec', 'DECIMATE'); m.ratio = tris / n
        apply_mods(lo)
    return lo


# ---------- 4. cards ----------
def textured_material(name, path, alpha=True, rough=.9):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    bs.inputs['Roughness'].default_value = rough
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True)
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
    mul = nt.nodes.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
    nt.links.new(t.outputs['Color'], mul.inputs['A']); nt.links.new(vc.outputs['Color'], mul.inputs['B'])
    nt.links.new(mul.outputs['Result'], bs.inputs['Base Color'])
    if alpha:
        # a 'greater than' step tells the glTF exporter this is an alpha MASK (cut-out), not blending
        gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .5
        nt.links.new(t.outputs['Alpha'], gt.inputs[0]); nt.links.new(gt.outputs['Value'], bs.inputs['Alpha'])
        m.blend_method = 'CLIP' if hasattr(m, 'blend_method') else None
        try:
            m.surface_render_method = 'DITHERED'
        except Exception:
            pass
    nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    m.use_backface_culling = False
    return m


def cards(name, items, mat, segs=3):
    """items: (base, dir, normal, width, length, colour, curl). A card rises from base along dir,
    bending toward -normal by curl (so it lies on the body), UV v = 0 at base, 1 at tip."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    cl = bm.verts.layers.float_color.new('col')
    for base, d, n, w, L, col, curl in items:
        base, d, n = Vector(base), Vector(d).normalized(), Vector(n).normalized()
        side = d.cross(n).normalized() * (w / 2)
        rows = []
        for k in range(segs + 1):
            t = k / segs
            p = base + d * L * t - n * curl * L * t * t
            a, b = bm.verts.new(p - side), bm.verts.new(p + side)
            c = tuple(col) + (1,)
            a[cl] = c; b[cl] = c
            rows.append((a, b, t))
        for (a0, b0, t0), (a1, b1, t1) in zip(rows, rows[1:]):
            f = bm.faces.new((a0, b0, b1, a1))
            for lp, uv in zip(f.loops, ((0, t0), (1, t0), (1, t1), (0, t1))):
                lp[uvl].uv = uv
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def surface_samples(ob, n, where, seed=1):
    """n random points on ob's faces where where(co, normal) is true: [(co, normal)]."""
    import random
    r = random.Random(seed)
    polys = [p for p in ob.data.polygons if where(p.center, p.normal)]
    if not polys:
        return []
    weights = [p.area for p in polys]; tot = sum(weights)
    out = []
    for _ in range(n):
        x = r.uniform(0, tot)
        for p, wgt in zip(polys, weights):
            x -= wgt
            if x <= 0:
                break
        vs = [ob.data.vertices[i].co for i in p.vertices]
        a, b = r.random(), r.random()
        if a + b > 1:
            a, b = 1 - a, 1 - b
        co = vs[0] + (vs[1] - vs[0]) * a + (vs[-1] - vs[0]) * b
        out.append((co.copy(), p.normal.copy()))
    return out


# ---------- 5. eyes ----------
def eye(name, centre, r, look, tex, lid_col=None, lid=.35, lid_tilt=0.0):
    """A textured eyeball facing `look`, an optional upper lid (skin colour) covering `lid`
    of it, and a catch-light (returned separately for the glow mesh)."""
    look = Vector(look).normalized()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=r, calc_uvs=True)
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


# ---------- 6. rig ----------
def rig(name, bones, meshes, actions, rigid=None):
    """bones: [(bone_name, head, tail, parent_name|None)]. meshes are parented with automatic
    weights. rigid: {mesh: fn(co) -> bone name} for loose parts (cards, eyes) that should simply
    ride one bone each (or return {bone: weight} to blend). actions: {action_name: fn(pose_bones, t)} keyed over one loop."""
    arm = bpy.data.armatures.new(name + '_rig'); ao = bpy.data.objects.new(name + '_rig', arm)
    bpy.context.collection.objects.link(ao)
    bpy.ops.object.select_all(action='DESELECT'); ao.select_set(True); bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for bn, h, t, par in bones:
        b = arm.edit_bones.new(bn); b.head = h; b.tail = t
        if par:
            b.parent = eb[par]; b.use_connect = (Vector(eb[par].tail) - Vector(h)).length < 1e-4
        eb[bn] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    for m in meshes:
        bpy.ops.object.select_all(action='DESELECT'); m.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for m, fn in (rigid or {}).items():
        groups = {}
        for v in m.data.vertices:
            got = fn(v.co)  # a bone name, or {bone: weight} to blend (smooth bends, e.g. a tail)
            for bn, wgt in ({got: 1.0} if isinstance(got, str) else got).items():
                if wgt <= 0:
                    continue
                if bn not in groups:
                    groups[bn] = m.vertex_groups.get(bn) or m.vertex_groups.new(name=bn)
                groups[bn].add([v.index], wgt, 'REPLACE')
        m.parent = ao
        md = m.modifiers.new('arm', 'ARMATURE'); md.object = ao
    ao.animation_data_create()
    made = []
    for an, fn in actions.items():
        act = bpy.data.actions.new(an); act.use_fake_user = True
        ao.animation_data.action = act
        for f in range(1, 26):
            for pb in ao.pose.bones:
                pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
            fn(ao.pose.bones, (f - 1) / 24)
            for pb in ao.pose.bones:
                pb.keyframe_insert('rotation_euler', frame=f); pb.keyframe_insert('location', frame=f); pb.keyframe_insert('scale', frame=f)
        made.append(act)
    # every action as an NLA strip so the exporter writes each clip
    for act in made:
        tr = ao.animation_data.nla_tracks.new(); tr.name = act.name
        tr.strips.new(act.name, 1, act)
    ao.animation_data.action = None
    return ao


# ---------- 6b. shared helpers for scripted motion and painted wing planes ----------
def ease(x):
    """Smooth in/out over 0..1: weight and settle instead of a constant sine. Inputs outside
    0..1 wrap (loop time); 1 itself stays 1, so ease(min(1, ...)) holds at the end."""
    if x < 0 or x > 1:
        x = x % 1
    return x * x * (3 - 2 * x)


def wave(t, ph=0):
    """An eased back-and-forth, -1..1, once per loop."""
    x = (t + ph) % 1
    return 1 - 2 * ease(x * 2) if x < .5 else -1 + 2 * ease(x * 2 - 1)


def disc(name, centre, r, normal=(0, 0, 1), seg=16, col=(1, 1, 1)):
    """A flat round disc (glow spots on wings), double-sided by material."""
    from kit import link
    c, n = Vector(centre), Vector(normal).normalized()
    a = n.cross(Vector((0, 1, 0)) if abs(n.y) < .9 else Vector((1, 0, 0))).normalized(); b = n.cross(a)
    bm = bmesh.new(); cl = bm.verts.layers.float_color.new('col')
    mid = bm.verts.new(c); mid[cl] = tuple(col) + (1,)
    ring = []
    for i in range(seg):
        t = 2 * math.pi * i / seg
        v = bm.verts.new(c + (a * math.cos(t) + b * math.sin(t)) * r); v[cl] = tuple(col) + (1,); ring.append(v)
    for i in range(seg):
        bm.faces.new((mid, ring[i], ring[(i + 1) % seg]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return link(me, name)


def vc_material(o):
    """Give a mesh with no material a plain vertex-colour material."""
    if not o.data.materials:
        m = bpy.data.materials.new(o.name + '_vc'); m.use_nodes = True
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
        m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.append(m)


def wing_plane(name, box, sx, tex_path, zfn, nx=14):
    """A painted wing: a grid over the wing-space box (x0, y0, x1, y1), x outward from the body
    and y toward the tail, mirrored by sx, bent by zfn(x, y). The texture (painted over the
    same box, saved flipped) is cut out by its alpha."""
    from kit import link
    x0, y0, x1, y1 = box
    ny = max(6, int(nx * (y1 - y0) / (x1 - x0)))
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); cl = bm.verts.layers.float_color.new('col')
    grid = [[None] * (nx + 1) for _ in range(ny + 1)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            x, y = x0 + u * (x1 - x0), y0 + v * (y1 - y0)
            vt = bm.verts.new((sx * x, y, zfn(x, y))); vt[cl] = (1, 1, 1, 1)
            grid[j][i] = (vt, (u, v))
    for j in range(ny):
        for i in range(nx):
            q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            if sx < 0:
                q = q[::-1]
            f = bm.faces.new([a for a, _ in q])
            for lp, (_, uv) in zip(f.loops, q):
                lp[uvl].uv = uv
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(me, name)
    me.materials.append(textured_material(name + '_m', tex_path))
    for p in me.polygons:
        p.use_smooth = True
    return ob


# ---------- 7. export ----------
def export(path, objs, extras=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE',
                              export_apply=False, export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_image_format='WEBP', export_skins=True,
                              export_extras=extras, export_attributes=extras, export_morph=True)
    meshes = [o for o in objs if o.type == 'MESH']
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    print('EXPORTED', path, 'tris', tris, 'size', os.path.getsize(path))
