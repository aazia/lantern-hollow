# Character sheet: Lune, the Wanderer (moth-folk)

Visual design for the body-plan builder. Who she is: `cast-profiles.md` (Lune) and
`voices/lune.voice.md`. Base form and rules: npcs.md §5.8, art direction CLAUDE.md §4.
Names are the biped plan's; anything the kit doesn't have yet is marked **new**. Her
companion Moss has his own genome spec (`moss.md`).

**Privacy:** nothing on this sheet comes from Azia's private writing; it describes the
character only (npcs.md §5.2a).

**Kind:** preset of the shared **biped** body plan.
**Height:** **1.15** × player settler, plus about **0.25** of antennae (approved). Slim and
long-legged: a walker.
**Reads as, from across the river:** a tall, slim figure with two feathery antennae, a big
travelling pack with a ukulele neck and roller skates sticking out of it, and soft dusty
wings folded down her back. Usually moving, often skating.

---

## 1. Silhouette and proportions
| | Settler (1.0) | Lune |
|---|---|---|
| Total height | 1.0 | 1.15 (1.4 to the antenna tips) |
| Head / total | ~0.48 | ~0.45 |
| Build | soft | slim: `slender 0.45` |
| Legs | stubby | long for chibi: `leg_length 0.5` (walking, skating) |
| Arms | stubby | `arm_length 0.2`, expressive hands |
| Antennae | none | two broad feathery antennae from the forehead, tilting toward whoever speaks |
| Wings | none | short, broad, dusty moth wings folded down her back like a cape, reaching mid-thigh; open, they're only about as wide as she is tall: they carry her a hop, not a flight |
| Ruff | none | a soft fluffy moth ruff at the collar and shoulders |

- **Silhouette test:** filled black: two feathered antennae up top, the pack's lumps
  (ukulele neck, skates) on her back above the folded wings. Augie's wings are a cape too, but
  he's small, hunched and has no antennae or pack.
- **Posture:** leaning slightly forward, as if already on the way somewhere. Restless: shifts
  weight, adjusts the pack strap. Antennae always moving.
- **Face:** our settler face with **big dark eyes** (`eye.almond` at scale 1.3, near-black
  irises that catch lantern light as two warm points), a wide expressive mouth that laughs
  easily, soft fuzz along the cheekbones and brow (a painted texture, moth-dusty), small
  ears hidden in the ruff.
- **Ageing** (ordinary NPC lifespan, cast-profiles.md): `age` over her life; the wing dust
  thins and the antennae grey at the tips.

## 2. Colour palette
Dusty, moonlit and warm: grey-gold moth tones against the teal haze, with a lantern-orange
coat and one bright accent from the road.

| Role | Hex | Where |
|---|---|---|
| Skin base | `#d8c8b0` | warm, pale, faintly furred |
| Skin light | `#ebdcc4` | |
| Fuzz / shadow | `#a8957a` | cheek and brow fuzz, the ruff's shadow |
| Flush | `#d89078` | |
| Eyes | `#1e1a22` | near black, with warm highlights |
| Antennae | `#c8a870` | gold-grey feathers, darker shaft `#7a6448` |
| Wings | `#b8a888` | dusty grey-gold, with soft eyespots `#6a5a7a` and a pale crescent `#efe0c0` |
| Ruff | `#f0e6d4` | cream, fluffy |
| Hair | `#5a4a3a` | ash-brown, short and wind-blown under the antennae |
| Travelling coat | `#c06a3a` | burnt orange, faded at the shoulders `#d8925a` |
| Coat patches | `#4a6a7a`, `#7a5a8a`, `#6a8a4a` | from different places, all different |
| Shirt | `#e8dcc0` | |
| Trousers | `#3a4a5a` | rolled at the ankle |
| Boots | `#4a3a30` | laced, worn through at one toe |
| Pack | `#6a5a40` canvas, `#4a3a28` straps | |
| Ukulele | `#c89058` body, `#5a3a24` neck | a painted moon on it |
| Roller skates | `#e8d8c0` boot, `#e86a8a` wheels | the only bright pink on her |
| Notebook | `#2a4a5a` cover, string tie | |

**Preset palette:** `back #d8c8b0`, `belly #ebdcc4`, `pattern #a8957a`, `accent #d89078`,
`glow #ffc070` (her night lantern), `glow2 #e8e0ff` (the antennae shimmer when she sings),
`eye #1e1a22`, `metal #a89070`.
**Cloth slots:** `outer #c06a3a` (coat), `mid #e8dcc0` (shirt), `lower #3a4a5a`,
`feet #4a3a30`, `neck #f0e6d4` (ruff, if the kit treats it as cloth), `lining #6a5a40`
(pack and straps).

