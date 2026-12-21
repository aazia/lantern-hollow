# Visuals handover (2026-12-17, for a fresh session)

**Where:** worktree /Users/applecider/code/lh-visuals-rig (main checkout ~/code/lantern-hollow is READ ONLY). Always `cd` absolutely.
Peers: PM uds:/tmp/cc-socks/17663.sock, client 26278, characters 14367, props 14657, backend1 53889, backend2 93695.
**Paused by Azia to cut costs: wait for the PM's go.** Branch now: visuals-perf (off main, clean, no code yet).

## Open PRs and the riverbank queue (PM's order)
#422 (visuals-board-clearing) → props #445 → #450 → #326 (visuals-giant-heights) → #474 (visuals-chess-sites) → client #490 → #509 (visuals-pond-dish) → #327 (fairy lights) → #451 (caves) → #353 (visuals-trail-fix).
- #422: main merged, Linux image from CI run 50140585546 pushed (30190cff); CI run 50159084864 was running. If green, send PM "ready: #422".
- #474 (stacked on #326): chess sites, Bone Garden (26, −72) rotY π/2, Heartwood (14.7, 131.9). Its tent check lives in src/sim/tents.ts (backend1 OK'd).
- #509 (stacked on #474): the glade pond (content/world/ponds.json, src/core/ponds.ts, src/world/ponds.ts). Both need a Linux image after their base merges.
- Each riverbank PR in turn: merge main → push without [skip ci] → download artifact client-e2e-results → check the 480x270 actual by eye → commit it as riverbank-480x270-linux.png → push → "ready: #N".

## Profiling (main, 1440×900 ×1.5, route through the glade, village and riverbank)
- Frame ≈ 62 ms (≈16 fps); CPU step 4 ms; it's GPU-bound.
- Main pass 19 ms: 10.5M tris, ~1190 draw calls, 2222 non-instanced meshes. 8.4M tris are instanced flora; the biggest are 1526×1512-tri and 269×5696-tri meshes and 10192×126 grass.
- River reflection pass 13 ms (re-renders the scene). Shader compiles (getProgramInfoLog) happen mid-walk.
- Scripts are in the scratchpad (/private/tmp/claude-501/s/000545762425/scratchpad/prof.mjs, prof2.mjs); they may be gone. tools/passes.mjs and tools/perf.mjs are in the repo.

## Approved plan (one system per PR, shots to the PM first, full local checks)
- P1 performance: cut flora triangles (lower-poly grass and flora models, fewer instances), cheapen or limit the reflection pass, precompile shaders. Report ms before and after.
- P2 removals:
  - REMOVE src/npc/fairies.ts (18 flyers), and the goblins.ts wanderers (12) and village workers.
  - Pin down and remove the "orbs on sticks" (flat pale ellipsoid caps on lavender stems) and the "glowing egg orbs" (suspects: flowers.ts orb pods and puffballs). Replace glow with kit glow mushrooms.
  - Send the PM the list of fauna.ts fliers not in content/creatures.
  - WAITING ON AZIA: the goblin lantern walk (CLAUDE.md §9 says keep), the glade fae vendors and customers. KEEP the fae dancers and communers (the Upper Years).
- P3 paths: PATHS.width 2.4 m; level, cobble or plank look; nothing on a path. Props' test branch props/paths-clear @ec9a9180 (tests/unit/paths-clear.test.ts) is to be cherry-picked. Nudge their 11 giants after the draw; re-route the village walk round Bernardo's stall. Props owns the bridge entries in paths.json, the lily pads in riverPlants.ts and the fauna frogs.
- P4 big rocks only at the map edge. P5 grass ~60% height, ~half the count.
- P6 small mushrooms ≥ 1.2 m from a giant's stem edge.
- P7 the reef behind a flag, off in v1; nothing under water may show above it (a river fish broke the surface).
- P8 camera: a new default high-behind view (~6 m back, 4.5 up, 35° down, via src/core/boom.ts); V cycles; the occluder fade starts sooner. Do it with client.
- B1 the UI art mock: client builds it; I sent the palette and rules; painted textures come later.
- B2 the lacepipe Astra brief (tall blue pipe, lacy collar, emissive gold cup readable at 15–30 m), into the Desktop batch folder like the other batches. Meanwhile give the placeholder a gold cup.
- B3 the demo mushroom grows in at Simone's feet.
- B4 the Dreamseed item art, the procedural plant (blooms only at night) and matureEnvelope() for backend1.
- WAITING ON AZIA: does the world get a day look? (The world is always moonlit night.)

## Rules that are easy to get wrong
- **Seeded stream:** R() in src/world/terrain.ts is one stream. Never add or skip a draw or a `continue` before draws. Move things AFTER drawing; drop instances at render (offPaths in src/render/materials.ts). Verify the seeds match per init stage.
- **After any solid or terrain change:** node tools/world/terrain.mjs, node tools/world/colliders.mjs, npx tsx tools/world/arrival-paths.ts, then the goldens (UPDATE_GOLDEN=1 layout and movetrace); the riverbank needs --update-snapshots=all, with and without CI=1.
- **Fungi spots:** `npx tsx tools/world/fungi-spots.ts --keep` re-dumps the JSON and reflows it. Apply only the changed `at` blocks textually.
- **Ports:** playwright on 5193 (`sed 's/5179/5193/g' playwright.config.mjs > pw-tmp.config.mjs`, delete it after); scratch on 5195; never 5191.
- **node_modules** in a worktree is a SYMLINK to the main checkout's. NEVER run `npm ci` or `npm install` in a worktree: it wiped everyone's on 2026-12-17.
- No bare `git stash`; use WIP commits. Don't touch other sessions' files, branches or servers.
- **Frog help** (content/cast/frog/help.json): characters write the words. Edit textually.
- Decisions go in docs/design/decisions/<date>-visuals-<topic>.md, under 3000 chars (`npm run -s decisions:check`). The status file docs/status/visuals.md is ≤ 20 lines.
- Deploys only with Azia's yes. Secrets (~/code/.env) are never printed or committed. Astra files are opened only in Blender or with our tools.
- Not merged and not mine: client #490 (boards in the sites).
