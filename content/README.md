# content: the game's data (engineering §19.2 rule 6)

Content is data, not code, validated by tests. Edit these files, not the code that reads them.

- `creatures/<id>.json`: creature presets (genomes). Schema and clamps:
  `src/creatures/schema.js`. View one: `tools/sheet/creatures.html?species=<id>` on the dev
  server (`npm run dev`).
- `plans/index.json`: the body plans, in the order random species pick from (append only).
- `plans/<plan>.json`: hand-written data per body plan: random-species part and layer
  recipes, size range, starting clips, coat chance. What a plan *offers* (parts, sockets,
  morphs, clips) comes from the built kit, never from here.
- `rules/ecosystem.json`: town awakening weights and ecosystem variant tiers (survival.md §16.4). Validated by `src/creatures/ecosystem.js`.

## Add a creature (no new code or art)
1. Copy the closest preset in `creatures/`, change id, name, morphs, palette, pattern,
   parts (types and sockets from `src/creatures/plans.gen.js` for its plan), ecology.
2. View it: `tools/sheet/creatures.html?species=<id>`; variants: `?variant=<id>:<seed>:<tier>`.
3. `npm run test:unit` (checks it uses only what its kit offers); a contact sheet for Azia.
4. Add it to the visual baseline: `node tools/sheet/regress.mjs --update`.

Characters (goblins, warden fairies, settlers) will get `characters/` on the same kit system.
