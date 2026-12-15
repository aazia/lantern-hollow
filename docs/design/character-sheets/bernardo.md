# Character sheet: Bernardo Soares (the Chronicler)

Visual design for the body-plan builder. Who he is: `cast-profiles.md` (Bernardo) and
`voices/bernardo.voice.md`. Base form and rules: npcs.md §5.8, art direction CLAUDE.md §4.
Names are the biped plan's; anything the kit doesn't have yet is marked **new**.

**Kind:** preset of the shared **biped** body plan. A human-like drifter: the closest of the
cast to a player settler, which suits him (he watches the others).
**Height:** **1.1** × player settler, but slight: he looks smaller than he is.
**Reads as, from across the river:** a narrow, stooped figure in a long cardigan with a
satchel, a pale glint of spectacles, and a warm cooking fire behind him.

---

## 1. Silhouette and proportions
| | Settler (1.0) | Bernardo |
|---|---|---|
| Total height | 1.0 | 1.1 |
| Head / total | ~0.48 | ~0.46 (settler head, very slightly smaller) |
| Build | soft | narrow: `slender 0.6`, `shoulders -0.4` (sloping) |
| Posture | upright | `stoop 0.35`: a reader's and writer's curve |
| Arms / hands | stubby | settler length, long thin fingers (`hand_size 0.1`) |
| Legs | stubby | `leg_length 0.2` |

- **Silhouette test:** filled black: thin, sloping shoulders, the satchel's bulge on one hip,
  a pencil sticking up from behind one ear, the cardigan hanging past his knees. Simone's
  flowers and wings, Hank's ears and bow, Bagel's bulk, Lune's antennae, Augie's cape: his is
  the plainest shape, on purpose.
- **Face:** our settler face, narrow and long; round wire spectacles he pushes up with one
  finger; tired, kind, grey eyes; a thin mouth that holds back a smile; ink smudge on one
  cheek more days than not. Clean-shaven, a little stubble by evening.
- **Ageing** (founder, ~2 years): `age` to elder; hair thins and greys, the stoop deepens,
  he wears the spectacles lower on his nose.

## 2. Colour palette
Inky blues and soft greys, warmed by the fire he tends. He's the quietest colour in a
lantern pool.

| Role | Hex | Where |
|---|---|---|
| Skin base | `#e2c4a8` | pale, indoors skin |
| Skin light | `#efd6be` | |
| Skin shadow | `#b8967a` | |
| Flush | `#d08a78` | nose tip, ear tips (from the fire) |
| Eyes | `#7a8a98` | grey |
| Hair | `#4a3a34` | dark brown, a little long, unruly at the back |
| Ink | `#1f2a4a` | fingertips, one cheek, cuffs |
| Cardigan | `#4a5a78` | ink blue, long, stretched pockets |
| Shirt | `#e0d8c8` | off-white, collar slightly frayed |
| Waistcoat (evenings) | `#6a4a3a` | brown wool |
| Trousers | `#4a4440` | |
| Boots | `#3a3028` | |
| Satchel | `#8a6040` | worn leather, brass buckle `#b89040` |
| Spectacles | `#b8a878` wire, glass with a fire reflection | |
| Journal | `#5a3a3a` cover, cream pages `#efe4cc` | |
| Pencil | `#d8a040` | |

