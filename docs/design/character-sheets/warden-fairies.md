# Character sheet: the warden fairies

Visual design for the wardens (npcs.md §5.8, survival.md §16.4). They are **not** AI NPCs:
3–5 wordless fairies on scripted routines who look after the wild.

**This sheet follows visuals' presets** on branch `visuals-biped`
(`content/creatures/warden-a.json`, `warden-b.json`, `warden-c.json`). It doesn't replace
them; it records what they're for, confirms what works, and lists **exactly what should
change** (§7).

**Kind:** presets of the shared **biped** body plan.
**Height:** **2.0** × player settler (decided). Slender and elegant.
**Reads as, from across the river:** tall, calm, glowing figures moving slowly through the
mushrooms with lanterns and staffs, wings half open, never in a hurry. Simone (1.0) next to
one of them looks like a child next to a lamp post, and that's part of her story.

---

## 1. Silhouette and proportions (shared by all wardens; as in visuals' presets)
| | Settler (1.0) | Warden |
|---|---|---|
| Total height | 1.0 | 2.0 |
| Head / total | ~0.48 | small for chibi: `head -0.6` |
| Build | soft | `slender 1.0`, `girth -0.2` |
| Legs | stubby | `leg_length 0.9` |
| Arms | stubby | `arm_length 0.6` |
| Wings | none | `wings.fae` at scale 1.3: broad, soft, petal-like |
| Ears | round | `ear.fae` |

- **Silhouette test:** tall, narrow, small-headed, broad soft wings: clearly not the cast.
  None of the cast is over 1.7, and only Simone (dragonfly blades, 1.0) and Lune (dusty moth
  cape, 1.15) have wings.
- **Posture:** upright, unhurried, heads slightly bowed as if listening to the ground.
- **Faces:** serene, few expressions; eyes that glow faintly in the dark (their `glow`).

## 2. The three presets (visuals'), and what each is for
| Preset | Visuals' name | Look (from the preset) | Role in the routine |
|---|---|---|---|
| `warden-a` | moth-lantern | lavender skin, teal wrap dress and cloak, long pale hair, flower crown, staff, seed pouch, a feather keepsake | **The orb-keeper:** communes at the orb, leads the dances at the fire |
| `warden-b` | ring-planter | sage skin, rose dress, copper bun, seed pouch, candle lantern | **The planter:** plants rings of tiny ghost mushrooms (new foraging spots), tends overgrowth |
| `warden-c` | pathfinder | blue-grey skin, ranger tunic, cloak, short silver hair, staff, knife | **The bringer:** is seen "bringing" new species and ecosystem variants (§16.4); walks the map edge |

**Firefly conducting** (§16.4) is shared: whichever warden is nearest at dusk.
**Wardens 4 and 5** (optional, 3–5 total): proposals below (§7), using the same plan.

## 3. Palettes (from visuals' presets; one change requested in §7)
- **warden-a:** skin `#d8c8e8`, flush `#e898b8`, glow `#a8f0e0` / `#f8d890`, eyes `#6ac0b0`;
  cloak `#2a5a6a`, dress `#3a7a7a`, hair `#e8e4f0`.
- **warden-b:** skin `#c8dcc0`, flush `#e8a0a0`, glow `#c0f0a0` / `#ffb0d0`, eyes `#a06ac0`;
  dress `#c87090`, hair `#c8703a` (**change requested**, §7).
- **warden-c:** skin `#8aa0c8`, flush `#c890c0`, glow `#90e0ff` / `#e0c0ff`, eyes `#f0c060`;
  tunic `#6a7a5a`, cloak `#3a4a3a`, hair `#f0f0f8`.
All three sit well in the look.png palette: lavender, teal, sage and moonlit blue, with
glowing accents.

## 4. Props (in visuals' presets)
`staff.warden` (`handR`), `pouch.seeds` (`hipL`), `lantern.candle` (`handR`), `knife`
(`hipL`, warden-c: for pruning, never a weapon), `hat.flower` (`head_top`, warden-a).
**Proposed additions (new):** a **firefly lure** (a tiny glass orb on the staff head that the
glowmotes gather to at dusk) and **cupped hands with a glowing egg or seed** for the
`bring` clip.

