# Character sheet: Simone de Bouquet (fairy)

Visual design for the body-plan builder. Who she is: `cast-profiles.md` (Simone) and
`voices/simone.voice.md`. Base form and rules: npcs.md §5.8, art direction CLAUDE.md §4.
Names below (morphs, clothes, parts, sockets, clips, expressions) are the biped plan's
(`content/plans/biped.json`, `tools/blender/plans/biped.py`); anything the kit doesn't have
yet is marked **new**.

**Kind:** preset of the shared **biped** body plan.
**Height:** **1.0** × player settler: player-sized, the one fairy who lives among settlers.
Wing tips reach about 1.35 when open. The warden fairies (2.0) tower over her, and that is
part of her story.
**Reads as, from across the river:** a settler-sized figure with a burst of flowers on her
head and two pairs of glassy wings catching the lamplight, never quite still.

---

## 1. Silhouette and proportions
| | Settler (1.0) | Simone |
|---|---|---|
| Total height | 1.0 | 1.0 |
| Head / total | ~0.48 | ~0.48 (settler chibi head, unchanged) |
| Build | soft | a little slighter: `slender +0.35` |
| Arms / hands | stubby | settler length, hands slightly larger in their gloves (`hand_size +0.15`) |
| Legs | stubby | `leg_length +0.15`: she's often on tiptoe |
| Wings | none | two pairs, long and narrow, from the shoulder blades; folded they fall to her knees, open they double her width |

- **Silhouette test:** filled black, she's a settler shape with an untidy crown of flowers
  sticking out at angles and four long wing blades behind. Wardens are twice as tall,
  slender and calm; Simone is small, busy and asymmetric.
- **Posture:** weight on the balls of her feet, head tilted, one hip out. Never stands
  square. When she's moved, she goes completely still (and so do the wings): the stillness
  is the tell.
- **Face:** the settler face, our own style (no Animal Crossing features, §5.8). Wide-set,
  bright green eyes, slightly hooded when she's observing someone (her "portrait" look);
  quick, lopsided smile; pollen freckles across the nose and cheeks; small pointed fae ears.
- **Ageing** (founder, ~2 years): `age` morph to elder; the flowers in her hair turn to
  dried flowers and seed heads; the wings' shimmer dims a little; the freckles fade.

## 2. Colour palette
Bright and a little chaotic, but inside the look.png family: coral-pink and violet flowers,
saturated moss green, teal glow, warm skin catching the amber light.

| Role | Hex | Where |
|---|---|---|
| Skin base | `#efd2c2` | warm, pale |
| Skin light | `#f6e0d4` | |
| Freckles / shadow | `#d89a7e` | pollen freckles (pattern `freckles`, low contrast) |
| Flush | `#e86a8a` | cheeks, nose tip, knuckles, ear tips |
| Eyes | `#3f9a6a` | bright leaf green |
| Hair | `#b8484a` | deep coral-auburn, messy |
| Wing membrane | `#bfe8e0` at 35% opacity | glassy, with an oil-sheen gradient `#9fe8d8` → `#d8a8f0` at the edges |
| Wing veins | `#5a6a8a` | thin, dark, painted |
| Wing glow | `#9fe8d8` | faint teal, only at night or when they buzz |
| Dress | `#c8607a` | dusky rose |
| Leaf patches | `#5f9a48` / `#86b84a` | stitched-on leaves, mismatched |
| Underskirt | `#e8a0b8` | petal pink, shows at the hem |
| Ribbon | `#f2c14e` | marigold, at her neck (a gift she pretends not to remember) |
| Gloves | `#d8c8a0` | canvas, grass stains `#6a9a4a`, soil `#5a4030` on the fingertips |
| Shawl (nights) | `#6a4a9a` | violet knit, dropped somewhere half the time |
| Flowers in hair | `#f08aa8`, `#a878d8`, `#fff0c0`, `#f0a050` | coral, violet, cream, salmon: never the blue one |
| Trowel | `#b8945a` metal, `#7a5a3a` handle | |

