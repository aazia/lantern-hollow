Hover # The ancient hall

Azia (2026-12-15, via the PM). A giant pink-marble building off to the side of the map,
abandoned, of unknown origin. **v1: the exterior only, sealed** (visuals builds it). The
pieces, the opening and the inside come **after launch**. The NPCs' half-memories are written
now as data (`content/cast/hall/half-memories.json`), for later. Details are Claude's draft
the defaults were confirmed by Azia on 2026-12-15.

**In a subfolder** so the admin-only Well-keeper's docs bundle stays small (it reads only
top-level `docs/design/*.md`). The rule that matters is §2a: the truth never goes into any NPC or
player-facing prompt.

**The principle:** being known by another person changes what is possible. The hall opens only
when the town has woken up enough to wonder about it, and only through the trust of the NPCs:
each one holds one piece and gives it only to someone who has come to know them completely.

## 1. What it is
- Huge, pink marble, older than anything else in the hollow, set apart from the town at the edge
  of the map. Columns, a wide stair, one great door with no handle and no keyhole that anyone
  can find. Above the door, a carved line too worn to read.
- **Palm Court lies at its foot** (Azia, 2026-12-16): an outdoor clearing ringed with palms,
  where Bagel holds the town's business and trials are held. The town's civic heart sits beside
  the mystery; Bernardo writes at night on the hall's stair. The photoreal statues stand among
  the palms (living-npcs.md §14.4). Palm Court is not part of the hall and doesn't open it.
- Nothing grows on it or against it: no moss, no vines, no tracks. Creatures go round it. At
  dusk the marble holds the light longer than anything else, pink going violet.
- Everyone has a name for it, and they don't agree: *the hall* (Bernardo), *the Concept*
  (Bagel), *the pink house* (Simone), *that place* (Hank), *the other door* (Lune), *the
  location* (Augie). The game calls it **the ancient hall**.

## 2. The one rule: nobody ever explains where it came from
- No NPC, the Forum, the tent frog, the director or any prompt ever states who built it,
  when, why, or what it is for. **There is no answer in the data.** NPCs may only
  speculate, remember partly, or refuse to talk about it, and their theories contradict each
  other.
- The hall's prompt card says exactly this: "No one knows its origin. You may wonder, remember
  fragments, or disagree with others; never state an origin as fact, and never invent one as
  settled." A generated line that names a builder or purpose as fact is rejected (the same
  check as banned phrases; backend).
- **Opening it does not answer it.** The inside deepens the mystery; it never explains it.
- **There is a truth (§2a), and it is for us only.** It lives in this document and nowhere
  else: never in an NPC or player-facing prompt, a cast or voice file, a Forum entry, the frog's answers or any
  generated line. NPCs circle it (§5); they never arrive at it.
- It is never named after, compared to or described as any real building or place, in the docs,
  prompts or lines.

## 2a. The truth (never stated)
Azia (2026-12-15), in her words: *"They are its rooms and they built it. They gave up their past
because it was too beautiful and they knew it would end and they were sad about it, so they had
to leave it behind. But it always remained with them, so they stayed even though they had
forgotten."*

- **They built it out of themselves, and each person is a room.** Everyone who lives in the
  hollow, NPCs and players, has a room in the hall, made of them.
- **What they gave was not a wound. It was something too beautiful.** Each of them had
  something so beautiful they couldn't bear to watch it end, so they gave it up before it
  could, and forgot it, to be spared the ending. That is what "arriving" was. They believe they
  came as newcomers; they always belonged here.
- **It never left them.** That is why they stay in the hollow without knowing why, why they
  feel homesick standing near the hall, why nothing grows on it (it is already full).
- **Opening it is remembering a beauty that is already lost.** Bittersweet, not horror: grief
  and gratitude at once. It ties to the hollow's philosophy (Bagel's Hegel): spirit puts itself
  outside itself, forgets it is its own, and comes to recognise it as its own only through
  others. You can't get your room back alone; someone has to know you first (§3).
- **The undertow.** Not everyone wants to remember, because remembering means grieving again.
  Some NPCs hesitate before giving their piece; some players will refuse to look; a room can
  stay locked from the inside by the one it belongs to. Opening the hall is a choice the town
  argues about, not a prize everyone wants.
- **Players too.** At settler creation each player is asked, privately, *"What are you leaving
  behind?"* (../settler-creation.md §11a), and again at each rebirth. Their answers are their
  rooms: when the hall opens, each player can find what they left, and, after rebirths, the
  rooms of their past lives beside it.

## 3. How it opens (post-launch)
Azia chose: **awakening plus being known.**

1. **The pieces surface at Questioning.** Until the town's awakening (the weighted mean of
   NPC and player awareness, survival.md §16.4) reaches **40, Questioning**, NPCs have only their
   half-memories (§5). From 40, each NPC *remembers* their piece. (Azia, 2026-12-15)
