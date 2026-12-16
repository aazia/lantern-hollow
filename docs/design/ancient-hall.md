# The ancient hall

Azia (2026-12-15, via the PM). A giant pink-marble building off to the side of the map,
abandoned, of unknown origin. **v1: the exterior only, sealed** (visuals builds it). The
pieces, the opening and the inside come **after launch**. The NPCs' half-memories are written
now as data (`content/cast/hall/half-memories.json`), for later. Details are Claude's draft
unless marked; **[DEFAULT, Azia to confirm]** items can be used until she says otherwise.

**The principle:** being known by another person changes what is possible. The hall opens only
when the town has woken up enough to wonder about it, and only through the trust of the NPCs:
each one holds one piece and gives it only to someone who has come to know them completely.

## 1. What it is
- Huge, pink marble, older than anything else in the hollow, set apart from the town at the edge
  of the map. Columns, a wide stair, one great door with no handle and no keyhole that anyone
  can find. Above the door, a carved line too worn to read.
- Nothing grows on it or against it: no moss, no vines, no tracks. Creatures go round it. At
  dusk the marble holds the light longer than anything else, pink going violet.
- Everyone has a name for it, and they don't agree: *the hall* (Bernardo), *the Concept*
  (Bagel), *the pink house* (Simone), *that place* (Hank), *the other door* (Lune), *the
  location* (Augie). The game calls it **the ancient hall**.

## 2. The one rule: nobody ever explains where it came from
- No NPC, the Chronicle, the tent frog, the director or any prompt ever states who built it,
  when, why, or what it is for. **There is no answer in the data.** NPCs may only
  speculate, remember partly, or refuse to talk about it, and their theories contradict each
  other.
- The hall's prompt card says exactly this: "No one knows its origin. You may wonder, remember
  fragments, or disagree with others; never state an origin as fact, and never invent one as
  settled." A generated line that names a builder or purpose as fact is rejected (the same
  check as banned phrases; backend).
- **Opening it does not answer it.** The inside deepens the mystery; it never explains it.
- It is never named after, compared to or described as any real building or place, in the docs,
  prompts or lines.

## 3. How it opens (post-launch)
Azia chose: **awakening plus being known.**

1. **The pieces surface at Questioning.** Until the town's awakening (the weighted mean of
   NPC and player awareness, survival.md §16.4) reaches **40, Questioning**, NPCs have only their
   half-memories (§5). From 40, each NPC *remembers* their piece. **[DEFAULT, Azia to confirm: 40]**
2. **Each NPC gives their piece only at their deepest friendship (100)** with a player, once,
   in a quiet moment of their own choosing, never on request. An NPC already at 100 with someone
   when the town reaches 40 gives it at their next real conversation.
3. **The pieces belong to the town.** A piece given to any player counts. The town doesn't need
   one player to collect all six: it needs six NPCs each to have been known by someone.
   Each player who receives a piece keeps it in their journal; the Chronicle notes that "a piece
   of the hall has been given" (never what it is). **[DEFAULT, Azia to confirm]**
4. **The first player trusted with the last piece opens it for everyone.** When the sixth NPC
   gives their piece, that player gets the A action "open the hall" at the door. The pieces
   themselves say it never opens for one person alone (Simone's dream), so:
5. **The town gathers.** When the opener stands at the door and chooses to open it, word spreads
   at once; NPCs walk there (Hank last); online players get a soft prompt; it opens at the next
   dusk with everyone who came standing on the stair. If the opener isn't online at dusk, it
   waits for the next dusk they are. **[DEFAULT, Azia to confirm]**
6. **The Chronicle tells it** the next morning: who was there, who opened it, and that each
   piece came from someone being known. It names the six NPCs and the players they trusted.

## 4. The pieces (post-launch)
Together the six make the way in: each one is useless alone. None explains the hall.
| NPC | Piece | What it is |
|---|---|---|
| Bagel | **a word** | A word written in the margin of his own copy of his book, in a hand that isn't his. He has never said it aloud. It is the first word of the worn line over the door. |
| Simone | **a dream** | The dream she has every night: the hall lit from inside, a crowd on the stair, someone singing. It never opens for one person alone. |
| Hank | **a key** | A small pink-stone key he found years ago in the leaf litter by his spring, the only clean thing in the woods. It frightened him; he buried it. At 100 he walks you there and digs it up. |
| Bernardo | **a page** | A page in his journals, in his own handwriting, that he has no memory of writing. It says where the keyhole is. |
| Lune | **a song** | The tune she heard coming out of the open hall she saw on her travels. Sung at the door, the hall answers. |
| Augie | **a frame** | One frame from the night he "filmed" the hall (with his fingers, he insists it counts): the door open, at dusk. It says *when*. |
The pieces are fixed text (no AI), written with each NPC's moment, after launch.
If an NPC dies before giving their piece, it passes at the bedside scene to the player they trust
most; if no one, it is carved into their memorial tree, for anyone who has been told to look.
**[DEFAULT, Azia to confirm]**

## 5. Half-memories (v1 data, used after launch or when Azia says)
Each NPC has a stance and a few lines: what they half-remember, suspect or refuse. They
disagree, and that's the point. In `content/cast/hall/half-memories.json`.
- **Bernardo theorises:** four theories, a fifth he's ashamed of, written in order of how much
  he'd like them to be true.
- **Lune glimpsed one on her travels**, far away, open; she didn't go in, and thinks about it
  every night.
- **Bagel thinks it is a thought made stone**: a concept that finished thinking itself.
- **Simone dreams it** and reads it as the town's symptom: what the place won't say about itself.
- **Hank won't go near it.** Nothing lives on it; animals go round; that's enough for him.
- **Augie heard it:** he clicked at it once and it clicked back, not his click.
- **The goblins** won't trade near it or talk about it (Pip changes the subject to lamps).
They may come up in conversation only when a player mentions the hall; never more than one
line per conversation; never as an explanation.

## 6. What changes when it opens (post-launch sketch)
- The hall glows at night from inside, visible from the town: a new landmark of light.
- Town awakening rises a little (+5, data). **[DEFAULT, Azia to confirm]**
- The half-memories end; each NPC gets new lines about having stood on the stair.
- Hank goes in last, or not at all, and either is right for him.
- It can become the town's place for its biggest moments (the awakening gathering
  living-npcs.md §14.4 describes, the council later, memorials). Not decided.

## 7. Open questions for the interior (post-launch)
- What is inside: one great room, many, or more doors? Whatever it is, it must deepen the mystery
  and never explain it (§2).
- Does it change over time, or with who comes in?
- Can players build, plant or leave things inside?
- Do NPCs act differently inside (quieter, more awake)?
- Is there anything to find (a creature, a plant, an object) that exists nowhere else?
- Does it ever close again?
- Do new NPCs (after launch) carry pieces of something else?

## 8. Requests
- **Visuals (v1):** the sealed exterior (§1): pink marble, columns, stair, the door with no
  handle, the worn carved line; nothing growing on it; dusk holding the light.
- **Backend (post-launch):** the piece state (town-wide), the awakening gate, the open-the-hall
  action and gathering, the origin check on generated lines, the Chronicle entry.
- **Characters (me, when it ships):** the tent frog's answer about the pink building ("Nobody
  knows. It's sealed. Hank won't go near it, which tells you something.").
