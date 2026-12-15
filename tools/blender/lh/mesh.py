"""Mesh builders: skeleton hulls, metaball blobs, tubes, domes, discs, cards (fur, feathers,
moss), surface sampling, painted wing planes, fin sheets.
"""


import bpy, bmesh, math, os, json, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from .base import *
import lh as L  # other modules, looked up at call time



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


def disc(name, centre, r, normal=(0, 0, 1), seg=16, col=(1, 1, 1)):
    """A flat round disc (glow spots on wings), double-sided by material."""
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


def cards(name, items, mat, segs=3):
    """items: (base, dir, normal, width, length, colour, curl). A card rises from base along dir,
    bending toward -normal by curl (so it lies on the body), UV v = 0 at base, 1 at tip."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    cl = bm.verts.layers.float_color.new('col')
    for base, d, n, w, ln, col, curl in items:
        base, d, n = Vector(base), Vector(d).normalized(), Vector(n).normalized()
        side = d.cross(n).normalized() * (w / 2)
        rows = []
        for k in range(segs + 1):
            t = k / segs
            p = base + d * ln * t - n * curl * ln * t * t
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


def wing_plane(name, box, sx, tex_path, zfn, nx=14):
    """A painted wing: a grid over the wing-space box (x0, y0, x1, y1), x outward from the body
    and y toward the tail, mirrored by sx, bent by zfn(x, y). The texture (painted over the
    same box, saved flipped) is cut out by its alpha."""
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


def fin_sheet(name, outline, plane, slot, root=(0, 0), tex=None, light=(.55, 1.0)):
    """A flat fin from a 2D outline. plane 'yz': x = 0, y = u, z = v (upright fins);
    'xy': x = u, y = v, z = 0 (flat fins, flukes). Value painted darker at the root."""
    import bmesh as _bm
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
