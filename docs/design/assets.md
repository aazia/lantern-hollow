# Lantern Hollow — Asset style bible, sourcing, making assets with free tools, approval

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 18. Assets: Claude Code finds and makes them (Azia doesn't)
Azia doesn't make assets. Claude Code sources free ones and creates the rest with free
tools, then shows Azia for approval.

### 18.1 Style bible (what every asset must fit)
**Stylised, hand-painted 3D**, per the references in `docs/reference/` and their README:
chunky, soft, slightly exaggerated shapes; hand-painted textures with light and colour
painted in (gradients, painted highlights and edge wear, painted swirling water); low to
mid poly with soft silhouettes; glowing accents (lanterns, green-glass floats, glowing
mushrooms, crystals, hanging glowing strands). Never photoreal, and never mix the two:
photoreal scans (e.g. Poly Haven) are only references for variety, or get restyled
(simplified, repainted) before use. Cosy clutter where people live (docks, stalls, homes),
open painted space in the wild.
Psychedelic but calming fairyland. Bioluminescent, soft, glowing; teal/cyan night air
with warm amber and salmon lights; lavender, violet, coral-pink, saturated moss green.
Organic, rounded, slightly strange shapes (alien ecology, not Earth). Dreamy, never
harsh, never gory, never neon-garish. Motion: slow, breathing, drifting. Sound: soft,
airy, resonant, gentle.

### 18.1a Make originals, inspired by the references
- **Default: make our own assets** inspired by the references in `docs/reference/`, using
  creativity: similar spirit, style and quality, but original designs. Don't reproduce the
  exact models in the references (not the dock, the wagon, the mushroom houses, the
  Melongena mushroom...), and never anything resembling other companies' characters (the
  Cookie Run fairy, the Dota character, Animal Crossing villagers).
- Downloaded models (§18.2) are only for generic building blocks (rocks, logs, simple
  props, textures) when making them would take too long, restyled to fit.
- **One deliberate exception: Bagel's Palm Court statues and antiques** are photoreal CC0
  scans (e.g. Poly Haven busts, statues, clock, mirror, screen) used *as is*, not
  restyled: they're meant to look like they come from a different universe, and the
  awakening arc uses them (living-npcs.md §14.4).

### 18.1b The cursor set
Part of the first asset batch: an original, super cute, big cursor set (CLAUDE.md §3)
in the hand-painted style, for each state (default, hover, talk, grab, busy), in 64 px
with 32 px and 128 px variants for the size setting. Shown to Azia on a contact sheet
over a night scene and over the UI before going in.
Painted by `tools/paint/cursors.py` (asset `ui-cursors`) into `assets/src/ui/cursors/`:
a leaning lavender mushroom pointer with a sparkle at its tip (default, glowing for hover, with
a speech bubble for talk), a mitten hand (grab) and a firefly in a ring of spores (busy), at 32,
64, 96 and 128 px (normal / big / huge = 64 / 96 / 128), hotspots and fallbacks in
`cursors.json`. Contact sheet in `docs/contact-sheets/cursors/`; approved by Azia as is (2026-12-16).

### 18.2 Sourcing (free only)
- Allowed: CC0 first (Poly Haven, ambientCG, Kenney, Quaternius, Freesound CC0,
  OpenGameArt CC0). **Sketchfab** downloadable models are allowed when their licence
  permits: CC0 and CC-BY (with attribution) freely; CC-BY-NC only because the game is
  non-commercial (flag these in CREDITS.md so they can be replaced if that ever changes);
  never CC-BY-ND if we need to modify it, never "Standard"/"Editorial"/paid-store
  licences, never fan art of game, film or brand characters (e.g. Cookie Run, Dota), even
  if downloadable. Check the licence on each model's page and record it.
- Sketchfab downloads need a signed-in account. Use the Sketchfab download API with
  Azia's API token (she provides it as an environment variable, never in chat or git), or
  ask her to download specific files into `assets/src/`.
- Never non-commercial-only sources other than the Sketchfab case above, never "free for
  personal use" only, never anything with unclear licence, never assets ripped from games
  or shows.
