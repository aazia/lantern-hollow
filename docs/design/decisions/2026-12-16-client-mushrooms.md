---
date: 2026-12-16
session: client
topic: Mushrooms in the game, and names you haven't earned
files: [src/player/fungi.ts, src/ui/items.ts, src/ui/talk.ts, src/ui/actions.ts, src/player/online.ts]
---
- **Spots** from the server's `fungi` (backend2's #306) are drawn as small glowing placeholders, a colour per
  species, until visuals' meshes exist. Within 3 m, A offers "Pick <label>", where the label is what it looks like
  ("Pick a teal mushroom with white warts") or, once Hank has named it for you, "Pick the glowcap". A hunch from
  eating one shows as the action's hint.
- **One way to name an item:** the bag, the A menu, notes and the deal card all go through `itemName`/`theItem`
  (src/ui/items.ts), which prefer the server's `inventory.labels`. An unnamed mushroom never shows its name or its
  description, only what you can tell ("You don't know what this is. Hank might."). Labels are applied before the bag.
- **"Ask what this is"** appears in Hank's talk box while you carry a mushroom; it lists them (by item id) and sends
  `ask`. His answer is an ordinary line; a refusal shows in the box.
- **Stings** ("It stings!") are a note. **Poisoned:** the ghost card uses characters' `deathBy.poisoned` words
  when present, else the plain death words.
- The frog's four mushroom entries (characters') ship with this.
