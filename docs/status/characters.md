# Status: characters (branch characters-design, pushed) — ready to merge
**Done:** Azia's answers on all cast-profiles [Azia] items, tent options, age, goblin tusks and named goblin; Lune's found lines approved; character sheets, genome specs, settler-creation.md; quote banks for Hank, Augie, Lune, Bernardo, Simone (all verified); tent frog content in content/cast/frog/ (28 help entries tagged by feature, personality, awakening lines); blind voice-attribution set in content/cast/eval/ (60 lines + separate key).
**Next:** Azia merges characters-design into main (origin/main with PR #6 merged in, no conflicts).
**Blocked:** nothing.
**Requests to other areas:**
- Backend (Azia's decision, 2026-12-15): remove the player-wellbeing care path in survival.md §16.10 and the line "dark themes stay philosophical, never encouraging self-harm"; she wants the game allowed to be dark ("the theme is life itself"). Characters flagged that the care path protects real players in crisis; Azia chose removal. Hank's voice bible still has his "when someone is truly struggling" behaviour, which is character, not a rule.
- Visuals: goblin-b's tusks at scale 0.8 or below of Bagel's (goblins.md §7, Azia); settler tent at creation is shape + canvas colour only (settler-creation.md §10).
- Backend: wire content/cast/eval/voice-attribution.jsonl (+ .key.json, never shown to the judge) into `npm run test:voice` as the baseline blind test (≥ 85% per NPC); load the frog from content/cast/frog/*.json (npcs.md §5.9) and add zod schemas for both.
- Backend: a zod schema for content/cast/quotes/*.jsonl (fields in its README and hank.jsonl).
- Visuals: recolour warden-b (sea-green hair `#b8e0d0`, moss dress `#3a6a4a`; Azia decided, warden-fairies.md §7); recolour Moss orange (moss.md §2); new kin parts `ear.bat.small`, smaller ogre tusks (settler-creation.md §3); new parts and clips listed in §7 of each sheet; genome specs moss.md, tent-frog.md, hanks-rabbit.md (need a `companion` flag and sizes below the plan ranges); exclude the tent frog from glitch effects.
- Backend: add judge fields `warmth`, `practice`, `clarity`, `vision` (npcs.md §5.3, adopted).
- Backend: living-npcs.md §14.8a line 377 says `src/content/cast/`; the path is `content/cast/`.
- Backend (survival.md §16.11): NPC homes come back after launch (cast-profiles.md, Homes over time); players' houses stay on hold.
- Visuals: Simone needs new parts `wings.dragonfly`, `flowers.scatter`, `gloves.garden`, `patches.leaf`, `trowel`, `can.water`, `seedling`; clips `wings_buzz`, `wings_still`, `write` and others (simone.md §7); Bagel: `snuffbox`, `pencil`, `stick` (bagel.md §7).
**Needs from Azia:**
- Check two Claude drafts: Simone's new 100 secret (cast-profiles.md) and the market trader Pip Wickfern's name and lines (goblins.md §11).
