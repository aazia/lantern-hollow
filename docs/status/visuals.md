# Visuals status (branch `visuals-biped`, pushed; `visuals` merged as PR #5)

**Done:** main merged (incl. P2 #33 and #42); CI green (typecheck, lint, format, 221 unit tests, assets); the 12 creatures match. Azia's people-sheet changes are built: animated expression loops (upper and lower lids, brow lift and tilt, mouth, a blink; 4 s a loop), elegant wardens (neck_length morph), wing flutter and night-glow eyespots, sculpted hair locks. Sheet "People of the hollow" round 2 published (`docs/contact-sheets/biped/`), with the creature-eye before/after.

**Creature-eye fix:** on branch `visuals-creature-eyes` (pushed, no PR). It rebuilds 6 creature kits; baselines get updated only after Azia's OK.

**Performance (MacBook Air M2, quiet machine, round 1):** 28 people take 4.8 ms on High (3.4 ms with LOD1), 3.2 ms on Low. Round 2 A/B on a busy machine: no change within noise; re-time when quiet. LOD1–3 still to build; Intel Low needs LOD2, impostors and a cap.

**Creature DNA data:** PR #55 (genes.json, buildMorph per plan, expressGenes, tests, §16.4 + decisions), CI green, for Azia to merge.

**Next:** the DNA rendering plan (plan mode, Azia: per-instance colour, size and part masks; gillfinch and luna-moth sheet), then Bagel, Simone, cursors, then look.png gaps (scene too bright and flat, cap tops salmon not lavender, no mossy banks or amber pools).

**Requests to other areas:**
- backend: `package.json` scripts `assets` / `assets:check`.
- backend: `server-e2e` failed once on PR #5, passed on rerun (flaky?).
- backend2: after #55 merges, `tests/unit/dna.test.ts` can read `content/rules/genes.json` instead of the fixture.
- characters: biped socket names: `ear` (earL/R), `jaw`, `eye`, `brow`, `head_top`, `scalp`, `neck`, `back`, `wing`, `hand`, `hip`, `pocket`, `arm_tuck`, `ground`; keepsakes on `lapel`, `belt`, `neck_pin`, `keepsake_wrist`. The sheets' `ear_l` becomes `earL`.

**Needs from Azia ([Azia] items, not decided):** OK on the creature-eye fix (sheet round 2); variant tier thresholds and rates; the CLAUDE.md §0 creature-DNA line (PM asking her).
