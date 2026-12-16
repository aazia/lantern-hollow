# Visuals status (2026-12-16)

**Merged:** #55 creature DNA data, #71 cursors, #90 people (biped kit, faces, presets), #115 Bagel (approved as is).

**DNA rendering:** PR #119 (`visuals-dna-render`). Round 2 from Azia's answers: genes widened, size ±15% now that #105 spreads founders, V tear, stub for a lost part, odd iris. Sheet "Creatures as individuals" re-published with the new founders.

**Tents:** PR (`visuals-tent`), approved by Azia ("all perfect", defaults kept). Ridge/dome/lean-to from the settler record, 2 draw calls each + LOD1, lit at night, claim preview and marker, dawn clearing of instanced plants (`inst()` land plants are clearable). Data in `content/rules/tents.json`. Sheet "Tents" published.

**Next:** colour forms data (#102 §2) → Simone → hall exterior + Palm Court (plan mode). Also promised: `modeClips` per plan, `content/world/spawns.json` (`{species: [{x, z, r, time?, alt?}]}`), `G.serverCreatures` skip in fauna spawners, scene budget help for client. People LOD1–3; crowd re-timing.

**Requests to other areas:**
- client: tents API in `src/world/tents.ts` (`loadTents`, `buildTent`, `setTentLit`, `claimPreview`, `claimMarker`, `clearClaims`); Bagel's tent `scale: 1.7`. `buildCreature` returns `showPart(type, on)` for Bagel's prop clips.
- backend: should the server's claim radius read `claimRadius` from `content/rules/tents.json` (one number)?
- characters: biped socket names as in `content/plans/biped.json`.

**Needs from Azia:** DNA sheet round 2 (3 questions).
