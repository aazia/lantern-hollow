"""Style test (Azia 2026-12-16: "why can't everything be more similar to this style?"): one giant
mushroom and one stump-and-mushrooms cluster in a stronger hand-painted pipeline, to compare
in-game with the current versions and the references (docs/reference/melongena-mushroom.png,
stump-handpainted.png, witchs-wagon.png). Original designs; the references only set the look.

The look, and how each part of it is made:
  chunky, bevelled, slightly exaggerated shapes  lathed profiles with few sides, bevelled, then subdivided
  value painted into the texture                 dark base to light top, in soft bands (posterised a little)
  edge highlights and dark cavities              from mesh curvature: ridges lifted warm, creases violet
  brush strokes                                  stretched noise along the form (grain on wood, sweeps on caps)
  baked AO                                       Cycles AO multiplied in, tinted violet
  cracks, pits, chips                            real dents in the dense mesh, painted dark with a lit rim
All of it is painted on a dense mesh, then baked to a 1024 colour map and a normal map on a light
game mesh (lh.bake.bake_maps). Glowing bits stay vertex-coloured emissive meshes.

Run: blender -b -P tools/blender/styletest.py -- assets/src/textures assets/src/models
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lh as L
from lh import V, sst, hexc, mix, ramp, paint, join

argv = sys.argv[sys.argv.index('--') + 1:]
TEX, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1])
os.makedirs(TEX, exist_ok=True); os.makedirs(OUT, exist_ok=True)
L.scene_reset()
random.seed(7)


def lathe(name, prof, seg, rmod=lambda a, z: 1.0, closed_top=True):
    """Revolve a profile [(r, z), ...] (bottom to top) around Z with `seg` flat sides."""
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            rr = r * rmod(a, z)
            ring.append(bm.verts.new((math.cos(a) * rr, math.sin(a) * rr, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(seg):
            bm.faces.new((rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]))
    for ring, top in ((rings[0], False), (rings[-1], True)):
        if (top and closed_top) or not top:
            f = bm.faces.new(ring if top else list(reversed(ring)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return L.from_bmesh(name, bm)


def chunky(ob, bevel=.02, levels=2, extra=1):
    """Bevel the hard edges, then subdivide: soft but still faceted, like a hand-modelled prop."""
    b = ob.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(25)
    s = ob.modifiers.new('sub', 'SUBSURF'); s.levels = levels; s.render_levels = levels
    L.apply_mods(ob)
    if extra:
        L.densify(ob, extra)
    return ob


def dents(ob, pts, r, depth):
    """Push the surface in around each point (pits in the stem, chips in the wood)."""
    for v in ob.data.vertices:
        for p in pts:
            d = (v.co - p).length
            if d < r:
                v.co -= v.normal * depth * (1 - (d / r) ** 2) ** 2
    ob.data.update()


def painter(lo_col, mid_col, hi_col, edge_col, cav_col, h0, h1, strokes=(3, 3, 18), bands=4, edge=.75, cav=.75, extra=None, ob=None):
    """The hand-painted colour function: value bands up the form, stroke noise, painted edges."""
    cv = L.curvature(ob, smooth=3)
    edge_c, cav_c = hexc(edge_col), hexc(cav_col)

    def fn(co, n, i):
        t = sst(h0, h1, co.z) + .18 * n.z  # light from above, painted in
        q = t * bands
        t = (math.floor(q) + sst(.35, .65, q - math.floor(q))) / bands * .75 + t * .25  # painted value steps
        c = ramp([(0, lo_col), (.55, mid_col), (1, hi_col)], max(0, min(1, t)))
        s = noise.noise(Vector((co.x * strokes[0], co.y * strokes[1], co.z * strokes[2])))  # brush strokes
        s2 = noise.noise(Vector((co.x * 9, co.y * 9, co.z * 9)) + Vector((3, 1, 7)))
        c = tuple(c[j] * (1 + .3 * s + .1 * s2) for j in range(3))
        w = noise.noise(Vector((co.x * 1.5, co.y * 1.5, co.z * 1.5)) + Vector((9, 2, 4)))  # big warm/cool shifts, as a painter varies the mix
        c = (c[0] * (1 + .12 * w), c[1], c[2] * (1 - .1 * w))
        k = cv[i]
        c = mix(c, edge_c, sst(.03, .2, k) * edge)   # lit edges
        c = mix(c, cav_c, sst(-.03, -.25, k) * cav)  # dark creases
        if extra:
            c = extra(co, n, i, c)
        return c
    return fn


def emissive_vc(ob, name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'col'
    em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(at.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    ob.data.materials.clear(); ob.data.materials.append(m)


# ---------------- the giant mushroom ("lantern cap": original, Melongena-spirited) ----------------
def giant():
    # stem: a bulbous, leaning stem with a frilled ring; 9 sides so it stays chunky
    prof = [(.30, 0), (.36, .08), (.34, .2), (.27, .38), (.2, .58), (.16, .78), (.15, .95), (.17, 1.02)]
    lean = lambda z: .12 * math.sin(z * 1.6)
    stem = lathe('stem', prof, 9, lambda a, z: 1 + .07 * math.sin(a * 3 + z * 4))
    for v in stem.data.vertices:
        v.co.x += lean(v.co.z)
    ring = lathe('ring', [(.15, .66), (.27, .62), (.29, .6), (.16, .63)], 9, lambda a, z: 1 + .12 * math.sin(a * 5))
    for v in ring.data.vertices:
        v.co.x += lean(v.co.z)
    # cap: a squat faceted dome with a thick rolled lip, 10 sides, tilted a little
    cprof = [(.98, .93), (1.0, 1.0), (.97, 1.08), (.9, 1.16), (.72, 1.3), (.45, 1.4), (.0, 1.44)]
    cap = lathe('cap', [(.2, .96)] + cprof, 10, lambda a, z: 1 + .05 * math.sin(a * 2 + 1), closed_top=False)
    cap.rotation_euler = (.08, -.05, 0); cap.location.x = lean(1.0)
    # one side branch with a small cap, leaning out
    bstem = L.tube('bstem', L.curve_pts((.16, 0, .32), (.55, 0, .62), (.05, 0, .12), 7), [.11, .1, .085, .075, .07, .07, .075], seg=8)
    bcap = lathe('bcap', [(.05, .0), (.27, .0), (.28, .04), (.25, .1), (.15, .16), (.0, .18)], 8)
    bcap.location = (.55, 0, .6); bcap.rotation_euler = (0, .35, 0)
    for o in (stem, ring, cap, bstem, bcap):
        L.apply_mods(o)
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.select_set(False)
    for o, bev in ((stem, .03), (ring, .01), (cap, .04), (bstem, .01), (bcap, .015)):
        chunky(o, bev, 2, 3)  # dense enough that vertex paint holds brush-sized detail
    # pits in the stems, cracks in the cap lip
    pits = [V(math.cos(a) * .3, math.sin(a) * .3, z) for a, z in ((random.uniform(0, 6.28), random.uniform(.06, .9)) for _ in range(22))]
    pits = [p + V(lean(p.z), 0, 0) for p in pits]
    dents(stem, pits, .055, .03)
    cracks = [random.uniform(0, 6.28) for _ in range(7)]
    def crack_at(co):
        a = math.atan2(co.y, co.x)
        return max(math.exp(-((math.remainder(a - c, 2 * math.pi)) / .022) ** 2) for c in cracks)
    for v in cap.data.vertices:
        if .9 < v.co.z < 1.2 and math.hypot(v.co.x, v.co.y) > .8:
            v.co -= v.normal * .02 * crack_at(v.co)
    cap.data.update()

    pitmask = lambda co: max((1 - min(1, (co - p).length / .07)) for p in pits)
    def stem_extra(co, n, i, c):
        pm = pitmask(co)
        c = mix(c, hexc('#3a2a6a'), sst(.25, .6, pm) * .8)         # dark pit
        return mix(c, hexc('#e8c8ff'), sst(.05, .25, pm) * sst(.6, .25, pm) * .25 * max(0, -n.z + .3))
    sp = painter('#4a3a8a', '#8a72d0', '#d8c0f8', '#fff0ff', '#2a1e58', 0, 1.0, strokes=(4, 4, 14), ob=stem, extra=stem_extra)
    paint(stem, sp, idx=True)
    paint(ring, painter('#6a5aa8', '#a890e0', '#f0e0ff', '#fff4ff', '#3a2a6a', .58, .66, ob=ring), idx=True)
    paint(bstem, painter('#5a4a9a', '#9a82d8', '#d8c0f8', '#fff0ff', '#2a1e58', .3, .65, strokes=(14, 14, 4), ob=bstem), idx=True)

    def cap_extra(co, n, i, c):
        r = math.hypot(co.x, co.y)
        if n.z > -.1:  # blotches on the top: darker cells with a lighter painted rim
            d = noise.voronoi(Vector((co.x * 2.6, co.y * 2.6, co.z * 2.6)))[0]
            c = mix(c, hexc('#3a3a96'), sst(.4, .36, d[0]) * .7)
            c = mix(c, hexc('#e8fbff'), sst(.37, .4, d[0]) * sst(.45, .41, d[0]) * .55)
        k = crack_at(co) * sst(.85, .9, r)
        return mix(c, hexc('#1e1648'), sst(.2, .6, k) * .85)
    capp = painter('#34307e', '#5a7ed0', '#9fd8f0', '#f0ffff', '#221a58', .95, 1.42, strokes=(7, 7, 2), ob=cap, extra=cap_extra)
    paint(cap, capp, idx=True)
    paint(bcap, painter('#3a3a8a', '#6a8ad8', '#bff0ff', '#f0ffff', '#221a58', .55, .8, ob=bcap), idx=True)

    hi = join([stem, ring, cap, bstem, bcap], 'giant_hi')
    L.bake_vertex_ao([hi], distance=.35, samples=24)
    lo = L.game_mesh(hi, 'st_giant', 4200)
    lo = L.bake_maps(hi, lo, 'st_giant', TEX, 1024)
    L.soften_image(bpy.data.images['st_giant_col'], 1)
    ca = lo.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for k in range(len(lo.data.vertices)):
        ca.data[k].color = (1, 1, 1, 1)

    # glowing gills: a shallow cone tucked under each cap, painted with radial gill lines (salmon to gold)
    def gills(name, R, z, rot, at):
        g = lathe(name, [(R * .2, z - .045 * R / .95), (R * .93, z - .015)], 120, closed_top=False)
        L.densify(g, 1)
        g.rotation_euler = rot; g.location = at
        bpy.context.view_layer.objects.active = g; g.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True); g.select_set(False)
        return g
    g1 = gills('gill1', 1.0, .95, (.08, -.05, 0), (lean(1.0), 0, 0))
    g2 = gills('gill2', .27, .0, (0, .35, 0), (.55, 0, .6))
    def gill_col(co, n, c0):
        a = math.atan2(co.y - c0.y, co.x - c0.x)
        r = (co.xy - c0.xy).length
        line = .5 + .5 * math.cos(a * 60)
        base = ramp([(0, '#ffd27a'), (.6, '#ff9a6a'), (1, '#ff6a7a')], min(1, r / c0.z))
        return tuple(base[k] * (.2 + .8 * sst(.3, .85, line)) * .75 for k in range(3))
    paint(g1, lambda co, n: gill_col(co, n, V(lean(1.0), 0, 1.0)))
    paint(g2, lambda co, n: gill_col(co, n, V(.55, 0, .27)))
    gl = join([g1, g2], 'st_giant_glow')
    emissive_vc(gl, 'st_glow')
    # three babies at the base, glowing caps
    babies = []
    for x, y, s in ((.42, .2, .09), (.36, -.3, .07), (-.34, .3, .06)):
        st = L.tube('bs', [V(x, y, 0), V(x, y, s * 1.4)], [s * .25, s * .2], seg=6)
        bc = lathe('bc', [(s * .1, s * 1.3), (s * .55, s * 1.3), (s * .5, s * 1.6), (0, s * 1.75)], 7)
        bc.location = (x, y, 0)
        babies += [st, bc]
    for b in babies:
        bpy.context.view_layer.objects.active = b; b.select_set(True); bpy.ops.object.transform_apply(location=True); b.select_set(False)
    bb = join(babies, 'st_giant_babies')
    paint(bb, lambda co, n: hexc('#9af0ff') if n.z > .2 else hexc('#c8a8ff'))
    emissive_vc(bb, 'st_glow2')
    return [lo, gl, bb]


# ---------------- the stump cluster ----------------
def stump():
    W = 7  # wedges of wood, with deep grooves between them, and a broken, toothy top
    tops = [random.uniform(.42, .6) for _ in range(W)]
    def wedge(a):
        k = (a / (2 * math.pi) * W) % W
        return int(k), k - int(k)
    def rmod(a, z):
        i, f = wedge(a)
        groove = 1 - .09 * (1 - abs(math.cos(math.pi * f))) ** 6  # a deep groove between wedges
        roots = 1 + .55 * sst(.12, 0, z) * (.5 + .5 * math.cos(a * 4 + .6)) ** 3
        return groove * roots
    prof = [(.5, 0), (.44, .05), (.4, .14), (.37, .3), (.36, .46), (.355, .62)]
    st = lathe('stump', prof, 56, rmod)
    for v in st.data.vertices:  # break the top into teeth, one height per wedge
        if v.co.z > .4:
            i, _ = wedge(math.atan2(v.co.y, v.co.x) % (2 * math.pi))
            v.co.z = min(v.co.z, tops[i] + .03 * noise.noise(v.co * 8))
    st.data.update()
    # the cut face: a recessed disc inside the rim
    face = lathe('face', [(.0, .43), (.3, .43), (.33, .45)], 28, closed_top=False)
    chunky(st, .012, 1, 3); chunky(face, .01, 1, 3)
    chips = [V(math.cos(a) * .37, math.sin(a) * .37, z) for a, z in ((random.uniform(0, 6.28), random.uniform(.1, .45)) for _ in range(6))]
    dents(st, chips, .045, .012)  # small, shallow chips (deep paired ones read as eyes)

    def wood_extra(co, n, i, c):
        r = math.hypot(co.x, co.y)
        if n.z > .7 and r < .34:  # rings on the cut face, a radial crack
            ring = .5 + .5 * math.sin(r * 70 + noise.noise(co * 6) * 2)
            c = mix(c, hexc('#6a3a24'), sst(.85, 1, ring) * .55)
            a = math.atan2(co.y, co.x)
            c = mix(c, hexc('#3a1e18'), math.exp(-(math.remainder(a - 1.1, 2 * math.pi) / .03) ** 2) * sst(.04, .12, r) * .8)
        if n.z > .55 and co.z > .3:  # moss on the teeth
            m = sst(.1, .4, noise.noise(co * 5) + .2)
            c = mix(c, hexc('#5aa84a'), m * .8)
        return c
    wp = painter('#5a2e20', '#a8603a', '#e8a060', '#ffd8a0', '#3a1a20', 0, .55, strokes=(16, 16, 1.2), bands=3, edge=.7, ob=st, extra=wood_extra)
    paint(st, wp, idx=True)
    paint(face, painter('#7a4a2e', '#c88a58', '#f0b880', '#ffe0b0', '#4a2418', .4, .46, strokes=(6, 6, 6), ob=face, extra=wood_extra), idx=True)

    # shelf fungi and a ring of toadstools (painted into the bake), coral and salmon
    shelves = []
    for a, z, s in ((.5, .3, .13), (.75, .22, .1), (.3, .4, .09)):
        b = lathe('shelf', [(.0, -.02), (s, -.01), (s * 1.02, .01), (s * .7, .03), (0, .035)], 9)
        for v in b.data.vertices:
            v.co.x *= 1.0; v.co.y *= .6
            if v.co.x < 0:
                v.co.x *= .3
        b.location = (math.cos(a) * .34, math.sin(a) * .34, z); b.rotation_euler = (0, 0, a)
        shelves.append(b)
    caps = []
    for x, y, s in ((-.5, .2, .1), (-.56, .02, .075), (-.42, .38, .06), (.48, -.36, .085)):
        caps.append(L.tube('ts', [V(x, y, 0), V(x, y, s * 1.6)], [s * .28, s * .22], seg=7))
        c = lathe('tc', [(s * .2, s * 1.45), (s * .75, s * 1.4), (s * .7, s * 1.75), (s * .4, s * 2.0), (0, s * 2.06)], 8)
        c.location = (x, y, 0); caps.append(c)
    for o in shelves + caps:
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True); o.select_set(False)
        chunky(o, .006, 1, 1)
    for o in shelves:
        paint(o, painter('#a83a2a', '#f07850', '#ffc890', '#fff0c8', '#5a1a20', o.location.z - .02, o.location.z + .04, ob=o), idx=True)
    def spots(co, n, i, c):
        d = noise.voronoi(Vector((co.x * 40, co.y * 40, co.z * 40)))[0][0]
        return mix(c, hexc('#fff0e8'), sst(.32, .22, d) * sst(.1, .4, n.z) * .9) if co.z > .09 else c
    for o in caps:
        paint(o, painter('#a82a4a', '#f05a70', '#ffa0a8', '#ffe0e0', '#5a1428', .08, .2, ob=o, extra=spots), idx=True)
    hi = join([st, face] + shelves + caps, 'stump_hi')
    L.bake_vertex_ao([hi], distance=.25, samples=24)
    lo = L.game_mesh(hi, 'st_stump', 4500)
    lo = L.bake_maps(hi, lo, 'st_stump', TEX, 1024)
    L.soften_image(bpy.data.images['st_stump_col'], 1)
    ca = lo.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    for k in range(len(lo.data.vertices)):
        ca.data[k].color = (1, 1, 1, 1)
    return [lo]


# ---------------- thick painted grass tufts (the references' grass: wide, curved, lit tips) ----------------
def grass():
    blades = []
    for k in range(9):
        a = 2 * math.pi * k / 9 + random.uniform(-.2, .2)
        h = random.uniform(.16, .3); lean = random.uniform(.25, .5)
        d = V(math.cos(a), math.sin(a), 0)
        pts = [V(0, 0, 0) + d * .015, d * (lean * h * .3) + V(0, 0, h * .5), d * (lean * h) + V(0, 0, h)]
        b = L.tube('blade', L.curve_pts(pts[0], pts[2], (pts[1] - (pts[0] + pts[2]) / 2) * .5, 6), [.022, .024, .02, .015, .008, .001], seg=4)
        blades.append(b)
    g = join(blades, 'st_grass')
    paint(g, lambda co, n: ramp([(0, '#1e4a3a'), (.5, '#3a9a6a'), (1, '#c8f0a0')], sst(0, .28, co.z)))
    L.vc_material(g)
    return [g]


objs = giant() + stump() + grass()
L.export(os.path.join(OUT, 'styletest.glb'), objs)
print('EXPORTED styletest', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
