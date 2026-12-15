# tools/blender: building assets in Blender (headless)

Everything here runs as `blender -b -P <script> -- <args>`, normally through the one build
command: `npm run assets` (reads `assets/manifest.json`, rebuilds only what changed).
Design: docs/design/assets.md §18.5.

- `lh/`: the shared library (`import lh as L`). Use it; don't copy helpers into scripts.
  - `base` colours, objects, painting, materials ("slot:<name>" tells the runtime which
    palette colour tints a part), export
  - `mesh` builders (skin hull, metaball blob, tube, dome, disc, cards, wing plane, fin sheet)
  - `bake` curvature, painted edges, AO, dense-to-light map bakes, `detail_body`
  - `rig` armatures and clips (`ease` holds at 1, `wave` is an eased back-and-forth)
  - `gen` skeleton lattice, morphs, morphing layers (coats, spines), sockets, kit export
  - `parts` parts every plan can use (eyes, feelers, caps, claws, eye stalks, fronds)
  - `plan` the body-plan builder (the contract is at the top of `lh/plan.py`)
- `plans/<plan>.py`: one body plan each (creatures now; a biped for characters next).
- `mushroom.py`, `groundcover.py`, `reef.py`: scene models.

## Add a part to a body plan
1. Build it in the plan's `parts(P)` (or in `lh/parts.py` if every plan should have it),
   in socket space: +Z out of the surface, -Y forward, right side (the runtime mirrors).
   Name it `part:<type>`; pieces on other sockets `part:<type>@<socket>`; glowing twin
   `...:glow`. Give each material a slot (`L.slot_material('accent')`).
2. If it needs a new socket, add it in `sockets(S)`.
3. `npm run assets` (rebuilds the kit and `src/creatures/plans.gen.js`).
4. Optional: let random species wear it: add a recipe in `content/plans/<plan>.json`.
5. `npm run test:unit`, `node tools/sheet/regress.mjs` (presets unchanged), then show Azia
   a sheet with the part.

## Add a body plan
1. Copy the closest plan in `plans/` and follow the contract in `lh/plan.py`.
2. Add `{ "id": "kit-<plan>", "kind": "kit", "plan": "<plan>" }` to `assets/manifest.json`
   (and to the `after` list of `plans`), the plan to `content/plans/index.json` (at the
   end: the order decides random species), and `content/plans/<plan>.json`.
3. `npm run assets`, `npm run test:unit`, a contact sheet for Azia's approval.

## Checks
- `.venv/bin/python -m pyflakes tools/blender` before a long bake (a typo costs a rebuild).
- `node tools/assets/build.mjs --check`: licences, kit triangle budgets, generated plans up to date.
