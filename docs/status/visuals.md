# Visuals status (2026-12-16)

**Merged:** #55 creature DNA data, #71 cursors, #90 people (biped kit, faces round 3, settler/goblin/Upper Years presets).

**DNA rendering:** `visuals-dna-render` (pushed, main merged, checks green). Round 2 from Azia's answers: genes widened (hue ±25°, light ±0.2, contrast ±0.4…; decision file), V tear in the silhouette, stub for a lost part, obvious odd iris (ice blue / amber / leaf green). Sheet "Creatures as individuals" re-published. PR after Azia's OK.

**Bagel:** `visuals-bagel` (pushed, checks green). Preset at 1.7× a settler; clothes and surface sockets follow the morphed skin; tusks now show on every person who has them; hidden props + `showPart` (lantern at night, snuff box, pencil, cards); his clips and 3 signature poses. Sheet "Bagel, the Hegel ogre" published for Azia (4 questions). PR after her OK.

**Next:** tent prop (plan mode first) (Hank slice) → colour forms data (#102 forms on main) → Simone → hall exterior + Palm Court. Also promised: `modeClips` per plan and `content/world/spawns.json` (`{species: [{x, z, r, time?, alt?}]}`), `G.serverCreatures` skip in fauna spawners, scene budget help for client. People LOD1–3; re-time crowd perf.

**Requests to other areas:**
- backend2: founders' spread (`DNA.foundSpread` about 100; size range up to 0.15 with its test). Relayed by the PM.
- characters: biped socket names as in `content/plans/biped.json`; Bagel's sheet: lantern is a hidden prop shown at night (`showPart('lantern.candle')`), props snuffbox/pencil/cards hidden until their clip.
- client: `buildCreature` returns `showPart(type, on)`; play Bagel's prop clips with it.

**Needs from Azia:** DNA sheet round 2 (3 questions); Bagel sheet (4 questions).
