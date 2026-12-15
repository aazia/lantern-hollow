# Character sheet: the generic cave goblins

Visual design for the hollow's ordinary goblins: they live in caves along the bank (hollows in
the rock and under roots, lit by their lanterns, survival.md §16.11), keep the market with
Simone, and carry lanterns everywhere ("goblins with lanterns" is on the must-keep-working
list, CLAUDE.md §9). They are background villagers on scripted routines, not AI NPCs.
Hank is a goblin too, but he's cast, with his own sheet (`hank.md`).

**This sheet follows visuals' presets** on branch `visuals-biped`
(`content/creatures/goblin-a.json`, `goblin-b.json`, `goblin-c.json`). It doesn't replace
them; it records what they're for, confirms what works, and lists what could change (§7).

**Kind:** presets of the shared **biped** body plan.
**Height:** **0.8–0.85** × player settler (approved): a bit smaller than settlers, so Hank at
1.3 stands out in any group of them.
**Reads as, from across the river:** small, busy figures in hoods and aprons, each with a
warm lantern, coming and going from the cave mouths at dusk.

---

## 1. Silhouette and proportions (as in visuals' presets)
| | Settler (1.0) | Cave goblin |
|---|---|---|
| Total height | 1.0 | 0.8–0.85 |
| Head | chibi | bigger still: `head +0.15…0.35` |
| Hands | small | big (`hand_size 0.6–0.8`) |
| Nose | small | long (`nose_length 0.4–1.0`) |
| Ears | round | `ear.goblin` |
| Legs | stubby | shorter (`leg_length -0.3` on goblin-a) |

- **Against Hank:** same species and skin family, but the generic goblins are short,
  big-headed, big-nosed and hooded; Hank is tall, lean, long-legged, with a bow. They should
  never be confused, and the presets already make that true.
- **Posture:** busy, slightly hunched, lantern held up and out in front.

## 2. The three presets (visuals'), and what each is for
| Preset | Visuals' name | Look (from the preset) | Role in the routine |
|---|---|---|---|
| `goblin-a` | lamp-keeper | green skin, hood, apron, `lantern.goblin`, keys | **Market trader:** the goblin side of the market with Simone; minds the cave lanterns |
| `goblin-b` | digger | grey-violet skin, short and wiry, small tusks, knife, candle lantern | **Digger and scavenger:** works the caves, brings up stones, roots and finds to trade |
| `goblin-c` | elder | olive skin, stooped, cloak and waistcoat, white bun, `lantern.goblin`, medal | **The elder:** sits at the cave mouth, tells the young ones where not to go |

## 3. Palettes (visuals', unchanged)
- **goblin-a:** skin `#8a9a6a`, flush `#c87868`, eyes `#d8a030`, glow `#ffb050`; tunic
  `#c8b088`, apron `#7a5a3a`, hood `#6a4a3a`.
- **goblin-b:** skin `#9a8aa8`, flush `#d07888`, eyes `#e0c050`, glow `#ffd080`; tunic
  `#4a5a4a`, trousers `#5a4a3a`, neckcloth `#c8a050`, hair `#2a2230`.
- **goblin-c:** skin `#a89a6a`, flush `#c88070`, eyes `#c8a050`, glow `#ffa040`; cloak
  `#3a3a5a`, waistcoat `#8a3a3a`, hair `#d8d0c8`.
Warm lantern glow on every one of them: right for the amber pools in look.png.

## 4. Props (in visuals' presets)
`lantern.goblin` or `lantern.candle` (`handR`) on **all three**: keep it that way (must-keep).
`keys.ring` (`hipL`, goblin-a), `knife` (`hipL`, goblin-b), `keepsake.medal` (`lapel`,
goblin-c). **Proposed additions (new):** a **market basket** for goblin-a; a **digging pick**
or trowel for goblin-b (could share Simone's `trowel`).

## 5. Three signature poses (shared)
1. **Lantern up.** Standing at a cave mouth at dusk, lantern held high, peering out.
2. **At the stall.** Leaning on the market counter, one big hand out, palm up: "What've you
   got?"
3. **The procession.** A line of goblins walking home along the bank at night, lanterns
   swinging (a group pose for the contact sheet and a scripted dusk event).

## 6. Animations
Shared clips at the presets' speeds (`1.0`, elder `0.8`).
| Clip | Goblin version |
|---|---|
| idle | lantern swaying, looking around, scratching an ear |
| walk | quick, short steps; the lantern bobs |
| talk | big hand gestures (scripted barks only, no AI) |
| carry | sacks, stones and baskets on the back |
| crouch | at a cave wall, or over something found |
| dance | stomping, clapping, in a ring at the fire |
| sit | on their heels at the cave mouth (the elder on a stool) |

**New clips:** `barter` (holding out an item, weighing another in the other hand, a nod or a
head shake), `dig` (pick or trowel at a cave wall), `lantern_raise` (pose 1), `trim_wick`
(fussing with the lantern flame; goblin-a's idle variant).

**Expressions:** `neutral`, `interested`, `sceptical` (bartering), `pleased`, `delighted`,
`asleep`. They don't need `tender` or `hurt`.

## 7. Notes for the body-plan builder: what could change
The presets already match the design (caves, lanterns, small, varied). Only small
suggestions; none is required:
1. **Tusks on goblin-b** use Bagel's `tusk.small`. In a lineup, tusks are Bagel's mark as an
   ogre, so goblin-b's tusks stay at **scale 0.8 or below** of Bagel's (decided by Azia
   2026-12-15).
2. **Variety in a crowd:** the market and procession will want more than three goblins. Small
   per-instance variation (palette ±10%, size 0.78–0.88, hood up or down) from these three
   presets, rather than new presets.
3. **New props:** the market basket and digging pick (§4).

## 8. Change over time
- Background villagers: no personal memories or keepsakes that change; goblin-c's medal is
  fixed.
- **Their caves grow** (cast-profiles.md, Homes over time): more lanterns, shelves and doors
  in the rock over the months; never houses.
- **The market** fills with more goods as the economy runs (after launch).

## 9. For the contact sheet
The three presets side by side; a lineup with a settler (1.0) and Hank (1.3); the dusk
procession with lanterns. **Sound hooks:** lantern creak, quick footsteps, short goblin
barks and laughter (no words). **Don'ts:** no crude-goblin look (warts, rotten teeth,
menace); not Tolkien or Warcraft goblins; never shown as less than the settlers.

## 10. Decisions (Azia, 2026-12-15)
- Goblin-b's tusks: smaller, at most 0.8 of Bagel's (§7).
- The market trader (`goblin-a`) becomes a named background character later: not an AI
  NPC, scripted lines only, like the tent frog (§11).

## 11. The market trader: Pip Wickfern **[Claude's draft, Azia to check name and lines]**
`goblin-a`, the lamp-keeper. Minds the goblin side of the market next to Simone and keeps
the cave lanterns lit. Quick, chatty, haggles for fun and always gives in at the end.
Never an AI NPC: a handful of scripted lines, picked at random, no memory.
- Greeting: "Light's good tonight. Things look better in good light. Prices too."
- Haggling: "Two? For that? ... Fine. Fine! Don't tell the elder."
- Closing up: "Lanterns first, then the stall. Lanterns are the important bit."
- About Simone: "She sells flowers. I sell what's under the flowers. We get on."
- At dusk: "Off to the caves. Mind the dark, it's bigger than it looks."
- Data later: `content/cast/goblins/pip.json` (lines with ids), once Azia approves.
