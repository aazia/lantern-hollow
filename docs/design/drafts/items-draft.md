# Items for v1: draft (characters, for backend2's #91)
Names and hover text for the v1 items (survival.md §16.3–16.5, the creature presets in
`content/creatures/`). Backend2 copies the JSON at the end into `content/items.json`. It already
passes `checkItems` from #91's `shared/items.ts` (66 items, no errors). The numbers (hunger, risk,
spoilage, stack, rarity) are suggestions for backend2 to tune; the names and hover text are the
characters' part.

**Rules followed:**
- Every name is alien, original and plain.
- Nothing is copied from *Scavengers Reign* or any other work.
- Earth names are avoided where they'd jar ("starfruit" shows as *Starpod*, "amber bead" as *Sap bead*).
- Hover text is one or two short lines, sometimes with a nod to the NPC who cares about the item.

**Ids kept from #91's test fixture**, so nothing breaks:
knife, puffhopper-meat, stew, dried-berries, glowcap, bittercap, moonbloom, moon-seed, star-seed,
starfruit, twig, shell, amber-bead, lost-locket.

**For backend2:**
- `puffhopper-hide` is gone: the puffhopper preset drops fluff and meat, not hide.
  `thistlehound-hide` is the hide.
- New tool actions: `cut` (knife), `pitch` (tent kit), `scoop` (the capcrab's outgrown cap,
  a bowl). Drop any the A menu doesn't have yet.
- The knife and the tent kit are not tradable.
- Simone's blue flower is not here on purpose: it's never an item (cast-profiles.md).
- The luna wing scale comes only from a moth that lived its week out. Never hunted: Hank.
- Seasonal and capped creatures (veilwing, whistlewhorl) say so in their hover text.
- Gillfinch eggs say "take some, leave some".

## Foraged mushrooms and berries
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `glowcap` | Glowcap | food | common | 20 | 10, 48/120 h | A thumb-sized mushroom that glows faintly blue. Safe, a little sweet. Goes dark as it goes off. |
| `lanterngill` | Lanterngill | food | common | 20 | 18, 36/96 h | Salmon-orange gills that light up when you squeeze them. Safe and filling; tastes faintly of smoke. |
| `pillowcap` | Pillowcap | food | common | 20 | 14, 48/120 h | Soft, round and pale lavender, like a cushion for a beetle. Safe. Better cooked. |
| `bittercap` | Bittercap | food | common | 20 | 30, risk 0.3, keeps | Grey and bitter. Fills you right up, and sometimes turns your stomach over. Bernardo can tell the bad ones. |
| `freckled-shelf` | Freckled shelf | food | uncommon | 20 | 25, risk 0.2, 72/168 h | A bracket that grows on old stems, spotted like a fawn. Usually fine. Usually. |
| `hushcap` | Hushcap | food | uncommon | 20 | 12, risk 0.5, 24/72 h | Deep violet, with no smell at all. Eat one and the hollow goes very quiet for a while. Not always kind. |
| `duskberry` | Duskberries | food | common | 20 | 8, 24/72 h | Tiny dark berries that grow on the moss under the caps. A handful takes the edge off. |

## Seeds
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `moon-seed` | Moon seed | seed | common | 20 |  | A flat, pale seed. Plant it and water it, and a moonbloom comes up in a few days. |
| `ember-bean-seed` | Ember bean | seed | common | 20 |  | A speckled red bean, warm in the hand. Grows a vine of ember beans. |
| `reedroot-seed` | Reedroot seed | seed | common | 20 |  | A seed in a papery husk. Likes wet ground near the river. |
| `coil-squash-seed` | Coil squash seed | seed | uncommon | 20 |  | A curled seed that looks like it's trying to escape. Slow to grow, generous when it does. |
| `star-seed` | Star seed | seed | rare | 20 |  | Five-pointed and faintly warm. Rare and fussy: it wants shade, water and patience. |
| `spore-pinch` | Pinch of spores | seed | uncommon | 20 |  | A twist of leaf holding cap spores. Plant it in the dark and a little mushroom bed may come up. |

