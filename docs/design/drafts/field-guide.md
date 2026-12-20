# Mushroom field guide (Azia, 20 Dec 2026) — design draft

**Status: design only, nothing built; not yet scheduled.** Azia's request: "Add a mushroom field guide." Companion to
`mushroom-effects-idea.md` (effects) and `mushrooms.md` (the species list and places).

## What it is

Every species starts **undiscovered**. Finding one adds its **illustration** to your guide; its **properties stay
unknown** until you learn them by experimenting, by observing, or by talking to someone. This gives mushroom collecting
a longer-term purpose without an economy, crafting or levelling.

## How it works

- **Per player.** Each settler has their own guide. A species has three states: *unseen* (nothing shown), *found* (the
  painted illustration and name appear) and then **knowledge entries**, one per fact learned (what it does, where and when
  it grows, what it is easy to mistake for).
- **How a fact is learned:** (1) **experiment**: using a mushroom reveals its effect after you have seen it happen;
  (2) **observation**: noting where, when and in what weather it grew, or what grew beside it; (3) **conversation**: a
  resident (Hank on lookalikes, Simone on wonders, Lune on night species) tells you, in character, and only what they
  would know. Residents' own knowledge comes from content data, never invented by the AI, and the game records the fact.
- **Friends share knowledge.** A player can show a page to a friend or tell them in conversation; the friend gets a
  *heard-of* entry (marked "told by <name>") that becomes firm knowledge only after they confirm it themselves. No
  automatic sharing and **no objective markers or locations on the maps**.
- **Some species appear only under conditions:** certain times of day, weather, near particular species, in secluded
  places, or after an unusual ecological event. The guide records the condition once you have seen it, never beforehand.
  Rare ones are a story you tell friends.

## Look and controls

- A book in Astra's approved interface style (illustrated pages, painted entries, small ink ticks). Unknown parts are
  blank painted outlines or a "not yet known" line.
- Opened from the flower menu, and with a key. **J is free now that the journal is off**, but that is Azia's call.
- Reading it never obstructs the game: it closes like the bag.

## Data (suggested)

- Content: species entries in `content/rules/fungi.json` get a list of *facts* (id, kind: effect / habitat / time /
  weather / lookalike, text, who may teach it).
- Server: a `field_guide` table (player, species, found_at) and a `field_guide_facts` table (player, species, fact id,
  how learned, learned_at, told_by). Both go into account export and delete (backend.md §20).
- Wire: the guide is sent to its owner only. Other players only see what is told to them in a conversation or a share.

## Rules to keep

- No reward for filling the guide: no XP, no banner, no completion percentage nagging.
- Nothing in it identifies real mushrooms or gives real-world dosing or preparation; these are the hollow's species.
- NPC teaching follows the voice bibles and §15/§16.10; residents never reveal what they would not know.
- Solo players get the same book; residents are their source.

## Open questions for Azia

1. Is the guide in v1, or the first thing after v1? (Foraging is v1's focus, which argues for v1.)
2. Which key: J, or a new one (B for book)?
3. Does a found-but-unknown species show its name, or only the picture?
4. Can a friend's "told by" entry be shown to NPCs, so residents can ask "did you hear that from them?"
