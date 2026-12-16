# Visuals status (2026-12-16, late morning)

**Open PR:** people levels of detail (branch `visuals-people-lod`): welded people meshes, LOD 0–3, off-screen people not drawn; client adds `person.update(dt, camera)`. 28 in view: about 3.2 ms High, 2.8 ms Low (budget 4).

**Merged today:** #204 runtime tents.glb, #216 the Forum board, #219 library clips (retarget.py), #220 spawn zones, #235 a clip for every creature mode + gentle curl when hunted, #239 luna moths eat Simone's moonflowers.

**Waiting for Azia (no PR until then):**
- Simone + Augie design sheet https://claude.ai/artifact/QKwsV9Nn6SMc7qVxwp91gF (branch `visuals-fairies`): 5 questions (wings, how held, colours, flowers, scarf).
- The board's 3 questions; the clips' 2 (ours or library sit/talk/crouch; lean); style sheet (`visuals-style`) and walk/idle; a four-legged species in v1 (rig Step B).

**Ghost look** (branch `visuals-ghost-look`, sheet https://claude.ai/artifact/SkXKUMW4Jn5sNMWEr4UR6u): Azia chose all three effects, frost retreats + glow brightens, other ghosts keep the fade; strength soft [DEFAULT, Azia to confirm]. Plan approved (inside compM, no extra pass). Done: sheet, decision, survival.md line, frog help (voiced by characters). Client OK on renames. Code written (frost texture tools/paint/fx_tex.py, src/render/ghost-post.ts + ghost-frame.ts, compM, unit test passes); after 10:50 ET: typecheck, renders, e2e, ms. PR after #263 is on main (then ghost.ts + style.css edits).

**Queued after the ghost look (plan sent to the PM):** A) Hank's banjo always on his back (little PR + one client line); B) Augie size 1.3 like Hank (fairies sheet); C) the Eldest warden-d (2.3×, stooped, light material, robe, floor-length hair, wings closed; sheet first); D) map placeholder spots incl. the wishing well on the river edge (after Azia's answers). Then rig Step B/C (quadruped if yes, swimmer, flutter), wild creature LOD if needed, hall + Palm Court.

**CI (from 2026-12-16):** docs-only PRs are "little": `[skip ci]` in the head commit, tell the PM "little: #N". Push only when a PR is ready. Avoid stacks.

**For visuals:**
- After moving or adding anything solid, run `node tools/world/colliders.mjs` and regenerate the layout golden.
- Measure people with `tools/sheet/crowd.html?lod=1` (`peopleMs`); people meshes are welded and indexed, so count triangles, not positions.
- Remaining Quaternius downloads (animals, fish, monsters) stay in scratch until baked or Azia says no.