## Crops
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `moonbloom` | Moonbloom | food | common | 20 | 25, 72/168 h | A pale fruit that opens at night. Cool, watery, faintly sweet. |
| `ember-bean` | Ember beans | food | common | 20 | 10, 120/336 h | A pod of red beans. Hard raw; soft and warming cooked. |
| `reedroot` | Reedroot | food | common | 20 | 18, 96/240 h | A crisp white root from the riverbank garden. Crunchy, a bit peppery. |
| `coil-squash` | Coil squash | food | uncommon | 10 | 35, 240/600 h | A green squash grown in a spiral. Keeps a long time; feeds two. |
| `starfruit` | Starpod | food | rare | 10 | 40, 72/168 h | A bright five-sided pod from a star seed. Tastes like the first warm day. |

## Flowers
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `coral-lily` | Coral lily | gift | common | 20 |  | A coral-pink flower with a dark heart. Lovely in a tent; wilts in a few days. |
| `violet-bell` | Violet bell | gift | common | 20 |  | A nodding violet flower that rings very quietly if you shake it. |
| `gloam-petal` | Gloam petal | gift | uncommon | 20 |  | A single petal that glows at dusk. Pressed, it keeps the glow. |

## Twigs, shells and other materials
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `twig` | Twig | material | common | 50 |  | A dry twig. Kindling, a tent peg, a pointer for arguments. |
| `cap-shard` | Cap shard | material | common | 30 |  | A broken piece of giant-mushroom cap, light and tough. Builds and burns. |
| `reed-fibre` | Reed fibre | material | common | 30 |  | Stripped river reed, good for cord and weaving. |
| `resin` | Stem resin | material | uncommon | 20 |  | Sticky amber resin from a giant stem. Glues, seals and burns slowly. |
| `shell` | River shell | material | uncommon | 20 |  | A curled shell from the river shallows, pearly inside. Simone collects them. |
| `glass-pebble` | Glass pebble | material | uncommon | 20 |  | A smooth, clear pebble from the riverbed. Augie wants every one. |
| `pink-stone` | Pink stone | material | rare | 10 |  | A soft pink stone that's warm on one side. Nobody knows why. |

## Lost trinkets
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `amber-bead` | Sap bead | gift | very rare | 5 |  | A bead of old resin with something tiny caught inside it. It looks back at you. |
| `odd-button` | Odd button | gift | uncommon | 10 |  | A button with four holes, made of nothing that grows here. |
| `tin-whistle` | Bent whistle | gift | rare | 1 |  | A small bent whistle. It still makes one note, a sad one. |
| `spinning-top` | Spinning top | gift | rare | 1 |  | A little wooden top, paint worn off. Spins longer than it should. |
| `lost-locket` | Lost locket | gift | legendary | 1 |  | A locket that won't open. Someone carried it a long way and then didn't. |

