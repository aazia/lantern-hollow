# Visuals status (branch `visuals`, pushed to origin)

**Done:** one asset framework (assets §18.5: lh library, lh.plan, kits → plans.gen.js, src/assembly, assets/manifest.json + build.mjs, visual regression); ecosystem variant tiers, now opening on town awakening alone (Azia: no time gate; weights confirmed).

**Next:** biped body plan (goblins, warden fairies, then the cast) in plan mode, waiting for Azia's approval; then the P4 cursor set (contact sheet first).

**On hold:** client rendering (Part C: perf, cameras, day/night) until Azia says P2 has merged. Not touching index.html or client code outside src/creatures/ and src/assembly/.

**Requests to backend:**
- `package.json` scripts: `"assets": "node tools/assets/build.mjs"`, `"assets:check": "node tools/assets/build.mjs --check"` (CI).
- `src/sim/population.ts`: read the variant caps from `content/rules/ecosystem.json` (`variantTiers.tiers[n].perWeek / chancePerDay / hybrid`); `proposeVariant(state, rng, now, { tier })` → `{ parent, seed, tier, mate? }`; `addVariant(..., { tier })` logs the tier. The director picks the tier with `tierFor(townAwakening(npcAwareness, playerAwareness))` from `src/creatures/ecosystem.js` (no days). Tier 0 must keep today's random draws.
- Store each variant's `tier` (and `mate` for hybrids) with its `{ parent, seed }`.

**Merge plan:** I merge last: after Azia says PR #1 merged, `git merge origin/main`, fix my tests for strict TS + ESLint, keep decisions.md both sides, then mark "ready to merge" here.

**Needs from Azia ([Azia] items, not decided):** variant tier awakening thresholds (20/40/60/80/95, tunable), sizes and weekly rates.
