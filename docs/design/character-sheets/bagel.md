# Character sheet: Bagel (ogre)

Visual design for the body-plan builder. Who he is: `cast-profiles.md` (Bagel) and
`voices/bagel.voice.md`. Base form and rules: npcs.md §5.8 (chibi proportions, own mesh, no
Animal Crossing features), art direction CLAUDE.md §4.

**Kind:** preset of the shared **biped** body plan (not a separate model).
**Height:** **1.7** × player settler (the biggest cast NPC; the Upper Years at 2.0 are taller
but slender). **Width:** about 2× a settler at the shoulders.
**Reads as, from across the river:** a huge, soft, dark coat-shape under a small black velvet
cap, and a warm candle at hip height. Slow, careful, heavy.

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
| Velvet cap | `#2a2433` | soft black with a violet sheen `#4a3d5e` on the folds |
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
- **Always the velvet cap:** a soft black velvet scholar's cap, slightly too small for his
  head, sitting on the back of the dome so the high forehead still shows. He never takes it
  off (it comes off only in the `sleep` pose, on his book).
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
Names are the biped plan's (`content/plans/biped.json`, `tools/blender/plans/biped.py`);
anything the kit doesn't have yet is marked **new**.

**Biped-standard:** body, face rig, `eye.almond`, `ear.ogre`, `tusk.small`, clothes
`coat.long`, `waistcoat`, `neckcloth`, `trousers`, `boots`, `cap.velvet`, props `keys.ring`,
`book`, `lantern.candle`, keepsake sockets, the shared clips and expressions.