## 3. Clothes, hair, materials
- **Travelling coat:** `coat.long` cut shorter (mid-thigh), burnt orange, faded, with
  mismatched patches from different places (**new** `patches.travel` overlay, more over time,
  shared mechanism with Simone's `patches.leaf`). Slits at the back for the wings.
- **Shirt** `tunic`, **trousers** `trousers` rolled at the ankle, **boots** `boots`.
- **Moth ruff:** **new** `ruff.moth` at `neck`: soft, fluffy, moves a little when she talks.
- **Hair:** `short`, ash-brown, wind-blown, mostly hidden by the antennae.
- **Skates:** **new** `skates` with two states: worn (replacing the boots, for the `skate`
  clip) or tied to the pack by their laces.
- Materials: the wings and ruff are soft and powdery (a dusty, matte texture that sheds a few
  particles when she moves fast); everything else matte and travel-worn.

## 4. Props
| Prop | Socket | Notes |
|---|---|---|
| **Travel pack** (**new** `pack.travel`) | `back` | big, lumpy, the bedroll on top |
| **Ukulele** (**new** `ukulele`) | `back` (on the pack) / `handL` + `handR` when played | |
| **Roller skates** (**new** `skates`) | `back` (tied to the pack) / feet | |
| **Notebook** (`book`, small, string-tied) | `pocketL` / `handL` | song drafts and lists; everyone's name and one true thing |
| **Pencil** (`pencil`) | `handR` | shared part |
| **Night lantern** (`lantern.candle`, travel variant) | `hipR` | swinging from the pack strap at night |
| **Hammock** (set dressing) | two mushrooms near the river path | her home |

## 5. Three signature poses
1. **"Okay, so."** Standing, weight forward, one hand drawing an arrow in the air, the other
   holding the notebook, antennae leaning toward you, mid-grin.
2. **On the road.** Walking away down a path, pack on, looking back over her shoulder, one
   hand raised: half goodbye, half "come on".
3. **At the fire.** Sitting on a log with the ukulele, head down over it, mouth open mid-song,
   Moss asleep against her boots, antennae relaxed.

## 6. Animations
**Shared clips, Lune's settings**
| Clip | Her version |
|---|---|
| idle | restless: shifts weight, adjusts the strap, checks the notebook, looks at the horizon; antennae always moving |
| walk | long, quick, purposeful strides; speed 1.15; pack bounces |
| run | a loping run; turns into `skate` on paths if her skates are on |
| talk | big, fast hand gestures, lists on fingers, arrows in the air; antennae lean in |
| carry | on her back or hip; she carries more than she should |
| sit | cross-legged, then immediately up again; or in the hammock |
| crouch | to Moss's level, to talk to him |
| dance | loud and physical, spinning, laughing, bad on purpose |
| think | antennae fold back, eyes up, tapping the pencil on the notebook |
| hover | a short **wing hop**: two beats of the dusty wings, a little lift over a gap or log, then down (she can't fly) |
| wave | both arms, big |

**Special clips (Lune)**
- `antennae_track` (additive, procedural): antennae tilt toward whoever is speaking; fold
  back when she's ashamed; quiver when she's excited.
- `skate` / `skate_spin` / `skate_stop`: on paths and the town's flat ground; she skates in
  circles when happy (joy, voice bible §4).
- `skates_on` / `skates_off`: sitting down, swapping boots and skates.
- `ukulele_play` / `sing`: strumming, swaying; `sing` layers the mouth and head over it.
- `pack_bag`: kneeling by the pack, stuffing things in, pulling one out again, sitting back on
  her heels: the clip that means she's leaving (played the night before an expedition).
- `pack_shoulder`: swinging the pack on, tightening the straps.
- `arrive`: walking in from the map edge, pack on, then dropping it and hugging the nearest
  person (Hank, if possible: he hates it).
- `write_list`: quick notebook scribbling, a checkmark in the air.
- `hold_that_thought`: the run-away exit ("I'm going to go see about a river").

**Expressions** (shared `expr_*`, tuned)
| Expression | Lune's version |
|---|---|
| neutral | bright, alert, about to say something |
| interested | eyes wide, antennae forward, lips parted |
| sceptical | the grin of "Okay, I love this. Truly. But also:" |
| pleased | open smile, antennae up |
| delighted | laughing, head back, antennae quivering |
| hurt | gets *funnier*: a too-wide grin that doesn't reach the eyes, antennae back |
| tender | quiet, small smile, antennae low and still; usually at night, on the road |
| asleep | in the hammock, wings wrapped round her, Moss on top |
| **new** `ashamed` | eyes away, antennae folded flat, a quick change of subject in the body: she turns toward the road |

## 7. Notes for the body-plan builder
**Biped-standard:** body, face rig, `eye.almond` (scale 1.3), hair `short`, `coat.long`
(shorter), `tunic`, `trousers`, `boots`, `book`, `pencil`, `lantern.candle`, shared clips and
expressions. Ears: small `ear.round` hidden in the ruff.
**Morphs:** `slender 0.45`, `leg_length 0.5`, `arm_length 0.2`, `head -0.1`, `nose_length -0.2`,
`age 0`. Size 1.15.
**New parts:** `antennae.feather` (two bones each, for `antennae_track`; the flutter plan's
`feeler.feather` is the shape to borrow), `wings.moth` on `wing` (short, broad, dusty, foldable
flat like a cape), `ruff.moth`, `pack.travel`, `ukulele`, `skates` (worn / tied states),
`patches.travel` overlay. **New clips:** listed above. **New expression:** `ashamed`.
**Moss** walks beside her (his own genome, `moss.md`); her `crouch` and `sit` should leave
room for him.

**Preset sketch** (biped preset format):
```json
{
  "id": "lune",
  "name": "Lune",
  "plan": "biped",
  "size": 1.15,
  "about": "the moth-folk wanderer: expeditions, projects, songs; Moss's person",
  "morphs": { "slender": 0.45, "leg_length": 0.5, "arm_length": 0.2, "head": -0.1,
              "nose_length": -0.2, "age": 0 },
  "palette": { "back": "#d8c8b0", "belly": "#ebdcc4", "pattern": "#a8957a", "accent": "#d89078",
               "glow": "#ffc070", "glow2": "#e8e0ff", "eye": "#1e1a22", "metal": "#a89070" },
  "cloth": { "outer": "#c06a3a", "mid": "#e8dcc0", "lower": "#3a4a5a", "feet": "#4a3a30",
             "neck": "#f0e6d4", "lining": "#6a5a40" },
  "clothes": [ { "type": "tunic", "colour": "mid" }, { "type": "coat.long", "colour": "outer" },
               { "type": "trousers", "colour": "lower" }, { "type": "boots", "colour": "feet" } ],
  "hair": { "type": "short", "colour": "#5a4a3a" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 1.3 },
    { "type": "ear.round", "socket": "ear", "scale": 0.7 },
    { "type": "antennae.feather", "socket": "head_top", "scale": 1.0 },
    { "type": "wings.moth", "socket": "wing", "scale": 1.0 },
    { "type": "ruff.moth", "socket": "neck", "scale": 1.0, "mirror": false },
    { "type": "pack.travel", "socket": "back", "scale": 1.0, "mirror": false },
    { "type": "ukulele", "socket": "back", "scale": 1.0, "mirror": false },
    { "type": "skates", "socket": "back", "scale": 1.0, "mirror": false },
    { "type": "lantern.candle", "socket": "hipR", "scale": 0.8, "mirror": false }
  ],
  "keepsakes": [],
  "pattern": { "type": "freckles", "scale": 8, "contrast": 0.15 },
  "glow": { "strength": 0.5 },
  "anim": { "speed": 1.15, "default": "idle",
            "special": ["antennae_track", "skate", "skate_spin", "skate_stop", "skates_on", "skates_off",
                        "ukulele_play", "sing", "pack_bag", "pack_shoulder", "arrive", "write_list",
                        "hold_that_thought"] }
}
```

## 8. Change over time: memories made visible
- **Keepsakes** (up to 4): she collects small things from people and pins them to the
  coat and pack: a badge, a ribbon, a pressed flower, a feather. Unlike Bagel and Hank she
  wears many, and code adds one after each important memory with an item (a finished
  project, a co-written song, a return fire). The **pack** carries the overflow: tied-on
  tokens that build up visibly over months.
- **Patches** (`patches.travel`): one more after each expedition, colour from where she went.
- **The notebook** fattens; loose pages stick out.
- **Away state** (npcs.md §5.5d): she's not on the map; her hammock swings empty and Moss
  sulks by the river (`moss.md`).
- **Leaving:** the night before an expedition she plays `pack_bag` at the fire; players can
  read it.
- **Her house that never gets finished** (cast-profiles.md, Homes over time): a tent with a
  half-built frame around it that stalls every time she leaves; if players finish it, she
  still sleeps in the hammock "for now".
- **Mood over days:** before leaving (restless idles, more `pack_bag`); returning
  (`arrive`, then a day of `skate_spin` and `dance`); hurt (more jokes: `hurt` expression).
- **Awakening (§14.4):** Uncanny: stops mid-song and looks around. Questioning: her antennae
  track the sky as if someone were speaking from it. Suspecting: hums at the map's edge.
  Knowing: the antennae glow faintly when she sings (`glow2`).
- **Death and her tree** (§14.10, §16.6): a slim tree that leans toward the path out of the
  hollow, with two feathery fronds at the top like antennae and pale dusty leaves; lanterns
  people hang on it don't go out.

## 9. For the contact sheet
Turnaround (wings folded and open); the three poses; expressions; a lineup with a settler
(1.0), Simone (1.0), Hank (1.3) and Moss; a skating shot on the river path at dusk.
**Sound hooks:** skate wheels on packed earth, ukulele strums, the pack's clatter, soft wing
beats on a hop, her humming. **Don'ts:** not a fairy (no glassy wings, no sparkles); not a
literal moth (a person with moth features); never anything that points to a real person.

## 10. Open questions [Azia]
- Coat colour: burnt orange (as written: she's the warm one), or another?
- Roller-skate wheels in coral-pink (her one bright accent), or plain?
