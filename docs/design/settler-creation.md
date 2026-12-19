# Lantern Hollow — Settler creation (the player's character)

Part of the design docs. Expands accounts.md §17, step 5 ("Create your settler"). Every
choice here is a **parameter of the shared biped body plan** (`content/plans/biped.json`), the
same plan the cast, the goblins and the Upper Years are presets of (npcs.md §5.8,
`docs/design/character-sheets/`). A finished settler **is** a biped preset, saved with the
account, checked by the same schema (`sanitizeGenome`, which clamps every value), and
validated on the server.

Items marked **[DEFAULT, Azia to confirm]** are usable defaults until Azia decides.

---

## 1. Principles
- **Cosmetic only.** No choice changes stats, speed, reach, hunger, skills or how NPCs score
  you. Wings and antennae are decoration: no flying, no advantage. (decided by Azia 2026-12-15)
- **Always readable and always in the look.** Ranges are clamped so every settler keeps the
  chibi proportions (big head, short body), reads clearly at a distance, and sits inside the
  look.png palette. No choice can make a settler tiny, giant, invisible or photoreal.
- **Never a copy of the cast.** The cast's signature parts are reserved (§9), so no player
  looks like Simone, Lune, Augie or Bagel.
- **Quick by default, deep if you want.** A "Surprise me" button fills every step with a good
  random settler; each step can be skipped. The whole flow takes under two minutes if you
  just click through.
- **Mouse for UI** (CLAUDE.md §3): sliders, swatches and buttons; number keys pick options;
  the cursor never hides.

## 2. The flow (one screen per step, live 3D preview on the right)
(Azia, 2026-12-17, first-session brief. It overrides the choices described in §3–§8 and §10–13 wherever they differ.)
1. **Skin and eyes** (and cursor size)
2. **Hair** (style and colour)
3. **Clothes** (and their colours)
4. **Your tent** (shape and canvas; the preview shows the tent)
5. **Name** (letters, spaces and hyphens; problems show in a popup with the name field), then "Enter the hollow".

**Fixed for everyone:** drifter; size 1; the longest legs and arms, slender, the smallest shoulders, no belly, regular
hands, upright; a neutral face, no freckles; one glow; no keepsake; no "drifted from" or "leaving behind". Drag to turn
the preview; nothing turns on its own.

## 3. Kin (species family)
Six kin (decided by Azia 2026-12-15), each a starting set of parts and morph ranges on the same biped. All
drifters, all newcomers.

