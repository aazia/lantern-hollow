// The field guide (plan B2): what a player has found out about each mushroom, and how. Pure: the data file, the words
// for a fact, and the view sent to the owner. The server (server/core/field-guide.ts) keeps the rows.
import { z } from 'zod';
import { FUNGUS_PLACES } from './fungi.ts';

const words = z.string().min(1).max(60);
export const FieldGuideFile = z.strictObject({
  $comment: z.string().optional(),
  names: z.enum(['hank', 'find']),
  tell: z.strictObject({
    rangeM: z.number().positive().max(30),
    perHour: z.number().int().positive().max(60),
  }),
  place: z.record(z.enum(FUNGUS_PLACES), words),
  time: z.strictObject({ dawn: words, day: words, dusk: words, night: words }),
});
export type FieldGuideRules = z.infer<typeof FieldGuideFile>;

export type FactKind = 'effect' | 'place' | 'time';
export type How = 'experiment' | 'observation' | 'told';

/** Fact ids: `effect:<effect id>`, `place:<place>`, `time:<phase>`. */
export const factId = (kind: FactKind, what: string): string => `${kind}:${what}`;
export const factKind = (id: string): FactKind | null => {
  const k = id.split(':')[0];
  return k === 'effect' || k === 'place' || k === 'time' ? k : null;
};

/** What a fact says. `effectLine`: the effect's own line (content/rules/effects.json). Undefined: not a real fact. */
export function factText(
  rules: FieldGuideRules,
  id: string,
  effectLine: (effectId: string) => string | undefined,
): string | undefined {
  const [kind, what = ''] = [factKind(id), id.slice(id.indexOf(':') + 1)];
  if (kind === 'effect') {
    const l = effectLine(what);
    return l ? `Using one: ${l}` : undefined;
  }
  if (kind === 'place') {
    const w = (rules.place as Record<string, string>)[what];
    return w ? `Found ${w}.` : undefined;
  }
  if (kind === 'time') {
    const w = (rules.time as Record<string, string>)[what];
    return w ? `Found ${w}.` : undefined;
  }
  return undefined;
}

export type GuideRow = { species: string; foundAt: number | null };
export type FactRow = {
  species: string;
  fact: string;
  how: How;
  learnedAt: number;
  toldBy: string | null;
  confirmed: boolean;
};
export type GuideEntry = {
  species: string;
  /** What it looks like (always); `name` only when the naming rule allows. */
  label: string;
  name?: string;
  found: boolean;
  facts: { id: string; text: string; how: How; confirmed: boolean; by?: string }[];
};

/** The owner's guide: one entry per species, newest found first; facts in the order learned. */
export function guideView(
  rules: FieldGuideRules,
  rows: readonly GuideRow[],
  facts: readonly FactRow[],
  species: (id: string) => { label: string; name: string } | undefined,
  named: (id: string) => boolean,
  effectLine: (effectId: string) => string | undefined,
  nameOf: (playerId: string) => string | undefined,
): GuideEntry[] {
  const out: GuideEntry[] = [];
  for (const r of [...rows].sort((a, b) => (b.foundAt ?? 0) - (a.foundAt ?? 0))) {
    const s = species(r.species);
    if (!s) continue;
    const mine = facts
      .filter((f) => f.species === r.species)
      .sort((a, b) => a.learnedAt - b.learnedAt)
      .flatMap((f) => {
        const text = factText(rules, f.fact, effectLine);
        if (!text) return [];
        const by = f.toldBy ? nameOf(f.toldBy) : undefined;
        return [{ id: f.fact, text, how: f.how, confirmed: f.confirmed, ...(by && { by }) }];
      });
    out.push({
      species: r.species,
      label: s.label,
      ...((rules.names === 'find' || named(r.species)) && { name: s.name }),
      found: r.foundAt !== null,
      facts: mine,
    });
  }
  return out;
}