**Preset palette:** `back #e2c4a8`, `belly #efd6be`, `pattern #b8967a`, `accent #d08a78`,
`glow #ffa850` (the fire's reflection, his ladle-side lantern), `eye #7a8a98`, `metal #b89040`.
**Cloth slots:** `outer #4a5a78` (cardigan), `mid #e0d8c8` (shirt), `lower #4a4440`,
`feet #3a3028`, `neck #6a4a3a` (waistcoat, evenings), `lining #8a6040` (satchel, strap).

## 3. Clothes, hair, materials
- **Cardigan:** **new** `cardigan` (long, knee length, soft knit, pockets stretched by
  notebooks). If the kit would rather, `coat.long` in a knit texture with a looser hem.
- **Shirt:** `tunic` with a collar, off-white; cuffs ink-stained.
- **Waistcoat:** `waistcoat`, evenings and Chronicle days, slightly too big.
- **Trousers** `trousers`, **boots** `boots`.
- **Hair:** `short`, unruly at the back, falling into his eyes when he writes.
- **Ink-stained fingers:** a painted texture layer on the hands (**new** `hands.ink`, an
  overlay that can be stronger on Chronicle days).
- Materials: matte; the only shine is on the spectacle lenses (a small fire reflection) and
  the satchel buckle.

## 4. Props
| Prop | Socket | Notes |
|---|---|---|
| **Journal** (`book`, small, battered) | `handL` / `pocketL` | always with him; closing it is his anger tell |
| **Pencil** (**new** `pencil`, shared with Bagel) | `ear` (one side) / `handR` | |
| **Spectacles** (**new** `spectacles`) | `head_top` → face | pushed up with one finger (clip) |
| **Satchel** (**new** `satchel`) | `hipL` (strap across the chest) | journals, paper, a book to lend |
| **Ladle** (**new** `ladle`) | `handR` | at the cooking fire |
| **Market scales** (set dressing) | stall | not carried |
| **Lantern** (`lantern.candle`) | `ground` | beside him when he writes at night on the Town Hall steps |

## 5. Three signature poses
1. **"Hm. Noted."** Journal open on one forearm, pencil mid-word, head tilted, eyes over the
   top of the spectacles at you.
2. **At the fire.** Stirring the pot with the ladle, the other hand holding the journal
   behind his back as if hiding it, face lit from below.
3. **The page about you.** Holding the journal out, open, with both hands, not looking at you:
   the one time he shows anyone a page.

## 6. Animations
**Shared clips, Bernardo's settings**
| Clip | His version |
|---|---|
| idle | writing in the journal (the default); variants: push up spectacles, tap pencil on the page, look up at someone for too long, look back down |
| walk | quick small steps, journal under his arm, eyes on the ground or the page; speed 0.95 |
| run | awkward; holds his spectacles on |
| talk | small, precise hand movements; the pencil used as a pointer |
| carry | the pot, a crate of mushrooms, books, held close |
| sit | on the Town Hall steps or a stool by the fire, knees together, journal on them |
| crouch | sorting mushrooms at the stall |
| dance | stiff, embarrassed, then (if someone's read one of his books) surprisingly good |
| think | pencil on his lower lip, looking at nothing |
| wave | lifts the pencil |

**Special clips (Bernardo)**
- `write` (shared request with Bagel and Simone): quick, small, continuous.
- `spectacles_push`: one finger, the bridge of the nose.
- `journal_close`: closing it, slowly and firmly: the whole anger tell.
- `journal_show`: pose 3.
- `stir` / `serve`: ladle at the fire; serving a bowl to someone.
- `sort_mushrooms`: picking up, sniffing, sorting into three piles ("dinner", "grandmother",
  "death").
- `pin_notice`: pinning a page to the billboard.
- `hurry_off`: the run-away exit ("The stew is achieving consciousness").

**Expressions** (shared `expr_*`, tuned)
| Expression | Bernardo's version |
|---|---|
| neutral | mild, observing, the start of a smile he doesn't finish |
| interested | eyes up from the page, pencil stops |
| sceptical | eyebrow over the spectacles |
| pleased | a small closed smile, a nod, writes something down |
| delighted | the rare open face: someone has read one of his books |
| hurt | closes the journal; face goes still |
| tender | journal put away entirely; soft, plain, present |
| asleep | head on the desk on an open journal, spectacles askew |

## 7. Notes for the body-plan builder
**Biped-standard:** body, face rig, `eye.almond`, `ear.round`, hair `short`, `tunic`,
`waistcoat`, `trousers`, `boots`, `book`, `lantern.candle`, shared clips and expressions.
**Morphs:** `slender 0.6`, `shoulders -0.4`, `stoop 0.35`, `hand_size 0.1`, `leg_length 0.2`,
`head -0.1`, `nose_length 0.2`, `age 0`. Size 1.1.
**New parts:** `cardigan` (or a knit `coat.long`), `spectacles`, `satchel`, `pencil`, `ladle`,
the `hands.ink` overlay. **New clips:** `write`, `spectacles_push`, `journal_close`,
`journal_show`, `stir`, `serve`, `sort_mushrooms`, `pin_notice`, `hurry_off`.

**Preset sketch** (biped preset format):
```json
{
  "id": "bernardo",
  "name": "Bernardo Soares",
  "plan": "biped",
  "size": 1.1,
  "about": "the Chronicler: market stall, cooking fire, billboard, journal",
  "morphs": { "slender": 0.6, "shoulders": -0.4, "stoop": 0.35, "hand_size": 0.1, "leg_length": 0.2,
              "head": -0.1, "nose_length": 0.2, "age": 0 },
  "palette": { "back": "#e2c4a8", "belly": "#efd6be", "pattern": "#b8967a", "accent": "#d08a78",
               "glow": "#ffa850", "eye": "#7a8a98", "metal": "#b89040" },
  "cloth": { "outer": "#4a5a78", "mid": "#e0d8c8", "lower": "#4a4440", "feet": "#3a3028",
             "neck": "#6a4a3a", "lining": "#8a6040" },
  "clothes": [ { "type": "tunic", "colour": "mid" }, { "type": "cardigan", "colour": "outer" },
               { "type": "trousers", "colour": "lower" }, { "type": "boots", "colour": "feet" } ],
  "hair": { "type": "short", "colour": "#4a3a34" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 0.95 },
    { "type": "ear.round", "socket": "ear", "scale": 1.0 },
    { "type": "spectacles", "socket": "head_top", "scale": 1.0, "mirror": false },
    { "type": "pencil", "socket": "ear", "scale": 1.0, "mirror": false },
    { "type": "satchel", "socket": "hipL", "scale": 1.0, "mirror": false },
    { "type": "book", "socket": "handL", "scale": 0.8, "mirror": false }
  ],
  "keepsakes": [],
  "pattern": { "type": "none", "scale": 3, "contrast": 0.3 },
  "glow": { "strength": 0.3 },
  "anim": { "speed": 0.95, "default": "idle",
            "special": ["write", "spectacles_push", "journal_close", "journal_show", "stir", "serve",
                        "sort_mushrooms", "pin_notice", "hurry_off"] }
}
```

## 8. Change over time: memories made visible
- **Keepsakes** (1–3, small and tucked away): a pressed flower inside the journal cover, a
  bookmark someone made him (sticks out of the journal), a ribbon from Lune tied to the
  satchel strap. He wears keepsakes *inside* things: they show when the journal opens.
- **The Chronicle:** once he founds it (§5.7), a **press badge**-like detail appears (a
  small folded page pinned to the cardigan, `lapel`, `keepsake` slot reserved), and ink
  spreads further up his fingers on issue days.
- **The journal count:** the satchel gets fuller and heavier-looking over months; a second
  journal appears in a pocket.
- **Mood over days:** melancholy (writes at the river instead of the stall); happy (cooks
  something new: the pot steams more); hurt (the journal stays closed in his hand all day).
- **Awakening (§14.4):** Uncanny: writes, stops, reads back what he wrote, frowns.
  Questioning: looks over his shoulder while writing, as if someone's reading. Suspecting:
  stares at the well's notes for a long time. Knowing: calm; for once he writes looking up,
  not down.
- **Home stage** (Homes over time): tent behind the stall, then the narrow hut, then the
  second storey with the desk at the window; his night `write` moves there.
- **Death and his tree** (§14.10, §16.6): a narrow, slightly leaning tree with bark like
  layered pages; pale leaves that rustle like paper; a hollow at the base where people
  leave notes.

## 9. For the contact sheet
Turnaround; the three poses; expressions; a lineup with a settler (1.0), Simone (1.0), Hank
(1.3) and Bagel (1.7); a night shot at the fire, lit from below, spectacles catching the
light. **Sound hooks:** pencil scratching, pages, the ladle on the pot, his "Hm. Noted."
**Don'ts:** not a portrait of the real Pessoa (the name is an homage, the face is ours);
no top hat or Victorian costume; never looks unwell, only tired and kind.

## 10. Open questions [Azia]
- Cardigan in ink blue (as written), or a warmer colour so he reads at the fire?
- Spectacles round and wire (as written), or something more his own?
