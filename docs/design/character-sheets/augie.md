# Character sheet: Augie Obscura, the Director (fairy-folk)

Visual design for the body-plan builder. Who he is: `cast-profiles.md` (Augie) and
`voices/augie.voice.md`. Base form and rules: npcs.md §5.8, art direction CLAUDE.md §4.
Names are the biped plan's; anything the kit doesn't have yet is marked **new**.

**Kind:** preset of the shared **biped** body plan, **fairy-folk, Simone's people** (Azia,
2026-12-16: no longer a bat). Same fairy body and two pairs of long glassy wings as Simone
(`character-sheets/simone.md`); his own look. The look below is **approved** (Azia, 2026-12-16).
**Height:** **1.4** × player settler, so that even with the stoop he stands about **1.3**: **as
tall as Hank** (Azia, 2026-12-16). Much taller than Simone, all of it thin.
**Reads as, from across the river:** a thin, stooped, dark figure with two pairs of
smoked-glass wings folded tight down his back like a shut umbrella, a long red scarf
dragging behind, holding up a little rectangle made of fingers. Or: lying on his back high
up in the palm fronds at Palm Court, head tipped over the edge, pages held up above his face.

---

## 1. Silhouette and proportions
| | Settler (1.0) | Augie |
|---|---|---|
| Total height | 1.0 | 1.4, about 1.3 standing (`stoop 0.6`): Hank's height |
| Head / total | ~0.48 | ~0.48 |
| Build | soft | thin and rumpled: `slender 0.6`, `girth -0.3` |
| Arms | stubby | long (`arm_length 0.6`), with long fingers for framing (`hand_size 0.4`) |
| Legs | stubby | thin (`leg_length -0.1`), bare feet (fairy-folk, like Simone) |
| Ears | round | small pointed fae ears (Simone's `ear.fae`), a pencil behind the left one |
| Wings | none | two pairs, long and narrow, Simone's `wings.dragonfly` in **smoked glass**; held folded tight down his back nearly all the time |

- **Silhouette test:** filled black: a stoop, the scarf trailing, and four narrow wing blades
  folded flat into one dark spike down his back. Simone, the same kind, is upright, crowned
  with flowers, wings loose and half-open, never still. Augie is her opposite in the same
  shape: bent, bare-headed, wings shut.
- **Posture:** hunched forward, head pushed out, as if leaning toward a viewfinder that
  doesn't exist. Hands up near his face, making frames. On the ground he looks slightly lost;
  up high, lying back with his head over an edge, he looks at home.
- **Face:** the shared fae face, narrower; big pale-gold eyes, sleepy by day and wide at
  night, heavy lids; dark mussed hair that sticks up; charcoal smudges across the nose and
  cheekbones where Simone has pollen freckles. Deadpan by default. No fangs.
- **Upside-down vision** is not a visual effect for players; it's how he acts (he tilts his
  head right over, or lies back with his head over an edge, to look at things "properly").
- **Ageing:** founder-length life (~2 years); `age` to elder; the hair greys, the smoke in the
  wings deepens toward black, the stoop deepens.

## 2. Colour palette
A dark, dusky figure who belongs in the shadows he loves, with one theatrical red. Where
Simone is the shimmer of their people, he's the soot under it.

| Role | Hex | Where |
|---|---|---|
| Skin | `#cfc4cc` | night-pale, faintly lavender |
| Skin shadow | `#9a8c98` | |
| Charcoal smudges | `#4a4048` | nose, cheekbones, the heel of one hand |
| Hair | `#2e2a34` | near-black, mussed |
| Wing membrane | `#6a5a70` at 45% opacity | **smoked glass**: dark grey-violet, warm amber `#e0a060` when lit from behind |
| Wing veins | `#2a2230` | dark, inked |
| Eyes | `#e8c860` | pale gold |
| Ink | `#1f2240` | fingertips and the tip of one ear |
| Scarf | `#a83a32` | long, red, rumpled, too long for him (it drags) (decided) |
| Shirt | `#d8ccb4` | rumpled, too big, one tail untucked |
| Waistcoat | `#3a3a48` | dark, missing a button |
| Trousers | `#2e2e38` | rolled at the ankle |
| Script pages | `#efe4cc` | dog-eared, ink notes |
| Shadow puppets | `#2a2228` | |

**Preset palette:** `back #cfc4cc`, `belly #d8ced4`, `pattern #4a4048`, `accent #a83a32`,
`glow #ffb060` (the fire he performs at; he carries no light), `eye #e8c860`, `metal #8a8070`.
**Cloth slots:** `outer #6a5a70` (wing tint, if wings use a cloth slot), `mid #d8ccb4`
(shirt), `lower #3a3a48` (waistcoat), `feet #2e2e38` (trousers; he goes barefoot),
`neck #a83a32` (scarf), `lining #e0a060`.

