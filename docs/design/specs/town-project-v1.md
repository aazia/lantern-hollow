# The v1 town project: Lune's chain of social events

Short design note for CLAUDE.md §0 ("a chain of social events with no building … with friendship
arcs it is the v1 meta loop") and npcs.md §5.5d (v1 cut). Kept in specs/ for the docs-bundle cap.
The choices in §6 are Azia's; other numbers are technical defaults (PM).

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

**Built (the engine, PR 1, no AI):** the code-driven part runs: rules in `content/rules/town-events.json` and `src/sim/town-events.ts`, the runner in
`server/core/town-events.ts`, state in `town_events` / `town_event_seen` (migration 32). Numbers in `TOWN_EVENTS`
(`src/sim/config.ts`) are [DEFAULT, Azia to confirm].
- Once Lune is a resident, the next kind in the chain is planned: 7–10 days after the last ended (seeded), and
  never sooner than 2 days from now, so it is always announced ahead. The lantern evening is at the cooking fire,
  19:00 New York for 2 h. The reading circle is at its own place by Palm Court, three evenings two days apart,
  19:00 for 90 min. The swim is at the swimming bend, 06:30 for an hour. The swim is passed over until visuals adds
  `swim-bend` with the wading beach.
- Clients get a `townEvents` message on hello and on each change (props show set-up from 06:00 on the day). While
  one is coming up or under way, every NPC turn carries a code-made line ("a lantern evening on Friday evening, at
  the cooking fire"), so mentions cost nothing.
- When an evening starts, the free residents walk over and stand round the place (seat errands, as for chess),
  and the director logs a moment. Players within 15 m at any point are noted.
- At the end: two players at any one evening, or it fizzles. Done: each player who came gets the kind's keepsake
  (lantern stub, dog-eared page, river stone), and the NPCs who came keep a memory naming who came. Fizzled: no
  keepsakes; Lune keeps a quiet, hurt thought.
- **Built (the people layer, PR 2, no AI):** characters' words in `content/cast/events/<kind>.json` and `shared.json`
  (`EventLinesFile`, `EventSharedFile` in shared/cast.ts: only the slots each field takes). Each NPC mentions the
  event in its own words in its turn context (else the code-made line). At each evening the NPCs there say their
  arrive line once they've walked over, their beat at mid-evening and their leave line at the end, as overhearable
  bubbles to players within 15 m; the reading circle's evening lines replace that NPC's beat, with its passage
  (`texts`, one per event) for {text}; at the lantern evening the song's verse follows Lune's intro. A {name} line
  uses a player who is there (name cleaned as in NPC turns), or is left out. Keepsakes come with their dated words
  (`note` on the gift). Each NPC who came keeps its own note naming who came. An evening too few came to ends with
  the "just us" lines; a fizzle leaves Lune a hurt thought and a memory note, never said aloud. That night's Forum
  leads with Bernardo's piece, as written: who came, or (fizzled) nobody named.
- Still to come: Lune's proposal, invitations, the steward and the AI-written song (the schema takes their words now;
  they go on the re-record list when built).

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

## 6. Decided (Azia, 2026-12-16)
- **Nobody starts the chain before Lune arrives.** The town is quieter until she comes; her
  arrival is what wakes it.
- **Two players or it fizzles** is right.