| Kin | Parts it adds | Morph ranges it opens | Notes |
|---|---|---|---|
| **Drifter** | `ear.round` | the standard ranges | the plainest; closest to "human-like", like Bernardo |
| **Fae-touched** | `ear.fae`; optional small `wings.fae` at scale 0.5–0.7 | `slender` up to 0.6 | wings are small and petal-like (never Simone's dragonfly blades, never warden size) |
| **Goblin-kin** | `ear.goblin` | `nose_length` up to 0.8, `hand_size` up to 0.6 | settler-sized (1.0), not a cave goblin (0.85) |
| **Moth-kin** | thin `feeler.whip`-style antennae (**new** `antennae.thin`); optional short dusty cape wings (`wings.moth` at scale 0.6) and a small ruff | `eye.almond` scale up to 1.3 | Lune's broad feathered antennae and pack stay hers |
| **Ogre-kin** | `ear.ogre`; optional `tusk.small` (scale 0.6–0.8) | `girth`, `belly`, `shoulders`, `hand_size`, `brow` up to 0.8 | settler height (0.92–1.08): broad, not tall; Bagel's 1.7, velvet cap and Hegel face stay his |
| **Bat-kin** | **new** `ear.bat.small`; optional small `wings.bat` at scale 0.6 | `nose_length` down to -0.6, `stoop` up to 0.3 | wings are decoration (no hanging upside down, no flight); Augie's long red scarf stays his; no cast member is a bat |

## 4. Body
| Choice | Parameter | Range | Default |
|---|---|---|---|
| Height | `size` | 0.92 – 1.08 | 1.0 |
| Build | `slender` / `girth` (one slider, slender ↔ sturdy) | slender 0…0.6, girth 0…0.6 | 0 |
| Belly | `belly` | 0 … 0.5 | 0 |
| Shoulders | `shoulders` | -0.3 … 0.5 | 0 |
| Leg length | `leg_length` | -0.2 … 0.3 | 0 |
| Arm length | `arm_length` | -0.1 … 0.3 | 0 |
| Hands | `hand_size` | 0 … 0.4 (goblin-kin 0.6) | 0 |
| Posture | `stoop` | 0 … 0.3 | 0 |

`head` is not a choice: it stays at the settler default so every player keeps the chibi head.
`age` is not a choice: every settler arrives as a young adult (decided by Azia 2026-12-15).
Height range 0.92–1.08 (decided by Azia 2026-12-15).

## 5. Face
| Choice | Parameter | Options / range |
|---|---|---|
| Eyes | `eye.almond` scale | 0.9 – 1.3 |
| Eye shape | lid default (the `lid` bones) | open / soft / sleepy (3 presets) |
| Brow | `brow` | -0.3 … 0.6 |
| Nose | `nose_length` | -0.5 … 0.5 (goblin-kin to 0.8) |
| Forehead | `forehead` | -0.3 … 0.5 |
| Cheeks | `jowls` | -0.3 … 0.3 |
| Ears | the kin's ear part, scale | 0.8 – 1.2 |
| Freckles / markings | `pattern` | none, freckles, spots (soft), and contrast 0 – 0.4 |
| Resting face | default expression | neutral, pleased, sceptical, interested (the shared `expr_*` set) |

Our own face style (npcs.md §5.8): no Animal Crossing dot-and-bean faces or noses.

## 6. Colours
Every colour comes from a **curated swatch set** drawn from look.png (about 16 per group), with
an optional **free picker clamped** to the hollow's saturation and brightness range, so a
settler never looks washed out or neon. (decided by Azia 2026-12-15)

| Group | Genome keys | Swatches include |
|---|---|---|
| Skin | `back`, `belly` (auto-lightened), `pattern` (auto-darkened) | pale warm, deep brown, sage, lavender, blue-grey, olive, rose, sand, and the kin's own tints (goblin greens, moth greys) |
| Flush | `accent` | coral, rose, salmon, mauve |
| Eyes | `eye` | amber, leaf green, slate, near-black, gold, violet, teal |
| Hair | hair colour | black, browns, auburn, copper, ash, white, plus fantasy: moss green, lavender, teal |
| Glow | `glow` (lantern, wing tips, antennae) | warm only: amber, candle, peach, pale gold, soft green-gold |

Skin and flush keep enough contrast with the teal night haze that every settler reads at
night (checked by the preview's dusk lighting).

## 7. Hair
`hair.type` from the biped kit: `short`, `bun`, `long`, or none; **requested new styles**:
`braids`, `curls`, `tuft`, `cropped`, `ponytail`. Colour from §6.

## 8. Clothes
Up to six garments (the schema's limit), each tinted from the six cloth slots. Defaults are a
simple traveller's outfit.

| Slot | Options (biped kit names; **new** = requested) | Default |
|---|---|---|
| Top (`mid`) | `tunic`, `dress.wrap` | `tunic` |
| Over (`outer`) | none, `cloak`, `coat.long` (short or long), `waistcoat`, `apron`, **new** `cardigan`, **new** `jacket` | `cloak` |
| Lower (`lower`) | `trousers`, **new** `skirt`, **new** `shorts` | `trousers` |
| Feet (`feet`) | `boots`, barefoot | `boots` |
| Neck (`neck`) | none, `neckcloth`, **new** `ribbon.neck`, **new** `scarf` (short) | none |
| Head | none, `hood`, **new** `hat.soft`, **new** `headband` | none |
| Lining (`lining`) | the colour of linings, straps and the bag | auto |

Cloth colours: the same swatch-plus-clamped-picker rule as §6.

## 9. One small thing (the accessory) and keepsakes
- Choose **one** small accessory to arrive with: a feather, a smooth stone, a flower, a
  ribbon on the wrist, or a tiny bell (keepsake parts on `lapel`, `neck_pin` or
  `keepsake_wrist`). It's the one thing you brought from wherever you drifted from.
- **Keepsakes grow with play** (the same idea as the cast's, character sheets §8–9): gifts
  from NPCs and friends can be worn on the free keepsake sockets (up to 4), chosen by the
  player (decided by Azia 2026-12-15).
- **Reserved, never offered to players:** `wings.dragonfly` and `flowers.scatter` (Simone),
  `antennae.feather`, `pack.travel` with `ukulele` and `skates` together (Lune), Augie's
  `scarf.long` in red and smoked-glass wings, Bagel's `cap.velvet` and full-size tusks, the bow
  on the back (Hank), `staff.warden` and warden-size wings. (Ogre-kin and bat-kin get smaller
  versions of the ogre and bat parts, §3.)

## 10. Your tent
The tent is a world prop (owned by visuals), but its look is chosen here, and it's the first
thing other players see of you. **At settler creation you choose only the shape and the
canvas colour** (decided by Azia 2026-12-15); everything else comes later, through skills
and decorations (survival.md §16.2, "your camp grows later").

| Choice | Options |
|---|---|
| Shape | ridge tent, round dome, lean-to with an awning |
| Canvas | swatches: undyed, moss, rust, plum, teal, ochre |

**Later, not at creation** (ideas for the decorations list): trim and patches (a patch or
two, a stitched border), a pennant, the lantern's glow colour (warm range, §6), a doorstep
(a mat, a stone, a few flowers).

**Not chosen:** the **tent frog** (npcs.md §5.9) appears when the tent first goes up, in a
colour variant seeded from the tent (`character-sheets/tent-frog.md`), and you name it then.

## 11. Name, and where you drifted from
- **Name:** unique in the world (checked), 2–20 characters, letters, spaces, apostrophes and
  hyphens; checked against a blocklist; never a cast name.
- **Where you drifted from:** one line, up to 80 characters, that NPCs may ask about. It is
  **untrusted player text** (security.md §15): stored as data, never as instructions, passed
  to prompts only inside the usual delimiters, and filtered for real-world identifying
  details (wellbeing and privacy, §16.10).


## 11a. What are you leaving behind? (Azia, 2026-12-15; for the ancient hall)
- One quiet, optional question on the name screen, below "where you drifted from": *"What are
  you leaving behind?"* One line, up to 120 characters, skippable. No explanation is given.
- **Private and never used in v1:** it is never shown again, never sent to any prompt and never
  read by an NPC. It is kept for the ancient hall (hall/ancient-hall.md §2a, after launch), where it
  becomes what the player finds in their room. Untrusted player text, stored as data only
  (security.md §15), with the same filtering as "where you drifted from".
- **Asked again at each rebirth** (§13): each life's answer is kept with that life, so a player
  can one day find the rooms of their past lives.
- Stored with the life on the server, not in the preset.

## 12. What gets saved
The settler is saved as a biped preset, the same shape as the cast's:
```json
{
  "id": "settler-<account-id>-<life>",
  "plan": "biped",
  "size": 1.0,
  "kin": "moth-kin",
  "morphs": { "slender": 0.3, "leg_length": 0.1, "brow": 0.1, "nose_length": -0.2 },
  "palette": { "back": "#d8c8b0", "belly": "#ebdcc4", "pattern": "#a8957a", "accent": "#d89078",
               "glow": "#ffc070", "eye": "#3a6a5a" },
  "cloth": { "outer": "#6a5a40", "mid": "#e8dcc0", "lower": "#3a4a5a", "feet": "#4a3a30",
             "neck": "#c06a3a", "lining": "#6a5a40" },
  "clothes": [ { "type": "tunic", "colour": "mid" }, { "type": "cloak", "colour": "outer" },
               { "type": "trousers", "colour": "lower" }, { "type": "boots", "colour": "feet" } ],
  "hair": { "type": "short", "colour": "#4a3a2a" },
  "parts": [ { "type": "eye.almond", "socket": "eye", "scale": 1.15 },
             { "type": "antennae.thin", "socket": "head_top", "scale": 1.0 } ],
  "keepsakes": [ { "type": "keepsake.feather", "socket": "lapel" } ],
  "pattern": { "type": "freckles", "scale": 6, "contrast": 0.2 },
  "expression": "pleased",
  "tent": { "shape": "dome", "canvas": "#6a8a5a", "trim": "patches", "pennant": "#c06a3a",
            "lantern": "#ffc070", "doorstep": "flowers" }
}
```
- The server rejects anything outside the ranges here or any reserved part (§9); the client
  only offers what's allowed. Clamping happens in the shared schema (backend owns the zod
  version).
- `anim.speed` is always 1.0 for players (cosmetic-only rule).

## 13. After a final death: a new person
After a final death (survival.md §16.6) the player goes through this flow again (accounts.md
§17). **You become a new person**, but the look is a **free choice** (decided by Azia 2026-12-15): the
previous life's settler is offered as a starting point, and the player may keep it exactly,
change it, or start fresh. The name must be new (unique in the world). NPCs may get a faint
déjà vu (§16.6). The new tent
gets a new frog.

## 14. Accessibility
- Every step works with the mouse and number keys; sliders also take arrow keys when focused.
- Swatches have names (for screen readers and colour-blind players), and the preview has a
  daylight / dusk toggle.
- "Reduced motion" stops the preview's turntable.
- Cursor size setting (normal / big / huge) is offered on the first screen (CLAUDE.md §3).

## 15. Requests to other areas
- **Visuals:** the new parts and garments marked **new** above (hair styles, `antennae.thin`,
  `ear.bat.small`,
  `cardigan`, `jacket`, `skirt`, `shorts`, `ribbon.neck`, `scarf`, `hat.soft`, `headband`,
  the bell keepsake); the tent as a parametric prop with the §10 options; a creation preview
  scene.
- **Backend:** the settler record (§12) in the account, server-side validation of ranges and
  reserved parts, the name uniqueness check, and treating "where you drifted from" as
  untrusted text.

## 16. Decisions (Azia, 2026-12-15) and what's still open
- Decided: cosmetic only; six kin (adding ogre-kin and bat-kin); height 0.92–1.08; swatches
  plus a clamped picker; players wear gifts as keepsakes; a new life may look the same as the
  old one; the tent is only shape and canvas colour at creation (§10); `age` is fixed at
  young adult (§4).
- Nothing open.
