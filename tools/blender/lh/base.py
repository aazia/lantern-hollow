"""Basics every builder uses: linear colours, objects and joins, vertex painting, materials
(slot materials tell the runtime which palette colour tints a part), scene reset, export.
"""


import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
import lh as L  # other modules, looked up at call time



def V(*a):  # V(x, y, z) or V((x, y, z)) or V(vector)
    return Vector(a[0] if len(a) == 1 else a)


def hexc(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def mix(a, b, t):
    t = max(0., min(1., t))
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def ramp(stops, t):
    t = max(0., min(1., t))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return mix(hexc(c0), hexc(c1), (t - t0) / max(t1 - t0, 1e-6))
    return hexc(stops[-1][1])


def sst(a, b, x):
    t = max(0., min(1., (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def link(me, name):
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def apply_mods(ob):
    bpy.context.view_layer.objects.active = ob
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def paint(ob, fn, idx=False):
    """fn(co, normal[, index]) -> linear rgb, written as the 'col' point attribute."""
    me = ob.data
    if 'col' in me.color_attributes:
        me.color_attributes.remove(me.color_attributes['col'])
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for v in me.vertices:
        ca.data[v.index].color = (*(fn(v.co, v.normal, v.index) if idx else fn(v.co, v.normal)), 1)
    for p in me.polygons:
        p.use_smooth = True


def decimate(ob, tris):
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n
        apply_mods(ob)


def from_metaballs(name, balls, res=.025):
    """balls: list of (centre, radius). Returns a mesh object (metaball surface)."""
    mb = bpy.data.metaballs.new(name + '_mb')
    mb.resolution = res; mb.render_resolution = res; mb.threshold = .6
    for b in balls:  # (centre, radius) or (centre, radius, (sx, sy, sz)) for an ellipsoid
        e = mb.elements.new(); e.co = b[0]; e.radius = b[1]; e.stiffness = 2.0
        if len(b) > 2:
            e.type = 'ELLIPSOID'; e.size_x, e.size_y, e.size_z = b[2]
    mo = bpy.data.objects.new(name + '_mb', mb)
    bpy.context.collection.objects.link(mo)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(mo.evaluated_get(dg))
    bpy.data.objects.remove(mo); bpy.data.metaballs.remove(mb)
    me.name = name
    return link(me, name)


def from_bmesh(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return link(me, name)


def join(obs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object; ob.name = name; ob.data.name = name
    return ob


def scene_reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
    return sc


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


def vc_material(o):
    """Give a mesh with no material a plain vertex-colour material."""
    if not o.data.materials:
        m = bpy.data.materials.new(o.name + '_vc'); m.use_nodes = True
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
        m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        o.data.materials.append(m)


def slot_material(slot, tex=None, alpha=False):
    """A material whose name tells the runtime which palette slot tints this part. Vertex
    colour carries the painted light and dark (value painting); tex is optional detail."""
    if tex:
        m = L.textured_material('slot:' + slot, tex, alpha=alpha)
        return m
    m = bpy.data.materials.new('slot:' + slot); m.use_nodes = True
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'
    m.node_tree.links.new(vc.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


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
