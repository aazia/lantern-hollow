---
date: 2026-12-17
session: client
topic: Simone, Lune, Augie and Bernardo get their own looks in the 3D town
files: [docs/design/character-sheets/]
---
Until now only Hank and Bagel had presets; the other four wore the plain settler. Each now has a preset in
content/creatures/<id>.json taken from the preset sketch on their character sheet, in the current people style
(Azia rejected Batch 5 v2 as a style), using only parts the biped kit has today. Where a sheet names something the
kit doesn't have yet, it's left out or swapped for the nearest part (listed in each preset's `about`):
- Simone: no garden gloves or trowel; dragonfly wings → `wings.fae`; scattered flowers → `hat.flower`.
- Lune: no travel pack, ukulele or skates; moth ruff → neckcloth; feathered antennae → `feeler.feather`; moth wings →
  `wings.fae`.
- Augie: no loose pages; long scarf → neckcloth; tuft hair → `combed_forward`; dragonfly wings → `wings.fae`.
- Bernardo: no spectacles or satchel; cardigan → `coat.long`; his book → `book.huge` in a pocket, as Hank's.
Every preset gains `brow.soft` in its hair colour (the settler's parts are replaced whole, and the sketches leave
brows out). The sheets' special animation lists wait for their clips. When the kit gains the missing parts, the
presets take them.