- **Never use assets ripped from commercial games**, even when someone has uploaded them
  for download. Example: `~/Downloads/bbr2-mushroom-grotto` is from *Beach Buggy Racing 2*
  (Vector Unit's texture names give it away): reference only, never in the game.
- **Unknown licence = don't use** until Azia finds the source page. Example:
  `~/Downloads/ogre-fairy` (a fairy model with PBR textures): use only once its licence is
  known and allowed.
- Restyle where needed so everything matches: repaint or tint textures toward the
  palette, simplify geometry, unify lighting and outline treatment.
- Every asset is logged in CREDITS.md: name, source URL, author, licence, what we changed.
- Store originals in `assets/src/` and optimised versions in `assets/`.

### 18.3 Making assets with free tools
- **Procedural in code** (preferred for the alien look): Three.js geometry and shaders
  for mushrooms, plants, creatures' bodies, glow, particles; textures painted on canvas or
  generated with noise.
- **Blender, run headless by script** (`blender -b -P script.py`): procedural models
  (creatures, tents, props, the memorial trees in the player's likeness), exported to
  glTF.
- **Image tools:** ImageMagick / Python (Pillow, OpenCV) for texture work; gltf-transform
  and KTX tools to compress.
- **Sound:** CC0 recordings processed with free tools (sox, ffmpeg): pitch, reverb,
  layering; simple synthesis for creature calls and UI sounds.
- **Music:** CC0 ambient tracks, or generative ambient music made in code (Web Audio).

### 18.3a Creatures are presets of one parametric generator (for §14.13)
The late game lets awakened NPCs create **new species at runtime** (`spawn_species`,
living-npcs.md §14.13), with no new code or hand-made art. So the creature pipeline must be
a **kit plus a generator**, and every v1 creature a preset of it:
- **Parts:** body shapes, heads, legs, wings, fins, tails, feelers, fur/fuzz, leaf fronds,
  spines, shells, eyes, glow spots and lures, each with size, proportion and placement
  parameters.
- **Look:** palette, pattern and painted-texture parameters, and glow colour and strength,
  all inside the style bible (§18.1), so any combination still looks hand-painted.
- **Motion:** shared animation templates (idle, walk, hop, fly, swim, rest, puff, stalk,
  lunge) that bind to whatever parts a preset has.
- **Data:** a preset is JSON (`content/creatures/*.json`: parts + parameters + behaviour
  template, role, diet, size, danger, drops, population). A new species is new JSON, built
  in code at runtime from the same kit, never a new model file.
- The existing pilots (mossback, gillfinch, luna moth, lampwing, puffhopper, thistlehound)
  and their shared helpers (wings, discs, bake helpers) are the start of the kit: as each is
  finished, factor its unique parts into the kit and express it as a preset.
- Test: a random valid preset must render, animate and stay within the performance budget.

### 18.4 Approval
- New or changed assets are shown to Azia before they go in: a contact sheet (images of
  each asset in the riverbank scene lighting), short clips for animations, and audio
  files for sounds. She says yes, no, or what to change.
- Performance budget per asset type (triangles, texture size, file size) in config;
  Claude Code checks it.


### 18.5 One asset framework (how every asset is made)
Azia (2026-12-15): "make structures that help us work with the game and build on it in
the future". So there is **one way** to make each kind of asset, and new things extend it
instead of starting a new pipeline:
- **Characters and creatures share one kit system.** A *body plan* (hexapod, hopper,
  flutter, bird, swimmer, slug; next a biped for goblins, the Upper Years and settlers) is a
  short declaration in `tools/blender/plans/<plan>.py`: skeleton, morphs, body, bones,
  clips, layers, sockets, parts. `tools/blender/lh/plan.py` builds every plan by the same
  steps into `kit-<plan>.glb`. Shared building blocks (meshes, painting, bakes, rigs,
  shared parts like eyes and feelers) live once in the `lh` library.
- **What a kit offers is read from the kit.** `tools/assets/kits.mjs` reads every built
  kit (its parts, sockets, morphs, coats, layers, clips) and writes
  `src/creatures/plans.gen.js`, adding the hand-written plan data in
  `content/plans/<plan>.json` (random-species recipes, sizes, starting clips) and the plan
  order in `content/plans/index.json`. Nobody types a list of parts twice; a recipe that
  names a part the kit lacks fails the tests.
- **One runtime assembler.** `src/assembly/` turns a kit plus a spec (morphs, layers,
  materials, parts at sockets, size, speed) into a living, animated object.
  `src/creatures/` maps a genome to that spec; characters will map a character sheet to
  it the same way.
  An *individual* (creature DNA, §16.4) is the same path plus `{ dna }`: its genes change the
  spec's colours and sizes, and its quirks are a stub for a lost part, a torn edge or an odd iris on that
  one mesh (`tools/sheet/individuals.html`, contact sheet in `docs/contact-sheets/dna/`).
- **Rules are data.** Ecosystem numbers and variant tiers are in
  `content/rules/ecosystem.json`, validated by `src/creatures/ecosystem.js` (§16.4).
- **One build command.** `assets/manifest.json` lists every asset (how it is built, from
  what, its budget); `npm run assets` rebuilds what changed, checks triangle budgets and
  the licence record of every download. `node tools/assets/build.mjs --check` runs the checks alone (CI).
- **Safety net.** `node tools/sheet/regress.mjs` renders every creature preset and compares
  it with the approved images in `tests/visual/creatures/`; a refactor must not change
  them. After an approved look change, `--update` stores the new images.
- **Tents** (survival.md §16.2, §16.11): `tools/blender/tent.py` → `assets/src/models/tents.glb`
  (asset `tents`) makes the shapes and the claim pieces; Astra repainted the shapes
  (`assets/src/astra/tents/`, made by Azia with Astra, 2026-12, same geometry, door +Z), and
  `tools/assets/tents.mjs` (asset `game-tents`) merges her tents with tent.py's claim pieces into
  `assets/models/tents.glb`. Ridge, dome and lean-to, each a canvas mesh (a greyscale cloth map ×
  greyscale vertex colours, tinted by the settler's canvas colour) and a gear mesh in its own colours,
  so two draw calls a tent, at three levels: camps draw each tent as a `THREE.LOD`
  (`buildTentLOD`) switching at the distances in `content/rules/tents.json` `lod` (20 and 50 m,
  times the tent's scale). `?props=old` loads the pre-repaint build
  (`assets/models/tents-old.glb`) for comparing. `src/world/tents.ts` builds them from the settler record (`buildTent`,
  `setTentLit`), and draws the claim flow (`claimPreview`, `claimMarker`); `clearClaims` empties
  instanced plants inside claimed circles at dawn (in their shaders, up to 64 circles). Shape
  data (footprint, collision, sleep and sit spots, claim radius): `content/rules/tents.json`.
  Contact sheet `docs/contact-sheets/tents/`; approved by Azia as is.
- **Tent furniture** (Astra's, made by Azia with Astra, 2026-12; `assets/src/astra/tent-insides/`): a stool, pantry
  box, food bowl and mat at two levels, packed into `tents.glb` as `inside_<item>[_lod1]`. Her per-shape layout
  (`content/rules/tent-layouts.json`, read by `src/world/tent-layouts.ts`, which also gives `frogSpot()` for the
  tent frog) places them in tent-local metres; `src/world/tentInsides.ts` draws every camp's furniture as one
  instanced mesh per item and level (8 draws at most), lighter past 15 m and gone past 35 m (× the tent's scale).
  Decorative: never solid, no seeded draws. The old tents file (`?props=old`) has none.
- **Claim stake** (Astra's, `assets/src/astra/tent-accessories/`): a 0.36 m wood stake with a pennant in the owner's
  canvas colour, packed into `tents.glb` as `stake_wood|canvas[_lod1|_lod2]` (20 / 50 m). It stands at the middle of
  a claim until dawn, in place of tent.py's flag (the pegs and cord stay), and then beside the tent's door at her
  layout's spot (`claimStake()` in `src/world/tents.ts`). `?props=old` keeps the flag.
- **The cast's tents** (`content/world/npc-tents.json`): Bernardo's and Augie's homes, regular tents drawn like a
  settler's (furniture and stake, no frog) by `src/player/camps.ts`, solid through `shared/npc-tents.ts`.
  Bernardo's stands from the start, Augie's from his arrival.
- **Bridges** (Astra's Batch 3c, game size, made by Azia with Astra; her manifest and checksums in
  `assets/src/astra/batch-3c-bridges/`): `assets/models/bridges/`, built by `tools/assets/bridges.mjs`, drawn by
  `src/world/bridges.ts` at bank A with no turn, levels at 30 and 70 m. B2 has broken and mended models under one
  parent; v1 shows it broken (`setBridgeState`). Walking stays on deckHeight, which her decks match.
- **Bottle homes** (Astra's Batch 3b, made by Azia with Astra; her files, manifest and checksums in
  `assets/src/astra/batch-3b/`): the Upper Years' four homes in landmarks.glb (`upper-years-dwellings-<home>` and its
  glowing `-liquid`), placed by `src/world/landmarkSpots.ts` (HOME_SPOTS), solid r 2.1, on the map as `home-*`
  places (`"flat": false`). Plan B: no walkable deck yet (decisions/2026-12-16-props-bottle-homes.md).

- **Event set dressing** (Astra's Batch 9, made by Azia with Astra; her manifest and checksums in
  `assets/src/astra/batch-9-event-props/`, built by `tools/assets/event-props.mjs` into `assets/models/event-props/`):
  paper-lantern, lantern-pole, lantern-crate, reading-stone, sitting-rock, towel-pile, towel-line and palm-small-a/b/c,
  drawn by `src/world/eventSets.ts` from `content/world/event-sets.json` (stand-ins only if hers can't load), plus the
  tent kit's stools and mats as the reading circle's seats. The palms are solid round their trunk to a settler's height
  (`trunks.json`, measured by the tool). Decisions: 2026-12-17-props-event-sets.md, 2026-12-17-props-event-props-b9.md.
- **Memorial trees** (Astra's Batch 6, made by Azia with Astra; her manifest, rig and checksums in
  `assets/src/astra/batch-6-memorials/`, the 27.6 MB of sources in Drive): `tools/assets/memorials.mjs` builds one
  glb per kin, stage and level into `assets/models/memorials/` (meshopt, every shape key, the 17-bone rig and her
  colour layers kept) plus the atlas they share, `atlas.webp` (6.2 MB in all). `src/world/memorials.ts` draws each
  memorial from the server at its spot: the stage by `memorialStage(growth)`, three levels (25 / 60 m), posed by a
  port of her adapter (`src/world/memorialLook.ts` reads the look), facing the river, plants cleared 1.5 m round,
  not solid; a new stage cross-fades in over 3 s. The hover tag names the life that ended.
- **Tent frog** (Astra's, `assets/src/astra/tent-accessories/`): a 15 cm frog on its own rig, on a lily pad, one per
  standing tent at `frogSpot()` beside the door, at its own size. `assets/models/tent-frog.glb` (`tools/assets/tentFrog.mjs`)
  holds three levels (8 / 20 m) of frog and pad, and her idle, blink, croak and hop clips for each. Only the level on
  screen animates, within 30 m; a new level takes over the clip time. `src/world/tentFrog.ts` draws it; `tentFrogOf()`
  (`src/player/camps.ts`) gives client's frog card the player's own. Not solid. `?props=old` has none.
- **Landmarks** (Astra's Batch 3, made by Azia with Astra, 2026-12; `assets/src/astra/batch-3/`, sources and
  her manifest with SHA256SUMS): `tools/assets/landmarks.mjs` (asset `game-landmarks`) packs the wishing well,
  Bernardo's market stall, the bonfire, the communing-orb stand, the cooking spit and pot, the Forum board and
  the Braid (the arch across the hall trail before Palm Court) into
  `assets/models/landmarks.glb`, three levels each (her switch distances) plus her sockets as `<id>@<socket>`
  nodes. `src/world/landmarks.ts` loads it beside the other models before the world is built and places them
  from `src/world/landmarkSpots.ts` (named places; the dance hearth and orb stand on the glade's DANCE and COMM).
  It draws no seeded random numbers: its glow points are its own, not the shared `glowPts` (each of those takes
  a phase from the stream). The procedural stall 0, dance-fire ring and small orb stay built but hidden; the game's
  flames, fire light and orb colour stay. `src/world/board.ts` uses her Forum board (lamp on the reader's right, as
  delivered) and falls back to board.py's. `?props=old` keeps the procedural look and board.py's board (same solids).
- **People are the same framework (the biped plan).** Settlers, goblins, the Upper Years and
  the cast are presets of `tools/blender/plans/biped.py` (plan data marked `"wild": false`,
  so random species never roll a person). On top of a creature genome a person has a cloth
  palette, `clothes` and `hair` (skinned layers that follow the body's morphs), up to 3
  `keepsakes` on the keepsake sockets (`lapel`, `belt`, `neck_pin`, `keepsake_wrist`), and an
  `expression` (face-only clips `expr_*`, played over any body clip). Face bones and wings
  follow the morphs. After assembly a person is merged into 6–12 meshes
  (`src/assembly/merge.js`): drawing costs per mesh, not per triangle.
  Clothes and hair ride on the body's own morphed surface (`follow_morphs`), and so do the
  surface sockets (hip, pocket, belt, lapel), so very wide or tall people stay dressed. Props a
  person carries only now and then (`"hidden": true` in the preset: a snuff box, cards, a
  lantern by night) stay out of the merge and are switched with `showPart(type, on)`.
  The cast: Bagel is the first (`content/creatures/bagel.json`, sheet in
  `docs/contact-sheets/bagel/`, approved by Azia as is, 2026-12-16).
  Budget (Azia, confirmed): people take at most 4 ms of the 16.7 ms frame with 28 on screen.
  Levels of detail (`src/assembly/lod.js`, settings in `content/plans/index.json` `lod`): each
  person's merged meshes hold levels 0–2 in one index buffer (simplified with meshoptimizer over
  the same vertices); small pieces drop beyond 7 m, glows and eyes never do (without eyes people
  read blank at 16 m); level 3 (past 40 m) is not drawn or animated, and people outside the
  camera's view are not drawn. Callers use `person.update(dt, camera)` instead of
  `mixer.update(dt)`; positions are theirs and always update. Measured with
  `tools/sheet/crowd.html?lod=1` (28 in view; `peopleMs` against the same frames without them):
  about 3.2 ms on High and 2.8 ms on Low (2026-12-16). Not yet for wild creatures.
  Contact sheet: `docs/contact-sheets/biped/`; crowd test: `tools/sheet/crowd.html`.
- How-tos (add a creature, a part, a body plan) are in `tools/blender/README.md` and
  `content/README.md`.
