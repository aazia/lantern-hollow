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

**Five forms each** (Azia, 2026-12-16): the five commonest real colour mutations of each species'
Earth look-alikes, researched (sources under each), with a rare albino or white wherever the
look-alikes have one. Seasonal and age changes that every animal goes through are listed
separately and are **not** among the five. Real rates come from wildly different populations,
and many are estimates; they set the order, and the hollow's rarity tiers (§1) set the numbers.

### Burrowling (reef symbiont, crowned gills): like the axolotl and the clownfish

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| leucistic | recessive | common | pearl white `#f4ece8`, belly `#fbe4ec`, gills bright pink `#ff8ab0`, dark eyes; bands faint |
| golden albino | recessive | uncommon | warm gold `#f0c860`, pale yellow belly, gills peach, pink eyes, bands cream |
| melanoid | recessive | uncommon | deep violet-black `#2a1e3a`, no shine, gills plum; bands vanish |
| copper | recessive | rare | copper `#c8784a` with darker freckles `#8a4a2a`, red eyes |
| white albino | recessive | very rare | warm white `#fbf2f0`, gills rose `#ffa0b8`, pink eyes |

Axolotl colour genes are well mapped: albino (*Tyr*), melanoid (*Ltk*), copper (*Tyrp1*),
leucistic (d/d, pigment cells don't migrate); axanthic is rarer and its gene unknown, so it's left
out. Wild clownfish show melanism too (about 20% in one *A. percula* population).
Sources: [Ambystoma Genetic Stock Center, axolotl strains](https://ambystoma.uky.edu/?id=10);
[Tyrp1 and the copper axolotl (2024)](https://pubmed.ncbi.nlm.nih.gov/39333770/);
[axolotl.org genetics](https://axolotl.org/genetics.htm);
[melanism in wild anemonefish](https://research.usc.edu.au/esploro/outputs/journalArticle/Frequency-and-distribution-of-melanistic-morphs/99450317402621).

### Capcrab (riverbank scavenger with a cap shell): like lobsters, crabs and hermit crabs

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| blue | recessive | uncommon | vivid blue `#2a6ad8`, belly `#9ac8ff`, claws a brighter blue |
| red | recessive | rare | coral red `#d8483a` all over, like it's already cooked |
| yellow | recessive | very rare | butter yellow `#f0d050`, belly cream |
| calico | recessive | very rare | pattern `spots` at high contrast: orange `#e88a3a`, black, cream patches |
| crystal (albino) | recessive | very rare | pale translucent white-blue `#e8f4ff` with a pearly sheen; pink eyes |

Lobster colour oddities, in the usual order of their (rough, popular) odds: blue about 1 in 2
million, red about 1 in 10 million, yellow and calico about 1 in 30 million, albino about 1 in 100
million. The split lobster (about 1 in 50 million) is dropped: it's usually a chimera, two
embryos' worth of colour in one body, not a mutation that can be inherited.
Sources: [National Geographic on split lobsters](https://www.nationalgeographic.com/animals/article/150710-lobsters-maine-animals-science-nation-fishermen);
[the rarest lobster colours (Boston.com)](https://www.boston.com/news/animals/2017/09/13/the-rarest-lobster-colors-explained);
[UNE rare-lobster DNA research](https://une.edu/une-launches-novel-research-program-decode-rare-lobster-dna).

### Gillfinch (seed eater nesting in cap gills): like the Gouldian finch, budgerigar and zebra finch

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| ember-crested | dominant | common | crest and face `#e84a3a` instead of the wild indigo |
| gold-crested | recessive | rare | crest and face `#ffc840` |
| cinnamon | recessive | uncommon | every dark colour turns warm brown: back `#8a5a48`, pattern `#5a3a2a` |
| pied | dominant | uncommon | random clear patches of the belly colour across the back and wings |
| ino (lutino) | recessive | rare | buttery yellow `#ffe070` all over, white wingtips, pink eyes |

The Gouldian finch's head colour is a real wild polymorphism: in 552 museum skins over 140 years,
37% of males and 21% of females were red-headed, and yellow heads were rare (15 skins). Among the
budgerigar's 30-odd mutations, ino (lutino and albino), cinnamon and the pieds are the classic
established ones. The old leucistic form is dropped for ino, the budgerigar's own albino.
Sources: [Gilby, Pryke & Griffith 2009, head-colour morphs](https://connectsci.au/mu/article/109/3/222/125386/The-historical-frequency-of-head-colour-morphs-in);
[budgerigar colour genetics](https://en.wikipedia.org/wiki/Budgerigar_colour_genetics);
[ino budgerigar mutation](https://en.wikipedia.org/wiki/Ino_budgerigar_mutation).

### Lampwing (canopy pollinator with a lamp lure): like the peppered moth and fireflies

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| melanic | dominant | common | wings and body near-black `#140c1e`, bands vanish; the lamp looks brighter against it |
| intermediate | dominant (to wild) | uncommon | wings darkened halfway `#3a2a48`, bands smudged |
| green-lamp | recessive | uncommon | lamp glow `#c8ff70` instead of amber |
| red-lamp | recessive | rare | lamp glow `#ff7048`, a deep ember light |
| rufous | recessive | very rare | wings flushed red-brown `#7a3a30`, bands pale |

Peppered moth melanism sits on one gene: black *carbonaria* is dominant, the in-between
*insularia* forms are dominant to the pale wild type. Many moths have rare melanic and reddish
(erythristic) forms. Firefly light colour shifts with single changes to the luciferase enzyme
(towards red, or towards green), which is the basis for the lamp forms. No albino moth or firefly
turned up in the research, so there's none here; the old blue lamp is dropped (no real basis).
Sources: [peppered moth](https://en.wikipedia.org/wiki/Peppered_moth);
[melanism in British moths (DELTA)](https://www.delta-intkey.com/britin/geo/melanism.htm);
[red- and green-emitting luciferase mutants](https://pubmed.ncbi.nlm.nih.gov/16125663/);
[how luciferase sets the colour (Sci. Rep.)](https://www.nature.com/articles/srep02490).

### Luna moth (glade flier, Hank's obsession): like the real luna moth

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| yellow | recessive | uncommon | wings `#f0e070` all over, edges a deeper gold |
| pink-edged | recessive | uncommon | wide rose margins `#c85a8a` all year, even in summer |
| melanic | dominant | rare | wings dusky green-grey `#4a5a50`, eyespots bright |
| rufous | recessive | very rare | wings flushed peach-red `#e09070`, edges plum |
| halved | unique | unique | one side feathery male antenna and greener wing, other side slender antenna and yellower wing |

Not counted: the **broods** (season, every moth): spring back `#7ac8a0` with pink-purple edges
(Apr–May, NY), summer back `#b8d870` with yellow edges (Jun–Sep). Real luna moths vary mostly by
season and region, not by mutation, so the forms take the yellow and pink extremes of that
variation plus the moth-wide melanic and reddish aberrations; halved is a gynandromorph, a
well-known accident in silk moths. **Weakest-sourced species** here: no luna-specific mutation
frequencies were found.
Sources: [luna moth (Clemson HGIC)](https://hgic.clemson.edu/factsheet/luna-moth/);
[Actias luna (Butterflies and Moths of North America)](https://www.butterfliesandmoths.org/species/actias-luna);
[Actias luna (Animal Diversity Web)](https://animaldiversity.org/accounts/Actias_luna);
[Moth Photographers Group on aberrants and melanics](https://mothphotographersgroup.msstate.edu/MothTalkDownload/MothTalk011.htm).

### Mossback (riverbank grazer with a moss shell): like turtles and tortoises

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| melanistic | age (males) | common in old males | skin and shell edges darken year on year towards `#4a3a38`; freckles fade |
| hypomelanistic | recessive | uncommon | lighter skin `#c8a890`, freckles washed out |
| pastel | recessive | uncommon | skin `#f0b8a0`, faded freckles, brighter belly |
| albino | recessive | rare | cream-yellow skin `#f8e8b0`, pink eyes, freckles `#f0c870` |
| leucistic | recessive | very rare | white skin `#f6f0ea`, dark eyes, moss looks extra green against it |

Turtle colour forms (mostly from the red-eared slider trade): albino (recessive, no melanin, red
eyes), hypomelanistic (less melanin, documented in captive and wild turtles), pastel, leucistic
and melanistic (old male sliders darken). The old "red moss" form is dropped: it was about
diet, not a mutation.
Sources: [hypomelanism in turtles (Reptiles & Amphibians)](https://journals.ku.edu/reptilesandamphibians/article/download/22785/21349/83941);
[red-eared slider morphs](https://www.allturtles.com/red-eared-slider-morphs/);
[turtle morph genetics](https://www.gcshop-sg.com/blogs/frogs-crabs-and-tropical-fishes/turtle-morph-genetics-explained).

### Petalfish (reef grazer in schools, tinted per school): like the freshwater angelfish

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| marble | dominant | common | pattern `marble` (new; or `freckles` at high scale) in `#3a2a58` over the body |
| zebra | dominant | uncommon | extra vertical bars, pattern `stripes`, high contrast |
| gold | recessive | uncommon | warm gold `#f0c060`, fins paler |
| black | recessive | rare | velvety black `#1a1428`, fins edged in the accent colour |
| albino | recessive | very rare | white-pink `#fff0f0`, red eyes |

Angelfish colour genes: dark/marble/gold sit on one locus (black is two dark alleles, marble
dominant to gold), zebra adds bars, albino is recessive. The old leopard form is dropped: its
genetics are unclear in the sources.
Sources: [angelfish genetics (Aquatic Community)](https://www.aquaticcommunity.com/cichlid/angelfish-genetics.php);
[angelfish colour genetics (Gensou)](https://gensou.sg/?p=31592);
[types of angelfish](https://aboutangelfish.com/types-of-angelfish-the-many-freshwater-angelfish-varieties).

### Puffhopper (meadow grazer that puffs spores): like rabbits and hares

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| dilute | recessive | common | silvery blue-grey `#a8a8c8` |
| broken | dominant | uncommon | white with lavender patches (pattern `patches`, new or `spots` at large scale) |
| chocolate | recessive | uncommon | warm brown `#8a6050`, belly cream |
| pointed | recessive | rare | pale body `#f4f0f8`, dark violet ears, nose, feet and tail `#4a3a68`; points darken on cold nights |
| ruby-eyed white | recessive | very rare | white `#fff8f8`, pink-red eyes |

Not counted: the **winter coat** (season, Dec–Feb, NY, every puffhopper): the coat pales to
`#f4eefc`, keeping only lavender ear tips, like a mountain hare. Rabbit colour loci: dilute (D,
*MLPH*), chocolate (B, *TYRP1*), broken spotting (En, *KIT*), Himalayan pointing (cʰ, *TYR*,
temperature-sensitive) and full albino (c, ruby-eyed white).
Sources: [Oregon State Extension, rabbit coat colour genes](https://extension.oregonstate.edu/catalog/understanding-genetics-behind-rabbit-coat-colors-part-2-coat-color-genes);
[rabbit coat colour summary table](https://extension.oregonstate.edu/catalog/em-9708-rabbit-coat-color-genetics-summary-table).

### Tallowslug (forest-floor decomposer): like Arion slugs, banana slugs and leopard slugs

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| black | dominant | common (more in cold, damp spots) | glossy black `#1e1418`, tallow beads stay cream |
| orange | recessive | common | bright orange `#e8783a`, sole paler |
| banana | recessive | uncommon | bright yellow `#f0d040` with a few black spots |
| spotless | recessive | rare | no spots or stripes at all, an even grey-fawn `#a89888` |
| white | recessive | very rare | milky white `#f4f0e8`, tallow beads gold |

Slugs are colour-polymorphic rather than neatly mutant: *Arion ater/rufus* runs from black (more
at altitude) through orange and grey to, rarely, white; banana slugs run from bright to dark
yellow; leopard slugs (*Limax maximus*) are sometimes completely spotless. White and albino
slugs are on record (*Arion ater* on Skye, an albino *Limax cinereoniger*).
Sources: [large red slug (John Innes Centre)](https://www.jic.ac.uk/research-impact/scientific-facilities/entomology-and-insectary/slugwatch/slug-identification-guide/large-red-slug/);
[slugs of Olympic National Park (NPS)](https://www.nps.gov/olym/learn/nature/slugs.htm);
[white Arion ater on Skye (Conchological Society)](https://conchsoc.org/node/5635);
[Arion colour and altitude](https://pmc.ncbi.nlm.nih.gov/articles/PMC5504635).

### Thistlehound (tall-grass predator): like big cats and wolves

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| black | dominant | common | coat `#0e1418`, stripes barely visible in daylight, the eye glow fiercer |
| king | recessive | uncommon | stripes merge into broad blotches and a dark spine stripe |
| golden | recessive | rare | coat warm gold-brown `#a8783a`, stripes pale `#d8a870` |
| strawberry | recessive | rare | coat rose-tan `#c88a78`, stripes soft red-brown `#8a4a3a` |
| white | recessive | very rare | coat `#e8eef0`, stripes soft grey-violet, pale blue eyes; the thistle spines look silver |

Melanism is the commonest colour mutation in wild cats (about 10% of wild leopards and jaguars;
11 of 37 cat species have it) and in North American wolves (about 45% in Yellowstone, a dominant
allele). Merged, wide stripes (pseudomelanism) reach 37% in one isolated tiger population. Golden
tigers are hypomelanistic; "strawberry" leopards are erythristic; white tigers are a known
recessive.
Sources: [Panthera, how often big cats are black](https://panthera.org/blog-post/how-often-can-big-cats-be-black);
[melanism in the cat family](https://pubmed.ncbi.nlm.nih.gov/12620197/);
[rare colour variants in wild carnivores (Tensen 2024)](https://uko.opus.hbz-nrw.de/files/2473/Ecology+and+Evolution+-+2024+-+Tensen+-+Heterozygosity+is+low+where+rare+color+variants+in+wild+carnivores+prevail.pdf);
[Yellowstone wolves (NPS)](https://www.nps.gov/yell/learn/nature/wolf.htm);
[the K locus in wolves](https://www.omia.org/OMIA001416/9612/).

### Veilwing (reef filter feeder, gliding in circles): like the manta ray

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| black | recessive | common | back and belly near-black `#0a1020`, a few pale belly marks |
| leucistic | recessive | rare | pale blue-white `#e0f0ff` all over, dark eyes |
| patchy pale | recessive | rare | wild colouring broken by pale blue-white patches (pattern `patches`) |
| albino | recessive | very rare | white-pink `#fff0f4`, pink eyes |
| pink | unique | unique | rose pink `#f0a0c0` all over (one in the hollow at most) |

The wild look is the chevron back. Manta melanism runs from 0 to 40% by population and isn't
selected against; leucistic mantas are documented; one pink manta (thought to be erythrism) is
known. Albinism is recorded in other rays (the southern stingray; leucistic and possibly albino
cownose rays). Patchy pale is the least supported: partial pigment loss is inferred from those
ray records, not seen in mantas.
Sources: [colour polymorphism in manta rays (Venables et al. 2019)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6790782);
[manta ray](https://en.wikipedia.org/wiki/Manta_ray);
[first total albinism in the southern stingray](https://revbiolmar.uv.cl/en/972-volumen/2015/875-135-139-);
[pigment anomalies in cownose rays](https://pmc.ncbi.nlm.nih.gov/articles/PMC12765626).

### Whistlewhorl (curious river hunter that clicks and whistles): like river dolphins

| Form | Inheritance | Rarity | Look |
|---|---|---|---|
| pale-patched | recessive | uncommon | pale `#d8e4ec` blotches over the wild blue |
| dark | recessive | rare | all-black `#141a24`, the whistle markings faint |
| piebald | dominant | rare | sharp white patches `#f4f8fa` on the head and flanks |
| leucistic | recessive | very rare | white `#f4f8fa`, dark eyes |
| albino | recessive | very rare | white-pink `#fff0f2`, pink eyes |

Not counted (age, every whistlewhorl): **pinking**, the skin blushing from blue towards `#e8a0b0`
over its life, males most and scars pinker, as Amazon river dolphins are born grey and turn pink;
and **spotting**, spots filling in with age as in Atlantic spotted dolphins. Dolphin colour
anomalies on record: hypopigmentation (3.3% in one humpback dolphin population), all-black and
all-white common dolphins (63 anomalous animals off northern New Zealand), piebald bottlenose
dolphins (24 reported), and albino or leucistic animals, told apart by eye colour.
Sources: [anomalously pigmented common dolphins (Stockin & Visser 2005)](https://doi.org/10.1578/am.31.1.2005.43);
[anomalous colouration of humpback dolphins (2023)](https://mdpi.com/2077-1312/11/2/348/review_report);
[piebald bottlenose dolphin (Phys.org 2024)](https://phys.org/news/2024-02-speckles-piebald-dolphin-splash-australian.pdf);
[Amazon river dolphin (boto)](https://en.wikipedia.org/wiki/Boto).

## 3. Requests
- **Visuals:** palettes for each form (data per species, e.g. a `forms` block in each preset
  with palette overrides and pattern changes); new pattern types `marble` and `patches`;
  per-individual belly spots for the veilwing; age blending (mossback darkening, whistlewhorl
  pinking and spotting); season palettes (luna moth broods, puffhopper winter coat); the
  halved luna moth as a left/right palette split. Exactly five forms per species (§2).
- **Backend:** a two-copy `form` gene in `src/sim/dna.ts` (recessive, dominant, age, season,
  unique), seeded allele frequencies and the new-mutation rate in `content/rules/genes.json`;
  the unique forms capped at one alive; `forbidForms`; form counts in the admin view's gene pool.
- **Characters (me, later):** Hank's lines about rare forms; gossip seeds for a white
  thistlehound or the pink veilwing.
