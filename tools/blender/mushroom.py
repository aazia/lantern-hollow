"""Builds the giant-mushroom set in Blender and exports one .glb per variant.

Run: blender -b -P tools/blender/mushroom.py -- assets/src/textures assets/models
Units: stem height = 1 (the game scales each mushroom). Z is up in Blender; glTF export
converts to Y-up. Each variant: stem, cap (painted), gills (glow), babies (small glowing
mushrooms at the base). Soft shadows (ambient occlusion) are baked into vertex colour.
"""
import bpy, bmesh, math, sys, os, random
from mathutils import Vector, noise, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
TEX, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1])
os.makedirs(OUT, exist_ok=True)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, tex=None, emit=None, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = 0.9
    if tex:
        img = bpy.data.images.load(os.path.join(TEX, tex))
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = img
        nt.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
        if emit:
            nt.links.new(tn.outputs['Color'], bsdf.inputs['Emission Color'])
            bsdf.inputs['Emission Strength'].default_value = strength
    elif emit:
        bsdf.inputs['Base Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = strength
    return m


def lathe(name, prof, N, xform, mat, out='radial', subdiv=1):
    """prof: [(r, z, v)], xform(theta, r, z, i) -> Vector. One object with UVs (u around, v from prof)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    rings = []
    for i, (r, z, v) in enumerate(prof):
        if r < 1e-6:
            rings.append([bm.verts.new(xform(0.0, 0.0, z, i))])
        else:
            rings.append([bm.verts.new(xform(2 * math.pi * j / N, r, z, i)) for j in range(N)])
    faces = []
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        for j in range(N):
            j2 = (j + 1) % N
            u0, u1 = j / N, (j + 1) / N
            if len(A) == 1:
                vs = [A[0], B[j], B[j2]]; uvs = [((u0 + u1) / 2, prof[i][2]), (u0, prof[i + 1][2]), (u1, prof[i + 1][2])]
            elif len(B) == 1:
                vs = [A[j], B[0], A[j2]]; uvs = [(u0, prof[i][2]), ((u0 + u1) / 2, prof[i + 1][2]), (u1, prof[i][2])]
            else:
                vs = [A[j], B[j], B[j2], A[j2]]
                uvs = [(u0, prof[i][2]), (u0, prof[i + 1][2]), (u1, prof[i + 1][2]), (u1, prof[i][2])]
            f = bm.faces.new(vs)
            for lp, (uu, vv) in zip(f.loops, uvs):
                lp[uv].uv = (uu, vv)
            faces.append(f)
    bm.normal_update()
    # orient: compare a face in the middle of the surface against the wanted direction
    f = faces[len(faces) // 2]
    c = f.calc_center_median()
    want = Vector((0, 0, -1)) if out == 'down' else Vector((c.x - xform(0, 0, c.z, 0).x, c.y - xform(0, 0, c.z, 0).y, 0)) if out == 'radial' else Vector((0, 0, 1))
    if f.normal.dot(want) < 0:
        for f in faces:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat)
    if subdiv:
        md = ob.modifiers.new('sub', 'SUBSURF')
        md.levels = md.render_levels = subdiv
        md.uv_smooth = 'PRESERVE_BOUNDARIES'
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier='sub')
    return ob


def mushroom(cfg, seed):
    rnd = random.Random(seed)
    ph = rnd.random() * 10
    mats = dict(cap=material('cap', f"cap-{cfg['palette']}.png"), stem=material('stem', 'stem.png'),
                gill=material('gill', 'gills.png', emit=True, strength=2.0),
                glowA=material('glow-teal', emit=(0.25, 0.95, 0.9), strength=4),
                glowB=material('glow-peach', emit=(1.0, 0.55, 0.35), strength=4))
    H, sr, bend, sway = cfg['height'], cfg['stem_r'], cfg['bend'], cfg['sway']

    def axis(t):  # centre line of the stem
        return Vector((bend * t * t, sway * math.sin(math.pi * t), H * t))

    # --- stem: bulbous base, root lobes, gentle swell, flare under the cap
    NS = 24
    sprof = [(1.0, i / NS, i / NS) for i in range(NS + 1)]

    def sx(th, r, t, i):
        rad = sr * (1 + 2.2 * math.exp(-t * 6) + .1 * math.sin(t * 9 + ph) + .7 * smooth(.88, 1, t))
        rad *= 1 + .4 * math.exp(-t * 11) * max(0, math.cos(5 * th + ph)) ** 2
        rad *= 1 + .05 * noise.noise(Vector((math.cos(th) * 2, math.sin(th) * 2, t * 6 + ph)))
        a = axis(t)
        z = a.z - (.03 * math.exp(-t * 30) if t < .05 else 0)
        return Vector((a.x + math.cos(th) * rad * r, a.y + math.sin(th) * rad * r, z))

    stem = lathe('stem', sprof, 32, sx, mats['stem'], 'radial', 1)

    # --- cap: lumpy dome with a thick rolled rim
    R0, Hc = cfg['cap_r'], cfg['cap_r'] * cfg['cap_h']
    top = axis(1.0)
    tilt = Matrix.Rotation(cfg['tilt'], 4, 'Y') @ Matrix.Rotation(rnd.uniform(-.08, .08), 4, 'X')
    kind = cfg.get('kind', 'dome')
    cprof = []
    ND = 22
    for i in range(ND + 1):
        f = i / ND
        if kind == 'parasol':   # flat and wide with a little knob in the middle
            z = .1 * math.exp(-(f / .22) ** 2) + .34 * (1 - f) ** 1.25 - .03 * f ** 3
            cprof.append((f * R0, z * R0, 1 - .82 * f))
        else:
            a = f * math.pi / 2 * .94
            cprof.append((math.sin(a) * R0, Hc * math.cos(a) ** .55, 1 - .82 * f))
    lip = [(1.03, .1, .16), (1.085, .02, .12), (1.08, -.07, .07), (1.0, -.13, .03), (.92, -.12, 0.0)]
    thick = .42 if kind == 'parasol' else .55
    cprof += [(R0 * r, R0 * thick * z, v) for r, z, v in lip]

    def cx(th, r, z, i):
        k = 1 + .07 * noise.noise(Vector((math.cos(th) * 1.6, math.sin(th) * 1.6, ph))) + .035 * math.sin(3 * th + ph)
        dz = Hc * .1 * noise.noise(Vector((math.cos(th) * 2.5 * r / R0, math.sin(th) * 2.5 * r / R0, ph + 3)))
        p = Vector((math.cos(th) * r * k, math.sin(th) * r * k, z + Hc * .12 + dz * (r / R0)))
        return tilt @ p + top

    cap = lathe('cap', cprof, 64, cx, mats['cap'], 'up', 2)
    # gills: a shallow cone tucked under the rim
    gprof = [(R0 * .95, -R0 * .06, 1.0)] + [(R0 * (.95 - .8 * (i / 8)), -R0 * .06 - Hc * .3 * (i / 8) ** 1.4, 1 - i / 8) for i in range(1, 9)]
    gill = lathe('gills', gprof, 64, lambda th, r, z, i: cx(th, r, z + Hc * 0.0, i), mats['gill'], 'down', 1)

    extras = []
    if kind == 'spotted':
        mats['spots'] = material('spots', emit=(1.0, 0.86, 0.7), strength=1.5)
        for k in range(cfg.get('warts', 40)):
            f = rnd.uniform(.08, .8)
            a = f * math.pi / 2 * .94
            th = rnd.uniform(0, 2 * math.pi)
            r = math.sin(a) * R0
            z = Hc * math.cos(a) ** .55
            ws = R0 * rnd.uniform(.035, .075)
            centre = cx(th, r, z, 0)
            nrm = (tilt.to_3x3() @ Vector((math.cos(th) * math.sin(a), math.sin(th) * math.sin(a), math.cos(a)))).normalized()
            rot = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            extras.append(lathe('wart', [(math.sin(i / 5 * math.pi / 2) * ws, ws * .45 * math.cos(i / 5 * math.pi / 2), 1 - i / 5) for i in range(6)], 10,
                                lambda th2, rr, zz, i, c=centre, R=rot: c + R @ Vector((math.cos(th2) * rr, math.sin(th2) * rr, zz)), mats['spots'], 'up', 1))
    if kind == 'parasol':
        t = .72
        a = axis(t)
        ringr = sr * 1.25
        extras.append(lathe('ring', [(ringr * .9, .01, 1), (ringr * 1.5, -.004, .75), (ringr * 1.9, -.03, .5), (ringr * 1.85, -.045, .25), (ringr * .9, -.03, 0)], 32,
                            lambda th, r, z, i: Vector((a.x + math.cos(th) * r, a.y + math.sin(th) * r, a.z + z)), mats['stem'], 'up', 1))

    # --- babies: small glowing mushrooms around the base
    babies = []
    for b in range(cfg['babies']):
        a = rnd.uniform(0, 2 * math.pi)
        d = sr * rnd.uniform(2.6, 5.5)
        h = rnd.uniform(.03, .09)
        base = Vector((math.cos(a) * d, math.sin(a) * d, -.01))
        lean = Matrix.Rotation(rnd.uniform(.05, .35), 4, Vector((-math.sin(a), math.cos(a), 0)))
        br = h * .09
        bs = lathe('bstem', [(1, t / 6, t / 6) for t in range(7)], 10,
                   lambda th, r, t, i: base + lean @ Vector((math.cos(th) * br * (1 + .8 * math.exp(-t * 6)), math.sin(th) * br * (1 + .8 * math.exp(-t * 6)), h * t)),
                   mats['stem'], 'radial', 0)
        cr = h * rnd.uniform(.35, .55)
        bc = lathe('bcap', [(math.sin(i / 8 * math.pi / 2) * cr * (1.06 if i == 8 else 1), cr * .7 * math.cos(i / 8 * math.pi / 2) ** .8 - (cr * .08 if i == 8 else 0), 1 - i / 8) for i in range(9)] + [(cr * .8, -cr * .1, 0)], 16,
                   lambda th, r, z, i: base + lean @ Vector((math.cos(th) * r, math.sin(th) * r, h + z)),
                   mats['glowA'] if rnd.random() < cfg['teal'] else mats['glowB'], 'up', 1)
        babies += [bs, bc]
    bpy.ops.object.select_all(action='DESELECT')
    for o in babies:
        o.select_set(True)
    bpy.context.view_layer.objects.active = babies[0]
    bpy.ops.object.join()
    babies[0].name = 'babies'
    return [stem, cap, gill, babies[0]] + extras


def bells(cfg, seed):
    """A cluster of slender glowing bells on thin stems."""
    rnd = random.Random(seed)
    stem_m, bell_m = material('stem', 'stem.png'), material('bell', 'cap-bell.png', emit=True, strength=2)
    objs = []
    for k in range(cfg['count']):
        a = rnd.uniform(0, 2 * math.pi)
        d = rnd.uniform(0, .09) if k else 0
        h = rnd.uniform(.55, 1.0)
        lean = rnd.uniform(-.25, .25)
        base = Vector((math.cos(a) * d, math.sin(a) * d, 0))
        sr = .022 * rnd.uniform(.8, 1.2)
        ax = lambda t, b=base, h=h, l=lean, a=a: b + Vector((math.cos(a) * l * t * t * h, math.sin(a) * l * t * t * h, h * t))
        objs.append(lathe('stem', [(1, i / 14, i / 14) for i in range(15)], 16,
                          lambda th, r, t, i, ax=ax, sr=sr: ax(t) + Vector((math.cos(th) * sr * (1 + 1.6 * math.exp(-t * 8)), math.sin(th) * sr * (1 + 1.6 * math.exp(-t * 8)), 0)),
                          stem_m, 'radial', 1))
        R0 = rnd.uniform(.12, .18)
        tip = ax(1.0)
        prof = [(0, R0 * 1.7, 1)] + [(R0 * (.55 * math.sin(f * math.pi / 2) + .45 * f), R0 * 1.7 * (1 - f ** 1.6), 1 - f) for f in [i / 12 for i in range(1, 13)]] + [(R0 * 1.14, -R0 * .18, .02), (R0 * 1.08, -R0 * .26, 0)]
        objs.append(lathe('bell', prof, 24, lambda th, r, z, i, t=tip: t + Vector((math.cos(th) * r, math.sin(th) * r, z - R0 * .4)), bell_m, 'up', 1))
    return objs


def funnel(cfg, seed):
    """An upturned cup on a short stout stem, glowing amber inside."""
    rnd = random.Random(seed)
    stem_m, cup_m = material('stem', 'stem.png'), material('funnel', 'cap-funnel.png', emit=True, strength=1.5)
    H, sr = cfg['height'], cfg['stem_r']
    stem = lathe('stem', [(1, i / 16, i / 16) for i in range(17)], 28,
                 lambda th, r, t, i: Vector((math.cos(th) * sr * (1 + 1.8 * math.exp(-t * 6) + .6 * t ** 4) * (1 + .3 * math.exp(-t * 10) * max(0, math.cos(4 * th)) ** 2),
                                             math.sin(th) * sr * (1 + 1.8 * math.exp(-t * 6) + .6 * t ** 4) * (1 + .3 * math.exp(-t * 10) * max(0, math.cos(4 * th)) ** 2), H * t)),
                 stem_m, 'radial', 1)
    R0 = cfg['cap_r']
    # inside surface, then over the rim and down the outside
    prof = [(R0 * (.08 + .92 * f), H + R0 * .9 * f ** 1.7, f) for f in [i / 14 for i in range(15)]]
    prof += [(R0 * 1.04, H + R0 * .9, 1.0), (R0 * 1.02, H + R0 * .8, .9), (R0 * .7, H + R0 * .32, .6), (sr * 1.6, H - R0 * .05, .3)]
    cup = lathe('funnel', prof, 48, lambda th, r, z, i: Vector((math.cos(th) * r, math.sin(th) * r, z + (R0 * .1 * math.sin(7 * th) * (r / R0) ** 3 if i >= 10 else 0))), cup_m, 'up', 1)
    return [stem, cup]


def bake_ao(objs):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48
    sc.cycles.device = 'CPU'
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    ground = bpy.context.active_object
    sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = .35
    for o in objs:
        me = o.data
        ca = me.color_attributes.new('ao', 'BYTE_COLOR', 'POINT')
        me.color_attributes.active_color = ca
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    sc.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='AO')
    # soften: painted shadows, never black
    for o in objs:
        ca = o.data.color_attributes['ao']
        for d in ca.data:
            a = d.color[0]
            v = .42 + .58 * a ** .8
            d.color = (v, v, v, 1)
    bpy.data.objects.remove(ground)


VARIANTS = {
    'a': dict(palette='lavender', height=1.0, stem_r=.068, bend=.12, sway=.05, cap_r=.46, cap_h=.78, tilt=-.12, babies=7, teal=.6),
    'b': dict(palette='blue', height=.78, stem_r=.08, bend=-.05, sway=-.04, cap_r=.52, cap_h=.62, tilt=.06, babies=5, teal=.3),
    'c': dict(palette='rose', height=1.1, stem_r=.058, bend=.18, sway=-.06, cap_r=.4, cap_h=.92, tilt=-.22, babies=6, teal=.8),
}
VARIANTS.update({
    'parasol': dict(kind='parasol', palette='peach', height=1.15, stem_r=.04, bend=.06, sway=.03, cap_r=.56, cap_h=.22, tilt=-.06, babies=4, teal=.5),
    'spotted': dict(kind='spotted', palette='coral', height=.85, stem_r=.075, bend=-.08, sway=.04, cap_r=.44, cap_h=.82, tilt=.1, babies=5, teal=.7, warts=46),
    'bell': dict(builder='bells', count=5),
    'funnel': dict(builder='funnel', height=.7, stem_r=.06, cap_r=.42),
})
for k, cfg in VARIANTS.items():
    clear()
    b = cfg.get('builder')
    objs = bells(cfg, ord(k[0])) if b == 'bells' else funnel(cfg, ord(k[0])) if b == 'funnel' else mushroom(cfg, seed=ord(k[0]))
    bake_ao(objs)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    path = os.path.join(OUT, f'giant-mushroom-{k}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)
    tris = sum(len(o.data.polygons) for o in objs)
    print(f'EXPORTED {path} faces={tris}')