## 3. Clothes, hair, materials
- **Shirt:** `tunic`, too big, rumpled, slit at the back for the wings, sleeves pushed up.
- **Waistcoat:** `waistcoat`, dark, a button missing, slit for the wings.
- **Trousers:** `trousers`, dark, rolled. Barefoot.
- **Scarf:** **new** `scarf.long` at `neck`: long, red, wound twice and still dragging (a
  simple bone chain so it falls with gravity, and trails when he glides).
- **Hair:** `tuft` (**new**) or `short`, near-black, mussed.
- **Ink-stained fingers:** the same `hands.ink` overlay as Bernardo.
- **Wings:** Simone's `wings.dragonfly` (two pairs, long, narrow, veined), retinted as
  smoked glass. One hind wing has a small mended tear, stitched with red thread from the
  scarf. The day-count tally is inked on the inside of the left forewing (§8).
- Materials: matte skin and cloth; the wings are the only transparent material and let warm
  light through at the fire (backlit translucency). That's his signature: from behind, at a
  show, four dark blades turn amber.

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
1. **The frame.** Standing, stooped, both hands up making a rectangle in front of one eye,
   the other eye shut, head tilted almost upside down. "Hold. Hold."
2. **The upside-down look.** Lying on his back high up (a palm frond at Palm Court, a mushroom
   cap, a ledge), head tipped back over the edge so he sees the world upside down, script
   pages held up above his face, writing. The wings lie flat under him, the scarf hangs down.
3. **The pitch.** Wings flung wide (the only time all four open fully), both arms out,
   describing a scene that doesn't exist yet, eyes enormous, very quiet voice.

## 6. Animations
**Shared clips, Augie's settings**
| Clip | His version |
|---|---|
| idle | stooped, blinking slowly; framing things with his fingers; wings twitch when the light changes |
| walk | an awkward, long-legged walk, wings folded tight; speed 0.9 |
| run | half-run, half-glide: the wings flick open for each stride |
| talk | three words, a long pause, then a burst of fast, quiet, precise gestures about light |
| carry | clutched to his chest |
| sit | perched on the edge of things, knees up |
| crouch | low, scouting a shot |
| dance | refuses; if made to, a strange, slow, surprisingly elegant wing-sway |
| think | the upside-down look if there's an edge; otherwise head tilted fully sideways |
| hover | short glides and hops (agility "startling in the air"); the wings buzz low, never shimmer |
| wave | a small wing lift |

**Special clips (Augie)**
- `perch_lie` / `perch_write` / `perch_drop`: lying back on a high `perch` point (palm fronds,
  mushroom caps, ledges) with his head over the edge; writing; rolling off and gliding down.
  **Rig note:** no inverted rig needed; only the head and neck bend back past the edge, and
  the scarf follows gravity.
- `frame`: the finger rectangle; also used when he looks at a player he wants to cast.
- `frame_zoom`: moving the frame in and out, as if zooming.
- `pitch`: pose 3, wings open, a building scene in gestures.
- `shadow_puppet`: at the fire, hands and puppets throwing shapes on a wall (works with a
  light behind him; his wings glow amber).
- `direct`: pointing players to marks during a shadow play ("You. There. No. There.").
- `count_days`: tapping his fingers, lips moving (his day count), then a flat sigh.
- `hug_folding_chair`: the awkward hug, all elbows and wings, when someone understands him.
- `exit_frame`: the run-away exit: steps sideways out of view, deliberately, as if leaving a
  shot.

**Expressions** (shared `expr_*`, tuned)
Fairy-folk show feeling in their wings (Simone's go still when she's moved). Augie keeps his
folded tight so nobody can read them; when they move anyway, it means something.
| Expression | Augie's version |
|---|---|
| neutral | deadpan, heavy-lidded, wings shut |
| interested | eyes wide, very still; the wing tips lift a little |
| sceptical | one brow up, eyes half shut: "The scene's lying." |
| pleased | the tiniest smile, a single slow blink |
| delighted | eyes enormous, mouth open, wings half open before he can stop them: "You see it." |
| hurt | eyes down, wings pulled tighter, shoulders up |
| tender | eyes soft, wings loosen |
| asleep | curled on his side in the pinhole tent, wings folded over him, day hours |

