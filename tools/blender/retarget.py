"""Bake clips from another humanoid rig (Quaternius Universal Animation Library, CC0) for our biped, offline.

Writes tools/blender/clips/<out>.json, which plans/biped.py plays as ordinary clips, so the kit builds without the
library (the download is deleted once the clips we want are baked). Per clip and frame (24 fps, the clip's own
length), for each of our body bones:
  D: the bone's turn in world space from its own rest pose (x, y, z, w), the same on any rig whatever its bone axes;
     their rest is a T-pose and ours an A-pose, so per limb the turn is expressed in the frame that lays their rest
     bone along ours (D = align · D_theirs · align⁻¹), as the viewer's runtime retarget does (tools/sheet/creatures.html)
  and for the hips, how far they move from rest, scaled by the ratio of leg lengths (world, Blender Z up).
Building turns D into each bone's local rotation against the build rig's own rest (plans/biped.py ual_clip).

Run (bones in the kit carry the standard names, tools/blender/skeletons.json):
  blender -b -P tools/blender/retarget.py -- assets/src/models/creatures/kit-biped.glb <UAL.glb> \
      tools/blender/clips/ual-biped.json Sitting_Idle_Loop:sit_idle Interact:interact ...
"""
import bpy, sys, json, os
from mathutils import Quaternion

a = sys.argv[sys.argv.index('--') + 1:]
KIT, SRC, OUT, PICK = a[0], a[1], a[2], [c.split(':') for c in a[3:]]
FPS = 24

# our standard names -> UAL's (Unreal mannequin names)
MAP = {'hips': 'pelvis', 'spine': 'spine_01', 'chest': 'spine_03', 'neck': 'neck_01', 'head': 'Head'}
for s, u in (('left', 'l'), ('right', 'r')):
    MAP.update({s + 'Shoulder': 'clavicle_' + u, s + 'UpperArm': 'upperarm_' + u, s + 'LowerArm': 'lowerarm_' + u,
                s + 'Hand': 'hand_' + u, s + 'UpperLeg': 'thigh_' + u, s + 'LowerLeg': 'calf_' + u, s + 'Foot': 'foot_' + u})
CHILD = {}
for s in ('left', 'right'):
    CHILD.update({s + 'Shoulder': s + 'UpperArm', s + 'UpperArm': s + 'LowerArm', s + 'LowerArm': s + 'Hand',
                  s + 'UpperLeg': s + 'LowerLeg', s + 'LowerLeg': s + 'Foot'})

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = FPS
bpy.ops.import_scene.gltf(filepath=KIT)
A = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for x in list(bpy.data.actions):
    bpy.data.actions.remove(x)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=SRC)
B = next(o for o in bpy.data.objects if o.type == 'ARMATURE' and o not in before)
acts = {x.name: x for x in bpy.data.actions}

restW = lambda O, n: O.matrix_world @ O.data.bones[n].matrix_local
headW = lambda O, n: (O.matrix_world @ O.data.bones[n].head_local)
order = [b.name for b in A.data.bones if b.name in MAP]  # parent first
align = {}
for n in order:
    ch = CHILD.get(n)
    if not ch:
        align[n] = Quaternion()
        continue
    da = (headW(A, ch) - headW(A, n)).normalized()
    db = (headW(B, MAP[ch]) - headW(B, MAP[n])).normalized()
    align[n] = db.rotation_difference(da)
leg = lambda O, h, f: headW(O, h).z - headW(O, f).z
k = leg(A, 'hips', 'leftFoot') / leg(B, 'pelvis', 'foot_l')
hip0 = headW(B, 'pelvis')
restB = {n: restW(B, MAP[n]).to_quaternion() for n in order}

out = {'about': 'Baked by tools/blender/retarget.py from ' + os.path.basename(SRC) + ' (Quaternius, CC0). Per clip: '
       'fps, frames; per frame D[bone] = world turn from rest (x,y,z,w), hips = world offset (x,y,z).',
       'bones': order, 'legRatio': round(k, 4), 'clips': {}}
B.animation_data_create()
for src, name in PICK:
    act = acts.get(src)
    if not act:
        sys.exit('missing clip ' + src)
    B.animation_data.action = act
    f0, f1 = int(round(act.frame_range[0])), int(round(act.frame_range[1]))
    frames = []
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        D = {}
        for n in order:
            pw = (B.matrix_world @ B.pose.bones[MAP[n]].matrix).to_quaternion()
            d = pw @ restB[n].inverted()
            d = align[n] @ d @ align[n].inverted()
            D[n] = [round(c, 4) for c in (d.x, d.y, d.z, d.w)]
        h = ((B.matrix_world @ B.pose.bones['pelvis'].matrix).translation - hip0) * k
        frames.append({'D': D, 'hips': [round(c, 4) for c in h]})
    out['clips'][name] = {'from': src, 'fps': FPS, 'frames': frames}
    print('baked', src, '->', name, len(frames), 'frames')
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
with open(OUT, 'w') as fh:
    json.dump(out, fh, separators=(',', ':'))
print('wrote', OUT)
