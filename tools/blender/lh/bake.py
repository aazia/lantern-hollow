"""Detail and baking: curvature, painted edges, ambient occlusion, dense-to-light map bakes,
and detail_body (the neutral body of a body plan with its mask map).
"""


import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from .base import *
import lh as L  # other modules, looked up at call time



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


def bake_ao(objs, gap=4):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.cycles.device = 'CPU'
    sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .3
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    ground = bpy.context.active_object
    for i, o in enumerate(objs):
        o.location.x = i * gap
        me = o.data
        ca = me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
        me.color_attributes.active_color = ca
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='AO')
    for o in objs:
        me = o.data
        ao, col = me.color_attributes['ao'], me.color_attributes['col']
        for i in range(len(me.vertices)):
            a = .35 + .65 * ao.data[i].color[0] ** .8
            c = col.data[i].color
            col.data[i].color = (c[0] * a, c[1] * a, c[2] * a, 1)
        me.color_attributes.remove(ao)
        me.color_attributes.active_color = me.color_attributes['col']
        o.location.x = 0
    bpy.data.objects.remove(ground)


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


def light_copy(ob):
    """A copy of a base mesh taken before densifying: it becomes the light game mesh."""
    c = ob.copy(); c.data = ob.data.copy(); bpy.context.collection.objects.link(c)
    return c


def soften_image(img, radius, normal=False):
    """Blur a baked map inside its UV islands (masked, so island edges don't pull in the
    black background): removes per-vertex speckle from vertex AO and voxel ripples."""
    import numpy as np
    w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = a[..., :3]
    mask = (rgb.max(axis=2) > .004).astype(np.float32)
    def box(x):
        for _ in range(3):
            for ax in (0, 1):
                c = np.cumsum(np.pad(x, [(radius + 1, radius) if i == ax else (0, 0) for i in range(x.ndim)], mode='edge'), axis=ax)
                x = (np.take(c, range(2 * radius + 1, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - 2 * radius - 1), axis=ax)) / (2 * radius + 1)
        return x
    m = box(mask)
    out = box(rgb * mask[..., None]) / np.maximum(m, 1e-4)[..., None]
    if normal:
        n = out * 2 - 1; n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-4); out = n * .5 + .5
    rgb[:] = np.where(mask[..., None] > 0, out, rgb)
    img.pixels[:] = a.ravel()
    img.update(); img.save()


def bake_to_game(his, los, name, tex_dir, size=1024, soften=0):
    """Join the detailed meshes and their light copies, bake colour + normal maps, and give
    the game mesh a white 'col' layer so it exports alongside vertex-coloured parts."""
    hi = join(his, name + '_hi'); lo = join(los, name)
    for a in list(lo.data.color_attributes):
        lo.data.color_attributes.remove(a)
    bake_maps(hi, lo, name, tex_dir, size)
    if soften:
        soften_image(bpy.data.images[f'{name}_col'], soften)
        soften_image(bpy.data.images[f'{name}_nrm'], max(1, soften // 2), normal=True)
    ca = lo.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for i in range(len(lo.data.vertices)):
        ca.data[i].color = (1, 1, 1, 1)
    return lo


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


def detail_body(sk, root, disp, belly, name, tex, subdiv=2, smooth=.6, ao_dist=.15, size=1024, balls=None, voxel=.034, relax=0, soften=0, lo_tris=None):
    """Neutral body: Skin hull around the skeleton, detailed (disp) and baked to a light mesh.
    Its 'colour' map holds masks the runtime paints with: R ambient occlusion, G edge light
    (curvature), B belly (belly(co, n) -> 0..1). balls: build a round metaball body instead
    (round plans: a skin hull makes them boxy); it is still bound to the skeleton by the lattice.
    relax: volume-preserving smoothing passes on the detailed body before baking, so the voxel
    remesh's ripples don't bake into the edge light (smooth skin: people). soften: blur radius
    (px) for the baked maps, against vertex-AO speckle. lo_tris: decimate the game mesh to
    this many triangles before baking (the detail goes into the maps)."""
    if balls:
        body = L.blob_mesh('body', balls, voxel=voxel, smooth=8)
    else:
        body = L.skin_mesh('body', sk.nodes(), sk.edge_index_pairs(), root=sk.idx[root], subdiv=subdiv, smooth=smooth)
    lo = L.light_copy(body)
    if lo_tris:
        L.decimate(lo, lo_tris)
    L.densify(body, 2)
    if relax:
        m = body.modifiers.new('relax', 'LAPLACIANSMOOTH'); m.iterations = relax; m.lambda_factor = .8
        m.use_volume_preserve = True; m.use_normalized = True
        L.apply_mods(body)
    if disp:
        L.displace(body, disp)
    paint(body, lambda co, n: (1, 1, 1))
    L.bake_vertex_ao([body], distance=ao_dist)
    cv = L.curvature(body)
    ca = body.data.color_attributes['col']
    for i, v in enumerate(body.data.vertices):
        ca.data[i].color = (ca.data[i].color[0], sst(.0, .5, cv[i]), belly(v.co, v.normal), 1)
    lo = L.bake_to_game([body], [lo], name, tex, size, soften=soften)
    lo.name = 'body'
    return lo
