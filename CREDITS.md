# Credits

Third-party assets used in Lantern Hollow (docs/design/assets.md §18.2).
Licences were checked on each model's Sketchfab page on 2026-12-15.

## Models made for the game

- Giant mushroom models (batch 1): made by Azia with Astra (ChatGPT), 2026-12 (`assets/models/giants/`).
- The Moonbell giant (in place of batch 1's spotted one): made by Azia with Astra (ChatGPT), 2026-12, from Astra's first package (`assets/models/moonbell/`).

## Models (Sketchfab, CC BY 4.0)

Source files are in `assets/src/sketchfab/<folder>/model.glb` (details in SOURCES.json).
Changes: restyled to fit the game (repainted colours, simplified, rescaled) when used.
- **Stylized Lantern** by Izzy (`lamp-post`): https://sketchfab.com/3d-models/a1d81e3e271d47ee8ab7c9a5625eea47, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Free low poly stylized candle** by Scritta (`candle`): https://sketchfab.com/3d-models/57e2176e3b2b473db69c39a05b2ad732, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Stylized Basic Props** by Murat Can ÜNAL (`basic-props`): https://sketchfab.com/3d-models/e40c858864054c968595ccb15c59384d, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Stylized wooden boxes pack** by Mikołaj Michalak (Nillusion) (`wooden-crates`): https://sketchfab.com/3d-models/91157eea8c1e4c159db0d81df5419cbb, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Cutesy Styled Wizard Themed Props** by Terran Orion (`wizard-props`): https://sketchfab.com/3d-models/1fdd03ce21d049f6ab1934b314fb7fbc, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Ghibli-esque rocks** by erinnorris (`rocks-soft`): https://sketchfab.com/3d-models/d3b0c4ba2571498ea4d1e02ae8ef6cd3, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Mossy Rock** by Juliaaa (`mossy-rock`): https://sketchfab.com/3d-models/3406cbca74b2468a85188d15ba2d8e86, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Free Pack - Wood Logs** by PolyOne Studio (`wood-logs`): https://sketchfab.com/3d-models/0d4e1fca88e9470f81041901c5f16683, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)
- **Stylized Fence** by Mr. Compotchino (`fence`): https://sketchfab.com/3d-models/9d8ce953d9414a07b974af8629dda93a, licence [CC Attribution](http://creativecommons.org/licenses/by/4.0/)

## Made for the game

- Tent repaints: made by Azia with Astra (ChatGPT), 2026-12. The ridge, dome and lean-to (each at three levels of
  detail) in `assets/src/astra/tents/`, repainted on the game's own tent shapes (tools/blender/tent.py);
  merged into `assets/models/tents.glb` by `tools/assets/tents.mjs`.
- Chess boards and pieces: made by Azia with Astra (ChatGPT), 2026-12. The Heartwood board and the Bone Garden,
  each with twelve piece designs (54 files with their levels of detail) in `assets/models/chess/`; manifest and
  Astra's validation in `assets/src/astra/chess/`.
- Bottle homes (Batch 3b): made by Azia with Astra (ChatGPT), 2026-12. The Upper Years' four homes (orb-keeper,
  planter, bringer, eldest; three levels of detail each) in `assets/src/astra/batch-3b/`, merged into
  `assets/models/landmarks.glb` by `tools/assets/landmarks.mjs`.
- Event props (Batch 9): made by Azia with Astra (ChatGPT), 2026-12. The paper lantern, lantern pole, lantern crate,
  reading stone, sitting rock, towel pile and line, and three small palms (Mooncup, Riverfall, Spires), three levels of
  detail each, built into `assets/models/event-props/` by `tools/assets/event-props.mjs` (her manifest and checksums in
  `assets/src/astra/batch-9-event-props/`).
- Bridges, game size (Batch 3c): made by Azia with Astra (ChatGPT), 2026-12. The fallen stem, the goblin plank
  bridge (broken and mended) and the root arch, three levels of detail each, built into `assets/models/bridges/` by
  `tools/assets/bridges.mjs` from her files (kept in Drive; her manifest and checksums are in
  `assets/src/astra/batch-3c-bridges/`).
- Memorial trees (Batch 6): made by Azia with Astra (ChatGPT), 2026-12. Six kin × four stages × three levels of
  detail, rigged, built into `assets/models/memorials/` by `tools/assets/memorials.mjs` from her files (kept in
  Drive; her manifest, rig and checksums are in `assets/src/astra/batch-6-memorials/`).
- Tent frog and its lily pad: made by Azia with Astra (ChatGPT), 2026-12. The rigged frog (idle, blink, croak and hop
  clips) and pad, three levels each, in `assets/src/astra/tent-accessories/`; merged into `assets/models/tent-frog.glb`
  by `tools/assets/tentFrog.mjs`.
- Claim stake: made by Azia with Astra (ChatGPT), 2026-12. Three levels of detail in
  `assets/src/astra/tent-accessories/`, merged into `assets/models/tents.glb` by `tools/assets/tents.mjs`.
- Tent furniture: made by Azia with Astra (ChatGPT), 2026-12. The stool, pantry box, food bowl and mat (each at two
  levels of detail) in `assets/src/astra/tent-insides/`, with her layouts in `content/rules/tent-layouts.json`;
  merged into `assets/models/tents.glb` by `tools/assets/tents.mjs`.
- Batch 3 landmarks: made by Azia with Astra (ChatGPT), 2026-12. The wishing well, Bernardo's market stall, the
  bonfire, the communing-orb stand and the cooking spit and pot, the Forum board and the Braid (each at three levels of detail) in
  `assets/src/astra/batch-3/`; merged into `assets/models/landmarks.glb` by `tools/assets/landmarks.mjs`.

