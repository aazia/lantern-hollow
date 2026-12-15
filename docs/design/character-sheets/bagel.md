# Character sheet: Bagel (ogre)

Visual design for the body-plan builder. Who he is: `cast-profiles.md` (Bagel) and
`voices/bagel.voice.md`. Base form and rules: npcs.md §5.8 (chibi proportions, own mesh, no
Animal Crossing features), art direction CLAUDE.md §4.

**Kind:** preset of the shared **biped** body plan (not a separate model).
**Height:** **1.7** × player settler (the biggest cast NPC; warden fairies at 2.0 are taller
but slender). **Width:** about 2× a settler at the shoulders.
**Reads as, from across the river:** a huge, soft, dark coat-shape with a pale domed head and
a warm candle at hip height. Slow, careful, heavy.

---

## 1. Silhouette and proportions
Settler = 1.0 tall, chibi (head about as tall as the body). Bagel keeps the chibi family look
but shifts weight from the head into the body, so he reads as heavy rather than cute.

| | Settler (1.0) | Bagel |
|---|---|---|
| Total height | 1.0 | 1.7 |
| Head height / total | ~0.48 | ~0.38 (still big, but the body wins) |
| Shoulder width / height | ~0.45 | ~0.62 (a barrel) |
| Belly | soft, slight | big, round, carried high; coat buttons strain |
| Arms | stubby | long for chibi: knuckles reach mid-thigh; hands oversized (1.6× settler hand relative to body) |
| Legs | stubby | short and thick, wide stance, small feet relative to the body (he "balances") |
| Neck | none | none; the head sits in the coat collar |
| Brow | soft | heavy shelf brow, the strongest shape on his face |

- **Silhouette test:** filled black, he's a rounded trapezoid (narrow head, wide body) with
  two long arms. No other cast member has that shape. Hank is tall and thin. Bernardo is
  small and slight. Simone has wings. Lune has antennae. Augie has the folded-wing cape.