## Creature drops
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `puffhopper-meat` | Puffhopper meat | food | common | 10 | 15, risk 0.05, 12/36 h | Lean and pale. Edible raw if you must; much better on a fire. |
| `puffhopper-fluff` | Puffhopper fluff | material | common | 30 |  | A handful of soft, faintly glittering fluff. Stuffs a pillow, lines a nest. |
| `puff-spores` | Puff spores | material | uncommon | 20 |  | Spores a startled puffhopper shook loose. Scatter them on bare ground and see what comes up. |
| `capcrab-meat` | Capcrab meat | food | common | 10 | 18, risk 0.1, 12/36 h | Sweet white meat from the riverbank scavenger. Cook it well. |
| `capcrab-cap` | Outgrown cap | tool | common | 5 |  | A capcrab's old mushroom cap, shed when it moved up a size. A ready-made bowl. Actions: scoop. |
| `gillfinch-egg` | Gillfinch egg | food | uncommon | 12 | 12, risk 0.05, 48/120 h | A small speckled egg from a nest in the gills. Take some, leave some. |
| `gillfinch-feather` | Gillfinch feather | material | common | 30 |  | A soft grey feather with a glint of gill-orange. Good for fletching or a hat. |
| `gillfinch-meat` | Gillfinch meat | food | common | 10 | 8, risk 0.05, 12/36 h | Two bites of dark meat. Better in a stew. |
| `lamp-dust` | Lamp dust | material | uncommon | 20 |  | Glowing dust from a lampwing's wings, gathered without hurting it. Glows for days in a jar. |
| `wing-scale` | Luna wing scale | gift | rare | 5 |  | A pale green scale from a luna moth that lived its week out. Hank would want to know where. |
| `mossback-meat` | Mossback meat | food | common | 10 | 25, risk 0.1, 12/36 h | Dense, dark and filling. Needs a long time on the fire. |
| `mossback-plate` | Shell plate | material | common | 10 |  | A curved plate from a mossback's back. Hard as stone; makes a roof tile or a shield. |
| `back-moss` | Back moss | material | common | 20 |  | Moss harvested from a mossback's back garden while it grazes. It doesn't mind. |
| `petalfish-meat` | Petalfish | food | common | 10 | 12, risk 0.05, 8/24 h | A small fish, tinted like its school. Quick to cook, quick to go off. |
| `tallow` | Tallow | material | common | 20 |  | Pale fat from a tallowslug. Makes candles, waterproofs a tent. |
| `slug-slime` | Slug slime | material | uncommon | 10 |  | A jar of tallowslug slime. Smear it on food and it keeps much longer. |
| `thistlehound-meat` | Thistlehound meat | food | uncommon | 10 | 28, risk 0.15, 12/36 h | Tough, gamey meat from a predator. Worth the risk, mostly. |
| `thistlehound-hide` | Thistlehound hide | material | uncommon | 5 |  | A spiny hide; the spines comb out. Warm, tough, and proof that you got there first. |
| `thistle-spine` | Thistle spine | material | common | 30 |  | A long, sharp spine. A needle, an awl, a very small spear. |
| `veil-silk` | Veil silk | material | rare | 10 |  | A drifting thread from a veilwing's fins, fine as breath. Only in its season. |
| `veilwing-meat` | Veilwing meat | food | uncommon | 10 | 22, risk 0.05, 8/24 h | Soft, almost sweet meat from the reef glider. Only in its season. |
| `whistlewhorl-meat` | Whistlewhorl meat | food | uncommon | 10 | 30, risk 0.1, 12/36 h | Rich river meat. Only in its season; the town counts every one. |
| `whorl-oil` | Whorl oil | material | rare | 10 |  | Clear oil from a whistlewhorl's oil gland. Burns bright in a lamp. |

## Cooked and preserved food
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `roast-meat` | Fire-roast | food | common | 10 | 35, 24/72 h | Whatever you caught, cooked on a stick over the fire. Hot, smoky, honest. |
| `grilled-fish` | Grilled petalfish | food | common | 10 | 28, 12/36 h | Crisp skin, soft inside. Eat it while it's warm. |
| `stew` | Stew | food | common | 5 | 50, 24/48 h | Hot and thick. Bernardo says today's is terrible. It isn't. |
| `cap-broth` | Cap broth | food | common | 5 | 25, 24/72 h | Mushrooms simmered in river water. Thin but warming; good for the sick. |
| `stone-egg` | Stone-baked egg | food | common | 10 | 20, 24/72 h | An egg cooked on a hot flat stone by the fire. |
| `bean-bake` | Ember bean bake | food | common | 5 | 40, 48/120 h | Beans baked soft in the coals. They warm you from the inside for hours. |
| `dried-berries` | Dried duskberries | food | common | 20 | 20, keeps | Duskberries dried by the fire. Light to carry, and they keep for ever. |
| `smoked-strips` | Smoked strips | food | uncommon | 20 | 25, 336/720 h | Meat smoked over damp cap shards. Chewy; keeps for a long time on the road. |

## Tools
| id | name | kind | rarity | stack | food (hunger, risk, stale/rotten) | hover text |
|---|---|---|---|---|---|---|
| `knife` | Knife | tool | common | 1 |  | Your knife, bone-handled. It came with you. Butcher, harvest, cut cord. Actions: butcher, harvest, cut. |
| `tent-kit` | Tent kit | tool | common | 1 |  | A rolled tent, cord and pegs. Find a spot you like and pitch it: it's yours. Actions: pitch. |

