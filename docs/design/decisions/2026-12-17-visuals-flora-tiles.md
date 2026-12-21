# Flora drawn in map tiles (visuals, 2026-12-17)

For frame rate (Azia: performance first):
- Heavy instanced land flora is split into 64 m map tiles, so three.js skips what is out of view, both in the main
  view and in the river's reflection. Meshes under 150k triangles stay whole. Placement is unchanged.
- The ground-cover kit has fewer polygons (blooms, spike, puffball, small cap). `tools/blender/groundcover.py`.