- **Posture:** slight forward stoop (scholar's shoulders), chin down, eyes up from under the
  brow. Hands clasped behind his back when walking.
- **Face (Hegel in ogre form, from public-domain portraits, stylised, not a likeness
  study):** very high domed forehead with a receding hairline; heavy-lidded, slightly
  pouched eyes, set deep under the brow; long straight nose, thick at the tip (ogre); thin,
  pressed, slightly down-turned mouth that can twitch into a dry smile on one side; jowls;
  small rounded ogre ears set low, slightly pointed, with a few hairs. **Two small lower
  tusks** that show only when he talks or smiles, worn and blunt (an old ogre, not a fierce
  one).
- **Ageing (founder, ~2 years):** an `age` morph moves him from "late middle age" (start) to
  "elder": hair thins and whitens, stoop deepens, belly drops, eye pouches grow, walk slows.
  Same mesh, parameters only.

## 2. Colour palette
Tuned for the look.png mood: his darks sit under the teal haze; his warm accents catch the
amber lamp pools. Values are painted base colours (hand-painted textures, light painted in);
the rim light is a texture tint, not a light.

| Role | Hex | Where |
|---|---|---|
| Skin base | `#8c9a72` | sage-olive ogre skin |
| Skin shadow | `#5d6b55` | under the brow, jowls, palms' creases |
| Skin warm | `#c98670` | nose tip, ears, knuckles, cheeks (flush) |
| Rim / highlight | `#e6b48a` | painted warm rim on forehead dome, nose, knuckles |
| Hair | `#cfc6b6` | ash-grey, combed forward at the temples |
| Hair shadow | `#8f8676` | |
| Iris | `#4a5d7a` | slate blue, small iris, warm sclera |
| Sclera | `#f3e8d4` | |
| Tusks | `#e9dcc0` | ivory, worn |
| Coat | `#3e3358` | deep plum-indigo, the main mass of the silhouette |
| Coat lining | `#7a4f6e` | dusky mauve, seen at the cuffs and when the coat swings |
| Elbow patches | `#6b5a3e` | tweedy brown, hand-stitched |
| Waistcoat | `#2f4f57` | dark teal, reads against the plum coat |
| Neckcloth (stock) | `#efe4cf` | pale cream, the brightest cloth on him: frames the face |
| Trousers | `#3a3530` | |
| Boots | `#4a3428` | |
| Brass (keys, buttons, snuff box) | `#c99a4a` | catches lantern light |
| Candle glow | `#ffb35c` | his reading lantern (the only emissive on him) |
| Book cover | `#7b2f2a` | oxblood leather, gilt `#d8b25e` on the spine |

Genome palette keys (same names as the creature genome, plus clothing slots the biped will
need): `back #8c9a72`, `belly #a3ad86`, `pattern #5d6b55`, `accent #c98670`, `glow #ffb35c`,
`eye #4a5d7a`; `cloth.outer #3e3358`, `cloth.lining #7a4f6e`, `cloth.mid #2f4f57`,
`cloth.neck #efe4cf`, `cloth.lower #3a3530`, `cloth.feet #4a3428`, `metal #c99a4a`.

## 3. Clothes, hair, materials
- **Scholar's long coat** (knee length, on him: mid-shin because his legs are short), high
  collar, wide cuffs, six brass buttons of which the middle two strain. Hand-stitched elbow
  patches, one mended twice. Deep pockets, always bulging (paper, a pencil stub, cards).
  Material: thick felted wool, painted with soft fabric folds and warm edge wear.
- **Waistcoat** under the coat, dark teal, with a watch-chain that ends in no watch ("time is
  a concept").
- **Neckcloth / stock**: pale cream, wrapped high and slightly crooked, the period detail that
  says "Hegel" at a glance.
- **Trousers and boots:** plain, dark, boots scuffed and very large.
- **Hair:** thin, ash-grey, brushed forward over the temples and flat on top of the bald dome.
  Hand-painted strands on a simple shell, not cards (it barely moves).
- **No hat** by default (the dome is his silhouette). **Optional:** a soft black velvet
  scholar's cap for cold nights and the elder stage.
- Materials: matte skin with painted subsurface warmth; matte cloth; only brass and the
  candle have any shine.

## 4. Props
| Prop | Where | Notes |
|---|---|---|
| **Town Hall key ring** | belt, right hip, under the coat hem | 5 big brass keys of different shapes; jingles when he walks (sound cue) |
| **Snuff box** | left waistcoat pocket | tiny in his hand; used in an idle |
| **Huge book** | carried, or under the arm | oxblood leather, as big as a settler's torso; opens for the "thinking beat" (§5.6) |
| **Reading candle-lantern** | carried at night, or set beside him | small brass lantern, warm glow; his night light pool |
| **Pencil stub** | behind one ear, sometimes | shared with the `write` clip |
| **Playing cards** | evenings only, at whist | fan of cards, tiny in his hands |
| **Armchair** (set dressing, not carried) | his Town Hall rooms | the one good chair; his `sit` clip is tuned to it |

## 5. Three signature poses
1. **"Again. Slower."** Standing, weight back on his heels, one huge hand raised with the index
   finger up, the other hand behind his back, head tilted down, eyes up from under the brow.
   The pose for listening hard to a reason.
2. **The thinking beat.** The huge book open on one forearm, the other hand turning a page,
   candle-lantern hooked on a finger, brow knotted. Used while the Hegel engine works (§5.6
   latency cover).
3. **The ogre joke.** Leaning down toward a tiny settler, hands on knees, one tusk showing in a
   one-sided dry smile. ("Children expect me to eat them. I prefer to examine them.")

## 6. Animations
Shared biped clips first (§5.8: one rig, one clip set), with Bagel's own parameters. Then the
few special clips he needs.

**Shared clips, Bagel's settings**
| Clip | His version |
|---|---|
| idle | slow heavy breathing (belly rise), occasional heel rock, keys jingle; every ~20 s a variant: snuff pinch, glance up at nothing, adjusting the neckcloth |
| walk | slow (speed 0.7), wide stance, slight side-to-side roll, hands clasped behind his back, head forward |
| run | rare; an affronted heavy trot, coat flapping, used only for the run-away excuse |
| talk | small, deliberate gestures; the **three-beat gesture** (palm out "how it seems", palm turns "how it turns against itself", both hands lift "what it becomes"); index finger raised on "Not so fast." |
| carry | objects held in front with both hands, carefully, as if they were arguments; small items between finger and thumb |
| dance | reluctant, formal: a stiff old-fashioned turn with one hand behind his back, a small bow at the end. Speeds up a little if he's enjoying it (he won't admit it) |
| sit | lowers himself in two stages; settles with a sigh; hands on knees or book on lap |
| write | big hand, tiny pencil, tongue at the corner of the mouth |
| think | the thinking beat (pose 2) as a loop |
| crouch / peek | used rarely; he's bad at hiding (the coat sticks out) |

**Special clips (Bagel only)**
- `book_open` / `book_page_turn` / `book_close`: the huge book, for latency beats.
- `snuff`: pinch, sniff, small satisfied blink.
- `stove_grumble`: crouches at the cold stove, pokes it, gives up.
- `keys_unlock`: picks the right key on the second try.
- `cards_deal`: whist at the fire.
- `stomp_off`: the run-away exit (heavy, purposeful, coat swinging).
- `recognise`: when he likes you: straightens, looks at you directly, small nod. Short, but
  the most important beat he has.
- `age`: not a clip, a morph driven over his ~2-year life (§1).

## 7. Notes for the body-plan builder
**Biped-standard (no special parts):** head, torso, arms, hands, legs, feet, face rig, eyes,
mouth, ears (ogre ears are a small `ear` shape on the standard ear socket), hair shell,
clothing layers, all shared clips.

**Driven by morphs (proposed names; the builder's names win):**
`height 1.7`, `head 0.38` (head-to-body ratio), `girth +1.0`, `belly +1.0`, `shoulders +0.9`,
`arm_length +0.7`, `hand_size +0.9`, `leg_length -0.4`, `stoop +0.4`, `brow +1.0`,
`jowls +0.6`, `nose_length +0.5`, `forehead +0.8`, `age 0 → 1` (over his life).

**Parts on sockets (proposed):**
| Part | Socket | Notes |
|---|---|---|
| `ear.ogre` | `ear_l`, `ear_r` | small, low, slightly pointed |
| `tusk.small` | `jaw_l`, `jaw_r` | worn, shown on talk/smile |
| `hair.combed_forward` | `scalp` | shell, thin |
| `coat.long` | `body_outer` | cloth layer with a bone chain or simple cloth sim for the hem |
| `waistcoat` | `body_mid` | |
| `neckcloth` | `neck` | |
| `keys.ring` | `hip_r` | jingle sound hook |
| `snuffbox` | `pocket_l` | hidden until `snuff` |
| `book.huge` | `hand_l` / `arm_l_tuck` | two carry positions |
| `lantern.candle` | `hand_r` or `ground` | the only `glow` part |
| `pencil` | `ear_r` / `hand_r` | shared with Bernardo |
| `cap.velvet` (optional) | `head_top` | cold nights, elder stage |

**Anything that needs more than a preset:** nothing. The heavy weight is morphs plus clip speed
and amplitude. If the shared rig can't stretch to 1.7 with these proportions without the
clips breaking, scale the whole rig and keep the morph values, rather than making him his own
skeleton.

**Preset sketch** (same shape as the creature genome, for the builder to turn into the real
file):
```json
{
  "id": "bagel",
  "plan": "biped",
  "size": 1.7,
  "morphs": { "head": 0.38, "girth": 1.0, "belly": 1.0, "shoulders": 0.9,
              "arm_length": 0.7, "hand_size": 0.9, "leg_length": -0.4, "stoop": 0.4,
              "brow": 1.0, "jowls": 0.6, "nose_length": 0.5, "forehead": 0.8, "age": 0 },
  "palette": { "back": "#8c9a72", "belly": "#a3ad86", "pattern": "#5d6b55",
               "accent": "#c98670", "glow": "#ffb35c", "eye": "#4a5d7a" },
  "cloth": { "outer": "#3e3358", "lining": "#7a4f6e", "mid": "#2f4f57",
             "neck": "#efe4cf", "lower": "#3a3530", "feet": "#4a3428", "metal": "#c99a4a" },
  "parts": [
    { "type": "ear.ogre", "socket": "ear_l" }, { "type": "ear.ogre", "socket": "ear_r" },
    { "type": "tusk.small", "socket": "jaw_l" }, { "type": "tusk.small", "socket": "jaw_r" },
    { "type": "hair.combed_forward", "socket": "scalp" },
    { "type": "coat.long", "socket": "body_outer" },
    { "type": "waistcoat", "socket": "body_mid" },
    { "type": "neckcloth", "socket": "neck" },
    { "type": "keys.ring", "socket": "hip_r" },
    { "type": "book.huge", "socket": "arm_l_tuck" },
    { "type": "lantern.candle", "socket": "hand_r" }
  ],
  "glow": { "strength": 0.6 },
  "anim": { "speed": 0.7, "default": "idle",
            "special": ["book_open", "book_page_turn", "book_close", "snuff",
                        "stove_grumble", "keys_unlock", "cards_deal", "stomp_off", "recognise"] }
}
```

## 8. Open questions [Azia]
- Tusks: two small worn lower tusks, or none (more Hegel, less ogre)?
- Hat: bare dome by default, with the velvet cap only on cold nights and for the elder stage?
- Coat colour: plum-indigo keeps him in the cool night palette with brass accents. Or a warmer
  brown, so he reads as "old professor" more than "night"?
