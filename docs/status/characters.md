# Status: characters (branch characters-design, pushed) — frog content and voice test set done; waiting on PR #6
**Done:** character sheets, genome specs, settler-creation.md; quote banks for Hank, Augie, Lune, Bernardo, Simone (all verified); tent frog content in content/cast/frog/ (28 help entries tagged by feature, personality, awakening lines); blind voice-attribution set in content/cast/eval/ (60 lines + separate key).
**Next:** when Azia says PR #6 (backend's docs exclusion) has merged: merge origin/main, push, set this to "ready to merge".
**Blocked:** nothing.
**Requests to other areas:**
- Backend: wire content/cast/eval/voice-attribution.jsonl (+ .key.json, never shown to the judge) into `npm run test:voice` as the baseline blind test (≥ 85% per NPC); load the frog from content/cast/frog/*.json (npcs.md §5.9) and add zod schemas for both.
- Backend: a zod schema for content/cast/quotes/*.jsonl (fields in its README and hank.jsonl).
- Visuals: recolour warden-b (sea-green hair `#b8e0d0`, moss dress `#3a6a4a`; Azia decided, warden-fairies.md §7); recolour Moss orange (moss.md §2); new kin parts `ear.bat.small`, smaller ogre tusks (settler-creation.md §3); new parts and clips listed in §7 of each sheet; genome specs moss.md, tent-frog.md, hanks-rabbit.md (need a `companion` flag and sizes below the plan ranges); exclude the tent frog from glitch effects.
- Backend: add judge fields `warmth`, `practice`, `clarity`, `vision` (npcs.md §5.3, adopted).
- Backend: living-npcs.md §14.8a line 377 says `src/content/cast/`; the path is `content/cast/`.
- Backend (survival.md §16.11): NPC homes come back after launch (cast-profiles.md, Homes over time); players' houses stay on hold.
- Visuals: Simone needs new parts `wings.dragonfly`, `flowers.scatter`, `gloves.garden`, `patches.leaf`, `trowel`, `can.water`, `seedling`; clips `wings_buzz`, `wings_still`, `write` and others (simone.md §7); Bagel: `snuffbox`, `pencil`, `stick` (bagel.md §7).
**Needs from Azia:**
- Lune's and Hank's found lines to tick (ticked Hank lines are also what his rabbit says); the [Azia] items in cast-profiles.md; settler tent options and fixed age; goblin-b's tusks and a named goblin.
