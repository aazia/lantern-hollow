# Character sheet: Augie Obscura, the Director (bat)

Visual design for the body-plan builder. Who he is: `cast-profiles.md` (Augie) and
`voices/augie.voice.md`. Base form and rules: npcs.md §5.8, art direction CLAUDE.md §4.
Names are the biped plan's; anything the kit doesn't have yet is marked **new**.

**Kind:** preset of the shared **biped** body plan.
**Height:** **0.85** × player settler standing (hunched), about **1.1** long hanging upside
down (approved).
**Reads as, from across the river:** a small, hunched, dark shape wrapped in its own wings
like a cape, with two huge ears and a long red scarf, holding up a little rectangle made of
fingers. Or: hanging from a rafter, scarf dangling toward the floor.

---

## 1. Silhouette and proportions
| | Settler (1.0) | Augie |
|---|---|---|
| Total height | 1.0 | 0.85 standing (`stoop 0.6`), 1.1 hanging |
| Head / total | ~0.48 | ~0.50 (a big head for the body, mostly ears) |
| Build | soft | thin and rumpled: `slender 0.6`, `girth -0.3` |
| Arms | stubby | long (`arm_length 0.6`), with long fingers for framing (`hand_size 0.4`) |
| Legs | stubby | short and thin (`leg_length -0.2`), clawed feet for hanging |
| Ears | round | huge bat ears (**new** `ear.bat`), tall as half his head, thin and translucent at the edges |
| Wings | none | membrane wings from the back and along the arms, folded and wrapped round him like a cape when he stands |

- **Silhouette test:** filled black: two tall pointed ears, a hunched cape-shape, the scarf
  trailing. Lune also has a cape of wings, but she's tall and upright with antennae and a
  pack; Augie is small, hunched and all ears.
- **Posture:** hunched forward, head pushed out, as if leaning toward a viewfinder that
  doesn't exist. Hands up near his face, making frames. On the ground he looks slightly lost;
  hanging upside down he looks at home.
- **Face:** a short snub bat nose (`nose_length -0.6`), big pale-gold eyes, sleepy by day
  and wide at night, heavy lids; a small mouth with two tiny fangs that show when he
  over-explains; fur that sticks up on top. Deadpan by default.
- **Upside-down vision** is not a visual effect for players; it's how he acts (he tilts his
  head right over to look at things "properly").
- **Ageing:** founder-length life (~2 years); `age` to elder; the fur greys round the muzzle,
  the ears droop at the tips, the hunch deepens.

## 2. Colour palette
A dark, dusky figure who belongs in the shadows he loves, with one theatrical red.

| Role | Hex | Where |
|---|---|---|
| Fur base | `#5a4a48` | dusky brown-grey |
| Fur light | `#7a6a64` | muzzle, chest |
| Fur shadow | `#3a2e30` | |
| Flush / inner ear | `#c88a7a` | ear insides, nose, finger pads (lit through when backlit) |
| Wing membrane | `#4a3444` | dark plum, veins `#2e2230`, translucent warm `#b06a5a` when lit from behind |
| Eyes | `#e8c860` | pale gold |
| Fangs | `#efe6d4` | tiny |
| Ink | `#1f2240` | fingertips and the edge of one ear |
| Scarf | `#a83a32` | long, red, rumpled, too long for him (it drags) |
| Shirt | `#d8ccb4` | rumpled, too big, one tail untucked |
| Waistcoat | `#3a3a48` | dark, missing a button |
| Script pages | `#efe4cc` | dog-eared, ink notes |
| Shadow puppets | `#2a2228` | |

**Preset palette:** `back #5a4a48`, `belly #7a6a64`, `pattern #3a2e30`, `accent #c88a7a`,
`glow #ffb060` (the fire he performs at; he carries no light), `eye #e8c860`, `metal #8a8070`.
**Cloth slots:** `outer #4a3444` (membrane tint, if wings use a cloth slot), `mid #d8ccb4`
(shirt), `lower #3a3a48` (waistcoat), `neck #a83a32` (scarf), `lining #b06a5a`,
`feet` unused (bare clawed feet).

## 3. Clothes, hair, materials
- **Shirt:** `tunic`, too big, rumpled, sleeves pushed up past the wing joints.
- **Waistcoat:** `waistcoat`, dark, a button missing.
- **Scarf:** **new** `scarf.long` at `neck`: long, red, wound twice and still dragging; it
  hangs straight down when he's upside down (a simple bone chain so it falls with gravity).
- **No trousers, no boots:** furred legs and clawed feet (the claws are for hanging).
- **Fur:** short and dense on the body, longer and sticking up on the head (a `hair` shell,
  **new** type `tuft`, or `short` in fur colour).