**Morphs:** `head -0.4` (a smaller head than a settler's, relative to his body), `girth 1.0`,
`belly 1.0`, `shoulders 0.9`, `arm_length 0.7`, `hand_size 0.9`, `leg_length -0.4`,
`stoop 0.4`, `brow 1.0`, `jowls 0.6`, `nose_length 0.5`, `forehead 0.8`, `age 0` (rises over
his life). Size 1.7.

**Parts and sockets**
| Part | Socket | Notes |
|---|---|---|
| `ear.ogre` | `ear` | small, low, slightly pointed |
| `tusk.small` | `jaw` | two, worn; shown on talk and smile |
| `keys.ring` | `hipR` | jingle sound hook |
| `book` (large variant, scale ~1.6) | `arm_tuckL` / `handL` | two carry positions |
| `lantern.candle` | `handR` or `ground` | his only glow |
| **new** `snuffbox` | `pocketL` | hidden until `snuff` |
| **new** `pencil` | `ear` (one side) / `handR` | shared with Bernardo |
| **new** `stick` (elder) | `handL` | walking stick, elder stage |
| keepsakes (0–3) | `lapel`, `belt`, `neck_pin` | visible memories, set by code (§9) |
| hair `short`, combed forward | `scalp` | **new** variant `combed_forward` if `short` can't do it |

**New clips:** `book_open`, `book_page_turn`, `book_close`, `snuff`, `stove_grumble`,
`keys_unlock`, `cards_deal`, `stomp_off`, `recognise`, plus the shared `write` (not in the kit
yet; Simone and Bernardo need it too).

**Anything that needs more than a preset:** nothing. The heavy weight is morphs plus clip speed
and amplitude. If the shared rig can't stretch to 1.7 with these proportions without the
clips breaking, scale the whole rig and keep the morph values, rather than making him his own
skeleton.

**Preset sketch** (in the biped preset format):
```json
{
  "id": "bagel",
  "name": "Bagel",
  "plan": "biped",
  "size": 1.7,
  "about": "Hegel as an ogre: keeper of the Town Hall",
  "morphs": { "head": -0.4, "girth": 1.0, "belly": 1.0, "shoulders": 0.9, "arm_length": 0.7,
              "hand_size": 0.9, "leg_length": -0.4, "stoop": 0.4, "brow": 1.0, "jowls": 0.6,
              "nose_length": 0.5, "forehead": 0.8, "age": 0 },
  "palette": { "back": "#8c9a72", "belly": "#a3ad86", "pattern": "#5d6b55", "accent": "#c98670",
               "glow": "#ffb35c", "eye": "#4a5d7a", "metal": "#c99a4a" },
  "cloth": { "outer": "#3e3358", "mid": "#2f4f57", "lower": "#3a3530", "feet": "#4a3428",
             "neck": "#efe4cf", "lining": "#7a4f6e" },
  "clothes": [ { "type": "coat.long", "colour": "outer" }, { "type": "waistcoat", "colour": "mid" },
               { "type": "neckcloth", "colour": "neck" }, { "type": "trousers", "colour": "lower" },
               { "type": "boots", "colour": "feet" }, { "type": "cap.velvet", "colour": "#2a2433" } ],
  "hair": { "type": "short", "colour": "#cfc6b6" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 0.85 },
    { "type": "ear.ogre", "socket": "ear", "scale": 0.9 },
    { "type": "tusk.small", "socket": "jaw", "scale": 0.9 },
    { "type": "keys.ring", "socket": "hipR", "scale": 1.0, "mirror": false },
    { "type": "book", "socket": "arm_tuck", "scale": 1.6, "mirror": false },
    { "type": "lantern.candle", "socket": "handR", "scale": 1.0, "mirror": false }
  ],
  "keepsakes": [],
  "pattern": { "type": "none", "scale": 3, "contrast": 0.3 },
  "glow": { "strength": 0.6 },
  "anim": { "speed": 0.7, "default": "idle",
            "special": ["book_open", "book_page_turn", "book_close", "snuff", "stove_grumble",
                        "keys_unlock", "cards_deal", "stomp_off", "recognise"] }
}
```

## 8. Faces and expressions
Expressions are face-rig poses shared by every biped (blend shapes or bones), tuned per
character. The game picks one from the judge's reading of the turn (§5.3) and the NPC's
mood.
| Expression | Bagel's version |
|---|---|
| neutral | brow low, mouth pressed, eyes half-lidded: looks bored, isn't |
| interested ("Hmmmm") | brow lifts on one side, eyes open fully, head tilts |
| sceptical ("Not so fast") | brow drops further, mouth pulls to one side, one tusk shows |
| pleased (a good reason) | the one-sided dry smile, eyes crinkle, small nod |
| delighted (rare) | both brows up, a short closed-mouth laugh through the nose |
| hurt / formal | face goes flat and still, chin up, eyes stop meeting yours |
| tender (wellbeing, §16.10) | brow softens, mouth relaxes, he looks smaller |
| asleep | chin on chest, book open on his belly |

## 9. Change over time: memories made visible
NPCs remember (living-npcs.md §14.2) and change (§14.3–14.4), and players should be able to
*see* that, not only hear it. Every change below is a parameter or a part on a socket, set by
code from game state; nothing is modelled per event.
- **Keepsakes (visible memories).** A small number of `keepsake` sockets (Bagel: 3: coat
  lapel, belt, neckcloth pin) show things that matter to him, chosen by code from
  his most important memories that have an item attached: a gift from a player he likes, a
  token from a town event, something from a friend who died. A keepsake stays while the
  memory is important to him and is taken off if the friendship sours (players notice).
  Likely for Bagel: a quill from the first player who argued him round; a brass Town Hall
  medal after the first council; a pressed flower from Simone that he'd never admit to
  keeping (in his book, visible when it falls open).
- **Ageing** (founder, ~2 real years): the `age` morph (§1), plus a
  walking stick at the elder stage (a `stick` part, `hand_l`).
- **Role changes:** a chain of office if he's ever chosen to chair the council or becomes
  mayor; a schoolmaster's chalk dust on his sleeves (a texture overlay) once the school
  exists.
- **Awakening (§14.4), subtle and per stage:** Uncanny: he stops and looks at things for too
  long (an idle variant). Questioning: the book is open to blank pages. Suspecting: he looks
  up at the sky at night, a lot. Knowing: calm; the candle in his lantern burns a slightly
  different, steadier colour (`glow` hue shift, small).
- **Mood over days** (from the sim): tired (slower clips, coat unbuttoned), happy (walk
  speed up 10%, humming idle), grieving (dark armband part, `arm_l`).
- **Home stage** (cast-profiles.md, Homes over time): his tent, the Town Hall rooms and the
  armchair change where his evening clips play. No change to the body.
- **Death and his tree** (§14.10, §16.6): an elder's death leaves a tree shaped like him. For
  the tree-maker: a broad, heavy trunk with a domed crown and two low branches like long
  arms; candle-coloured glow fungus in the bark where his lantern hung.

## 10. For the contact sheet (npcs.md §5.8)
Turnaround front, 3/4, side and back; the three poses; the expressions above; a lineup with
a settler (1.0), Simone (1.0) and one of the Upper Years (2.0); a night shot with only his lantern
lit (he must still read as a shape against the teal haze).
**Sound hooks** (for the audio pass): key jingle on walk, heavy footfalls, coat rustle, the
book's thump, snuff sniff, his "Hm." on idle at most every few minutes.
**Don'ts:** no Animal Crossing features (§5.8); not a photoreal Hegel (the Town Hall statues
are the only photoreal things, on purpose); never menacing (he's an old scholar, not a
monster); no tusks bigger than his front teeth.

## 11. Decisions (Azia, 2026-12-15; closed)
- Tusks: two small, worn lower tusks.
- Hat: the black velvet cap, always.
- Coat: plum-indigo with brass.
