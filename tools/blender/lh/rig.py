"""Rigging and motion: armatures with automatic or rigid weights, looping clips, and the easing
helpers clips are written with (ease holds at 1; wave is an eased back-and-forth).
"""


import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from .base import *
import lh as L  # other modules, looked up at call time



def rig(name, bones, meshes, actions, rigid=None):
    """bones: [(bone_name, head, tail, parent_name|None)]. meshes are parented with automatic
    weights. rigid: {mesh: fn(co) -> bone name} for loose parts (cards, eyes) that should simply
    ride one bone each (or return {bone: weight} to blend). actions: {action_name: fn(pose_bones, t)} keyed over one loop: 25 frames,
    or fn.frames (clips baked from another rig keep their own length)."""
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
        n = getattr(fn, 'frames', 25)  # 25 frames (one second at 24 fps) unless the clip says otherwise
        for f in range(1, n + 1):
            for pb in ao.pose.bones:
                pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
            fn(ao.pose.bones, (f - 1) / (n - 1))
            for pb in ao.pose.bones:
                pb.keyframe_insert('rotation_euler', frame=f); pb.keyframe_insert('location', frame=f); pb.keyframe_insert('scale', frame=f)
        made.append(act)
    # every action as an NLA strip so the exporter writes each clip
    for act in made:
        tr = ao.animation_data.nla_tracks.new(); tr.name = act.name
        tr.strips.new(act.name, 1, act)
    ao.animation_data.action = None
    return ao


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
