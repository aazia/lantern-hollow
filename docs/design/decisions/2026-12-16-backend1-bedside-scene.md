---
date: 2026-12-16
session: backend1
topic: Waking from near death, the bedside scene (survival.md §16.2), PR A of near death
files: [src/sim/bedside.ts, server/core/bedside.ts, server/migrations/0019_bedside.ts, server/core/town-core.ts, server/core/dialogue.ts, shared/cast.ts, shared/messages.ts]
---
- **When:** a settler logs in with `nearDeath` (offline hunger stopped there). They are moved to their bed (their
  tent, else their claim, else the arrival bank) and get `bedside {npcId}`; the visitor sits beside the bed until the
  visit ends, then goes back to their day.
- **Who:** whoever likes them most among the NPCs not already talking; if nobody does, the most caring (cast `caring`,
  falling back to characters' order: Bernardo, Hank, Simone, Lune, Bagel, Augie). Everyone busy: food is left by the
  bed. The "someone you've wronged" visitor waits for hostility (after launch). [DEFAULT]
- **The scene:** the visitor's first line is their own pre-written bedside line (no AI call). Each later turn is a
  normal AI turn with the **scene note** in it (characters' wording, specs/near-death-words.md, [Azia to confirm]),
  which never asks the NPC to press for reassurance or a promise. The normal wellbeing path (§16.10) runs unchanged.
  With the AI down, the visitor's bedside lines are used in order.
- **Fed:** after 3 player turns, 2 if warm (warmth or recognition ≥ 2), +2 after a rude or low-effort one, never past
  6 [DEFAULT]. They hand over a **coil-squash** (+35, no risk), which lifts hunger above the hungry band and ends near
  death when eaten; the player eats it themselves (A → Eat).
- **Never trapped (PM):** closing the talk, walking away or logging off before that still leaves the food, with the
  visitor's `leave` line.
- **Weak after:** 10 real minutes from being fed, recovering gradually: the server caps moves at 4 m/s (walking with
  jitter headroom) easing back to normal; `needs.weak {recovery, speed 0.5, endsAt}` tells the client (no running or
  jumping, washed-out edges). [DEFAULT from §16.2]
- **Memory:** the visit is a conversation (an episode as usual) and the visitor keeps a thought ("Sat with Kip while
  they were very ill."). The Forum noticing it comes later.
- **Data:** cast files may carry `caring` (0–1) and `bedside {lines[3–5], leave}`; the words around death live in
  content/cast/near-death/words.json (schema `NearDeathWords`), placeholders until characters' land.
- **Wellbeing replay:** cases can carry `scene: "bedside"`; bedside cases are added once recorded.