**Preset palette** (biped fields): `back #efd2c2`, `belly #f6e0d4`, `pattern #d89a7e`,
`accent #e86a8a`, `glow #9fe8d8`, `glow2 #f8c070`, `eye #3f9a6a`, `metal #b8945a`.
**Cloth slots:** `mid #c8607a` (dress), `lining #e8a0b8` (underskirt), `neck #f2c14e`
(ribbon), `outer #6a4a9a` (shawl), `lower #5f9a48` (leaf patches, if the kit maps patches to
a slot), `feet` unused (barefoot).

## 3. Clothes, hair, materials
- **Dress:** `dress.wrap` in dusky rose, knee length, hem uneven, with **leaf patches**
  stitched on where it tore (gardening). **New:** a `patches.leaf` overlay (texture decal or
  a few small cards) so patches can grow in number over her life.
- **Underskirt:** petal-pink layer showing at the hem (the `lining` slot).
- **Ribbon** at the neck (`neckcloth`, narrow variant, or **new** `ribbon.neck`).
- **Gardening gloves:** **new** `gloves.garden`, canvas, grass-stained, a size too big. She
  takes them off to touch something precious (a seed, a dream told well): a hands-bare
  variant.
- **Shawl** (`cloak`, short, front-open variant, or **new** `shawl`): nights only, and often
  left on a fence.
