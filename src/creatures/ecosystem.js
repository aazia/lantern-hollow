// Ecosystem rules, loaded from content/rules/ecosystem.json and validated (engineering §19.2
// rule 6: content is data). Pure: no clock, no randomness, no I/O beyond the static import.
// Used by the variant maker (src/creatures/variant.js); the sim (src/sim/population.ts, owned by
// backend) is to read perWeek / chancePerDay from the same tiers.
import data from '../../content/rules/ecosystem.json' with { type: 'json' };

/** Hard ceilings no tier may pass, whatever the data says (the safety net under the data). */
export const CEILINGS = { hue: 180, size: 0.6, morph: 1, patternScale: 1, patternChange: 1, partScale: 0.6,
  partChanges: 3, coatChange: 1, hybrid: 1, newSpecies: 1, perWeek: 10, chancePerDay: 0.5 };

/** Problems with an ecosystem rules object ([] when valid). */
export function checkEcosystem(d) {
  const errs = [], tiers = d?.variantTiers?.tiers;
  if (!(d?.awakening?.npcWeight >= 0) || !(d?.awakening?.playerWeight >= 0)) errs.push('awakening weights missing');
  if (!Array.isArray(tiers) || !tiers.length) return [...errs, 'variantTiers.tiers missing'];
  tiers.forEach((t, i) => {
    if (t.tier !== i) errs.push(`tier ${i}: numbered ${t.tier}`);
    for (const [k, max] of Object.entries(CEILINGS)) {
      if (typeof t[k] !== 'number' || t[k] < 0 || t[k] > max) errs.push(`tier ${i}: ${k} must be 0..${max} (is ${t[k]})`);
    }
    const prev = tiers[i - 1];
    if (prev) {
      if (t.minAwakening < prev.minAwakening || t.minDays < prev.minDays) errs.push(`tier ${i}: opens before tier ${i - 1}`);
      for (const k of Object.keys(CEILINGS)) if (t[k] < prev[k]) errs.push(`tier ${i}: ${k} is smaller than at tier ${i - 1} (tiers only ever allow more)`);
    }
  });
  if (tiers[0] && (tiers[0].minAwakening !== 0 || tiers[0].minDays !== 0)) errs.push('tier 0 must always be open');
  return errs;
}

const errs = checkEcosystem(data);
if (errs.length) throw new Error('content/rules/ecosystem.json: ' + errs.join('; '));

export const ECOSYSTEM = data;
export const TIERS = data.variantTiers.tiers;

const mean = (a) => (a.length ? a.reduce((s, x) => s + Math.min(100, Math.max(0, +x || 0)), 0) / a.length : null);

/** The town's overall awakening, 0..100 (§14.13): NPC awareness values (§14.4) and player
 *  awareness values (§16.9), each 0..100, weighted by the rules. */
export function townAwakening(npcAwareness = [], playerAwareness = [], rules = data) {
  const n = mean(npcAwareness), p = mean(playerAwareness), w = rules.awakening;
  const parts = [[n, w.npcWeight], [p, w.playerWeight]].filter(([v, k]) => v !== null && k > 0);
  if (!parts.length) return 0;
  return parts.reduce((s, [v, k]) => s + v * k, 0) / parts.reduce((s, [, k]) => s + k, 0);
}

/** The variant tier open now: the highest whose awakening AND town age (days) are reached. */
export function tierFor(awakening = 0, townDays = 0, rules = data) {
  let out = rules.variantTiers.tiers[0];
  for (const t of rules.variantTiers.tiers) if (awakening >= t.minAwakening && townDays >= t.minDays) out = t;
  return out;
}

/** A tier by number (clamped to the ones that exist). */
export function tier(n = 0, rules = data) {
  const T = rules.variantTiers.tiers;
  return T[Math.max(0, Math.min(T.length - 1, Math.floor(+n || 0)))];
}