## JSON for content/items.json
```json
[
 {
  "id": "glowcap",
  "name": "Glowcap",
  "description": "A thumb-sized mushroom that glows faintly blue. Safe, a little sweet. Goes dark as it goes off.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "mushroom",
   "raw",
   "forage"
  ],
  "tradable": true,
  "food": {
   "hunger": 10,
   "spoils": {
    "staleAfterH": 48,
    "rottenAfterH": 120
   }
  }
 },
 {
  "id": "lanterngill",
  "name": "Lanterngill",
  "description": "Salmon-orange gills that light up when you squeeze them. Safe and filling; tastes faintly of smoke.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "mushroom",
   "raw",
   "forage"
  ],
  "tradable": true,
  "food": {
   "hunger": 18,
   "spoils": {
    "staleAfterH": 36,
    "rottenAfterH": 96
   }
  }
 },
 {
  "id": "pillowcap",
  "name": "Pillowcap",
  "description": "Soft, round and pale lavender, like a cushion for a beetle. Safe. Better cooked.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "mushroom",
   "raw",
   "forage"
  ],
  "tradable": true,
  "food": {
   "hunger": 14,
   "spoils": {
    "staleAfterH": 48,
    "rottenAfterH": 120
   }
  }
 },
 {
  "id": "bittercap",
  "name": "Bittercap",
  "description": "Grey and bitter. Fills you right up, and sometimes turns your stomach over. Bernardo can tell the bad ones.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "mushroom",
   "raw",
   "forage",
   "risky"
  ],
  "tradable": true,
  "food": {
   "hunger": 30,
   "risk": 0.3
  }
 },
 {
  "id": "freckled-shelf",
  "name": "Freckled shelf",
  "description": "A bracket that grows on old stems, spotted like a fawn. Usually fine. Usually.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "mushroom",
   "raw",
   "forage",
   "risky"
  ],
  "tradable": true,
  "food": {
   "hunger": 25,
   "risk": 0.2,
   "spoils": {
    "staleAfterH": 72,
    "rottenAfterH": 168
   }
  }
 },
 {
  "id": "hushcap",
  "name": "Hushcap",
  "description": "Deep violet, with no smell at all. Eat one and the hollow goes very quiet for a while. Not always kind.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "mushroom",
   "raw",
   "forage",
   "risky"
  ],
  "tradable": true,
  "food": {
   "hunger": 12,
   "risk": 0.5,
   "spoils": {
    "staleAfterH": 24,
    "rottenAfterH": 72
   }
  }
 },
 {
  "id": "duskberry",
  "name": "Duskberries",
  "description": "Tiny dark berries that grow on the moss under the caps. A handful takes the edge off.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "forage",
   "raw",
   "fruit"
  ],
  "tradable": true,
  "food": {
   "hunger": 8,
   "spoils": {
    "staleAfterH": 24,
    "rottenAfterH": 72
   }
  }
 },
 {
  "id": "moon-seed",
  "name": "Moon seed",
  "description": "A flat, pale seed. Plant it and water it, and a moonbloom comes up in a few days.",
  "kind": "seed",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "seed"
  ],
  "tradable": true
 },
 {
  "id": "ember-bean-seed",
  "name": "Ember bean",
  "description": "A speckled red bean, warm in the hand. Grows a vine of ember beans.",
  "kind": "seed",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "seed"
  ],
  "tradable": true
 },
 {
  "id": "reedroot-seed",
  "name": "Reedroot seed",
  "description": "A seed in a papery husk. Likes wet ground near the river.",
  "kind": "seed",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "seed"
  ],
  "tradable": true
 },
 {
  "id": "coil-squash-seed",
  "name": "Coil squash seed",
  "description": "A curled seed that looks like it's trying to escape. Slow to grow, generous when it does.",
  "kind": "seed",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "seed"
  ],
  "tradable": true
 },
 {
  "id": "star-seed",
  "name": "Star seed",
  "description": "Five-pointed and faintly warm. Rare and fussy: it wants shade, water and patience.",
  "kind": "seed",
  "rarity": "rare",
  "stack": 20,
  "tags": [
   "seed"
  ],
  "tradable": true
 },
 {
  "id": "spore-pinch",
  "name": "Pinch of spores",
  "description": "A twist of leaf holding cap spores. Plant it in the dark and a little mushroom bed may come up.",
  "kind": "seed",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "seed",
   "mushroom"
  ],
  "tradable": true
 },
 {
  "id": "moonbloom",
  "name": "Moonbloom",
  "description": "A pale fruit that opens at night. Cool, watery, faintly sweet.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "crop",
   "raw",
   "fruit"
  ],
  "tradable": true,
  "food": {
   "hunger": 25,
   "spoils": {
    "staleAfterH": 72,
    "rottenAfterH": 168
   }
  }
 },
 {
  "id": "ember-bean",
  "name": "Ember beans",
  "description": "A pod of red beans. Hard raw; soft and warming cooked.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "crop",
   "raw"
  ],
  "tradable": true,
  "food": {
   "hunger": 10,
   "spoils": {
    "staleAfterH": 120,
    "rottenAfterH": 336
   }
  }
 },
 {
  "id": "reedroot",
  "name": "Reedroot",
  "description": "A crisp white root from the riverbank garden. Crunchy, a bit peppery.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "crop",
   "raw"
  ],
  "tradable": true,
  "food": {
   "hunger": 18,
   "spoils": {
    "staleAfterH": 96,
    "rottenAfterH": 240
   }
  }
 },
 {
  "id": "coil-squash",
  "name": "Coil squash",
  "description": "A green squash grown in a spiral. Keeps a long time; feeds two.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 10,
  "tags": [
   "crop",
   "raw"
  ],
  "tradable": true,
  "food": {
   "hunger": 35,
   "spoils": {
    "staleAfterH": 240,
    "rottenAfterH": 600
   }
  }
 },
 {
  "id": "starfruit",
  "name": "Starpod",
  "description": "A bright five-sided pod from a star seed. Tastes like the first warm day.",
  "kind": "food",
  "rarity": "rare",
  "stack": 10,
  "tags": [
   "crop",
   "raw",
   "fruit"
  ],
  "tradable": true,
  "food": {
   "hunger": 40,
   "spoils": {
    "staleAfterH": 72,
    "rottenAfterH": 168
   }
  }
 },
 {
  "id": "coral-lily",
  "name": "Coral lily",
  "description": "A coral-pink flower with a dark heart. Lovely in a tent; wilts in a few days.",
  "kind": "gift",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "flower",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "violet-bell",
  "name": "Violet bell",
  "description": "A nodding violet flower that rings very quietly if you shake it.",
  "kind": "gift",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "flower",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "gloam-petal",
  "name": "Gloam petal",
  "description": "A single petal that glows at dusk. Pressed, it keeps the glow.",
  "kind": "gift",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "flower",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "twig",
  "name": "Twig",
  "description": "A dry twig. Kindling, a tent peg, a pointer for arguments.",
  "kind": "material",
  "rarity": "common",
  "stack": 50,
  "tags": [
   "wood"
  ],
  "tradable": true
 },
 {
  "id": "cap-shard",
  "name": "Cap shard",
  "description": "A broken piece of giant-mushroom cap, light and tough. Builds and burns.",
  "kind": "material",
  "rarity": "common",
  "stack": 30,
  "tags": [
   "wood"
  ],
  "tradable": true
 },
 {
  "id": "reed-fibre",
  "name": "Reed fibre",
  "description": "Stripped river reed, good for cord and weaving.",
  "kind": "material",
  "rarity": "common",
  "stack": 30,
  "tags": [
   "fibre"
  ],
  "tradable": true
 },
 {
  "id": "resin",
  "name": "Stem resin",
  "description": "Sticky amber resin from a giant stem. Glues, seals and burns slowly.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "glue"
  ],
  "tradable": true
 },
 {
  "id": "shell",
  "name": "River shell",
  "description": "A curled shell from the river shallows, pearly inside. Simone collects them.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "shell",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "glass-pebble",
  "name": "Glass pebble",
  "description": "A smooth, clear pebble from the riverbed. Augie wants every one.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "stone",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "pink-stone",
  "name": "Pink stone",
  "description": "A soft pink stone that's warm on one side. Nobody knows why.",
  "kind": "material",
  "rarity": "rare",
  "stack": 10,
  "tags": [
   "stone",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "amber-bead",
  "name": "Sap bead",
  "description": "A bead of old resin with something tiny caught inside it. It looks back at you.",
  "kind": "gift",
  "rarity": "very_rare",
  "stack": 5,
  "tags": [
   "trinket",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "odd-button",
  "name": "Odd button",
  "description": "A button with four holes, made of nothing that grows here.",
  "kind": "gift",
  "rarity": "uncommon",
  "stack": 10,
  "tags": [
   "trinket",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "tin-whistle",
  "name": "Bent whistle",
  "description": "A small bent whistle. It still makes one note, a sad one.",
  "kind": "gift",
  "rarity": "rare",
  "stack": 1,
  "tags": [
   "trinket",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "spinning-top",
  "name": "Spinning top",
  "description": "A little wooden top, paint worn off. Spins longer than it should.",
  "kind": "gift",
  "rarity": "rare",
  "stack": 1,
  "tags": [
   "trinket",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "lost-locket",
  "name": "Lost locket",
  "description": "A locket that won't open. Someone carried it a long way and then didn't.",
  "kind": "gift",
  "rarity": "legendary",
  "stack": 1,
  "tags": [
   "trinket",
   "gift"
  ],
  "tradable": true
 },
 {
  "id": "puffhopper-meat",
  "name": "Puffhopper meat",
  "description": "Lean and pale. Edible raw if you must; much better on a fire.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "raw",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 15,
   "risk": 0.05,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "puffhopper-fluff",
  "name": "Puffhopper fluff",
  "description": "A handful of soft, faintly glittering fluff. Stuffs a pillow, lines a nest.",
  "kind": "material",
  "rarity": "common",
  "stack": 30,
  "tags": [
   "fibre"
  ],
  "tradable": true
 },
 {
  "id": "puff-spores",
  "name": "Puff spores",
  "description": "Spores a startled puffhopper shook loose. Scatter them on bare ground and see what comes up.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "spores",
   "garden"
  ],
  "tradable": true
 },
 {
  "id": "capcrab-meat",
  "name": "Capcrab meat",
  "description": "Sweet white meat from the riverbank scavenger. Cook it well.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "raw",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 18,
   "risk": 0.1,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "capcrab-cap",
  "name": "Outgrown cap",
  "description": "A capcrab's old mushroom cap, shed when it moved up a size. A ready-made bowl.",
  "kind": "tool",
  "rarity": "common",
  "stack": 5,
  "tags": [
   "bowl"
  ],
  "tradable": true,
  "tool": {
   "actions": [
    "scoop"
   ]
  }
 },
 {
  "id": "gillfinch-egg",
  "name": "Gillfinch egg",
  "description": "A small speckled egg from a nest in the gills. Take some, leave some.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 12,
  "tags": [
   "raw",
   "egg"
  ],
  "tradable": true,
  "food": {
   "hunger": 12,
   "risk": 0.05,
   "spoils": {
    "staleAfterH": 48,
    "rottenAfterH": 120
   }
  }
 },
 {
  "id": "gillfinch-feather",
  "name": "Gillfinch feather",
  "description": "A soft grey feather with a glint of gill-orange. Good for fletching or a hat.",
  "kind": "material",
  "rarity": "common",
  "stack": 30,
  "tags": [
   "feather"
  ],
  "tradable": true
 },
 {
  "id": "gillfinch-meat",
  "name": "Gillfinch meat",
  "description": "Two bites of dark meat. Better in a stew.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "raw",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 8,
   "risk": 0.05,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "lamp-dust",
  "name": "Lamp dust",
  "description": "Glowing dust from a lampwing's wings, gathered without hurting it. Glows for days in a jar.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "glow"
  ],
  "tradable": true
 },
 {
  "id": "wing-scale",
  "name": "Luna wing scale",
  "description": "A pale green scale from a luna moth that lived its week out. Hank would want to know where.",
  "kind": "gift",
  "rarity": "rare",
  "stack": 5,
  "tags": [
   "gift",
   "glow"
  ],
  "tradable": true
 },
 {
  "id": "mossback-meat",
  "name": "Mossback meat",
  "description": "Dense, dark and filling. Needs a long time on the fire.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "raw",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 25,
   "risk": 0.1,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "mossback-plate",
  "name": "Shell plate",
  "description": "A curved plate from a mossback's back. Hard as stone; makes a roof tile or a shield.",
  "kind": "material",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "shell"
  ],
  "tradable": true
 },
 {
  "id": "back-moss",
  "name": "Back moss",
  "description": "Moss harvested from a mossback's back garden while it grazes. It doesn't mind.",
  "kind": "material",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "fibre",
   "garden"
  ],
  "tradable": true
 },
 {
  "id": "petalfish-meat",
  "name": "Petalfish",
  "description": "A small fish, tinted like its school. Quick to cook, quick to go off.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "raw",
   "fish"
  ],
  "tradable": true,
  "food": {
   "hunger": 12,
   "risk": 0.05,
   "spoils": {
    "staleAfterH": 8,
    "rottenAfterH": 24
   }
  }
 },
 {
  "id": "tallow",
  "name": "Tallow",
  "description": "Pale fat from a tallowslug. Makes candles, waterproofs a tent.",
  "kind": "material",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "fat"
  ],
  "tradable": true
 },
 {
  "id": "slug-slime",
  "name": "Slug slime",
  "description": "A jar of tallowslug slime. Smear it on food and it keeps much longer.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 10,
  "tags": [
   "preserve"
  ],
  "tradable": true
 },
 {
  "id": "thistlehound-meat",
  "name": "Thistlehound meat",
  "description": "Tough, gamey meat from a predator. Worth the risk, mostly.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 10,
  "tags": [
   "raw",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 28,
   "risk": 0.15,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "thistlehound-hide",
  "name": "Thistlehound hide",
  "description": "A spiny hide; the spines comb out. Warm, tough, and proof that you got there first.",
  "kind": "material",
  "rarity": "uncommon",
  "stack": 5,
  "tags": [
   "hide"
  ],
  "tradable": true
 },
 {
  "id": "thistle-spine",
  "name": "Thistle spine",
  "description": "A long, sharp spine. A needle, an awl, a very small spear.",
  "kind": "material",
  "rarity": "common",
  "stack": 30,
  "tags": [
   "spine"
  ],
  "tradable": true
 },
 {
  "id": "veil-silk",
  "name": "Veil silk",
  "description": "A drifting thread from a veilwing's fins, fine as breath. Only in its season.",
  "kind": "material",
  "rarity": "rare",
  "stack": 10,
  "tags": [
   "fibre"
  ],
  "tradable": true
 },
 {
  "id": "veilwing-meat",
  "name": "Veilwing meat",
  "description": "Soft, almost sweet meat from the reef glider. Only in its season.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 10,
  "tags": [
   "raw",
   "fish"
  ],
  "tradable": true,
  "food": {
   "hunger": 22,
   "risk": 0.05,
   "spoils": {
    "staleAfterH": 8,
    "rottenAfterH": 24
   }
  }
 },
 {
  "id": "whistlewhorl-meat",
  "name": "Whistlewhorl meat",
  "description": "Rich river meat. Only in its season; the town counts every one.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 10,
  "tags": [
   "raw",
   "fish"
  ],
  "tradable": true,
  "food": {
   "hunger": 30,
   "risk": 0.1,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "whorl-oil",
  "name": "Whorl oil",
  "description": "Clear oil from a whistlewhorl's oil gland. Burns bright in a lamp.",
  "kind": "material",
  "rarity": "rare",
  "stack": 10,
  "tags": [
   "oil",
   "gland"
  ],
  "tradable": true
 },
 {
  "id": "roast-meat",
  "name": "Fire-roast",
  "description": "Whatever you caught, cooked on a stick over the fire. Hot, smoky, honest.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "cooked",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 35,
   "spoils": {
    "staleAfterH": 24,
    "rottenAfterH": 72
   }
  }
 },
 {
  "id": "grilled-fish",
  "name": "Grilled petalfish",
  "description": "Crisp skin, soft inside. Eat it while it's warm.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "cooked",
   "fish"
  ],
  "tradable": true,
  "food": {
   "hunger": 28,
   "spoils": {
    "staleAfterH": 12,
    "rottenAfterH": 36
   }
  }
 },
 {
  "id": "stew",
  "name": "Stew",
  "description": "Hot and thick. Bernardo says today's is terrible. It isn't.",
  "kind": "food",
  "rarity": "common",
  "stack": 5,
  "tags": [
   "cooked"
  ],
  "tradable": true,
  "food": {
   "hunger": 50,
   "spoils": {
    "staleAfterH": 24,
    "rottenAfterH": 48
   }
  }
 },
 {
  "id": "cap-broth",
  "name": "Cap broth",
  "description": "Mushrooms simmered in river water. Thin but warming; good for the sick.",
  "kind": "food",
  "rarity": "common",
  "stack": 5,
  "tags": [
   "cooked",
   "mushroom"
  ],
  "tradable": true,
  "food": {
   "hunger": 25,
   "spoils": {
    "staleAfterH": 24,
    "rottenAfterH": 72
   }
  }
 },
 {
  "id": "stone-egg",
  "name": "Stone-baked egg",
  "description": "An egg cooked on a hot flat stone by the fire.",
  "kind": "food",
  "rarity": "common",
  "stack": 10,
  "tags": [
   "cooked",
   "egg"
  ],
  "tradable": true,
  "food": {
   "hunger": 20,
   "spoils": {
    "staleAfterH": 24,
    "rottenAfterH": 72
   }
  }
 },
 {
  "id": "bean-bake",
  "name": "Ember bean bake",
  "description": "Beans baked soft in the coals. They warm you from the inside for hours.",
  "kind": "food",
  "rarity": "common",
  "stack": 5,
  "tags": [
   "cooked"
  ],
  "tradable": true,
  "food": {
   "hunger": 40,
   "spoils": {
    "staleAfterH": 48,
    "rottenAfterH": 120
   }
  }
 },
 {
  "id": "dried-berries",
  "name": "Dried duskberries",
  "description": "Duskberries dried by the fire. Light to carry, and they keep for ever.",
  "kind": "food",
  "rarity": "common",
  "stack": 20,
  "tags": [
   "preserved",
   "fruit"
  ],
  "tradable": true,
  "food": {
   "hunger": 20
  }
 },
 {
  "id": "smoked-strips",
  "name": "Smoked strips",
  "description": "Meat smoked over damp cap shards. Chewy; keeps for a long time on the road.",
  "kind": "food",
  "rarity": "uncommon",
  "stack": 20,
  "tags": [
   "preserved",
   "meat"
  ],
  "tradable": true,
  "food": {
   "hunger": 25,
   "spoils": {
    "staleAfterH": 336,
    "rottenAfterH": 720
   }
  }
 },
 {
  "id": "knife",
  "name": "Knife",
  "description": "Your knife, bone-handled. It came with you. Butcher, harvest, cut cord.",
  "kind": "tool",
  "rarity": "common",
  "stack": 1,
  "tags": [
   "tool"
  ],
  "tradable": false,
  "tool": {
   "actions": [
    "butcher",
    "harvest",
    "cut"
   ]
  }
 },
 {
  "id": "tent-kit",
  "name": "Tent kit",
  "description": "A rolled tent, cord and pegs. Find a spot you like and pitch it: it's yours.",
  "kind": "tool",
  "rarity": "common",
  "stack": 1,
  "tags": [
   "tool",
   "tent"
  ],
  "tradable": false,
  "tool": {
   "actions": [
    "pitch"
   ]
  }
 }
]
```