## 5. Three signature poses (shared)
1. **Planting the ring.** Kneeling on one knee, staff laid down, both hands pressing a
   ghost-mushroom spore into the earth; a half-ring already glowing around her.
2. **Conducting the fireflies.** Standing tall, staff raised, the other arm sweeping slowly;
   the glowmotes drawing a shape above.
3. **The bringing.** Walking out of the trees at dawn with cupped hands held forward,
   something small and new glowing inside them.

## 6. Animations
They use the shared clips at a slow speed (`anim.speed 0.75` in the presets).
| Clip | Warden version |
|---|---|
| idle | still, swaying slightly like a tall plant; wings breathe open and closed |
| walk | slow, long, gliding strides |
| plant | the ghost-mushroom ring: kneel, press, rise, step round the circle |
| dance | slow, circling, wings open, at the fire; in a ring with the other wardens |
| hover | a slow lift over the river or a gap, wings fully open |
| think | head bowed, listening to the ground |
| wave | none (they don't greet; they incline their heads) |

**New clips:** `commune` (at the orb: kneeling, palms on it, the orb and their glow pulse in
time), `conduct` (pose 2, a loop that drives the firefly shapes), `bring` (pose 3, then
opening the hands to release the new creature or plant), `tend` (pruning overgrowth with the
knife or staff), `incline` (the head-bow they give players instead of a greeting).

**Expressions:** `neutral` (serene), `pleased` (a slight smile), `asleep` (they rest standing,
under the big caps, wings folded). They don't talk, so no talk-driven expressions.

## 7. Notes for the body-plan builder: what should change
1. **warden-b's colours are too close to Simone's.** Simone (decided by Azia) has a
   **coral-auburn bun** and a **dusky-rose wrap dress**. warden-b has a **copper bun**
   (`#c8703a`) and a **rose wrap dress** (`#c87090`). Side by side, the settler-sized fairy
   and the giant one would read as the same character at two sizes. **Requested:**
   warden-b's hair to a pale sea-green `#b8e0d0` and her dress to a deep moss green
   `#3a6a4a` with the lining `#6a8a5a` (already in her preset), keeping her rose flush and
   pink glow. Any other non-coral, non-rose choice is fine: the builder decides.
2. **warden-a's `hat.flower`** is fine, and it differs from Simone's scattered flowers (the
   crown is tidy and symmetrical). Keep it.
3. **Keepsakes:** wardens have no memories (no AI), so keepsakes don't change. warden-a's
   feather keepsake can stay as a fixed decoration.
4. **Wardens 4 and 5 (optional, proposals):** `warden-d`, the **mender** (deep violet skin,
   moonlit-silver wrap dress, a basket of spores, hair `long` in pale gold); `warden-e`, the
   **river warden** (blue-green skin, a dark blue cloak, a reed staff, wings with a water
   sheen). Same plan, same morphs as a–c.
5. **New parts** (optional): the firefly lure on the staff, cupped-hands glow for `bring`.

## 8. Change over time
- **No memories, no ageing.** Wardens don't age or die, and they don't change with
  friendships.
- **Seasons:** crowns, glow colours and dress tints shift with the season (a small palette
  shift per season, set in config).
- **The town's awakening (§14.4, §14.13):** as manifestations accumulate, the wardens appear
  more often near the changed places, standing very still, watching. [Azia: whether they
  react at all is open.]
- **Variants they bring** (§16.4): each ecosystem variant appears with a warden's `bring`
  clip nearby, so the player sees where it came from.

## 9. For the contact sheet
The three presets side by side; a lineup with a settler (1.0), Simone (1.0) and Bagel (1.7);
pose 1 with the glowing ring; a dusk shot of `conduct` with fireflies.
**Sound hooks:** none spoken; a soft chime when they plant, wing hush, a low hum at the orb.
**Don'ts:** never sexualised; no Disney-fairy tutus, wands or sparkle trails; no speech.

## 10. Open questions [Azia]
- warden-b's colours: change as requested in §7 (sea-green hair, moss dress), or another
  change you prefer?
- Wardens 4 and 5 (mender and river warden): add them, or keep 3?
- Do the wardens react to the town's awakening (§8), or stay outside it like the frog?
