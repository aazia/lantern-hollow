# Status: characters (2026-12-15)
**Done:** Messenger found lines approved by Azia and in PRs: Lune #59 (47), Simone #61 (41), Bernardo #62 (43), Augie #63 (33), Hank #64 (16, plus his belonging arc); recognition friendship #53 green; frog controls #45 green. Earlier: cast profiles, sheets, quote banks, frog, voice-attribution set.
**Next:** after #60, move each PR's decisions lines into docs/design/decisions/ files; then hank.json + hank.voice.json against shared/cast.ts (after #54).
**Blocked:** nothing.
**Requests to other areas:**
- Backend: Hank's spiral after the town learns his past (cast-profiles.md): a new goal, a few days of inward evening reflections, a morning visit to Simone; then his 60/100 thresholds drop by 10 and Hank–Simone, Hank–Bagel affinity rise. Load content/cast/goblins/pip.json (scripted, no AI). Then the belonging arc: a goal `stay`; `belongs` once affinity ≥ 60 with 3 NPCs or one settler at friendship 90; then he joins gatherings and visits friends (cast-profiles.md, Hank, Belonging).
- Backend: when Hank first tells any player his past (his 80 secret moment), seed one shared gossip-log entry: tone `tender`, carrier Simone, flag `away_from: hank` (NPCs never say it to him or within his earshot); a gossip-log `tone` and `away_from` field may be needed generally (cast-profiles.md, Hank).
- Visuals: goblin-b's tusks at scale 0.8 or below of Bagel's (goblins.md §7, Azia); settler tent at creation is shape + canvas colour only (settler-creation.md §10).
- Backend: wire content/cast/eval/voice-attribution.jsonl (+ .key.json, never shown to the judge) into `npm run test:voice` as the baseline blind test (≥ 85% per NPC); load the frog from content/cast/frog/*.json (npcs.md §5.9) and add zod schemas for both.
- Backend: a zod schema for content/cast/quotes/*.jsonl (fields in its README and hank.jsonl).
- Visuals: recolour warden-b (sea-green hair `#b8e0d0`, moss dress `#3a6a4a`; Azia decided, warden-fairies.md §7); recolour Moss orange (moss.md §2); new kin parts `ear.bat.small`, smaller ogre tusks (settler-creation.md §3); new parts and clips listed in §7 of each sheet; genome specs moss.md, tent-frog.md, hanks-rabbit.md (need a `companion` flag and sizes below the plan ranges); exclude the tent frog from glitch effects.
- Backend: add judge fields `warmth`, `practice`, `clarity`, `vision` (npcs.md §5.3, adopted).
- Backend: living-npcs.md §14.8a line 377 says `src/content/cast/`; the path is `content/cast/`.
- Backend (survival.md §16.11): NPC homes come back after launch (cast-profiles.md, Homes over time); players' houses stay on hold.
- Visuals: Simone needs new parts `wings.dragonfly`, `flowers.scatter`, `gloves.garden`, `patches.leaf`, `trowel`, `can.water`, `seedling`; clips `wings_buzz`, `wings_still`, `write` and others (simone.md §7); Bagel: `snuffbox`, `pencil`, `stick` (bagel.md §7).
- Visuals + backend: Hank's broken-down motorhome, an overgrown fixed landmark at the forest edge (character-sheets/hanks-motorhome.md §7).
**Needs from Azia:**
- Approve Hank's belonging line "I think I found my people. ... Took me long enough." and the arc details (cast-profiles.md, Hank); the motorhome's place, size and two lines (hanks-motorhome.md).
