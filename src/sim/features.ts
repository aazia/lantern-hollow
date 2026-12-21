// Systems built but deferred from v1 (Azia, 2026-12-19). The code, content and tests stay; these switches turn them
// off. Planting and the Dreamseed have no switch: the game has no way to do either yet.
export interface Features {
  hunting: boolean;
  /** Cooking and eating. */
  cooking: boolean;
  /** Hunger, and so starvation. */
  hunger: boolean;
  spoilage: boolean;
  /** Every deal: trade, lend and promise, with NPCs. */
  deals: boolean;
  /** Townsfolk walking up unasked to welcome a newcomer and bring the knife. */
  introVisits: boolean;
  /** The goblins' lantern walk along the river, and the fairy vendors' stalls in the glade (Azia, 20 Dec). Only the
   *  client draws these: it hides what `welcome.off` names. The goblins themselves and Bernardo's stand stay. */
  lanternWalk: boolean;
  gladeVendors: boolean;
}

export const FEATURES: Readonly<Features> = {
  hunting: false,
  cooking: false,
  hunger: false,
  spoilage: false,
  deals: false,
  introVisits: false,
  lanternWalk: false,
  gladeVendors: false,
};

/** Everything on: tests of the deferred systems (and `DEFERRED_SYSTEMS = "on"` on a test server). */
export const ALL_FEATURES: Readonly<Features> = {
  hunting: true,
  cooking: true,
  hunger: true,
  spoilage: true,
  deals: true,
  introVisits: true,
  lanternWalk: true,
  gladeVendors: true,
};

/** What's off, for the client to hide. */
export const offFeatures = (f: Features): (keyof Features)[] =>
  (Object.keys(f) as (keyof Features)[]).filter((k) => !f[k]);
