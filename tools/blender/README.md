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

## The rig contract (every model, every plan)
So that any clip made for a body plan plays on every model of that plan, and clips from outside
(the CC0 Quaternius libraries) can be baked onto ours:
- **One small skeleton per body plan**, written down in `skeletons.json` (bone → parent).
  `tests/unit/rig-contract.test.ts` checks every built `kit-<plan>.glb` against it: same bones,
  same parents, one skeleton shared by all skins, clips that move only those bones, sockets and
  face bones that name only those bones. Changing a skeleton means changing `skeletons.json` in
  the same commit, on purpose.
- **Conventional names.** The biped ships humanoid-standard names (VRM style): `hips`, `spine`,
  `chest`, `neck`, `head`, `leftShoulder`, `leftUpperArm`, `leftLowerArm`, `leftHand`,
  `leftUpperLeg`, `leftLowerLeg`, `leftFoot` (and `right…`), with **anatomical sides** (the
  character's own left). Its optional groups: face (`jaw`, `leftBrow`, `leftLid`,
  `leftLidLower`, `leftMouthCorner`…) and wings (`leftWing`, `rightWing`, for fairy-folk).
  A plan script builds with short working names and maps them at export (`BONE_NAMES` in the
  plan, applied by `lh.gen.rename_bones`). No names with dots: three.js strips them.
- **Sockets are places, not bones.** Props, held items and keepsakes attach to named sockets
  (`handR`, `hipL`, `back`, `lapel`…), never to new bones. Socket names keep the working side
  letters, where L is −X (the viewer's left, the character's right); content and the runtime's
  mirror rule use them. A later, separate change may turn them anatomical too.
- **Clips live on the skeleton**, not on a model: a clip is a set of rotations of the plan's
  bones (plus the hips' position), so one `walk` serves every settler, goblin and fairy.
- **Nothing clever in the rig:** no constraints, drivers, IK or shape-key tricks at runtime
  (glTF doesn't carry them anyway). Faces are lids, brows, jaw, mouth corners and the painted
  mouth atlas, or standard blend shapes.
- **Every plan's skeleton** (current): biped (people); slug, hexapod, flutter, hopper, bird,
  swimmer (creatures). Planned: quadruped (from Quaternius' Ultimate Animated Animals family
  skeleton, trimmed), swimmer re-based on Animated Fish's spine-and-flippers chain.

## What we learned from Quaternius (CC0 packs studied in Blender, 2026-12-16)
- **One shared skeleton per family.** All 15 chibi bipeds in Ultimate Monsters use one 43-bone
  skeleton; the four-legged animals share one family skeleton; the library's 43 clips play on
  any humanoid with its names. That is the whole trick behind "drop in a new character, every
  clip works", and it is what our contract now enforces.
- **Small and plain.** 4 bones for a blob, 8–17 for a fish, ~45 for a humanoid with fingers.
  No constraints in the shipped files; IK and pole bones exist only for authoring (we drop them).
- **Looks and motion are separate.** Clips ship in their own library file; models carry no
  clips of their own. Props sit on hand bones, faces stay simple (textures or a few bones).
- **Flat colour or one small atlas**, low triangle counts (440–2k for animals, 5–8k for chibi
  people): our budgets are in the same range.
- **Retargeting across proportions works** by copying each bone's world rotation change from
  its own rest pose, after lining up rest poses (their T-pose against our A-pose, per limb) and
  matching sides. Realistic adult clips need their body lean damped for big-headed chibi plans.
- **Their walk and idle read smaller than ours** on our people at play distance (short stride,
  three-quarter idle stance); their long tail (sitting, talking, interacting, kneeling, swimming)
  is what we lack. See the style comparison sheet; Azia decides walk and idle.

## Clips baked from another rig (`retarget.py`)
Offline, once per pick: `blender -b -P tools/blender/retarget.py -- <kit-biped.glb> <library.glb> tools/blender/clips/ual-biped.json Src:name ...`
stores each bone's world turn from rest per frame (24 fps, the clip's own length) and the hips' offset scaled by leg
length. `plans/biped.py` `ual_clip(name)` plays them as ordinary clips against the build rig's own rest
(B = Q⁻¹·(D_parent⁻¹·D)·Q, so bone axes don't matter), keeping `LEAN` of the spine, chest and neck turn. A clip function
may set `fn.frames` to keep its own length (`lh.rig`; the default stays 25 frames). Re-baking needs the library
download again; the baked JSON is what the build reads.
