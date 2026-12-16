# Creature colour forms: real mutations for each species

Azia (2026-12-15): creatures need more differences, like colour. For each species in
`content/creatures/`, this takes the Earth animals it most resembles and gives it their most
common colour and pattern mutations, as **colour forms**. They sit on top of the DNA genes
(survival.md §16.4, "Creature DNA"), which only nudge hue and lightness: a form is a
recognisable different-looking animal, the way a black jaguar or a leucistic axolotl is.
Written by characters; implemented by visuals (palettes, pattern) and backend (inheritance in
`src/sim/dna.ts`). Rates and colours are defaults, tunable in data.

## 1. How forms work

- **A form is a gene with two copies,** one from each parent, as on Earth.
  - **Recessive** forms (most of them: albino, leucistic, axanthic, dilute) show only with
    two copies. Carriers look normal and pass them on, so two ordinary parents can have a
    surprise baby.
  - **Dominant** forms (some melanism, as in wolves and jaguars) show with one copy.
  - **Age** and **season** forms aren't inherited: the animal changes over its life, or with
    the real season in New York (the world clock).
  - **Unique:** at most one alive at a time, ever new; never inherited.
- **New mutations:** a small chance per birth that one copy changes to a form
  (default 1 in 500 per copy).
- **Seeding:** each species starts with carriers at the allele frequency below, so forms turn up
  from the first week. Visible share for a recessive form ≈ frequency².

| Rarity | Visible in about | Recessive allele frequency |
|---|---|---|
| common | 1 in 10 | 0.32 |
| uncommon | 1 in 30 | 0.18 |
| rare | 1 in 100 | 0.10 |
| very rare | 1 in 400 | 0.05 |
| unique | one alive at a time | — |

Earth's real rates are often far rarer (a yellow lobster is about 1 in 30 million); these are
scaled so a small hollow population shows them. Where the Earth rate is known it is given,
approximately, for flavour.

- **Look:** a form overrides some of the species palette (`back`, `belly`, `pattern`,
  `accent`, `coat`, `glow`) and sometimes the pattern type or contrast; the DNA genes still vary
  it a little on top. Hand-painted style rules apply (assets.md §18.1): saturated, never
  washed out; albino and leucistic forms are warm pearly whites with pink or lavender shading,
  not flat white.
- **Eyes:** forms never remove eyes (§16.4). Albino forms have pink-red eyes; leucistic forms keep
  dark eyes.
- **Glow** stays on in every form, so night still reads; a form may shift its glow colour.
- **Same rules everywhere:** forms count as tier 0 (§16.4) and never break the size, part or
  performance limits. A species may forbid a form in its preset (`"dna": { "forbidForms": [...] }`).
- **In the world:** NPCs notice rare forms (Hank most of all, and he names them); a rare form
  seen near players is good gossip. Rare-form drops (feathers, hides, scales) trading higher
  waits for the economy (post-launch).

## 2. Species by species

### Burrowling (reef symbiont, crowned gills): like the axolotl and the clownfish
Axolotls have the best-known gill-crowned colour morphs on Earth.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| leucistic | recessive | common | pearl white `#f4ece8`, belly `#fbe4ec`, gills bright pink `#ff8ab0`, dark eyes; bands faint |
| golden albino | recessive | uncommon | warm gold `#f0c860`, pale yellow belly, gills peach, pink eyes, bands cream |
| melanoid | recessive | uncommon | deep violet-black `#2a1e3a`, no shine, gills plum; bands vanish |
| copper | recessive | rare | copper `#c8784a` with darker freckles `#8a4a2a`, red eyes |
| mosaic | unique | unique | patches of wild lavender and leucistic white, split down the body |

### Capcrab (riverbank scavenger with a cap shell): like lobsters, crabs and hermit crabs
Lobsters' colour mutations are famous (rough Earth rates: blue 1 in 2 million, yellow and
calico 1 in 30 million, split 1 in 50 million, albino 1 in 100 million).
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| blue | recessive | uncommon | vivid blue `#2a6ad8`, belly `#9ac8ff`, claws a brighter blue |
| red | recessive | rare | coral red `#d8483a` all over, like it's already cooked |
| yellow | recessive | very rare | butter yellow `#f0d050`, belly cream |
| calico | recessive | very rare | pattern `spots` at high contrast: orange `#e88a3a`, black, cream patches |
| split | unique | unique | left half one colour (wild teal), right half another (blue or orange), a sharp line down the middle |
| crystal | recessive | very rare | pale translucent white-blue `#e8f4ff` with a pearly sheen; pink eyes |
The cap it wears is a found shell and keeps its own colour.

