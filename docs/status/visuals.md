# Visuals status (2026-12-16, overnight)

**Open PRs:** #204 runtime tents.glb (for client's tents UI); the Forum board (sheet https://claude.ai/artifact/L5EtSHGTwv8FuNs86PWAQw). Reviewed client's #197, #206, #211 (OK).

**Merged:** #179 Hank + rig contract (standard biped bone names, `tools/blender/skeletons.json`, contract test).

**Merged:** #190 and #194 Hank's banjo (`play_banjo`, `stop_banjo`), hip sockets on the hip, props merged by colour (people 5 draw calls each). Later face pass: an ear bone (Hank's ears twitch at sounds).

**Style sheet** (branch `visuals-style`, no PR yet): https://claude.ai/artifact/2sYydE2rTAsHSNiQfdz191, waiting for Azia's direction, walk/idle choice and 4 other questions.

**Rig plan (PM approved):** 1b+1c done (retarget.py, ten library clips; UAL download deleted) → spawns.json for backend1 → quadruped from Ultimate Animated Animals (gait/state names with backend2 first) → swimmer from Animated Fish → flutter. Remaining Quaternius downloads (animals, fish, monsters) stay in scratch until those are baked.

**Later:** Simone + Augie together (fairy-folk bipeds with the wing group), modeClips, `content/world/spawns.json`, `G.serverCreatures` skip, scene budget, people LOD1–3, crowd re-timing, hall + Palm Court.

**Requests to other areas:** characters: socket names stay as in `content/plans/biped.json`. backend2: quadruped gait and state names (coming).

**Needs from Azia:** style sheet questions; walk/idle (ours vs library); the board's 3 questions (roof, lamp, papers).

**For visuals:** after moving or adding anything solid, run `node tools/world/colliders.mjs` and regenerate the layout golden.
