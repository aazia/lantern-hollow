The hollow's plants are data: `content/rules/plants.json` gives each plant type named in a creature diet a biomass cap, a regrowth rate and a biome, and `src/sim/plants.ts` validates it into the state `createState` takes. Each cap is about 15 times its eaters' daily need, so the best regrowth feeds them 1.5 times over [DEFAULT]. `night_bloom`, Simone's moonflowers, feeds the luna moth's caterpillars. Plant DNA and seasons wait until after launch. The food web was retuned so no species crashes when all twelve live together:
- a predator now has one belly, its catch shared across all its prey (multi-prey Holling type II, about 0.4 prey a day when full), instead of a full meal from each prey species;
- prey below their `minViable` hide and can't be caught;
- hunger alone stops at `minViable`;
- an empty diet counts as a steady food supply.

`tests/unit/hollow-ecology.test.ts` runs all twelve presets on the real plants with DNA for 8 weeks and 6 seeds. Every species stays at or above `minViable` and none sits at its cap. Five settlers each hunting a meal a day from any single hunted species never take anything below `minViable` either.
