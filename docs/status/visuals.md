# Visuals status (branch `visuals-biped`, pushed; `visuals` merged as PR #5)

**Done:** main merged into visuals-biped. CI is green (typecheck, lint, format, 138 unit tests) and the 12 creatures match. The biped kit is built: 25.6k tris, face bones, 8 expressions, clothes, hair and keepsake sockets. People merge into 6–12 draw calls each. The settler and 3 goblin + 3 warden presets are on the contact sheet "People of the hollow" (`docs/contact-sheets/biped/`, published).

**Azia's answers (sheet):** biped approved with changes: wardens more elegant; wings idle flutter + night glow; better hair; much stronger expressions (eyes, lids, animated brows); creature-eye fix with before/after for her OK; budget 4 ms / 28 people confirmed. Next: these changes, then Bagel and Simone, then cursors.

**Performance (measured, MacBook Air M2):** 28 people take about 4.8 ms on High (3.4 ms with LOD1), 3.2 ms at Low settings. On Intel Low the estimate is 10–16 ms, so LOD2, impostors and a cap are needed. LOD1–3 are not built yet.

**P2 merged** (#33) into visuals-biped: typecheck, lint, format, assets and the 12 creature baselines pass. One unit test fails: the docs-bundle cap. It fails on main itself (80,258 tokens), flagged to PM. After the biped sheet: look.png gaps (scene too bright and flat, cap tops salmon instead of lavender, no mossy banks or amber light pools). I now also own src/world/, src/render/, src/art/.

**Requests to other areas:**
- backend: `package.json` scripts `assets` / `assets:check`; tier wiring in `src/sim/population.ts` with `tierFor(townAwakening(...))`, and store `tier` / `mate` with each variant.
- backend: `server-e2e` (multiplayer talk test) failed once on PR #5 and passed on rerun, so it looks flaky.
- characters: biped socket names: `ear` (earL/R), `jaw`, `eye`, `brow`, `head_top`, `scalp`, `neck`, `back`, `wing`, `hand`, `hip`, `pocket`, `arm_tuck`, `ground`. Keepsakes go on `lapel`, `belt`, `neck_pin`, `keepsake_wrist`. The sheets' `ear_l` becomes `earL`.

**Needs from Azia ([Azia] items, not decided):** OK on the creature-eye before/after (coming); variant tier thresholds and rates.
