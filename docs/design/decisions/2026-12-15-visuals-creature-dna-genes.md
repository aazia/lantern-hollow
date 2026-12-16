Creature DNA genes are data in `content/rules/genes.json` (visuals'), the single source for
`src/creatures/schema.js` and `src/sim/dna.ts`. Agreed with Backend-2 via the PM: the 7 genes as proposed;
`build` goes on each plan's `buildMorph`; quirks are an object `{ missing, damaged, oddEye }` (odd eye added
from Azia's list, ±60°); a species may forbid quirks. `expressGenes(genome, dna)` turns an individual into its
look (survival.md §16.4).
