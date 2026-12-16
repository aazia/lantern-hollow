// Creature colour forms (docs/design/specs/creature-colour-forms.md, Azia 2026-12-15): each species has a few colour forms
// from its Earth look-alikes' common mutations. One form gene per individual, two copies (one from each parent):
// a dominant copy shows on its own, a recessive form needs both copies, and carriers look wild and pass it on.
// Age and season forms aren't inherited (visuals computes them from `born`, `sx` and the New York date); a unique
// form is at most one alive per species, never inherited.
//
// Numbering (agreed with visuals): one 1-based numbering over a preset's whole `forms` list, in list order, append
// only. `fm` copies only name recessive or dominant entries, `u` only a unique entry; 0 is wild.
// Pure and imported by the client (visibleForm) as well as the sim: no Node imports here.
import { z } from 'zod';
import type { Rng } from './rng.ts';

export const RARITIES = ['common', 'uncommon', 'rare', 'veryRare'] as const;
export type Rarity = (typeof RARITIES)[number];
export const INHERITANCE = ['recessive', 'dominant', 'age', 'season', 'unique'] as const;

/** The `forms` block of content/rules/genes.json. */
export const FormRules = z
  .object({
    /** Chance per copy per birth that it mutates into a form (and per birth that a missing unique appears). */
    newPerCopy: z.number().min(0).max(0.1),
    /** Target share of a species showing a form of each rarity; allele frequencies are derived from these. */
    visible: z.object(
      Object.fromEntries(RARITIES.map((r) => [r, z.number().min(0).max(0.5)])) as Record<Rarity, z.ZodNumber>,
    ),
  })
  .loose();
export type FormRules = z.infer<typeof FormRules>;

/** What the sim reads of one entry of a preset's `forms` list (the look overrides are visuals'). */
export interface FormDef {
  id: string;
  inheritance: (typeof INHERITANCE)[number];
  /** Heritable forms only. */
  rarity?: Rarity;
}

/** A species' frequencies never sum past this; all are scaled down if they would. */
export const MAX_FORM_FREQ = 0.9;

const heritable = (f: FormDef | undefined): boolean =>
  f?.inheritance === 'recessive' || f?.inheritance === 'dominant';

/** 1-based indexes of the heritable forms a species allows. */
export function heritableForms(forms: readonly FormDef[], forbid: readonly string[] = []): number[] {
  return forms.flatMap((f, i) => (heritable(f) && !forbid.includes(f.id) ? [i + 1] : []));
}

/** 1-based indexes of the unique forms a species allows. */
export function uniqueForms(forms: readonly FormDef[], forbid: readonly string[] = []): number[] {
  return forms.flatMap((f, i) => (f.inheritance === 'unique' && !forbid.includes(f.id) ? [i + 1] : []));
}

/**
 * Starting allele frequency per heritable form, from the visible share its rarity should have:
 * recessive p = √share (shows with two copies), dominant p = 1 − √(1 − share) (shows with one).
 */
export function alleleFreqs(
  forms: readonly FormDef[],
  rules: FormRules,
  forbid: readonly string[] = [],
): Map<number, number> {
  const out = new Map<number, number>();
  for (const k of heritableForms(forms, forbid)) {
    const f = forms[k - 1];
    const share = rules.visible[f?.rarity ?? 'rare'];
    out.set(k, f?.inheritance === 'dominant' ? 1 - Math.sqrt(1 - share) : Math.sqrt(share));
  }
  const sum = [...out.values()].reduce((a, b) => a + b, 0);
  if (sum > MAX_FORM_FREQ) for (const [k, p] of out) out.set(k, (p * MAX_FORM_FREQ) / sum);
  return out;
}

/**
 * Which heritable form shows (1-based index into the forms list), or 0 for wild: a dominant copy wins (the earlier
 * in the list if both are), else two copies of the same recessive form, else wild. Client and server both use this.
 */
export function visibleForm(ind: { fm?: readonly number[] }, forms: readonly FormDef[]): number {
  const [a = 0, b = 0] = ind.fm ?? [];
  const dom = [a, b].filter((k) => forms[k - 1]?.inheritance === 'dominant').sort((x, y) => x - y)[0];
  if (dom) return dom;
  return a === b && forms[a - 1]?.inheritance === 'recessive' ? a : 0;
}

/** The id of the form an individual shows (its unique form first), or null if it looks wild. */
export function shownFormId(
  ind: { fm?: readonly number[]; u?: number },
  forms: readonly FormDef[],
): string | null {
  const k = ind.u ?? visibleForm(ind, forms);
  return forms[k - 1]?.id ?? null;
}

function drawAllele(r: Rng, freqs: Map<number, number>): number {
  let x = r.next();
  for (const [k, p] of freqs) if ((x -= p) < 0) return k;
  return 0;
}

/** A founder's or migrant's two copies, drawn at the species' frequencies. */
export const foundAlleles = (r: Rng, freqs: Map<number, number>): [number, number] => [
  drawAllele(r, freqs),
  drawAllele(r, freqs),
];

/** A child's copies: one at random from each parent, then each may mutate into another allowed heritable form. */
export function inheritAlleles(
  r: Rng,
  a: readonly number[] | undefined,
  b: readonly number[] | undefined,
  allowedForms: readonly number[],
  newPerCopy: number,
): [number, number] {
  const copy = (p: readonly number[] | undefined) => {
    let k = p?.[r.next() < 0.5 ? 0 : 1] ?? 0;
    if (!allowedForms.includes(k)) k = 0; // a form forbidden since, or gone from the list
    if (allowedForms.length && r.next() < newPerCopy) k = r.pick([...allowedForms]);
    return k;
  };
  return [copy(a), copy(b)];
}

/** Sanitise a preset's forms list for the sim (id, inheritance, rarity), at most `max` entries. */
export function sanitizeForms(raw: unknown, max = 12): FormDef[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, max).map((f: unknown) => {
    const o = (f ?? {}) as Record<string, unknown>;
    const inheritance = INHERITANCE.includes(o.inheritance as FormDef['inheritance'])
      ? (o.inheritance as FormDef['inheritance'])
      : 'recessive';
    const rarity = RARITIES.includes(o.rarity as Rarity) ? (o.rarity as Rarity) : undefined;
    return { id: String(o.id ?? ''), inheritance, ...(rarity && { rarity }) };
  });
}
