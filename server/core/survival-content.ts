// Survival content, loaded and cross-checked once (src/sim/survival.ts parseSurvivalContent). Bad content refuses to
// start the town (it would otherwise fail in the middle of someone's meal); CI checks the same files.
import items from '../../content/items.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import { parseSurvivalContent, type SurvivalContent } from '../../src/sim/survival.ts';

let cached: SurvivalContent | undefined;

export function survivalContent(): SurvivalContent {
  if (cached) return cached;
  const r = parseSurvivalContent(items, scavenging, harvests);
  if (!r.content) throw new Error(`survival content: ${r.errors.slice(0, 5).join('; ')}`);
  cached = r.content;
  return cached;
}
