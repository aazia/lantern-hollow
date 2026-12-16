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

- **Two kinds of reference for every visual piece** (Azia, 2026-12-16): before making a
  creature, character, prop, place or the map, gather (a) similar-looking stylised,
  hand-painted games and art, to match the look, and (b) real-life photos of the real things
  (real fungi, stumps, finches, moths, tents, lanterns, rivers), for believable shape,
  structure, colour and wear. Every contact sheet has a small reference board, "what this is
  drawn from", with each image's source and licence. References are inspiration only: never
  copy a specific game's characters, art or assets. Photos come from free-licence sources
  (Wikimedia Commons and the like), credited on the board; they are never shipped in the game.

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
- **AI-made assets** (only once Azia has approved a tool and its account): logged in
  CREDITS.md under their own heading with the tool and its version or plan, the prompt or
  input image, the date, the output licence on that plan (e.g. Meshy free tier: CC BY 4.0,
  credit "Meshy"), and what we changed. They are a base only: re-meshed to budget and
  repainted through our painted bake and palette like any other asset, so the library keeps
  one style. Never for rigged characters or the parametric creatures; never prompts naming
  another company's characters or art style.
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
  (asset `tents`): ridge, dome and lean-to, each a canvas mesh (greyscale painted detail in
  vertex colours, tinted by the settler's canvas colour) and a gear mesh, so two draw calls a
  tent, plus a LOD1. `src/world/tents.ts` builds them from the settler record (`buildTent`,
  `setTentLit`), and draws the claim flow (`claimPreview`, `claimMarker`); `clearClaims` empties
  instanced plants inside claimed circles at dawn (in their shaders, up to 64 circles). Shape
  data (footprint, collision, sleep and sit spots, claim radius): `content/rules/tents.json`.
  Contact sheet `docs/contact-sheets/tents/`; approved by Azia as is.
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
  Budget (Azia, confirmed): people take at most 4 ms of the 16.7 ms frame with 28 on screen;
  LOD1–3 to build.
  Contact sheet: `docs/contact-sheets/biped/`; crowd test: `tools/sheet/crowd.html`.
- How-tos (add a creature, a part, a body plan) are in `tools/blender/README.md` and
  `content/README.md`.