### Gillfinch (seed eater nesting in cap gills): like the Gouldian finch, budgerigar and zebra finch
Gouldian finches have a natural three-way head-colour split (on Earth roughly 3 black to 1 red,
yellow very rare); budgerigars and zebra finches give the classic bird mutations.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| ember-crested | dominant | common | crest and face `#e84a3a` instead of the wild indigo |
| gold-crested | recessive | rare | crest and face `#ffc840` |
| cinnamon | recessive | uncommon | every dark colour turns warm brown: back `#8a5a48`, pattern `#5a3a2a` |
| pied | dominant | uncommon | random clear patches of the belly colour across the back and wings |
| lutino | recessive | rare | buttery yellow `#ffe070` all over, white wingtips, pink eyes |
| leucistic | recessive | very rare | white with a faint blue cast `#eef0ff`, dark eyes |

### Lampwing (canopy pollinator with a lamp lure): like the peppered moth and fireflies
The peppered moth's dark form is the textbook mutation; fireflies vary their light colour
(green-yellow to amber, and the rare "blue ghost").
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| melanic | dominant | common | wings and body near-black `#140c1e`, bands vanish; the lamp looks brighter against it |
| pale | recessive | uncommon | speckled pale wings `#d8d0e0` with dark peppering (pattern `freckles`) |
| green-lamp | recessive | uncommon | lamp glow `#c8ff70` instead of amber |
| blue-lamp | recessive | very rare | lamp glow `#70c8ff`, a cool blue ghost light |
| wild | | | (the usual dark violet with an amber lamp) |

### Luna moth (glade flier, Hank's obsession): like the real luna moth
Real luna moths change with the brood: spring broods are bluer-green with pink-purple wing
edges, later summer broods yellower with yellow edges. Rare yellow forms and very rare
half-male, half-female moths (gynandromorphs) exist.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| spring brood | season (Apr–May, NY) | all of them then | back `#7ac8a0` (blue-green), edges `#8a3a78` |
| summer brood | season (Jun–Sep) | all of them then | back `#b8d870` (yellow-green), edges `#d8b040` |
| yellow | recessive | rare | wings `#f0e070` all over, edges a deeper gold |
| halved | unique | unique | one side feathery male antenna and greener wing, other side slender antenna and yellower wing |
Hank keeps a tally of the rare ones he has seen; a halved moth is the best day of his year.

### Mossback (riverbank grazer with a moss shell): like turtles and tortoises
Pond sliders darken with age (old males go almost black); albino, hypomelanistic ("pastel")
and leucistic turtles are the common captive and wild mutations. Its moss garden is separate:
it varies with where it grazes.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| age-dark | age (males) | common in old males | skin and shell edges darken year on year towards `#4a3a38`; freckles fade |
| pastel | recessive | uncommon | skin `#f0b8a0`, faded freckles, brighter belly |
| albino | recessive | rare | cream-yellow skin `#f8e8b0`, pink eyes, freckles `#f0c870` |
| leucistic | recessive | very rare | white skin `#f6f0ea`, dark eyes, moss looks extra green against it |
| red moss | recessive | uncommon | its back garden grows red-bronze moss `#a84a3a` instead of green (it eats differently) |

### Petalfish (reef grazer in schools, tinted per school): like the freshwater angelfish
Angelfish have the richest set of colour morphs of any flat-bodied fish.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| marble | dominant | common | pattern `marble` (new; or `freckles` at high scale) in `#3a2a58` over the body |
| zebra | dominant | uncommon | extra vertical bars, pattern `stripes`, high contrast |
| gold | recessive | uncommon | warm gold `#f0c060`, fins paler |
| black | recessive | rare | velvety black `#1a1428`, fins edged in the accent colour |
| leopard | recessive | rare | dark spots, pattern `spots` |
| albino | recessive | very rare | white-pink `#fff0f0`, red eyes |
A school keeps its tint (it travels together), and forms show within the school.

