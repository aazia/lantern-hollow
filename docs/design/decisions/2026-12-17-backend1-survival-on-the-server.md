# Survival on the server; Hank's welcome knife (backend1, 2026-12-17)

PM-approved plan; backend2's rules (src/sim/survival.ts) are called as written.

- **Stored per player** (migration 15, `survival_players`): bag, pantry, hunger, skills, as JSON with its shape
  version. Coming back catches up the time away (offline hunger, the pantry, spoilage) from `updated_at`.
- **Online hunger** is brought up to date every 10 s. The client gets `needs {hunger, stomach}` when the band changes.
  The UI shows the band and body cues (slower, blurred edges), never the number (PM, in the spirit of #161).
- **Starving to death** waits for the ghost system (§16.6): logged, nobody dies yet. [DEFAULT]
- **Actions:** `act {eat | drop | pantryPut | pantryTake}`, idempotent on msgId, rng seeded by the message.
  Refusals return `error act_refused` with a short reason. The pantry needs a tent, so it refuses until tents are
  on the server.
- **The knife** (§16.7 step 6: "soon after, the goblin finds the player, gives them a knife and offers to teach
  hunting"): given in code, once ever (`gifts` table), with Hank's opener. Hank opens with a newcomer who has no
  knife, mood or not; his turn is told he is handing it over and offering a hunting lesson. Given in the same
  transaction as the line that says so. When the AI is down, a plain fallback line says it. [DEFAULT]
- **Wellbeing guard (PM, must have):** never in a conversation with a care exchange, never within 24 h of a wellbeing
  alert for that player, and never in a care reply (an opener has no player text, so it can't be one).