- **Ink-stained fingers:** the same `hands.ink` overlay as Bernardo.
- Materials: matte fur; the wing membrane is thin and lets warm light through at the edges
  (backlit translucency); the ears do the same. That's his signature at the fire.

## 4. Props
| Prop | Socket | Notes |
|---|---|---|
| **Finger frame** | both hands | not a prop: a hand pose (`frame` clip) |
| **Script pages** (**new** `pages`) | `handL` / tucked in the waistcoat (`pocketL`) | |
| **Pencil** (`pencil`) | behind one ear / `handR` | shared part |
| **Shadow puppets** (**new** `puppet.shadow`) | `handL` + `handR` | for shadow plays at the fire |
| **The dark plate** (**new** `plate.dark`) | `pocketR`, hidden | secret 100: a little plate with a blurry upside-down river; only appears in his hand when he tells you |
| **Pinhole tent / pinhole room** | set dressing | his home (cast-profiles.md, Homes over time) |

## 5. Three signature poses
1. **The frame.** Standing, hunched, both hands up making a rectangle in front of one eye, the
   other eye shut, head tilted almost upside down. "Hold. Hold."
2. **Hanging.** Upside down from a rafter or a mushroom gill by his clawed feet, wings wrapped
   round him, scarf dangling, script pages held up to his face, writing.
3. **The pitch.** Wings flung wide (the only time they open fully), both arms out, describing
   a scene that doesn't exist yet, eyes enormous, very quiet voice.

## 6. Animations
**Shared clips, Augie's settings**
| Clip | His version |
|---|---|
| idle | hunched, blinking slowly; framing things with his fingers; ears turning toward light and sound |
| walk | a slightly awkward shuffle-hop on clawed feet, wings wrapped; speed 0.9 |
| run | half-run, half-glide: wings open a little for each stride |
| talk | three words, a long pause, then a burst of fast, quiet, precise gestures about light |
| carry | clutched to his chest under the wings |
| sit | perched on the edge of things, knees up, feet gripping |
| crouch | low, scouting a shot |
| dance | refuses; if made to, a strange, slow, surprisingly elegant wing-sway |
| think | upside down if possible; otherwise head tilted fully sideways |
| hover | short glides and hops (he can fly short hops, agility "startling in the air") |
| wave | a small wing lift |

**Special clips (Augie)**
- `hang_idle` / `hang_write` / `hang_drop`: hanging upside down by the feet from a `perch`
  point (rafters, gills); dropping down and flipping upright. **Rig note:** the whole rig
  inverts from the feet; the scarf and ears follow gravity.
- `frame`: the finger rectangle; also used when he looks at a player he wants to cast.
- `frame_zoom`: moving the frame in and out, as if zooming.
- `pitch`: pose 3, wings open, a building scene in gestures.
- `shadow_puppet`: at the fire, hands and puppets throwing shapes on a wall (works with a
  light behind him).
- `direct`: pointing players to marks during a shadow play ("You. There. No. There.").
- `count_days`: tapping his fingers, lips moving (his day count), then a flat sigh.
- `hug_folding_chair`: the awkward hug, all elbows and wings, when someone understands him.
- `exit_frame`: the run-away exit: steps sideways out of view, deliberately, as if leaving a
  shot.

**Expressions** (shared `expr_*`, tuned)
| Expression | Augie's version |
|---|---|
| neutral | deadpan, heavy-lidded, ears up |
| interested | eyes wide, ears forward and very still |
| sceptical | one ear turns away, eyes half shut: "The scene's lying." |
| pleased | the tiniest smile, a single slow blink |
| delighted | eyes enormous, mouth open, fangs showing: "You see it." |
| hurt | ears flat, eyes down, wings pulled tighter |
| tender | ears relaxed and low, eyes soft |
| asleep | hanging upside down, wrapped tight, day hours |

## 7. Notes for the body-plan builder
**Biped-standard:** body, face rig, `eye.almond` (scale 1.15), `tunic`, `waistcoat`, `book` or
`pages`, `pencil`, shared clips and expressions.
**Morphs:** `stoop 0.6`, `slender 0.6`, `girth -0.3`, `arm_length 0.6`, `hand_size 0.4`,
`leg_length -0.2`, `head 0.1`, `nose_length -0.6`, `age 0`. Size 0.85.
**New parts:** `ear.bat`, `wings.bat` on `wing` (membrane from back and arms; a wrapped-cape
fold pose and a fully open pose), `scarf.long` (bone chain, follows gravity), clawed feet
(a foot variant or **new** `feet.claw`), `pages`, `puppet.shadow`, `plate.dark`, hair `tuft`,
`hands.ink` (shared with Bernardo).
**Rig:** inverted hanging needs a `perch` socket or root option so the whole body hangs from
the feet; the scarf, ears and wing tips must follow gravity both ways up.
**New clips:** listed above.