2. **Each NPC gives their piece only at their deepest friendship (100)** with a player, once,
   in a quiet moment of their own choosing, never on request. They may hesitate first ("If I give
   you this, I'll remember it too. ... All right."); giving it is consent to remember. An NPC already at 100 with someone
   when the town reaches 40 gives it at their next real conversation.
3. **The pieces belong to the town.** A piece given to any player counts. The town doesn't need
   one player to collect all six: it needs six NPCs each to have been known by someone.
   Each player who receives a piece keeps it in their journal; the Forum notes that "a piece
   of the hall has been given" (never what it is). (Azia, 2026-12-15)
4. **The first player trusted with the last piece opens it for everyone.** When the sixth NPC
   gives their piece, that player gets the A action "open the hall" at the door. The pieces
   themselves say it never opens for one person alone (Simone's dream), so:
5. **The town gathers.** When the opener stands at the door and chooses to open it, word spreads
   at once; NPCs walk there (Hank last); online players get a soft prompt; it opens at the next
   dusk with everyone who came standing on the stair. If the opener isn't online at dusk, it
   waits for the next dusk they are. (Azia, 2026-12-15)
6. **The Forum tells it** the next morning: who was there, who opened it, and that each
   piece came from someone being known. It names the six NPCs and the players they trusted.

## 4. The pieces (post-launch)
Together the six make the way in: each is useless alone. Each piece is also **the beautiful
thing that NPC gave up** (§2a): holding it, they begin to remember. None of them says so.
| NPC | Piece | What it is | What it is really (never said) |
|---|---|---|---|
| Bagel | **a word** | A word in the margin of his own book, in a hand that isn't his. He has never said it aloud. The first word of the worn line over the door. | His youth with the friend who knew him best: the motto they wrote together as students, in that friend's hand. Being known like that, before he knew how rare it was. (His 100 secret, the son, stays his own.) |
| Simone | **a dream** | The dream she has every night: the hall lit from inside, a crowd on the stair, someone singing. It never opens for one person alone. | Her own dreams. She hasn't had one since she came (her 100 secret); she gave them all here, and the hall dreams them back at her. |
| Hank | **a key** | A small pink-stone key he found by his spring, the only clean thing in the woods. It frightened him; he buried it. At 100 he walks you there and digs it up. | The road. The key to the motorhome and every place it took him; holding it would mean he could leave. That's why it "broke down", and why he stayed. |
| Bernardo | **a page** | A page with its corner turned down, torn from a copy of *Parenesi*, with his pencil in the margin. It stops mid-sentence. The margin says where the keyhole is. | Someone he loved, and the evenings he read *Parenesi* aloud to them. They stopped at that sentence one night and never went on. It is the one ending he couldn't bear to reach, which is why he writes everyone else's (his 100 secret: the locked box of endings, his own unread). (Azia, 2026-12-15) |
| Lune | **a song** | The tune she heard from the open hall she glimpsed on her travels. Sung at the door, the hall answers. | Her younger self, singing. The "other door" she saw far away was this one, from the inside, the day she arrived; she gave the hall her memory of who she was (her 100 secret: she trusts others to remember her). |
| Augie | **a frame** | One frame from the night he "filmed" the hall: the door open, at dusk. It says *when*. | His film. He already made it, before, in a world with cameras; that's why he knows cameras will exist. The frame is its last shot. |

**No real text from *Parenesi*** appears on Bernardo's page, in any line or in any art: describe the page, or write an original line, unless its text is confirmed public domain.

The pieces are fixed text (no AI), written with each NPC's moment, after launch.
If an NPC dies before giving their piece, it passes at the bedside scene to the player they trust
most; if no one, it is carved into their memorial tree, for anyone who has been told to look.
(Azia, 2026-12-15)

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
- **Augie saw it the right way up:** he framed it with his fingers once, and for a moment it was the only thing he's ever seen that wasn't upside down. He hasn't framed it since.
- **The goblins** won't trade near it or talk about it (Pip changes the subject to lamps).
They may come up in conversation only when a player mentions the hall; never more than one
line per conversation; never as an explanation.

## 6. What changes when it opens (post-launch sketch)
- The hall glows at night from inside, visible from the town: a new landmark of light.
- Town awakening rises a little (+5, data). (Azia, 2026-12-15)
- The half-memories end; each NPC gets new lines about having stood on the stair, and about
  what they found in their room (still only circling it).
- Hank goes in last, or not at all, and either is right for him.
- It can become the town's place for its biggest moments (the awakening gathering
  living-npcs.md §14.4 describes, the council later, memorials). Not decided.

## 7. Open questions for the interior (post-launch)
- Inside: a room for each person (§2a). What does a room look like, and what is in it for an NPC,
  for a player, for a past life? It must move people and still never explain (§2).
- Can you visit someone else's room, or only be invited? What does a room locked from the
  inside look like from the corridor?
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
  action and gathering, the origin check on generated lines, the Forum entry.
- **Characters (me, when it ships):** the tent frog's answer about the pink building ("Nobody
  knows. It's sealed. Hank won't go near it, which tells you something.").
