# The v1 town project: Lune's chain of social events

Short design note for CLAUDE.md §0 ("a chain of social events with no building … with friendship
arcs it is the v1 meta loop") and npcs.md §5.5d (v1 cut). Kept in specs/ for the docs-bundle cap.
Every number is **[DEFAULT, Azia to confirm]**.

## 1. What it is
Three gatherings, one after another, that the whole town can come to: **a lantern evening, a
reading circle, a river swim.** Nothing gets built. What they make is shared memory: NPCs and
players remember who came, what was said, and who wasn't there. That is the point. In a world
where being known changes what's possible, a town that gathers is how people get known.

## 2. How the chain runs
- **Lune proposes; code runs it.** After her arrival event (a few weeks after launch, §5.5d),
  Lune proposes the first event at the fire. Each event is a `world.events` entry: kind,
  place, time, steward, attendees, state (`announced → happening → done | fizzled`).
- **Announced on the Forum** at least **2 days** ahead, for an ET evening (7–9 pm) when players
  are usually online. NPCs mention it in conversation in the days before (one line in their
  context: "There's a lantern evening on Friday").
- **A player steward.** Lune names one player she trusts (highest friendship among those who
  said yes) to carry it, because she sometimes leaves before her own event (her flaw, §5.5d).
  The steward gets a small reminder card and can move the time once. If nobody's named, it runs
  anyway with Bernardo standing in.
- **Spacing:** about **one event every 7–10 real days**, director-paced, never two in a week.
  When the chain ends it starts again with the season changed (a winter lantern evening is
  different from a summer one: different songs, different talk), so the loop keeps going until
  real projects arrive after launch.
- **Happens or fizzles:** an event needs at least **2 players** present at some point during
  its hour (NPCs always come, according to their routines). Fewer → it **fizzles**: the NPCs
  hold a small version among themselves, the Forum says so plainly, Lune is quietly hurt (a
  memory and a reflection), and she tries again later. Fizzling is a story too.

## 3. The three events
1. **The lantern evening** (at the river by the fire). Everyone brings a light: any item
   tagged `light`, or a paper lantern from Bernardo's stall for nothing. At the end the
   lanterns are floated on the river (a visual effect; the items are kept). Lune sings a song
   built from the town's real recent events (one AI call). Simone tells everyone what she
   thinks they're each secretly wishing for.
2. **The reading circle** (Palm Court, under the palms). **Three evenings** over a week on one
   hard, public-domain text Bernardo chooses from the quote banks (a passage, not a book).
   Bagel argues, Simone reads too much into it, Hank says one thing that turns out to be the
   best thing said, Augie stages it in shadows. Players who come to all three get a line in
   the Forum's report.
3. **The river swim** (dawn, the bend Hank says is safe that week). Players dive and surface
   with the existing controls; Hank keeps watch; Lune swims too far and is told off. Breakfast
   at the fire afterwards.

## 4. What it gives
- **Shared memories, not points.** Every attending NPC stores a memory of the event naming the
  players who came (§14.2). Conversations at an event are scored like any other: no bonus for
  turning up, and a deep talk by the lanterns counts the same as anywhere. NPC–NPC affinity
  moves only through the NPC–NPC talks that happen there (§5.5).
- **A keepsake** for each player who came: a small, non-tradable gift item (a burnt-down
  lantern stub, a dog-eared page, a river stone), shown in the inventory with the date.
- **The Forum** writes it up the next morning (one AI call, Bernardo's voice), naming who came
  (and, being Bernardo, carefully not naming who left early).
- **The next event unlocks** when this one is `done` or `fizzled`.

## 5. Cost and fallbacks
- AI calls per event: Lune's proposal (1), NPC mentions come free from context, the song (1,
  lantern evening only), the Forum write-up (1), plus normal conversations. When the AI budget
  is tight the event still runs: Lune uses a pre-written song verse and the Forum a template
  line; ambient chatter (content/cast/ambient/) fills the quiet.
- If the AI is down entirely, events still happen on time (code-driven), with canned lines.

## 6. Open questions for Azia
- Lune arrives a few weeks after launch. Should someone else start the chain before she comes
  (default: no; the town is quieter before she arrives, and her arrival is what wakes it)?
- Is "2 players or it fizzles" right for a town of up to 50 accounts?