**Preset sketch** (biped preset format):
```json
{
  "id": "augie",
  "name": "Augie Obscura",
  "plan": "biped",
  "size": 0.85,
  "about": "the bat director: sees upside down, shadow plays, the image invention chain",
  "morphs": { "stoop": 0.6, "slender": 0.6, "girth": -0.3, "arm_length": 0.6, "hand_size": 0.4,
              "leg_length": -0.2, "head": 0.1, "nose_length": -0.6, "age": 0 },
  "palette": { "back": "#5a4a48", "belly": "#7a6a64", "pattern": "#3a2e30", "accent": "#c88a7a",
               "glow": "#ffb060", "eye": "#e8c860", "metal": "#8a8070" },
  "cloth": { "outer": "#4a3444", "mid": "#d8ccb4", "lower": "#3a3a48", "feet": "#3a2e30",
             "neck": "#a83a32", "lining": "#b06a5a" },
  "clothes": [ { "type": "tunic", "colour": "mid" }, { "type": "waistcoat", "colour": "lower" },
               { "type": "scarf.long", "colour": "neck" } ],
  "hair": { "type": "tuft", "colour": "#5a4a48" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 1.15 },
    { "type": "ear.bat", "socket": "ear", "scale": 1.0 },
    { "type": "wings.bat", "socket": "wing", "scale": 1.0 },
    { "type": "pencil", "socket": "ear", "scale": 1.0, "mirror": false },
    { "type": "pages", "socket": "pocketL", "scale": 1.0, "mirror": false }
  ],
  "keepsakes": [],
  "pattern": { "type": "none", "scale": 3, "contrast": 0.3 },
  "glow": { "strength": 0.0 },
  "anim": { "speed": 0.9, "default": "idle",
            "special": ["hang_idle", "hang_write", "hang_drop", "frame", "frame_zoom", "pitch",
                        "shadow_puppet", "direct", "count_days", "hug_folding_chair", "exit_frame"] }
}
```

## 8. Change over time: memories made visible
- **Keepsakes** (1–3): things from his shows: a ticket stub from the first shadow play, a
  ribbon from a cast member, a tiny sketch of a face he wants to film. Code adds one after a
  show that went well and removes one after a show he cancelled (he can't bear to wear it).
- **The image chain:** what he carries changes as the town invents (after launch): a
  pigment-stained rag (painting), a polished glass lens on a cord (glass, lenses), plates
  in the satchel he gains (photography), a hand-cranked box (film). Each is a part swapped in
  by the invention state, never generated.
- **The day count:** ink tally marks on the inside of one wing, one per day, visible when the
  wing opens (a texture counter).
- **Secret 100:** the dark plate only appears in his hand during the scene where he tells a
  player; after that, he wears it on a cord (`neck_pin`) for good.
- **Mood over days:** excited (more `frame`, faster ears); afraid (`count_days` more often);
  shamed by a cancelled show (wings wrapped tighter, hangs alone all day).
- **Awakening (§14.4):** Uncanny: looks sharply at empty corners, as if someone moved.
  Questioning: frames the sky. Suspecting: walks out of frame on purpose and peeks back.
  Knowing: looks straight up and slightly behind, at the player's camera, and nods.
  (Manifestations follow living-npcs.md §14.13: camera moves warned 2 s ahead, opt-out.)
- **Home stage** (Homes over time): the black tent with one pinhole, then the hollow
  mushroom with the pinhole room; `hang_idle` moves inside.
- **Death and his tree** (§14.10, §16.6): a tree that grows downward from an overhang, roots
  in the air and crown toward the ground, with leaves thin and dark like wing membrane that
  glow warm when the sun is behind them.

## 9. For the contact sheet
Turnaround (wings wrapped and open); hanging upside down; the three poses; expressions; a
lineup with a settler (1.0), Lune (1.15) and Hank (1.3); a backlit shot at the fire, ears and
wings glowing red-gold at the edges. **Sound hooks:** soft wing rustles, claws on wood, the
scarf dragging, a quiet "Hold." **Don'ts:** not a vampire (no cape collar, no Dracula look,
no sinister fangs); no real camera or film gear before it's invented; not modelled on any
real person.

## 10. Open questions [Azia]
- Scarf in red (as written), or another colour?
- Tiny fangs that show when he talks: yes or no?
