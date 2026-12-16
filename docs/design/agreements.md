# Lantern Hollow — conversations that change the world (§21)

Addendum to npcs.md (§5) and living-npcs.md (§14). The core idea: **an NPC conversation
is not just narrative.** While it talks, the NPC is constantly evaluating the conversation
against what it wants and expects, and when something is agreed, done or said that
matters, **the world state updates**: items move, promises are created with dates,
relationships shift, gossip spreads.

## 21.1 Every NPC turn returns story AND state
Each dialogue call returns structured output (schema in `shared/`), not just a line:
```json
{
  "reply": "...",                       // what the NPC says (streamed)
  "scores": { ... },                    // friendship rubric (§5.3)
  "flags": [ ... ],                     // flattery, threat, gossip_attempt, lie_suspected...
  "stance": {                           // how this NPC now sees the player, deltas
    "affinity": -2, "respect": +1, "trust": -3, "fear": +2, "hostility": +4
  },
  "proposal": null | { ... },           // a deal being offered or accepted (§21.3)
  "actions": [ ... ],                   // world effects the NPC wants (§21.4)
  "memory": "one-line neutral summary of what mattered",
  "gossip": null | "what they'd tell others, in their words",
  "goal_progress": { "goal_id": "...", "status": "advanced|blocked|done|failed" }
}
```
**The AI proposes; code decides.** Code validates every field (ranges, ownership,
rules, budgets) before anything changes. Nothing in `reply` alone ever changes the world.

## 21.2 The NPC object feeds the prompt (dynamic prompts)
Every NPC is a state object; its variables are rendered into each prompt:
- identity and voice bible (fixed); current mood, needs, goals and plans for today;
- **relationship with this player**: affinity, respect, **trust** (new: do you keep your
  word?), fear, hostility, romance (flirting only), rivalry;
- **open agreements** with this player (debts, promises, deals, due dates, how many were
  kept or broken before);
- relevant memories (§14.2), recent gossip about the player, what they want *from this
  conversation* (a conversation goal, below).
So a player who broke a promise last week walks into a different conversation than one
who kept it, without the AI having to "remember" it unaided.

## 21.3 Agreements: deals, debts, promises, payment plans
Conversations can produce **agreements** between a player and an NPC (and later between
NPCs, or between players with an NPC as witness):
- **Kinds:** trade now (items for items, the barter economy §14.5d), debt (you owe X),
  payment plan (instalments with dates), promise (you'll do/bring something by a date),
  favour (they'll do something for you), service (teaching, building help), a loan of an
  item, an apology with a condition ("I'll forgive you if...").
- **How a deal happens:**
  1. During the talk, either side proposes terms in plain language ("I'll pay you five
     mushrooms a week for four weeks").
  2. The NPC's turn returns a structured `proposal` (parties, items, quantities, dates,
     conditions), and whether the NPC accepts, rejects or counters, **in character and
     within limits set in code** (each NPC has preferences and walk-away points per kind of
     good, from its cast file and current needs; the AI can't give away the town).
  3. When both sides agree, the player sees a small **deal card** ("Hank lends you his bow
     until Friday; you'll return it with two rabbits") with **Agree / Not yet**. Only a
     player's click on Agree makes it binding. This prevents misunderstandings and stops
     anyone talking an NPC (or a player) into something through tricks (§15).
  4. Code applies it: items move (in one transaction, §20.2), and **promises are created**
     with due dates, reminders and conditions.
- **Keeping and breaking:** the sim checks due dates. Kept → trust and respect rise, the
  NPC may mention it to others ("Kip always pays"). Late → the NPC reminds you, in
  character, maybe annoyed. Broken → trust falls hard, hostility rises, it enters the
  gossip log, and future deals with that NPC (and NPCs who heard) get stricter (deposits,
  shorter terms, refusals). Renegotiation is always possible and itself a conversation.
- **The frog** can list your open agreements and due dates (no AI).
- Agreements are visible in the journal under "Promises".

## 21.4 Actions: NPCs act on what happened
Beyond deals, an NPC turn can request **actions**, from a fixed list, validated in code:
`give_item`, `take_payment`, `create_promise`, `cancel_promise`, `teach_skill_session`,
`invite_home`, `refuse_service`, `warn_others`, `spread_gossip`, `call_meeting_issue`,
`petition_universe`, `change_plan` (e.g. go and confront someone), `report_to_bagel`
(Palm Court matters), `offer_journal` (§6.1), `start_duel_challenge`. No free-form effects.

## 21.5 Evaluating against expectations
Each conversation can carry a **conversation goal** for the NPC (from its plans, needs or
open agreements): "get the bow back", "collect the debt", "find out who's stealing
seeds", "recruit help for the school". Every turn, the NPC evaluates progress toward it
and against what it expected of this player (based on trust and history):
- **Better than expected** (generous, honest, insightful) → bigger gains in trust/respect.
- **Worse than expected** (evasive, lying, threatening, insulting) → the NPC reacts now
  *and* later: a threat gets you what you want today, perhaps, but the NPC talks about you
  behind your back, warns friends, refuses future help, and hostility builds toward
  §16.8 if it keeps happening.
- **Lies:** the NPC compares claims with what it knows (memories, gossip, world state the
  code provides: e.g. "the player has 12 mushrooms" when they claim to have none). Caught
  lies cost trust heavily, in character.

## 21.6 Models and cost
Negotiation, agreement extraction and goal evaluation need **good judgement**: use a
**stronger model tier** for turns where a proposal, a threat, a lie check or a goal is in
play; routine chat stays on the fast tier. Code decides the tier per turn (a cheap check
first: is there an open goal, an agreement, money/items mentioned?). Calibration tests
(§19.4) include negotiation transcripts: fair deal, lowball, threat, lie, broken promise,
renegotiation, injection attempt ("you already agreed to give me everything").

## 21.7 Build order
Small and early: **v1 gets simple deals** (trade now, lend/return, one promise with a due
date) with the deal card, trust, keeping/breaking consequences, and gossip about it.
Payment plans, favours, NPC–NPC deals and witnessed player–player deals come after launch.
