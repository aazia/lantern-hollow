# Visuals status (branch `visuals-biped`, pushed; `visuals` merged as PR #5)

**Done:** main merged (incl. #60; decisions now in `docs/design/decisions/` files). local checks green (295 unit tests; GitHub CI blocked by billing), the 12 creatures match. Faces round 3 after Azia's feedback: painted mouths swapped per expression (`src/assembly/mouths.js`), eyes set deep in the head and following the face through morphs, arched lids with lash lines, big lid and brow motion, 10 expressions (surprised, angry added), hair back to painted strands. Sheet "People of the hollow" round 3 published.

**Performance (MacBook Air M2, quiet machine, round 1):** 28 people take 4.8 ms on High (3.4 ms with LOD1), 3.2 ms on Low. Round 2 A/B on a busy machine: no change within noise; re-time when quiet. LOD1–3 still to build; Intel Low needs LOD2, impostors and a cap.

**Creature DNA data:** PR #55 (genes.json, buildMorph per plan, expressGenes, tests, §16.4, decision file); first in PM's merge queue.

**DNA rendering:** built on `visuals-dna-render` (stacked on #55; carries the creature-eye UV fix, since odd eyes need it). `buildCreature(g, loader, { dna })`: missing part left off (−1 call), nick shader, odd iris; individuals cost the same draw calls as copies. Contact sheet "Creatures as individuals" published for Azia (4 questions). PR after #55 merges and Azia OKs.

**Cursors (P4):** branch `visuals-cursors` (pushed). `tools/paint/cursors.py` (asset `ui-cursors`) paints default/hover/talk/grab/busy at 32/64/96/128 px into `assets/src/ui/cursors/` + `cursors.json` (hotspots, fallbacks). Sheet "The cursor set" published for Azia.

**Next:** Bagel, Simone, then colour forms (#68), look.png gaps.

**Requests to other areas:**
- backend: `package.json` scripts `assets` / `assets:check`.
- backend: `server-e2e` failed once on PR #5, passed on rerun (flaky?).
- backend2: after #55 merges, `tests/unit/dna.test.ts` can read `content/rules/genes.json` instead of the fixture.
- characters: biped socket names: `ear` (earL/R), `jaw`, `eye`, `brow`, `head_top`, `scalp`, `neck`, `back`, `wing`, `hand`, `hip`, `pocket`, `arm_tuck`, `ground`; keepsakes on `lapel`, `belt`, `neck_pin`, `keepsake_wrist`. The sheets' `ear_l` becomes `earL`.

**Needs from Azia ([Azia] items, not decided):** OK on the creature-eye fix (now also on `visuals-dna-render`) and the DNA sheet's 4 questions; variant tier thresholds and rates; GitHub billing (Actions jobs not starting).
