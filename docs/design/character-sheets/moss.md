# Genome spec: Moss (Lune's companion)

Visual design for the creature generator. Moss is **not** a biped: he's a preset of the
creature generator's **hexapod** plan (the same plan as the mossback and thistlehound), so
the visuals session can turn this into `content/creatures/moss.json`. Field names are the
genome's (`src/creatures/schema.js`, `content/plans/hexapod.json`); anything the kit doesn't
have yet is marked **new**. Who he is: `cast-profiles.md` (Lune, Companion).

**What he is:** a small original creature, Lune's dog in all but species: dog-sized, six soft
legs, a long glowing tail he wags at people he likes, ears like moth wings. Loyal, greedy,
scared of frogs. Inspired by Azia's own dog, not named after him.
**Size:** body length **0.8** (the bottom of the hexapod range), standing about **0.45** tall
at the shoulder next to a settler (1.0): the height of a big dog next to a person.
**Reads as:** a round, fluffy, orange, six-legged dog shape with two big papery ears and a long tail
whose tip glows, always near Lune.

---

## 1. Genome
| Field | Value | Why |
|---|---|---|
| `plan` | `hexapod` | six legs |
| `size` | `0.8` | dog-sized |
| `morphs.long` | `0.1` | a little longer than round |
| `morphs.girth` | `0.25` | soft and chubby |
| `morphs.legs` | `-0.25` | short legs (all six), so he trots |
| `morphs.neck` | `0.2` | can look up at Lune |
| `morphs.head` | `0.6` | a big head: puppy proportions |
| `morphs.snout` | `-0.3` | short, soft muzzle |
| `morphs.tail` | `1.0` | long tail, the main visual |
| `coats` | `[{ "type": "fur", "density": 1, "length": 1.4 }]` | long, very soft fur |
| `pattern` | `{ "type": "freckles", "scale": 5, "contrast": 0.2 }` | faint dusting on the back, like moth scales |
| `glow.strength` | `0.8` | the tail tip |

**Parts**
| Part | Socket | Notes |
|---|---|---|
| `eye.round` | `eyeA` | scale 1.35: big, dark, wet, with two highlights |
| **new** `ear.mothwing` | `head_top` (pair) | broad, soft, papery ears shaped like moth wings, with a faint eyespot; they lift when he's alert and flop when he sulks. Borrow the shape from the flutter plan's `wings.luna`, at ear scale |
| **new** `tail.plume` | `tail_tip` | a long fluffy plume ending in a soft glowing bulb; if the kit prefers, `cap.glow` at `tail_tip` (scale 0.9) on the long tail morph |
| `nose.button` (borrowed from the hopper kit, or **new** for hexapod) | `nose` | a soft dark nose |

No shell, no spines, no teeth layer, no claws: nothing on him is sharp.

## 2. Colour palette
**Orange** (decided by Azia, 2026-12-15): a warm orange dog, close to Lune's burnt-orange coat,
with a cream belly and a pale green-gold tail glow that's his own.

| Key | Hex | Where |
|---|---|---|
| `back` | `#d0783a` | warm orange fur |
| `belly` | `#f4dcc0` | cream belly, muzzle and paws |
| `pattern` | `#a85a2a` | the faint moth-dust freckles, darker orange |
| `accent` | `#f0b080` | ear edges and the inner ear eyespots |
| `coat` | `#e8904a` | fur tips, lighter orange |
| `glow` | `#d8f0a0` | tail bulb: pale green-gold, warm |
| `eye` | `#1e1a22` | near black |

## 3. Animations
Hexapod clips: `idle`, `walk`, `stalk`, `lunge`. Moss uses `idle` and `walk`; `stalk` becomes
his sneaking-up-on-food walk; `lunge` becomes a playful pounce.
**New clips:**
- `wag`: the tail swings and its glow pulses brighter; speed and brightness scale with how much
  he likes who he's looking at (code passes a 0–1 value). The tail is his whole tell.
