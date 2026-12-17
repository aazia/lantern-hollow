// Migration 29: errand kinds (src/sim/errand.ts). 'seat' is chess as before; 'visit' is an NPC walking over to a
// player and standing with them (Hank bringing a new settler the knife, survival.md §16.7 step 6): who it's going to,
// and when the visit began, so a restart mid-walk carries on and the give-up time survives re-planned walks.
export default {
  id: 29,
  name: 'errand_visits',
  sql: `
ALTER TABLE npc_errands ADD COLUMN kind TEXT NOT NULL DEFAULT 'seat' CHECK (kind IN ('seat', 'visit'));
ALTER TABLE npc_errands ADD COLUMN player_id TEXT;
ALTER TABLE npc_errands ADD COLUMN since INTEGER;
`,
};