- **Barefoot.** No boots, ever (soil on her feet, painted).
- **Hair:** `bun`, messy, half fallen, in coral-auburn, with **flowers stuck in at odd
  angles** (**new** `flowers.scatter` on `scalp`: 4–7 small flowers in random positions,
  re-rolled each morning so they're never the same two days running). Not the warden's tidy
  `hat.flower` crown.
- **Wings:** **new** `wings.dragonfly` on `wing` (two pairs, long, narrow, glassy, veined,
  iridescent at the edges). If the kit prefers one wing part, `wings.fae` at scale 0.9 with a
  narrower shape morph is acceptable: the builder decides.
- Materials: matte skin and cloth; the wings are the only transparent, sheen material on her;
  flowers slightly glowing at dusk (emissive at low strength).

## 4. Props
| Prop | Socket | Notes |
|---|---|---|
| **Trowel** (**new** `trowel`) | `hipR` | always on her belt |
| **Seed pouch** (`pouch.seeds`) | `hipL` | shared with the wardens' pouch, smaller, embroidered |
| **Diary** (`book`, small variant) | `pocketL` / `handL` | her dream notes and "portraits" |
| **Watering can** (**new** `can.water`) | `handR` | mornings and afternoons in the gardens |
| **Seedling in a cup** (**new** `seedling`) | `handL` | for teaching and gifts |
| **Cut flower** | `handR` | she never gives cut flowers to die; she gives cuttings with roots |

## 5. Three signature poses
1. **"Let me tell you what I see."** Weight on one hip, head tilted, eyes half-hooded,
   one gloved hand lifted as if framing your face, wings half open and perfectly still.
2. **Kneeling in the soil.** Gloves off and beside her, bare hand pressed flat on the earth,
   leaning close to a seedling as if it were telling her something. (The `plant` clip, held.)
3. **"Listen. Listen."** Up on tiptoe, leaning into someone, a hand cupped at her mouth, wings
   a buzzing blur behind her. Gossip.

## 6. Animations
**Shared clips, Simone's settings**
| Clip | Her version |
|---|---|
| idle | light sway on the balls of her feet; wings flick every few seconds; variants: picks a flower out of her hair and puts it back elsewhere, sniffs the air, smooths a leaf patch |
| walk | quick, bouncy, slightly zigzag (she stops to look at things); speed 1.15 |
| run | a skipping run with wings half open; turns into `hover` on a double-tap jump |
| talk | expressive, hands drawing images in the air; wings buzz on excitement, freeze when moved |
| carry | holds things up close to her face to look at them, even heavy ones |
| sit | drops cross-legged straight into the moss |
| crouch | low, nose-close to plants (shared with peeking at gossip) |
| dance | her favourite clip: spinning, arms out, wings open; long and joyful; at the fire most nights |
| think | finger on lip, eyes up, wings slowly opening and closing |
| plant | **her craft**, shown properly: dig with the trowel, seed, firm the soil, a whisper to it |
| hover | short fairy hops: wings buzz, she lifts ~0.3 off the ground for a second or two |
| wave | a wiggle of the fingers, gloves on |

**Special clips (Simone)**
- `wings_buzz` (additive, layers over any clip): fast blur when delighted or gossiping.
- `wings_still`: wings stop dead and lower; played when she's moved, hurt or very serious.
- `talk_to_plant`: crouched, murmuring to a plant, a small nod as if it answered.
- `water`: the watering can, swinging it a little too much.
- `screen_film`: at the fire, "screening" a film from memory: framing with both hands, acting
  out two characters, a slow pull-back gesture for the ending.
- `diary_write`: quick scribbling, glance up at someone, scribbling more (portraits).
- `flower_tuck`: tucks a flower into someone's tent or behind her own ear.
- `fly_off`: the run-away exit; two hops and away over the beds.

**Expressions** (the shared `expr_*` set, tuned for her)
| Expression | Simone's version |
|---|---|
| neutral | bright, attentive, half-smile |
| interested | eyes wide, lips parted, leaning in |
| sceptical | one eyebrow up, a knowing small smile: "bad faith wearing a lovely dress" |
| pleased | lopsided grin, eyes crinkled |
| delighted | open laugh, head back, wings buzzing |
| hurt | very still and very polite: small smile that doesn't reach the eyes, wings down |
| tender | the sparkle drops: soft, open, quiet face (when she stops performing) |
| asleep | curled in the moss, wings folded over her like a blanket |
| **new** `observing` | eyes hooded, head tilted, mouth neutral: the portrait look, before "Let me tell you what I see" |

## 7. Notes for the body-plan builder
**Biped-standard:** body, face rig, `eye.almond`, `ear.fae`, hair `bun`, `dress.wrap`,
`neckcloth` (or ribbon), `cloak` (shawl), `pouch.seeds`, `book`, shared clips and expressions.

**Morphs:** `slender 0.35`, `hand_size 0.15`, `leg_length 0.15`, `nose_length -0.2`,
`age 0` (rises over her life). Everything else settler default.

**New parts requested from visuals** (the builder's names win):
`wings.dragonfly` (or `wings.fae` reshaped), `flowers.scatter` (random flowers on `scalp`,
re-rolled daily), `gloves.garden` (clothing, with a hands-bare toggle), `patches.leaf`
(overlay that can increase over time), `trowel`, `can.water`, `seedling`, optional `ribbon.neck`
and `shawl`. **New clips:** `wings_buzz` (additive), `wings_still`, `talk_to_plant`, `water`,
`screen_film`, `diary_write`, `flower_tuck`, `fly_off`. **New expression:** `observing`.

**Wings need:** their own bones (two per wing pair) so `wings_buzz` can blur them on top of
any clip, and a folded pose that clears the dress when she sits.

**Preset sketch** (in the biped preset format):
```json
{
  "id": "simone",
  "name": "Simone de Bouquet",
  "plan": "biped",
  "size": 1.0,
  "about": "the settler-sized fairy: gardener, gossip, dream reader, film buff",
  "morphs": { "slender": 0.35, "hand_size": 0.15, "leg_length": 0.15, "nose_length": -0.2, "age": 0 },
  "palette": { "back": "#efd2c2", "belly": "#f6e0d4", "pattern": "#d89a7e", "accent": "#e86a8a",
               "glow": "#9fe8d8", "glow2": "#f8c070", "eye": "#3f9a6a", "metal": "#b8945a" },
  "cloth": { "outer": "#6a4a9a", "mid": "#c8607a", "lower": "#5f9a48", "feet": "#3a2a28",
             "neck": "#f2c14e", "lining": "#e8a0b8" },
  "clothes": [ { "type": "dress.wrap", "colour": "mid" }, { "type": "neckcloth", "colour": "neck" },
               { "type": "gloves.garden", "colour": "#d8c8a0" } ],
  "hair": { "type": "bun", "colour": "#b8484a" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 1.05 },
    { "type": "ear.fae", "socket": "ear", "scale": 0.8 },
    { "type": "wings.dragonfly", "socket": "wing", "scale": 1.0 },
    { "type": "flowers.scatter", "socket": "scalp", "scale": 1.0, "mirror": false },
    { "type": "trowel", "socket": "hipR", "scale": 1.0, "mirror": false },
    { "type": "pouch.seeds", "socket": "hipL", "scale": 0.8, "mirror": false }
  ],
  "keepsakes": [ { "type": "keepsake.flower", "socket": "neck_pin" } ],
  "pattern": { "type": "freckles", "scale": 6, "contrast": 0.2 },
  "glow": { "strength": 0.5 },
  "anim": { "speed": 1.15, "default": "idle",
            "special": ["wings_buzz", "wings_still", "talk_to_plant", "water", "screen_film",
                        "diary_write", "flower_tuck", "fly_off"] }
}
```

## 8. Change over time: memories made visible
- **Keepsakes** (`lapel`, `belt`, `neck_pin`, `keepsake_wrist`; up to 4): she wears gifts
  openly and changes them often, which is the point. Likely: a shell on a ribbon at the wrist
  (`keepsake.stone`, shell variant), a ribbon from a friend, a pressed flower from someone's
  dream. Code picks from her most important memories with an item, like Bagel's. Unlike
  Bagel, she wears new ones within a day; a keepsake she keeps for weeks means something.
- **Leaf patches** grow in number with her gardening skill and time (`patches.leaf` count).
- **The blue flower:** never in her hair in public. **Proposal [Azia]:** once she has shown a
  player the blue-flower garden (secret 80), that player alone sees a tiny blue flower behind
  her ear (a per-player visual, client side).
- **Gossip about you:** no visual change; but when she *stops* gossiping about a player (her
  tell that she likes them), her `observing` expression no longer plays at them.
- **Mood over days:** happy (more `dance`, faster `wings_buzz`); hurt (wings held lower for a
  day, no flowers re-rolled: yesterday's wilted ones stay); melancholy nights (*Sehnsucht*):
  sits alone at the river with the shawl on.
- **Awakening (§14.4):** Uncanny: she counts dew drops (a `crouch` idle variant, finger
  tapping). Questioning: flowers in her hair bloom out of season (colours drift). Suspecting:
  wings go still more often, in the middle of ordinary talk. Knowing: a faint dusk-coloured
  glow around her (`glow2` rim), and her flowers always open toward her.
- **Home stage** (cast-profiles.md, Homes over time): tent in the gardens, then the grown cap
  cottage; her `sit` and `diary_write` clips move inside it.
- **Death and her tree** (§14.10, §16.6): a slender tree with two pairs of long, glassy,
  wing-shaped leaves at the top, a crown of small flowers that open at dusk, and roots that
  spread into the garden beds.

## 9. For the contact sheet (npcs.md §5.8)
Turnaround front, 3/4, side, back (wings folded and open); the three poses; the expressions;
a lineup with a settler (1.0), Bagel (1.7) and a warden fairy (2.0), so her size against the
wardens reads; a dusk shot in her gardens with only the wing glow and the flowers lit.
**Sound hooks:** wing buzz (soft, pitch rising with excitement), bare footsteps on soil,
humming, the watering can.
**Don'ts:** never sexualised (she's flirty in words only); no Tinker Bell or Disney-fairy
look (no tutu, no wand, no sparkle trail); not smaller than a settler; no blue flowers on her
in public; no shoes.

## 10. Open questions [Azia]
- Wings: four dragonfly-like blades (as written), or one pair of wider, petal-like wings
  closer to the wardens'?
- Hair colour: coral-auburn as written, or another colour?
- The blue flower seen only by the player she showed the garden to (§8): yes or no?
