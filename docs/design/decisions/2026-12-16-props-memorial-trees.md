# Memorial trees in the world

Where a settler died for good, Astra's memorial tree (Batch 6, made by Azia with Astra) now grows in the world.
Before this, only the map showed them.

- **Which tree:** her model for the dead life's kin and the stage of its growth (`memorialStage`, PR #399).
- **Posing:** a TypeScript port of her reference adapter, read and never run. The person's shape shows more as the
  tree grows: none in a seedling, 0.4 in a sapling, 0.8 in a young tree, all of it when mature. Her rig's ranges,
  bone stretches and stoop, and the top kept at her four metres all apply.
- **Size:** growth × size, so a seedling is 0.32 m and a mature tree 4 m. It faces the river.
- **Changing stage:** the new tree fades in over the old one for 3 s; the seedling is walkable.
- **Not solid:** people walk up to grieve. Plants are cleared 1.5 m round each tree.
- **Name:** the hover tag says "In memory of {name}", as plain text.
- **Before the server sends the shape** (Azia, 2026-12-16): a plain tree of the dead life's kin, or drifter if it's
  unknown. That means size 1, neutral morphs, no crown and no accents, and never anything from a later life. Kin and
  shape come from backend1's change to the memorials message. Until then the message is stripped of extra fields,
  so every tree is a plain drifter.
- **Hair:** her five crowns are none, short, long, bun and combed_forward. The settler's newer hair types take the
  nearest: braids and ponytail are long, curls and cropped are short, and tuft is combed_forward.
- **Not yet:** her optional accents (ear, wing, antennae, tusk and ruff buds) come with the shape. Her day/night
  colour blend isn't wired either: the trees keep her painted dusk colours.
- **Storage** (PM and Azia, 2026-12-16): only the built trees (6.2 MB) and her manifest, rig and checksums are in the
  repo. Her 27.6 MB of sources stay in Drive, and the build tool checks them against the sums.
- **Tents are kept about 1.5 m off memorial trees** (Azia, 2026-12-16). That's backend1's placement check, not this
  change.
