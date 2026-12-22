# Astra briefs: six NPC portraits (neutral, v1)

Status: draft for Azia to run through Astra (PM approval 2026-12-21). One batch, six images. Written by the visuals session.
Why: the minimap and map show initials on amber discs until there is portrait art (decision `2026-12-21-client-astra-ui-hud.md`).

## Shared spec (every portrait)
- One image per character, **256 × 256 px square, transparent background**, PNG. Ask Astra for 1024 and we downscale, so the painting stays clean.
- **Bust:** head and shoulders, facing three-quarters toward the viewer's left, eyes looking at the viewer. Face fills about 65% of the height. Leave about 8% empty margin all round: the client crops to a **disc** (map) and sits it in a **leaf frame** (dialogue), so nothing important may sit in the corners.
- **Expression:** neutral, exactly as each character sheet describes it. Expressions come later.
- **Style:** the same hand-painted, chunky, soft look as the tent frog (Astra's `assets/src/astra/tent-accessories/tent-frog.glb`; paint it the way that frog reads: rounded shapes, painted-in light, a warm rim on one side). Not photoreal, no outline-heavy anime, no Animal Crossing features (sheets §5.8).
- **Light:** warm amber key from the upper left, soft teal fill from the right, a faint glow on the rim. No hard drop shadow, no background scene, no frame.
- **Palette:** use the hex values in each character sheet (section 2). Do not invent new colours.
- **Don't:** text, logos, hands holding props, real people's likeness, gore, a background.
- Show the **silhouette test** is still true when filled black: each one must read as itself.
- The tent frog's own portrait stays as it is (the reference, not part of this batch).

## Reference rule
Each brief names (a) similar-game references, to take only the stated quality, and (b) real photos to look at for the shapes and light. Azia or Astra should pull these themselves; none are bundled.

## 1. Bagel (Hegel the ogre) — `docs/design/character-sheets/bagel.md`
- **Who:** a scholar in ogre form. Sage-olive skin `#8c9a72`, shadow `#5d6b55`, warm flush `#c98670` on nose, ears, cheeks.
- **Shape:** a narrow head on a wide rounded body: show the plum-indigo coat `#3e3358` filling the bottom of the frame like a trapezoid. Slight scholar's stoop, chin down, eyes lifted from under the brow.
- **Face:** very high domed forehead with a receding hairline; ash-grey hair `#cfc6b6` combed forward at the temples; heavy-lidded, pouched eyes under a heavy shelf brow; slate-blue iris `#4a5d7a`, warm sclera `#f3e8d4`; long straight nose, thick at the tip; thin pressed slightly down-turned mouth; jowls; two small worn ivory tusks `#e9dcc0` at the lower lip; small low rounded ears with a few hairs. Looks bored, isn't.
- **Warm rim** `#e6b48a` on the forehead dome, nose and knuckles (no hands in the frame).
- **Game refs:** the weight and kindness of Moss in *Moss*; the stout elders of *Spiritfarer*; shapes and eye-set from *Hollow Knight* elder bugs (only the heavy-lidded calm).
- **Photo refs:** public-domain portrait engravings and paintings of Hegel (high brow, set of the mouth), used for structure only; it must not be a likeness study (sheet §1). Real photos of an old tweed-coated lecturer lit by a window.

## 2. Simone de Bouquet (the fairy) — `simone.md`
- **Who:** small, busy, asymmetric. Pale warm skin `#efd2c2`, flush `#e86a8a` on cheeks and nose tip, pollen freckles `#d89a7e` across the nose and cheeks.
- **Face:** wide-set bright leaf-green eyes `#3f9a6a`, slightly hooded (her "portrait look" when she observes); a quick lopsided mouth, shown neutral but with the corner just ready to lift; small pointed fae ears.
- **Hair:** messy coral-auburn `#b8484a` with an untidy crown of flowers (coral-pink and violet) sticking out at angles; head tilted.
- **Clothes:** dusky rose dress `#c8607a`, stitched-on mismatched leaves `#5f9a48`/`#86b84a`, a marigold ribbon `#f2c14e` at the neck. Wing tips just show behind the shoulders, glassy `#bfe8e0` with a faint oil sheen.
- **Game refs:** the freckled, flower-crowned faces of *Sea of Stars* villagers; the glow in *Ori and the Blind Forest* petals (only the soft glow).
- **Photo refs:** a freckled girl in dappled light; meadow flowers in hair, shot against late-day sun.

## 3. Hank Walden (the goblin) — `hank.md`
- **Who:** tall, narrow, weathered but handsome. Green-brown skin `#7f8f5a`, light `#a3ae78`, shadow `#566440`, flush `#b87a5a` on ear tips and nose.
- **Face:** strong slightly long nose, defined brow, deep-set warm amber eyes `#e0a040` with crow's feet, a small scar through one eyebrow, stubble painted on, a mouth that is neutral but with a hint of the crooked smile (one side higher). Short tousled dark-brown hair `#3a2c24`.
- **Ears:** the long goblin ears, out at an angle, both in frame (the most important shape on him). Cropped by the disc, keep the ear tips inside the 8% margin.
- **Clothes:** oiled leather vest `#7a4a2e`, undyed linen shirt `#c8b48a`, the quiver strap across the chest. The bow tip may peek over one shoulder.
- **Game refs:** the craggy kind faces of *Cult of the Lamb* followers (shape language only); *Tunic*'s soft painted light.
- **Photo refs:** a weathered woodsman, side-lit by a campfire; rabbit and deer ears for how big ears hold a silhouette.

## 4. Lune (the moth-folk wanderer) — `lune.md`
- **Who:** restless, always arriving. Warm pale faintly furred skin `#d8c8b0`, cheek and brow moth-fuzz `#a8957a`, flush `#d89078`.
- **Face:** big near-black eyes `#1e1a22` with two warm lantern highlights each; a wide mouth, neutral but never quite still; soft fuzz along the cheekbones and brows, painted, moth-dusty. Ash-brown wind-blown hair `#5a4a3a`.
- **Antennae:** two feathered antennae, gold-grey `#c8a870`, both fully in frame and inside the margin.
- **Clothes:** a cream fluffy ruff `#f0e6d4` round the neck (ears hide in it), a burnt-orange travelling coat `#c06a3a` with a mismatched patch or two; a hint of folded dusty wing `#b8a888` with an eyespot behind one shoulder.
- **Game refs:** the big-eyed travellers of *Journey* and *Spiritfarer*; *Ori*'s eye highlights.
- **Photo refs:** macro photos of moth antennae and a hawkmoth's face; a traveller in a scarf and a patched coat at dusk.

## 5. Augie Obscura (the fairy director) — `augie.md`
- **Who:** hunched, deadpan, a bit lost on the ground. Night-pale lavender skin `#cfc4cc`, shadow `#9a8c98`, charcoal smudges `#4a4048` on the nose and cheekbones.
- **Face:** the fae face, narrower; big pale-gold eyes `#e8c860` with heavy lids (sleepy, not closed); deadpan mouth, no fangs; dark mussed hair `#2e2a34` sticking up with a pencil tucked behind the left ear; small pointed ear tips ink-stained `#1f2240`.
- **Pose:** head pushed slightly forward as if leaning toward a viewfinder; no frame-making hands in this shot.
- **Clothes:** a long red rumpled scarf `#a83a32` piled up at the neck, a rumpled shirt `#d8ccb4`, a dark waistcoat `#3a3a48`. The smoked-glass wings `#6a5a70` show as dark grey-violet blades behind, warm amber `#e0a060` where the light passes through.
- **Game refs:** the tired film-maker types in *Oxenfree* and *Night in the Woods*; (only the deadpan weight).
- **Photo refs:** a cinematographer's portrait with a viewfinder cap, low light; stage-door tungsten light.

## 6. Bernardo Soares (the Chronicler, of The Forum) — `bernardo.md`
- **Who:** thin, sloping shoulders, tired and kind. Pale indoor skin `#e2c4a8`, shadow `#b8967a`, flush `#d08a78` on nose tip and ear tips.
- **Face:** narrow and long; round wire spectacles, one finger just touching the bridge is optional but no hands in frame; grey eyes `#7a8a98`; a thin mouth that is holding back a smile; one ink smudge `#1f2a4a` on a cheek; dark-brown a bit long unruly hair `#4a3a34`; clean-shaven.
- **Clothes:** a long ink-blue cardigan `#4a5a78` over an off-white frayed collar `#e0d8c8`; the satchel strap across one shoulder.
- **Game refs:** the gentle clerks of *Disco Elysium*'s portraits (hand-painted face with soft edges, not the gritty finish); *Pentiment*'s calm scribes.
- **Photo refs:** a bookshop clerk or a night writer by a lamp; wire-rimmed spectacles catching a window.

## Checks when the images come back
1. They read at 48 px as a disc: each looks like itself with the face's key feature (Bagel's brow, Simone's flowers, Hank's ears, Lune's antennae, Augie's scarf, Bernardo's spectacles).
2. No corner content, transparent background, 256 px after downscale.
3. Colours stay inside the sheet palettes. Then the visuals session builds them into `assets/` with ids passed and the client swaps the initials.