## 7. Notes for the body-plan builder
**Biped-standard:** body, face rig, `eye.almond` (scale 1.15), `tunic`, `waistcoat`,
`trousers`, `book` or `pages`, `pencil`, shared clips and expressions.
**Shared with Simone:** `ear.fae`, the fae face, `wings.dragonfly` (retinted).
**Morphs:** `stoop 0.6`, `slender 0.6`, `girth -0.3`, `arm_length 0.6`, `hand_size 0.4`,
`leg_length -0.1`, `age 0`. Size 1.4.
**New parts:** `scarf.long` (bone chain, follows gravity), `pages`, `puppet.shadow`,
`plate.dark`, hair `tuft`, `hands.ink` (shared with Bernardo). No longer needed: `ear.bat`,
`wings.bat`, `feet.claw`, the inverted hanging rig.
**Rig:** a `perch` point on palm fronds and caps for `perch_lie`; the head and neck bend back
past an edge; the scarf and wing tips follow gravity.
**New clips:** listed above.

**Preset sketch** (biped preset format):
```json
{
  "id": "augie",
  "name": "Augie Obscura",
  "plan": "biped",
  "size": 1.4,
  "about": "the director, fairy-folk like Simone: sees upside down, shadow plays, the image invention chain",
  "morphs": { "stoop": 0.6, "slender": 0.6, "girth": -0.3, "arm_length": 0.6, "hand_size": 0.4,
              "leg_length": -0.1, "age": 0 },
  "palette": { "back": "#cfc4cc", "belly": "#d8ced4", "pattern": "#4a4048", "accent": "#a83a32",
               "glow": "#ffb060", "eye": "#e8c860", "metal": "#8a8070" },
  "cloth": { "outer": "#6a5a70", "mid": "#d8ccb4", "lower": "#3a3a48", "feet": "#2e2e38",
             "neck": "#a83a32", "lining": "#e0a060" },
  "clothes": [ { "type": "tunic", "colour": "mid" }, { "type": "waistcoat", "colour": "lower" },
               { "type": "trousers", "colour": "feet" }, { "type": "scarf.long", "colour": "neck" } ],
  "hair": { "type": "tuft", "colour": "#2e2a34" },
  "parts": [
    { "type": "eye.almond", "socket": "eye", "scale": 1.15 },
    { "type": "ear.fae", "socket": "ear", "scale": 1.0 },
    { "type": "wings.dragonfly", "socket": "wing", "scale": 1.0 },
    { "type": "pencil", "socket": "ear", "scale": 1.0, "mirror": false },
    { "type": "pages", "socket": "pocketL", "scale": 1.0, "mirror": false }
  ],
  "keepsakes": [],
  "pattern": { "type": "none", "scale": 3, "contrast": 0.3 },
  "glow": { "strength": 0.0 },
  "anim": { "speed": 0.9, "default": "idle",
            "special": ["perch_lie", "perch_write", "perch_drop", "frame", "frame_zoom", "pitch",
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
- **The day count:** ink tally marks on the inside of the left forewing, one per day,
  visible when the wings open (a texture counter).
- **Secret 100:** the dark plate only appears in his hand during the scene where he tells a
  player; after that, he wears it on a cord (`neck_pin`) for good.
- **Mood over days:** excited (more `frame`, wings twitching); afraid (`count_days` more
  often); shamed by a cancelled show (wings folded tighter, lies alone up in the fronds all
  day).
- **Awakening (§14.4):** Uncanny: looks sharply at empty corners, as if someone moved.
  Questioning: frames the sky. Suspecting: walks out of frame on purpose and peeks back.
  Knowing: looks straight up and slightly behind, at the player's camera, and nods.
  (Manifestations follow living-npcs.md §14.13: camera moves warned 2 s ahead, opt-out.)
- **Home stage** (Homes over time): the black tent with one pinhole, then the hollow
  mushroom with the pinhole room; `perch_lie` moves inside, onto a shelf under the pinhole.
- **Death and his tree** (§14.10, §16.6): a tree that grows downward from an overhang, roots
  in the air and crown toward the ground, with thin leaves like smoked glass that glow
  amber when the sun is behind them.

## 9. For the contact sheet
Turnaround (wings folded and open); the upside-down look on a frond; the three poses;
expressions; a lineup with a settler (1.0), **Simone (1.0) side by side** (same people,
opposite looks), Lune (1.15) and Hank (1.3); a backlit shot at the fire, the wings glowing
amber. **Sound hooks:** a low wing buzz (lower than Simone's), the scarf dragging, pages, a
quiet "Hold." **Don'ts:** not a second Simone (no flowers, no shimmer, no crown); not a
vampire or goth cliché; no real camera or film gear before it's invented; not modelled on any
real person.

## 10. Decisions
- Scarf: red (Azia, 2026-12-15).
- Fairy-folk, Simone's people, not a bat; the look above approved (Azia, 2026-12-16).
- Augie and Simone never flirt or date (Azia, 2026-12-16): no romantic staging between them in any pose, shot or contact sheet.