## Quotations (the townsfolk's quote banks)

Real passages the townsfolk may quote word for word (content/cast/quotes/, npcs.md §5.2). Each was checked
against the source text. Public-domain texts are from Project Gutenberg; translations are the public-domain ones named.
- Algernon Charles Swinburne, *"Hermaphroditus", in Poems and Ballads (First Series)* (1866). Project Gutenberg eBook #35402.
- David Hume, *An Enquiry Concerning Human Understanding* (1748). Project Gutenberg eBook #9662.
- F. Scott Fitzgerald, *This Side of Paradise* (1920). Project Gutenberg eBook #805.
- Georg Wilhelm Friedrich Hegel, *Lectures on the History of Philosophy, vol. 1 (Introduction)* (1833), translated by Elizabeth S. Haldane. Project Gutenberg eBook #51635.
- Georg Wilhelm Friedrich Hegel, *Lectures on the Philosophy of History (Introduction)* (1837), translated by J. Sibree. Project Gutenberg eBook #12351.
- Georg Wilhelm Friedrich Hegel, *Philosophy of Mind (Encyclopaedia, Part III)* (1830), translated by William Wallace. Project Gutenberg eBook #39064.
- Georg Wilhelm Friedrich Hegel, *The Introduction to Hegel's Philosophy of Fine Art* (1835), translated by Bernard Bosanquet. Project Gutenberg eBook #46330.
- Georg Wilhelm Friedrich Hegel, *The Logic of Hegel (Encyclopaedia, Part I)* (1830), translated by William Wallace. Project Gutenberg eBook #55108.
- Georg Wilhelm Friedrich Hegel, *The Philosophy of Law (selections on the State)* (1821), translated by J. Loewenberg. Project Gutenberg eBook #12351.
- George Eliot, *Middlemarch* (1871). Project Gutenberg eBook #145.
- Gertrude Stein, *Tender Buttons* (1914). Project Gutenberg eBook #15396.
- Henri Bergson, *Time and Free Will* (1910), translated by F. L. Pogson. Project Gutenberg eBook #56852.
- Henry David Thoreau, *Walden* (1854). Project Gutenberg eBook #205.
- Henry James, *The Portrait of a Lady (New York Edition, vol. 1)* (1908). Project Gutenberg eBook #2833.
- Immanuel Kant, *The Critique of Pure Reason* (1855), translated by J. M. D. Meiklejohn. Project Gutenberg eBook #4280.
- Jane Austen, *Persuasion* (1817). Project Gutenberg eBook #105.
- José Rizal, *The Social Cancer (Noli Me Tangere)* (1912), translated by Charles E. Derbyshire. Project Gutenberg eBook #6737.
- Leo Tolstoy, *Resurrection* (1900), translated by Louise Maude. Project Gutenberg eBook #1938.
- Leonardo da Vinci, *The Notebooks of Leonardo da Vinci* (1888), translated by Jean Paul Richter. Project Gutenberg eBook #5000.
- Marcel Proust, *Swann's Way (Remembrance of Things Past, vol. 1)* (1922), translated by C. K. Scott Moncrieff. Project Gutenberg eBook #7178.
- Novalis (Friedrich von Hardenberg), *Aphorisms, in The German Classics of the Nineteenth and Twentieth Centuries, vol. 4* (1913), translated by Frederic H. Hedge. Project Gutenberg eBook #12060.
- Novalis (Friedrich von Hardenberg), *Henry of Ofterdingen: A Romance* (1842), by an anonymous translator (Cambridge: John Owen). Project Gutenberg eBook #31873.
- Plato, *The Republic* (1871), translated by Benjamin Jowett. Project Gutenberg eBook #1497.
- René Descartes, *Discourse on the Method* (1850), translated by John Veitch. Project Gutenberg eBook #59.
- William Henry Fox Talbot, *The Pencil of Nature* (1844). Project Gutenberg eBook #33447.
- William Shakespeare, *The Tempest* (1623). Project Gutenberg eBook #1540.

Short quotations from works still under copyright, used within npcs.md §5.2's limits (under two sentences each, at most five
per author, checked against a copy Azia owns; all can be switched off together in config):

- Viktor E. Frankl, *Man's Search for Meaning* (1959), translated by Ilse Lasch. 3 short quotations.
- bell hooks, *All About Love: New Visions* (2000). 3 short quotations.

## Animation (CC0)

- **Universal Animation Library [Standard]** by Quaternius (https://quaternius.com), CC0 (public domain; credit
  given anyway). Ten clips for our biped, retargeted and lean-damped by `tools/blender/retarget.py` into
  `tools/blender/clips/ual-biped.json`: sit_enter, sit_exit, sit_talk, interact, pick_up, kneel_fix, swim, swim_idle,
  torch_idle, crouch_walk (plus ual_sit, ual_talk, ual_crouch, baked for comparison and not in the kit). The library
  itself is not kept in the repo.

No CC-BY-NC assets so far (they would be flagged here, to replace if the game ever becomes commercial).

## Reference images on contact sheets (not in the game)

Real-life photos and paintings shown only on `docs/contact-sheets/*/ref/` as "what this is drawn
from" boards (assets.md §18.1a). Inspiration only; nothing in the game copies them. All from
Wikimedia Commons, licences checked on each file page on 2026-12-16.
- **Knife with Sheath, Belt and Chopsticks**, The Metropolitan Museum of Art, 36.25.1007a–d (hank): CC0
- **Longbows** by Richard Webb, geograph.org.uk 542824 (hank): [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)
- **At the Camp—Spinning Yarns and Whittling** by Eastman Johnson, The Met 2010.86 (hank): CC0
- **Sus scrofa tracks** by James Lindsey (hank): [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
