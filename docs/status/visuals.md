# Visuals status (branch `visuals`)

**Done:** one asset framework (assets §18.5): `tools/blender/lh` library + `lh.plan` builder (6 plans converted, renders pixel-identical); kits describe themselves → `src/creatures/plans.gen.js` (found 4 plans missing shared parts in the old hand list); `src/assembly/` core; `assets/manifest.json` + `tools/assets/build.mjs`; visual regression `tools/sheet/regress.mjs`; variant tiers by town awakening + age (`content/rules/ecosystem.json`, `src/creatures/ecosystem.js`); old pilots retired; 23 unit tests pass.

**Next:** Part C visuals (2a perf/cameras/day-night → 2h gate); biped plan for goblins and warden fairies on the same framework.

**Requests to backend:**
- `package.json` scripts: `"assets": "node tools/assets/build.mjs"`, `"assets:check": "node tools/assets/build.mjs --check"` (CI).
- `src/sim/population.ts`: take `RULES` and the variant caps from `content/rules/ecosystem.json` (`variantTiers.tiers[n].perWeek / chancePerDay / hybrid`); `proposeVariant(state, rng, now, { tier })` returning `{ parent, seed, tier, mate? }` and `addVariant(..., { tier })` logging the tier; the director computes the tier with `tierFor(townAwakening(npcAwareness, playerAwareness), townDays)` from `src/creatures/ecosystem.js` (or a shared copy you own). Tier 0 must keep today's draws.
- Variant genomes now carry `tier` (and `mate` for hybrids): store with the `{ parent, seed }`.

**Needs PM ruling:** I edited docs outside a named area: assets.md §18.5 (new), engineering.md §19.11, survival.md §16.4 (variant tiers), and added content/plans, content/rules, tests/unit/{kits,ecosystem}.test.ts.

**Needs from Azia ([Azia] items, not decided):** variant tier thresholds, sizes and rates; awakening weights (players count 0.35 of NPCs).