- `follow`: trotting at Lune's heel, looking up at her (companion behaviour).
- `sniff`, `beg` (sits back on four legs, front two raised), `eat`.
- `sulk`: lying flat by the river, ears flopped, tail glow dim. Plays while Lune is away
  (npcs.md §5.5d).
- `scared_of_frog`: backs away from any tent frog, ears flat, tail tucked, glow flickering.
- `sleep`: curled in a ball on Lune's boots or on top of her in the hammock.
- `glow_breath`: rare: after eating a glowing mushroom, little puffs of glow when he breathes
  ("We're monitoring it").

## 3a. Gait, and what he must never look like
**Gait:** a short-legged trot. The six legs go in two alternating triplets (front-left, middle-right,
back-left, then the other three): an insect's rhythm with a dog's bounce, his body bobbing. Excited, it
breaks into a bouncy gallop; sneaking up on food (`stalk`) he goes low and slow. To sit or beg he folds
the back four legs and raises the front two.

**Never looks like:**
- an Earth dog with two extra legs pasted on: the moth-wing ears, the long glowing tail and the six-leg
  proportions should make him read as alien;
- a plush toy or smooth plastic: painted, textured fur like the other creatures (Azia rejected Astra's
  v2 for being "too toy-like and plastic, too cute and cartoony, too Earth-like");
- anything sharp: no claws, spines, visible teeth or shell;
- anything predator-like: he is never a threat and never huntable.

**Temperament:** loyal, greedy, scared of frogs, sulks when Lune leaves. The tail glow is his whole tell.

## 4. Behaviour notes (for whoever wires him up)
- **A companion, not a wild species:** no ecology, no population, never huntable, never in
  the food web, never a variant target. **Request to visuals and backend:** a
  `companion: true` flag (or equivalent) so the ecosystem and hunting code skip him.
- Follows Lune; stays in the hollow when she's away about half the time (cast-profiles.md),
  and then players can feed him.
- Expeditions: sometimes he "finds the best thing" (a code roll, cast-profiles.md).

## 5. Change over time
- Ageing over Lune's life: grey muzzle (`belly` lightens), slower `walk`, the tail glow
  softer.
- Keepsakes: one, a collar charm (**new** `collar` part at `neck` if the hexapod kit gets a
  neck socket): a token from whichever player feeds him most while Lune is away.

## 6. Preset sketch (creature genome format)
```json
{
  "id": "moss",
  "name": "Moss",
  "plan": "hexapod",
  "size": 0.8,
  "companion": true,
  "morphs": { "long": 0.1, "girth": 0.25, "legs": -0.25, "neck": 0.2, "head": 0.6, "snout": -0.3, "tail": 1.0 },
  "palette": { "back": "#d0783a", "belly": "#f4dcc0", "pattern": "#a85a2a", "accent": "#f0b080",
               "coat": "#e8904a", "glow": "#d8f0a0", "eye": "#1e1a22" },
  "pattern": { "type": "freckles", "scale": 5, "contrast": 0.2 },
  "parts": [
    { "type": "eye.round", "socket": "eyeA", "scale": 1.35 },
    { "type": "ear.mothwing", "socket": "head_top", "scale": 1.0 },
    { "type": "tail.plume", "socket": "tail_tip", "scale": 1.0 },
    { "type": "nose.button", "socket": "nose", "scale": 1.0 }
  ],
  "coats": [ { "type": "fur", "density": 1, "length": 1.4 } ],
  "layers": [],
  "glow": { "strength": 0.8 },
  "anim": { "speed": 1.1, "default": "idle",
            "special": ["wag", "follow", "sniff", "beg", "eat", "sulk", "scared_of_frog", "sleep", "glow_breath"] }
}
```

## 7. For the contact sheet
Turnaround; Moss beside Lune (1.15) and a settler (1.0); `wag` at three brightness levels;
`sulk` by the river at night. **Don'ts:** not a real dog breed; not a mossback (no shell);
nothing sharp; never hurt in any clip.

## 8. Decisions (Azia, 2026-12-15; closed)
- Fur: orange.
