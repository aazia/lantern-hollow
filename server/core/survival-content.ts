// Survival content, loaded and cross-checked once (src/sim/survival.ts parseSurvivalContent). Bad content refuses to
// start the town (it would otherwise fail in the middle of someone's meal); CI checks the same files.
import items from '../../content/items.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import fungi from '../../content/rules/fungi.json' with { type: 'json' };
import cooking from '../../content/rules/cooking.json' with { type: 'json' };
import hankFungi from '../../content/cast/mushrooms/hank.json' with { type: 'json' };
import { checkHankLines, HankFungiLines, noFungi } from '../../src/sim/fungi.ts';
import deals from '../../content/rules/deals.json' with { type: 'json' };
import augieDeals from '../../content/cast/deals/augie.json' with { type: 'json' };
import bagelDeals from '../../content/cast/deals/bagel.json' with { type: 'json' };
import bernardoDeals from '../../content/cast/deals/bernardo.json' with { type: 'json' };
import hankDeals from '../../content/cast/deals/hank.json' with { type: 'json' };
import luneDeals from '../../content/cast/deals/lune.json' with { type: 'json' };
import simoneDeals from '../../content/cast/deals/simone.json' with { type: 'json' };
import { parseDealBank, type DealBank } from '../../shared/deals.ts';
import { parseDealRules, type DealRules } from '../../src/sim/deals.ts';
import { parseSurvivalContent, type SurvivalContent } from '../../src/sim/survival.ts';

let cached: SurvivalContent | undefined;

export function survivalContent(): SurvivalContent {
  if (cached) return cached;
  const r = parseSurvivalContent(items, scavenging, harvests, fungi, 0, cooking);
  if (!r.content) throw new Error(`survival content: ${r.errors.slice(0, 5).join('; ')}`);
  cached = r.content;
  return cached;
}

let hankCached: HankFungiLines | undefined;

/** Hank's mushroom lines (content/cast/mushrooms/hank.json, characters): one per species, checked against fungi.json. */
export function hankFungiLines(): HankFungiLines {
  if (hankCached) return hankCached;
  const r = HankFungiLines.safeParse(hankFungi);
  if (!r.success) throw new Error(`hank mushroom lines: ${r.error.issues[0]?.message ?? 'invalid'}`);
  const bad = checkHankLines(r.data, survivalContent().fungi ?? noFungi());
  if (bad.length) throw new Error(`hank mushroom lines: ${bad.slice(0, 5).join('; ')}`);
  hankCached = r.data;
  return hankCached;
}

let dealsCached: DealRules | undefined;

/** content/rules/deals.json, checked against the items (src/sim/deals.ts parseDealRules). */
export function dealRules(): DealRules {
  if (dealsCached) return dealsCached;
  const r = parseDealRules(deals, survivalContent().defs);
  if (!r.rules) throw new Error(`deal rules: ${r.errors.slice(0, 5).join('; ')}`);
  dealsCached = r.rules;
  return dealsCached;
}

/** characters' deal line banks (content/cast/deals/<npc>.json), in voice; a code they lack falls back to plain. */
export const DEAL_BANK_FILES: Record<string, unknown> = {
  augie: augieDeals,
  bagel: bagelDeals,
  bernardo: bernardoDeals,
  hank: hankDeals,
  lune: luneDeals,
  simone: simoneDeals,
};

let banksCached: Record<string, DealBank> | undefined;

export function dealBanks(): Record<string, DealBank> {
  if (banksCached) return banksCached;
  const out: Record<string, DealBank> = {};
  for (const [npc, raw] of Object.entries(DEAL_BANK_FILES)) {
    const r = parseDealBank(raw);
    if (!r.bank) throw new Error(`deal lines ${npc}: ${r.error ?? 'invalid'}`);
    out[npc] = r.bank;
  }
  banksCached = out;
  return out;
}
