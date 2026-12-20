---
date: 2026-12-19
session: backend1
topic: The v1 tutorial on the server (first-session-v1.md): frog, Simone, one offer (behind NEW_ARRIVAL)
files: [src/sim/first-session.ts, server/core/town-core.ts, server/core/item-requests.ts, shared/messages.ts, content/cast/onboarding/v1.json]
---
- Steps: move, view, map, find Simone, pick, bag, the pair (0/2), offer, the frog's farewell. No Hank or Bagel.
- Tutorial mushrooms are private to the learner (one glowcap at Simone's feet, two lacepipes 6–9 m off), so they are
  always there to find and the shared patches are untouched. [DEFAULT] species and distances.
- Offering needs a recorded request (`item_requests`): once, nothing in return, no friendship score.
- "Take mushrooms together" gives one line from Simone and uses nothing [DEFAULT, Azia to confirm].
- After the farewell, two free townsfolk walk to each other (a `meet` errand) and talk as they would anyway.
- Lines the brief doesn't have yet are placeholders in content/cast/onboarding/v1.json, for characters.

**20 Dec (Azia, via PM):**
- The dawn swim is off for v1 and nothing replaces it: `river-swim` is out of the chain in
  `content/rules/town-events.json`; its kind, lines and rules stay.
- Characters is paused, so backend1 wrote the tutorial's lines in `content/cast/onboarding/v1.json`
  (the farewell is Azia's text) [DEFAULT, Azia to confirm].
- The goblins' lantern walk and the glade vendors are removed from v1: `lanternWalk` and `gladeVendors` are off in
  `src/sim/features.ts` and named in `welcome.off`; the client stops drawing them. The code stays.