### Puffhopper (meadow grazer that puffs spores): like rabbits and hares
Rabbits carry the classic mammal colour genes: non-agouti (black), dilute (blue), chocolate,
broken (spotted), Himalayan (temperature-sensitive points) and ruby-eyed white. Snowshoe and
mountain hares turn white in winter.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| winter coat | season (Dec–Feb, NY) | all of them then | coat pales to `#f4eefc`, keeping only lavender ear tips |
| dilute | recessive | common | silvery blue-grey `#a8a8c8` |
| broken | dominant | uncommon | white with lavender patches (pattern `patches`, new or `spots` at large scale) |
| chocolate | recessive | uncommon | warm brown `#8a6050`, belly cream |
| pointed | recessive | rare | pale body `#f4f0f8`, dark violet ears, nose, feet and tail `#4a3a68`; points darken on cold nights (temperature-sensitive, like Himalayan rabbits and Siamese cats) |
| ruby-eyed white | recessive | very rare | white `#fff8f8`, pink-red eyes |
(Hank's rabbit is a companion, not a puffhopper, and keeps its own sheet.)

### Tallowslug (forest-floor decomposer): like Arion slugs, banana slugs and leopard slugs
The large Arion slugs come black, orange, red or brown (black more often where it's colder and
wetter); banana slugs range from plain yellow to heavily spotted; leopard slugs are spotted or
striped.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| black | dominant | common (more in cold, damp spots) | glossy black `#1e1418`, tallow beads stay cream |
| banana | recessive | uncommon | bright yellow `#f0d040` with a few black spots |
| leopard | recessive | uncommon | grey-fawn `#a89888` with black spots (pattern `spots`) |
| striped | recessive | rare | long dark stripes down the back (pattern `stripes` along the body) |
| white | recessive | very rare | milky white `#f4f0e8`, tallow beads gold |

### Thistlehound (tall-grass predator): like big cats and wolves
Melanism is common in big predators (about 1 in 10 jaguars and leopards in some places; about
half the wolves in some packs). White tigers, golden tigers and the "king cheetah" blotched
pattern are rare recessive mutations.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| black | dominant | common | coat `#0e1418`, stripes barely visible in daylight, the eye glow fiercer |
| king | recessive | rare | stripes merge into broad blotches and a dark spine stripe |
| golden | recessive | rare | coat warm gold-brown `#a8783a`, stripes pale `#d8a870` |
| white | recessive | very rare | coat `#e8eef0`, stripes soft grey-violet, pale blue eyes; the thistle spines look silver |
A white thistlehound is the hollow's most talked-about sighting; it is as dangerous as any.

### Veilwing (reef filter feeder, gliding in circles): like the manta ray
Reef mantas are "chevron" (white shoulder marks) or black (melanistic, a large share in some
places); one pink manta is known in the world. Every manta's belly spots are unique, which is
how divers identify them.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| chevron | (wild) | most | the usual blue back with pale chevron marks at the shoulders |
| black | recessive | common | back and belly near-black `#0a1020`, a few pale belly marks |
| leucistic | recessive | very rare | pale blue-white `#e0f0ff` all over, dark eyes |
| pink | unique | unique | rose pink `#f0a0c0` all over (one in the hollow at most) |
Every veilwing's belly spot pattern is drawn from its DNA, so players can learn to recognise
individuals, as divers do.

### Whistlewhorl (curious river hunter that clicks and whistles): like river dolphins
The Amazon river dolphin turns pink as it ages (males most, from scarring and blood near the
skin); Atlantic spotted dolphins are born without spots and gain them with age. White
(leucistic or albino) dolphins are rare.
| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| pinking | age (males more) | all of them, slowly | skin blushes from the wild blue towards `#e8a0b0` over its life; scars show pinker |
| spotting | age | all of them | spots start at zero at birth and fill in with age |
| leucistic | recessive | very rare | white `#f4f8fa`, dark eyes |
| albino | recessive | very rare | white-pink `#fff0f2`, pink eyes |
An old whistlewhorl is pink and heavily spotted: you can tell its age at a glance.

## 3. Requests
- **Visuals:** palettes for each form (data per species, e.g. a `forms` block in each preset
  with palette overrides and pattern changes); new pattern types `marble` and `patches`;
  per-individual belly spots for the veilwing; age blending (mossback darkening, whistlewhorl
  pinking and spotting); season palettes (luna moth broods, puffhopper winter coat); the split
  capcrab, mosaic burrowling and halved luna moth as a left/right palette split.
- **Backend:** a two-copy `form` gene in `src/sim/dna.ts` (recessive, dominant, age, season,
  unique), seeded allele frequencies and the new-mutation rate in `content/rules/genes.json`;
  the unique forms capped at one alive; `forbidForms`; form counts in the admin view's gene pool.
- **Characters (me, later):** Hank's lines about rare forms; gossip seeds for a white
  thistlehound or the pink veilwing.
