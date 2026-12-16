# Character sheet: Hank Walden (goblin)

Visual design for the body-plan builder. Who he is: `cast-profiles.md` (Hank) and
`voices/hank.voice.md`. Base form and rules: npcs.md §5.8, art direction CLAUDE.md §4.
Names are the biped plan's (`content/plans/biped.json`, `tools/blender/plans/biped.py`);
anything the kit doesn't have yet is marked **new**.

**A tribute** (cast profile): Hank honours a dear friend of Azia's. The design carries that
quietly: warmth under the practical surface, and a little magic that only shows when he's
still. Nothing in his look references a real person.

**Kind:** preset of the shared **biped** body plan.
**Height:** **1.3** × player settler: tall for a goblin (the generic cave goblins are
0.8–0.85, so he stands a head and a half above them).
**Reads as, from across the river:** a long, lean figure with two big ears and a bow across
his back, moving without a sound.

---

## 1. Silhouette and proportions
| | Settler (1.0) | Hank |
|---|---|---|
| Total height | 1.0 | 1.3 |
| Head / total | ~0.48 | ~0.40: a slightly smaller, longer head (`head -0.2`) |
| Build | soft | lean and long: `slender 0.5`, `shoulders 0.4` (wide, bony shoulders) |
| Arms | stubby | long (`arm_length 0.5`), forearms visibly roped |
| Hands | small | big working hands (`hand_size 0.5`) |
| Legs | stubby | long (`leg_length 0.6`) |
| Ears | round | `ear.goblin` at scale 1.35: long, expressive, they twitch and turn toward sounds |

- **Silhouette test:** filled black: tall, narrow, two long ears out at an angle, the curve
  of the bow across his back. Nothing else in the cast has the bow or ears that size.
- **Posture:** loose and upright, weight on one leg, thumbs hooked in his belt. Very still
  when he's listening; the ears do the moving.
- **Face:** handsome in a weathered way: a strong, slightly long nose (`nose_length 0.3`),
  a defined brow (`brow 0.3`), deep-set warm amber eyes with crow's feet, an easy crooked
  smile (one side higher), a small scar through one eyebrow. Stubble painted on.
- **Ageing** (founder, ~2 years): `age` to elder; grey at the temples and in the stubble,
  the ears droop a little, the walk stays quiet but slows.

## 2. Colour palette
Earthy and quiet against the glowing forest: he's the most muted cast member, so the warm
leather and the amber eyes do the work.

| Role | Hex | Where |
|---|---|---|
| Skin base | `#7f8f5a` | green-brown goblin skin |
| Skin light | `#a3ae78` | |
| Skin shadow | `#566440` | |
| Flush | `#b87a5a` | ear tips, knuckles, nose |
| Eyes | `#e0a040` | warm amber |
| Hair | `#3a2c24` | dark brown, short, tousled |
| Leather vest | `#7a4a2e` | worn, oiled, lighter on the edges `#a06a42` |
| Shirt | `#c8b48a` | undyed linen, sleeves rolled to the elbow |
| Trousers | `#4a4a3a` | moss-dark canvas |
| Boots | `#3a2a20` | |
| Belt and quiver | `#5a3a24` | |
| Bow | `#8a5a34` wood, `#d8c8a0` string | |
| Knife | `#b8b8b0` blade, `#5a3a24` handle | |
| Scarf (cold days) | `#5a7a6a` | sage, tied at the neck |
| Luna-moth glow (keepsake) | `#b8f0c8` | the pale green of a luna moth |

**Preset palette:** `back #7f8f5a`, `belly #a3ae78`, `pattern #566440`, `accent #b87a5a`,
`glow #ffd080`, `glow2 #b8f0c8`, `eye #e0a040`, `metal #b8b8b0`.
**Cloth slots:** `outer #7a4a2e` (vest), `mid #c8b48a` (shirt), `lower #4a4a3a`,
`feet #3a2a20`, `neck #5a7a6a` (scarf), `lining #5a3a24` (belt, quiver).

## 3. Clothes, hair, materials
- **Shirt:** `tunic` in undyed linen, sleeves rolled (**new** variant or morph `sleeves_rolled`
  so the forearms show).
- **Leather vest:** `waistcoat` in leather (worn, scuffed, one pocket torn and stitched).
- **Trousers** `trousers`, **boots** `boots`, well-walked, mud on the toes.
- **Scarf:** `neckcloth` as a loose sage scarf, cold days only.
- **Hair:** `short`, dark, tousled, as if he cut it himself with the knife (he did).
- Materials: matte skin with painted sun-weathering; leather with a soft oil sheen; wood of
  the bow polished by his hands.

