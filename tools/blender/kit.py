"""Shared helpers for the Blender asset scripts: colours (linear, as glTF expects),
mesh building (metaballs, bmesh, joins), vertex-colour painting, decimation and an
ambient-occlusion bake that is multiplied into the painted colour.
"""
import bpy, bmesh, math
from mathutils import Vector, noise, Matrix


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


# neutral coral ramp: the game multiplies by a tint; bright parts stay pale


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



# ---------------- AO bake (each piece alone, over a sandy plane) ----------------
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
