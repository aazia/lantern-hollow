# The Forum: format for the morning items (for backend2's writer, 7b)

The Forum is the town notice board by the river (npcs.md §5.7; living-npcs.md §14.7). Anyone pins
notices on it at any time; Bernardo writes the town's news on it. This spec is the shape of his
items, for the overnight writer. His voice and his cowardice: `voices/bernardo.voice.md` §12 (and
the matching section of `bernardo.voice.json`). Approved by Azia (2026-12-16: "Yes, that's him"); the
limits are technical defaults, the PM's to settle. Kept in specs/ for the docs-bundle cap.

## 1. An item
```json
{
  "id": "forum-2027-01-12-1",
  "date": "2027-01-12",
  "kind": "notable",
  "headline": "A difference of opinion at the fire",
  "body": "Tuesday evening, while the stew was still too hot to eat, …",
  "ps": "It was not about the stew.",
  "byline": "B.S.",
  "names": ["hank", "simone", "bagel"],
  "sources": ["evt_8812", "talk_301"]
}
```
- `kind`: `notable` (it happened and matters), `rumour` (Simone or another gossip said it in
  public), `notice` (an event, a meeting, a lost thing), `weather` (the Weather Desk; mood as
  weather, one line).
- `headline` ≤ 60 characters; `body` 1–4 sentences, ≤ 400 characters; `ps` optional, one
  sentence ≤ 120; `byline` is `B.S.` or one of his invented writers (Ambrose Quill, the Weather
  Desk, a Lovelorn Correspondent).
- `names`: every NPC or player named, checked by code against the privacy rules (§3).
  `sources`: the events or conversations the item came from; every claim must trace to one, or
  it's cut (same check as the trial facts, specs/trials.md §5).

## 2. How often, and which
- **Machine-readable limits, quiet-day lines and an example issue:** `content/cast/forum/format.json`.
- Masthead: **The Forum**, under it "Notices, news and weather, kept by B.S."
- **One morning edition**, written overnight, posted by **6:00 New York time**: up to **5
  items** (at most 2 about any one NPC) from the last day, picked by code from the event log and NPC–NPC conversations marked
  notable (a falling-out, a confidence, news; CLAUDE.md §0: only notable ones).
- Order: the biggest `notable` first, then `rumour` (at most 2, always labelled: "It is said …"),
  then notices, then at most one `weather` line.
- **A quiet day still gets one item**, a small true one ("Nothing happened, and it was
  lovely. The river was the colour of tea."), so the board never looks dead.
- Players see what's new **since their last visit** first (§14.7), and NPCs bring items up in
  conversation that day.
- Before Bernardo's paper (the mid-game milestone, npcs.md §5.7) items are short and signed
  B.S.; after it, editions gain his invented writers, longer pieces, and player co-bylines.

## 3. What may be printed
- **NPCs:** anything they did in public; NPC–NPC talk that was overheard or that a gossip spread.
  Never a confidence between two NPCs unless one of them is a gossip and told it.
- **Players:** only public things they did in the hollow (came to the lantern evening, finished
  a hunt, a trial's verdict), by their settler name. Never what they said in a whisper, a
  journal or a private conversation; never their real life; never anything under §16.10.
- **Never** cruelty, mockery of a newcomer, or anything sexual or gory.

## 4. Tone by kind
- **notable:** plain, dated, one detail; slanted (passive voice, the louder side gets the last
  word, the truth in the P.S.) when it involves someone Bernardo fears.
- **rumour:** "It is said …"; never stated as fact; never about players.
- **notice:** as practical as he gets: what, where, when.
- **weather:** one line, the town's mood as weather.

## 5. More example items
- *notable* — "**Lune is back.** She came in by the north path just before supper with seeds, a
  rumour and burrs on her coat. The stew was, for once, adequate. — B.S."
- *notable, slanted* — "**On the matter of the benches** (Ambrose Quill). Palm Court's benches
  have been moved again. This paper takes no position on who moved them, except to note that
  they are very heavy, and few of us are very large."
- *rumour* — "It is said that Hank carried two fish home on Thursday and ate only one. Your
  correspondent draws no conclusions. Simone has drawn several."
- *notice* — "**Lantern evening, Friday at dusk,** by the fire. Bring a light, or take one from
  the stall. Lune is organising it, so come early."
- *weather* — "Fair, with a long silence moving in from the north path. Expect it to clear when
  someone apologises. — the Weather Desk"
- *quiet day* — "Nothing happened, and it was lovely. The river was the colour of tea. — B.S."
