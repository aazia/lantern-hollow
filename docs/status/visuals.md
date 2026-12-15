# Visuals status (branch `visuals`, pushed to origin)

**READY TO MERGE.** origin/main (PR #1) is merged in. decisions.md kept both sides, with visuals appended at the end. typecheck, lint, format:check and test:unit (134) pass. `assets --check` is ok. Visual regression: all 12 presets match.

**Done:** one asset framework (assets §18.5); ecosystem variant tiers that open on town awakening alone; tests typed for the new CI. `tests/unit/creatures-js.d.ts` is kept until P2, and now declares the real variant/ecosystem API.

**Parked, not in this merge:** the biped body plan (approved plan), on branch `visuals-biped` (7e0e99c, pushed). It has the kit (37.7k tris), people fields, the settler, and 3 goblin and 3 warden presets. Next: the contact sheet for Azia, then rebase onto main. The P4 cursor set comes after that.

**On hold:** client rendering (Part C) until Azia says P2 has merged.

**Requests to backend:**
- `package.json` scripts: `"assets": "node tools/assets/build.mjs"`, `"assets:check": "node tools/assets/build.mjs --check"` (CI).
- `src/sim/population.ts`:
  - read the variant caps from `content/rules/ecosystem.json` (`variantTiers.tiers[n].perWeek / chancePerDay / hybrid`);
  - `proposeVariant(state, rng, now, { tier })` → `{ parent, seed, tier, mate? }`;
  - `addVariant(..., { tier })` logs the tier;
  - the tier comes from `tierFor(townAwakening(npcAwareness, playerAwareness))`, with no days;
  - tier 0 keeps today's draws;
  - store `tier` and `mate` with `{ parent, seed }`.

**Needs from Azia ([Azia] items, not decided):** variant tier awakening thresholds (20/40/60/80/95, tunable), sizes and weekly rates.
