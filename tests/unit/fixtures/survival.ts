// The survival fixture, parsed with the real schemas: stand-in content until content/items.json and
// content/rules/scavenging.json exist (then the tests switch to them).
import { checkItems, type ItemDef } from '../../../shared/items.ts';
import { CropDef } from '../../../src/sim/skills/gardening.ts';
import { GatherNode } from '../../../src/sim/skills/gathering.ts';
import { HuntYield } from '../../../src/sim/skills/hunting.ts';
import { ScavengingData } from '../../../src/sim/skills/scavenging.ts';
import raw from './survival.json' with { type: 'json' };

const checked = checkItems(raw.items);
if (checked.errors.length) throw new Error(checked.errors.join('\n'));

export const DEFS: ReadonlyMap<string, ItemDef> = new Map(checked.items.map((d) => [d.id, d]));
export const SCAV = ScavengingData.parse(raw.scavenging);
export const NODES = raw.nodes.map((n) => GatherNode.parse(n));
export const CROPS = new Map(raw.crops.map((c) => [c.seed, CropDef.parse(c)]));
export const HUNT = HuntYield.parse(raw.hunt[0]);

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