## 4. Props
| Prop | Socket | Notes |
|---|---|---|
| **Knife** (`knife`) | `hipR` | at his belt, always. He gives new settlers one like it (`knife` in their hand) |
| **Bow** (**new** `bow`) | `back` | across his back, unstrung when walking in town, strung when hunting |
| **Quiver** (**new** `quiver`) | `back` (offset) | a few arrows fletched with creature feathers |
| **Whittling stick** (**new** `whittle`) | `handL` | a small piece of wood he works while talking |
| ***Walden*** (`book`, small, battered, no spine) | `pocketL` | only taken out at the spring, or lent |
| **Snare cord** (**new** `cord.coil`) | `hipL` | |
| **Banjo** (**new** `banjo`) | **always on him or within reach** (Azia, 2026-12-16): slung on a cord across his back, under the bow, when he walks; set down beside him whenever he stops or sits | old, open-backed, wood worn pale where his arm rests, **one string missing**. A `play_banjo` clip: sitting, head down, playing for himself, not an audience. Unrelated to the motorhome sheet's props |
| **Fresh catch** (carry) | `handR` | for the `carry` clip on the way back from his traps |

## 5. Three signature poses
1. **The knife, handle first.** Leaning in slightly, arm out, the knife offered handle-first,
   a half smile. "Don't thank me."
2. **"Look."** Crouched low on his heels, one hand on the ground by a track, the other
   pointing, ears forward, eyes on the mud.
3. **At the spring.** Sitting with his back to a mushroom stem, one knee up, *Walden* open on
   it, ears relaxed and down: the only time they're fully at rest.

