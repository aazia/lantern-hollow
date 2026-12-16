# Visuals status (2026-12-16, overnight)

**Open PRs:** #140 settler swatches, #144 map and places, #160 colour forms (approved by Azia). Reviewed client's #162 (grass flattening fix in).

**Rig contract (branch `visuals-rig`, on top of Hank):** biped ships humanoid-standard bone names with anatomical sides; `tools/blender/skeletons.json` plus `tests/unit/rig-contract.test.ts` check every kit; README has the contract and "what we learned from Quaternius". All presets pixel-identical (regress now covers people). Socket names unchanged, so no client change.

**Hank:** Azia approved the sheet. Next on `visuals-rig`: banjo part (camp by default, `back` socket for evenings), `play_banjo` + `stop_banjo` clips, sheath and coil fit, prop merge, then the Hank PR (game e2e first).

**Style sheet** (branch `visuals-style`, no PR yet): https://claude.ai/artifact/2sYydE2rTAsHSNiQfdz191, waiting for Azia's direction, walk/idle choice and 4 other questions.

**Rig plan (PM approved):** 1b offline UAL retarget tool, 1c long-tail clips (sit, talk, interact, kneel, crouch, swim) → quadruped from Ultimate Animated Animals (gait/state names with backend2 first) → swimmer from Animated Fish → flutter. Quaternius downloads sit in the scratch folder until 1b is baked, then deleted; credits go in CREDITS.md when anything ships.

**Later:** Simone + Augie together (fairy-folk bipeds with the wing group), modeClips, `content/world/spawns.json`, `G.serverCreatures` skip, scene budget, people LOD1–3, crowd re-timing, hall + Palm Court.

**Requests to other areas:** characters: socket names stay as in `content/plans/biped.json`. backend2: quadruped gait and state names (coming).

**Needs from Azia:** style sheet questions; walk/idle (ours vs library).
