// Survival test setup: the real items, crops and hunt yields (content/), plus a small scenario table and nodes
// (fixtures/survival.json) that exercise edge cases on purpose.
import { ScavengingData } from '../../../src/sim/skills/scavenging.ts';
import { GatherNode } from '../../../src/sim/skills/gathering.ts';
import { parseSurvivalContent } from '../../../src/sim/survival.ts';
import items from '../../../content/items.json' with { type: 'json' };
import harvests from '../../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../../content/rules/scavenging.json' with { type: 'json' };
import raw from './survival.json' with { type: 'json' };

const real = parseSurvivalContent(items, scavenging, harvests);
if (!real.content) throw new Error(real.errors.join('\n'));

export const DEFS = real.content.defs;
export const SCAV = ScavengingData.parse(raw.scavenging);
export const NODES = raw.nodes.map((n) => GatherNode.parse(n));
export const CROPS = real.content.crops;
const puff = real.content.hunt.get('puffhopper');
if (!puff) throw new Error('no puffhopper hunt yield');
export const HUNT = puff;

/** 2027-01-15 03:00 in New York (08:00 UTC). */
export const T0 = 1_800_000_000_000;
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export const spot = (id: string) => {
  const s = SCAV.spots.find((x) => x.id === id);
  if (!s) throw new Error(id);
  return s;
};
export const LITTER = SCAV.tables[0] as (typeof SCAV.tables)[number];