## 6. Animations
**Shared clips, Hank's settings**
| Clip | His version |
|---|---|
| idle | still; ears turn toward sounds (a procedural ear-track layer), whittling variant, a slow look round the treeline |
| walk | long, quiet, rolling strides, heel-to-toe; speed 1.0 but covers ground |
| run | low, efficient, nearly silent |
| talk | few gestures; points at things; the crooked smile on his own jokes |
| carry | over the shoulder (catch, firewood, a settler's broken pack) |
| sit | on his heels or with his back to a stem |
| crouch | his natural position for tracking; ears forward |
| dance | reluctant: a slow two-step at the fire, only if Simone drags him; gets better than expected |
| think | whittling, eyes down |
| plant | rarely and badly (he doesn't garden); used for burying what he can't use |
| wave | two fingers off the brow |

**Special clips (Hank)**
- `ear_twitch` (additive): ear flicks and turns, driven by nearby sounds and creatures.
- `bow_draw` / `bow_loose`: hunting; slow, careful draw, breath held.
- `give_knife`: pose 1 as a clip, for onboarding (npcs.md §5.1).
- `track`: crouch, touch the ground, look along the trail.
- `whittle`: hands only, layered over idle, sit and talk.
- `butcher`: at his rack; framed so nothing is graphic (hands and the knife, the body off-frame).
- `read`: at the spring, turning pages slowly.
- `count_moth`: looks up, a quiet smile, a small mark on the bow's limb with the knife (his
  luna-moth tally).
- `slip_away`: the run-away exit: a step back into the trees and gone.

**Expressions** (shared `expr_*`, tuned)
| Expression | Hank's version |
|---|---|
| neutral | calm, watchful, the faintest smile |
| interested | ears up and forward, eyebrows a fraction up |
| sceptical | one eyebrow, mouth flat: "Maybe. Woods'd say different." |
| pleased | the crooked smile, eyes crinkle: "That'll do." |
| delighted | rare open grin (a luna moth, a clean shot, a friend arriving) |
| hurt | blank face, eyes down to his hands; ears flat back |
| tender | ears low and soft, steady eyes: "You don't have to talk." |
| asleep | in the hammock, one arm over his eyes |

## 7. Notes for the body-plan builder
**Biped-standard:** body, face rig, `eye.almond`, `ear.goblin`, hair `short`, `tunic`,
`waistcoat`, `trousers`, `boots`, `neckcloth`, `knife`, `book`, shared clips and expressions.
**Morphs:** `head -0.2`, `slender 0.5`, `shoulders 0.4`, `arm_length 0.5`, `hand_size 0.5`,
`leg_length 0.6`, `nose_length 0.3`, `brow 0.3`, `age 0`. Size 1.3.
**New parts:** `bow` (strung and unstrung states), `quiver`, `whittle`, `cord.coil`; a
`sleeves_rolled` variant of `tunic`. **New clips:** `ear_twitch` (additive, procedural),
`bow_draw`, `bow_loose`, `give_knife`, `track`, `whittle`, `butcher`, `read`, `count_moth`,
`slip_away`. The ears need two bones each so `ear_twitch` can turn and flick them.

**Preset sketch** (biped preset format):
```json
{
  "id": "hank",
  "name": "Hank Walden",
  "plan": "biped",
  "size": 1.3,
  "about": "the tall goblin: hunting, tracking, woodcraft; gives every settler a knife",
  "morphs": { "head": -0.2, "slender": 0.5, "shoulders": 0.4, "arm_length": 0.5, "hand_size": 0.5,
              "leg_length": 0.6, "nose_length": 0.3, "brow": 0.3, "age": 0 },
  "palette": { "back": "#7f8f5a", "belly": "#a3ae78", "pattern": "#566440", "accent": "#b87a5a",
               "glow": "#ffd080", "glow2": "#b8f0c8", "eye": "#e0a040", "metal": "#b8b8b0" },
  "cloth": { "outer": "#7a4a2e", "mid": "#c8b48a", "lower": "#4a4a3a", "feet": "#3a2a20",
             "neck": "#5a7a6a", "lining": "#5a3a24" },
  "clothes": [ { "type": "tunic", "colour": "mid" }, { "type": "waistcoat", "colour": "outer" },
               { "type": "trousers", "colour": "lower" }, { "type": "boots", "colour": "feet" } ],
  "hair": { "type": "short", "colour": "#3a2c24" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 1.0 },
    { "type": "ear.goblin", "socket": "ear", "scale": 1.35 },
    { "type": "knife", "socket": "hipR", "scale": 1.0, "mirror": false },
    { "type": "bow", "socket": "back", "scale": 1.0, "mirror": false },
    { "type": "quiver", "socket": "back", "scale": 0.9, "mirror": false },
    { "type": "banjo", "socket": "back", "scale": 1.0, "mirror": false },
    { "type": "cord.coil", "socket": "hipL", "scale": 1.0, "mirror": false }
  ],
  "keepsakes": [],
  "pattern": { "type": "none", "scale": 3, "contrast": 0.3 },
  "glow": { "strength": 0.4 },
  "anim": { "speed": 1.0, "default": "idle",
            "special": ["ear_twitch", "bow_draw", "bow_loose", "give_knife", "track", "whittle",
                        "butcher", "read", "count_moth", "slip_away"] }
}
```

## 8. Change over time: memories made visible
- **Keepsakes** (`lapel`, `belt`, `neck_pin`, `keepsake_wrist`; he uses 1–2): few, plain,
  kept for good. A cord bracelet someone braided him (`keepsake_wrist`); a feather from a
  first hunt he taught (`keepsake.feather`, `belt`). He never wears anything showy.
- **The luna-moth tally:** notches carved into the bow's limb, one per moth seen this
  season (a texture counter, reset each season). The count is real (his tally in the sim).
- **The magic under the quiet (tribute):** when he sits still at the spring or the fire for
  a while, a few fireflies (glowmotes, §16.4) drift over and settle on his ears and
  shoulders; they leave when he moves. Nobody mentions it; Simone notices.
- **Lending *Walden*:** while a player has borrowed it, his `pocketL` is empty and the `read`
  clip doesn't play.
- **Builder of the hollow** (cast-profiles.md, Homes over time): sawdust on his sleeves and
  a pencil behind one ear while a house is being built; his own hut first, then each
  neighbour's.
- **Mood over days:** angry at waste (no whittling, ears flat for a day); content (more
  glowmotes, the hammock clip in the afternoon).
- **Awakening (§14.4):** Uncanny: stops at the treeline and stares past it. Questioning:
  walks the edge of the map in his routine. Suspecting: in his `track` clip he looks
  up from a trail that "stops", and stays crouched too long. Knowing: calm; the glowmotes stay with him a little longer.
- **Death and his tree** (§14.10, §16.6): a tall, lean tree with long drooping leaves like
  ears and one low branch bent like a bow; luna moths come to it at night. Bernardo's
  Forum line for him is fixed ("Knowing him was worth the pain.").

## 9. For the contact sheet
Turnaround; the three poses; expressions; a lineup with a settler (1.0), the three cave
goblins (0.8–0.85) and Bagel (1.7); a night shot at the spring with the glowmotes on him.
**Sound hooks:** almost none: soft footfalls, the knife on wood, a bowstring, his low
"Hm-hm." **Don'ts:** never sexualised ("hot goblin" is charm and competence, nothing more);
no gore in hunting clips; no crude-goblin look (no warts, no snaggle teeth); no feathered
Robin Hood hat.

## 10. Decisions and open questions
- **Decided (Azia, 2026-12-15):** the fireflies settle on him when he's still (§8).
- **Decided (Azia, 2026-12-15):** the small scar through one eyebrow stays.
