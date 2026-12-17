# Ambient chatter (CLAUDE.md §0)

Pre-written exchanges between pairs of townsfolk (all six; about 10 per pair, 17 Dec), used **when the AI budget is tight** instead of
a live NPC–NPC conversation. One file per pair, `<a>-<b>.json` (ids in alphabetical order).

- `exchanges[]`: `id`, `when` (`any`, `day`, `evening`, `night`; New York time), `lines[]` of
  `{ by, text }`, 2–4 lines, each by one of the pair.
- **No effect on anything:** never changes affinity, friendship, memory, gossip or the Forum.
  Players can overhear them like any NPC talk.
- Timeless on purpose: no dates, counts, inventions or events that might not have happened
  yet. Each line was checked against the speaker's banned words.
- Pick one at random for the pair and time of day; don't repeat an exchange to the same
  listener within a week [DEFAULT].
