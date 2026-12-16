# Genome spec: the tent frog

Visual design for the creature generator. The tent frog is **not** a biped: it's a preset of
the creature generator's **hopper** plan (round hoppers on big hind feet, like the
puffhopper), so visuals can turn this into `content/creatures/tent-frog.json`. Field names
are the genome's (`src/creatures/schema.js`, `content/plans/hopper.json`); anything the kit
doesn't have yet is marked **new**. Who it is: npcs.md §5.9, cast-profiles.md (The tent frog).

**What it is:** a tiny, scripted (no AI) frog that lives by **every** player's tent: one frog
per tent, each its own. Earnest, a bit pompous, croaks between sentences, the happiest
creature in the hollow, and immune to the awakening. The player can name theirs.
**Size:** body length **0.15** next to a settler (1.0): it sits comfortably in a settler's
hand. This is below the hopper plan's random range (0.5–1.1), so the preset needs the
genome's own size, not a random draw (the schema's limits allow 0.05–5).
**Reads as:** a round little frog on a lily pad by the tent flap, chest out, with two big
golden eyes on top and faintly glowing toes.

---

## 1. Genome
| Field | Value | Why |
|---|---|---|
| `plan` | `hopper` | big hind feet, hops |
| `size` | `0.15` | tiny |
| `morphs.round` | `0.7` | a round, satisfied body |
| `morphs.long` | `-0.3` | short |
| `morphs.legs` | `0.4` | strong hind legs for the hop |
| `morphs.head` | `0.5` | a big head |
| `morphs.snout` | `-0.7` | a wide, flat frog mouth, no snout |
| `morphs.tail` | `-1.0` | no tail |
| `coats` | `[]` | smooth, glossy skin |
| `pattern` | `{ "type": "spots", "scale": 6, "contrast": 0.35 }` | |
| `glow.strength` | `0.4` | toe pads only |

**Parts**
| Part | Socket | Notes |
|---|---|---|
| `eye.round` | `eyeA` | scale 1.5, set high on the head (frog eyes) |
| `nose.button` | — | none: frogs don't need it |
| **new** `toe.glow` | `foot` | four tiny glowing toe pads per foot: the hollow twist that makes it a hollow frog, not an Earth one |
| **new** `throat.sac` | `cheek` (under the chin) | inflates on `croak`; the hopper's `puff` clip already does a whole-body puff, so a throat-only variant is enough |

## 2. Colour palette and per-tent variation
Every tent's frog is a little different, so a player's frog is *theirs*. Code picks one
variant per tent from a fixed range when the frog first appears (seeded by the tent id), and
it never changes after.

| Key | Default | Variation range |
|---|---|---|
| `back` | `#5fa86a` | pond greens to teal: `#4a9a5a` … `#4aa8a0`, or a rare olive `#8a9a4a` |
| `belly` | `#f0e6b8` | cream to pale yellow |
| `pattern` | `#3a6a48` | darker spots; spot scale 4–8 |
| `accent` | `#f0a080` | salmon throat sac (matches the gill undersides in look.png) |
| `glow` | `#d0ff9a` | toe pads: lime to pale teal |
| `eye` | `#e8c040` | gold; rarely copper `#d88a40` |

## 3. Animations
Hopper clips: `idle`, `hop`, `puff`. **New clips** (all short; the frog is scripted):
- `intro`: the first time a tent goes up: hops out of the grass, lands on the lily pad,
  chest out, one croak (npcs.md §5.9).
- `croak`: throat sac inflates (between sentences in the help menu).
- `lecture`: chest out, chin up, one front foot raised as if pointing at a diagram: the
  pompous pose while answering.
- `nod`: a satisfied slow blink and nod ("Next question.").
- `catch_fly`: tongue flick, gulp, smug blink.
- `settle`: shuffles on the lily pad, closes its eyes in bliss.
- `welcome_home`: a small hop toward the player when they come back to the tent (the context
  tip moment).
- `sleep`: eyes shut, rising and falling, on the lily pad.

**Never:** no glitch, scared or awakening animation. While the town awakens and the world
starts breaking (living-npcs.md §14.13), the frog stays perfectly normal. **Request to
visuals:** exclude the frog from the glitch and breakage effects.

## 4. Props (world, not genome)
- **Lily pad** by the tent flap (a small world prop placed with the tent, a puddle under it).
- **A name** chosen by the player: no visual, shown in the help menu's title.

## 5. Change over time
- **None, on purpose.** The frog doesn't age, change, or awaken. That's the joke and the
  comfort.
- After a player's final death (§16.6), their old frog may be found near the memorial tree
  (same variant, same name); the new settler's new tent gets a new frog that doesn't know
  them.

## 6. Preset sketch (creature genome format)
```json
{
  "id": "tent-frog",
  "name": "Tent frog",
  "plan": "hopper",
  "size": 0.15,
  "companion": true,
  "variants": "per-tent palette from the ranges in docs/design/character-sheets/tent-frog.md §2",
  "morphs": { "round": 0.7, "long": -0.3, "legs": 0.4, "head": 0.5, "snout": -0.7, "tail": -1.0 },
  "palette": { "back": "#5fa86a", "belly": "#f0e6b8", "pattern": "#3a6a48", "accent": "#f0a080",
               "glow": "#d0ff9a", "eye": "#e8c040" },
  "pattern": { "type": "spots", "scale": 6, "contrast": 0.35 },
  "parts": [
    { "type": "eye.round", "socket": "eyeA", "scale": 1.5 },
    { "type": "toe.glow", "socket": "foot", "scale": 1.0 },
    { "type": "throat.sac", "socket": "cheek", "scale": 1.0, "mirror": false }
  ],
  "coats": [],
  "layers": [],
  "glow": { "strength": 0.4 },
  "anim": { "speed": 1.0, "default": "idle",
            "special": ["intro", "croak", "lecture", "nod", "catch_fly", "settle", "welcome_home", "sleep"] }
}
```

## 7. For the contact sheet
Six variants side by side; the frog in a settler's hand for scale; `lecture` and `croak`;
the frog next to Moss (who is scared of it). **Don'ts:** no hats, monocles or clothes (its
pomposity is in the pose); not a cartoon mascot with human teeth; never glitches.

## 8. Decisions (Azia, 2026-12-15; closed)
- Each tent's frog has its own colours, set once per tent (§2).
