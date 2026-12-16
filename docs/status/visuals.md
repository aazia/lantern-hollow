# Visuals status (2026-12-16, overnight)

**Open PRs:** #140 settler swatches, #144 map and places, #160 colour forms (approved by Azia). Reviewed client's #162 (grass flattening fix in).

**Merged:** #179 Hank + rig contract (standard biped bone names, `tools/blender/skeletons.json`, contract test).

**Merged:** #190 Hank's banjo (`play_banjo`, `stop_banjo`; round 2 pose from characters' notes), hip sockets on the hip, props merged by colour (people 5 draw calls each). **Open:** #194 banjo pose round 2. Later face pass: an ear bone (Hank's ears twitch at sounds).

**Style sheet** (branch `visuals-style`, no PR yet): https://claude.ai/artifact/2sYydE2rTAsHSNiQfdz191, waiting for Azia's direction, walk/idle choice and 4 other questions.

**Rig plan (PM approved):** 1b offline UAL retarget tool, 1c long-tail clips (sit, talk, interact, kneel, crouch, swim) → quadruped from Ultimate Animated Animals (gait/state names with backend2 first) → swimmer from Animated Fish → flutter. Quaternius downloads sit in the scratch folder until 1b is baked, then deleted; credits go in CREDITS.md when anything ships.

**Later:** Simone + Augie together (fairy-folk bipeds with the wing group), modeClips, `content/world/spawns.json`, `G.serverCreatures` skip, scene budget, people LOD1–3, crowd re-timing, hall + Palm Court.

**Requests to other areas:** characters: socket names stay as in `content/plans/biped.json`. backend2: quadruped gait and state names (coming).

**Needs from Azia:** style sheet questions; walk/idle (ours vs library).
