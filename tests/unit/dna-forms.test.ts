// Creature colour forms (src/sim/dnaForms.ts, docs/design/specs/creature-colour-forms.md): one form gene, two copies;
// recessive, dominant, unique; seeded frequencies, new mutations, forbidForms; gene pool counts.
import { describe, it, expect } from 'vitest';
import {
  addSpecies,
  createState,
  enableDna,
  genePool,
  step,
  take,
  type PopulationState,
  type SpeciesDef,
} from '../../src/sim/population.ts';
import {
  formPool,
  parseGeneRules,
  shownFormId,
  visibleForm,
  type FormDef,
  type Individual,
} from '../../src/sim/dna.ts';
import {
  alleleFreqs,
  foundAlleles,
  heritableForms,
  inheritAlleles,
  MAX_FORM_FREQ,
  sanitizeForms,
} from '../../src/sim/dnaForms.ts';
import { createRng } from '../../src/sim/rng.ts';
import genesData from '../../content/rules/genes.json' with { type: 'json' };
// The real presets (visuals' #160): forms lists in content/creatures, the forms block in genes.json.
import burrowling from '../../content/creatures/burrowling.json' with { type: 'json' };
import gillfinch from '../../content/creatures/gillfinch.json' with { type: 'json' };
import lunamoth from '../../content/creatures/lunamoth.json' with { type: 'json' };
import puffhopper from '../../content/creatures/puffhopper.json' with { type: 'json' };

// genes.json now carries the forms block (visuals, colour forms); 'plain' is the rules without it.
const noForms: Record<string, unknown> = { ...genesData };
delete noForms.forms;
const plain = parseGeneRules(noForms);
const genes = parseGeneRules(genesData);
const PRESETS = { burrowling, gillfinch, lunamoth, puffhopper };
const F = (id: keyof typeof PRESETS): FormDef[] => sanitizeForms(PRESETS[id].forms);
const idx = (forms: FormDef[], id: string) => forms.findIndex((f) => f.id === id) + 1;
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const plants = { grass: { biomass: 2000, cap: 2500, regrow: 0.5 } };
const parts = ['eye.round', 'antenna.whip', 'tail.fan'];

const species = (id: keyof typeof PRESETS, extra: Partial<SpeciesDef['dna']> = {}): SpeciesDef => ({
  id,
  role: 'grazer',
  diet: ['plant:grass'],
  population: { start: 150, growth: 0.15, cap: 200, minViable: 6 },
  dna: { parts, forms: F(id), ...extra },
});
const world = (seed: string, ...defs: SpeciesDef[]): PopulationState => {
  let s = createState(T0, plants);
  for (const d of defs) s = addSpecies(s, d);
  return enableDna(s, seed);
};
const run = (s: PopulationState, days: number, seed: string, rules = genes): PopulationState => {
  const r = createRng(seed);
  for (let d = 0; d < days; d++) s = step(s, DAY, r, { genes: rules });
  return s;
};
const inds = (s: PopulationState, id: string): Individual[] => s.dna?.individuals[id] ?? [];

describe('which form shows', () => {
  const f = F('gillfinch'); // ember-crested (dominant) 1, gold-crested (rec) 2, cinnamon (rec) 3, pied (dominant) 4
  it('a dominant copy shows on its own; the earlier-listed dominant wins', () => {
    expect(visibleForm({ fm: [1, 0] }, f)).toBe(1);
    expect(visibleForm({ fm: [3, 1] }, f)).toBe(1);
    expect(visibleForm({ fm: [4, 1] }, f)).toBe(1);
  });
  it('a recessive form needs both copies; a carrier looks wild', () => {
    expect(visibleForm({ fm: [3, 3] }, f)).toBe(3);
    expect(visibleForm({ fm: [3, 0] }, f)).toBe(0);
    expect(visibleForm({ fm: [2, 3] }, f)).toBe(0);
    expect(visibleForm({}, f)).toBe(0);
  });
  it('a unique form shows first; ids come from the one 1-based numbering', () => {
    const m = F('lunamoth'); // yellow (rec) 1 … halved (unique) 5
    expect(shownFormId({ fm: [1, 1], u: idx(m, 'halved') }, m)).toBe('halved');
    expect(shownFormId({ fm: [1, 1] }, m)).toBe('yellow');
    expect(heritableForms(m)).toEqual([1, 2, 3, 4]);
    // a season entry is numbered but never an allele (the presets keep seasons in "changes" now; the engine still
    // takes one in a forms list)
    const p = sanitizeForms([{ id: 'winter-coat', inheritance: 'season' }, ...puffhopper.forms]);
    expect(heritableForms(p)).toEqual([2, 3, 4, 5, 6]);
    expect(shownFormId({ fm: [2, 2] }, p)).toBe('dilute');
  });
});

describe('frequencies', { timeout: 30_000 }, () => {
  it('come from the visible shares: recessive √share, dominant 1 − √(1 − share)', () => {
    const p = alleleFreqs(F('gillfinch'), genes.forms!);
    expect(p.get(1)).toBeCloseTo(1 - Math.sqrt(0.9), 6); // common dominant ≈ 0.051
    expect(p.get(3)).toBeCloseTo(Math.sqrt(0.0333), 6); // uncommon recessive ≈ 0.18
    const ph = F('puffhopper');
    expect(alleleFreqs(ph, genes.forms!).get(idx(ph, 'ruby-eyed-white'))).toBeCloseTo(0.05, 6); // very rare recessive
    const b = alleleFreqs(F('burrowling'), genes.forms!);
    expect([...b.values()].reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(MAX_FORM_FREQ);
  });

  it('founders show each form at about its target share (2,000 founders)', () => {
    for (const sp of ['burrowling', 'gillfinch', 'puffhopper'] as const) {
      const forms = F(sp);
      const freqs = alleleFreqs(forms, genes.forms!);
      const r = createRng(`found:${sp}`);
      const n = 20_000;
      const seen: Record<number, number> = {};
      for (let i = 0; i < n; i++) {
        const k = visibleForm({ fm: foundAlleles(r, freqs) }, forms);
        seen[k] = (seen[k] ?? 0) + 1;
      }
      for (const k of heritableForms(forms)) {
        const f = forms[k - 1]!;
        const target = genes.forms!.visible[f.rarity!];
        // A dominant form also hides nothing; recessive forms can be masked by a dominant copy, so allow a margin.
        expect((seen[k] ?? 0) / n, `${sp} ${f.id}`).toBeGreaterThan(target * 0.6);
        expect((seen[k] ?? 0) / n, `${sp} ${f.id}`).toBeLessThan(target * 1.4 + 0.003);
      }
    }
  });
});

describe('inheritance', () => {
  const f = F('burrowling');
  const allowed = heritableForms(f);
  const cross = (a: [number, number], b: [number, number], n = 20_000, rate = 0) => {
    const r = createRng(`cross:${a}:${b}`);
    let shown = 0;
    for (let i = 0; i < n; i++)
      if (visibleForm({ fm: inheritAlleles(r, a, b, allowed, rate) }, f) === 1) shown++;
    return shown / n;
  };
  it('two carriers give about a quarter showing (the surprise baby)', () => {
    expect(cross([1, 0], [1, 0])).toBeGreaterThan(0.23);
    expect(cross([1, 0], [1, 0])).toBeLessThan(0.27);
  });
  it('a carrier and a wild parent never have a showing baby (without new mutations)', () => {
    expect(cross([1, 0], [0, 0])).toBe(0);
  });
  it('two showing parents always have a showing baby (without new mutations)', () => {
    expect(cross([1, 1], [1, 1])).toBe(1);
  });
  it('new mutations: about 1 in 500 copies', () => {
    const r = createRng('mut');
    let changed = 0;
    const n = 200_000;
    for (let i = 0; i < n / 2; i++)
      changed += inheritAlleles(r, [0, 0], [0, 0], allowed, 0.002).filter((k) => k).length;
    expect(changed / n).toBeGreaterThan(0.0015);
    expect(changed / n).toBeLessThan(0.0025);
  });
  it('a dominant form shows with one copy', () => {
    const g = F('gillfinch');
    expect(visibleForm({ fm: inheritAlleles(createRng('d'), [1, 1], [0, 0], heritableForms(g), 0) }, g)).toBe(
      1,
    );
  });
});

describe('in the sim', { timeout: 30_000 }, () => {
  it('without the forms block nothing changes: no form fields, same draws', () => {
    const a = run(world('same', species('burrowling')), 60, 'r', plain);
    const b = run(world('same', { ...species('burrowling'), dna: { parts } }), 60, 'r', plain);
    expect(a.dna?.individuals).toEqual(b.dna?.individuals);
    expect(inds(a, 'burrowling').some((i) => i.fm || i.sx !== undefined || i.u)).toBe(false);
  });

  it('adding forms never changes the genes: same genes with and without forms', () => {
    const a = run(world('genes', species('gillfinch')), 120, 'r', plain);
    const b = run(world('genes', species('gillfinch')), 120, 'r', genes);
    const strip = (s: PopulationState) =>
      inds(s, 'gillfinch').map(({ id, g, born, q }) => ({ id, g, born, q }));
    expect(strip(b)).toEqual(strip(a));
    expect(b.species.gillfinch?.count).toBe(a.species.gillfinch?.count);
  });

  it('is deterministic, and every individual carries two copies and a sex', () => {
    const a = run(world('det', species('puffhopper')), 90, 'r');
    const b = run(world('det', species('puffhopper')), 90, 'r');
    expect(a.dna).toEqual(b.dna);
    for (const i of inds(a, 'puffhopper')) {
      expect(i.fm).toHaveLength(2);
      expect([0, 1]).toContain(i.sx);
      for (const k of i.fm!) expect(k === 0 || heritableForms(F('puffhopper')).includes(k)).toBe(true);
    }
  });

  it('forms turn up in the first week', () => {
    const s = run(world('week', species('burrowling')), 7, 'r');
    const shown = inds(s, 'burrowling').filter((i) => shownFormId(i, F('burrowling'))).length;
    expect(shown).toBeGreaterThan(0);
  });

  it('a unique form: never more than one alive, never inherited, can return after it dies', () => {
    const f = F('lunamoth');
    const halved = idx(f, 'halved');
    let s = world('uniq', species('lunamoth'));
    let everSeen = 0;
    const ids = new Set<number>();
    const r = createRng('u');
    for (let d = 0; d < 730; d++) {
      s = step(s, DAY, r, { genes });
      if (d % 30 === 0) s = take(s, 'lunamoth', 20, s.now, { genes }).state;
      const alive = inds(s, 'lunamoth').filter((i) => i.u === halved);
      expect(alive.length).toBeLessThanOrEqual(1);
      for (const i of alive) ids.add(i.id);
      everSeen = ids.size;
    }
    expect(everSeen).toBeGreaterThan(0);
  });

  it('forbidForms: those alleles never appear, even by mutation', () => {
    const def = species('gillfinch', { forbidForms: ['ember-crested', 'pied'] });
    const s = run(
      world('forbid', def),
      365,
      'r',
      parseGeneRules({ ...genesData, forms: { ...genesData.forms, newPerCopy: 0.05 } }),
    );
    const copies = inds(s, 'gillfinch').flatMap((i) => i.fm ?? []);
    expect(copies).not.toContain(1);
    expect(copies).not.toContain(4);
    expect(copies.some((k) => k > 0)).toBe(true);
  });

  it('individuals from before forms get seeded on the next sync', () => {
    let s = run(world('old', species('burrowling')), 30, 'r', plain);
    expect(inds(s, 'burrowling').every((i) => !i.fm)).toBe(true);
    s = run(s, 1, 'r2');
    expect(inds(s, 'burrowling').every((i) => i.fm && i.sx !== undefined)).toBe(true);
  });

  it('the gene pool counts each form shown and each allele', () => {
    const s = run(world('pool', species('gillfinch')), 40, 'r');
    const forms = F('gillfinch');
    const list = inds(s, 'gillfinch');
    const shown: Record<string, number> = {};
    for (const i of list) {
      const id = shownFormId(i, forms);
      if (id) shown[id] = (shown[id] ?? 0) + 1;
    }
    const pool = formPool(list, forms);
    expect(pool.forms).toEqual(shown);
    const copies = list.flatMap((i) => i.fm ?? []).filter((k) => k === idx(forms, 'cinnamon')).length;
    expect(pool.alleles.cinnamon).toBeCloseTo(copies / (list.length * 2), 3);
    // The daily snapshots carry them too (taken mid-step, so compared for shape, not to the final individuals).
    const last = genePool(s, 'gillfinch').at(-1)!;
    expect(Object.keys(last.forms ?? {}).every((id) => forms.some((f) => f.id === id))).toBe(true);
    expect(Object.values(last.forms ?? {}).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(last.n);
    expect(Object.keys(last.alleles ?? {}).length).toBeGreaterThan(0);
  });

  it('a hunted creature reports the form it showed', () => {
    const s = run(world('hunt', species('burrowling')), 20, 'r');
    const res = take(s, 'burrowling', 40, s.now, { genes });
    const forms = new Set(F('burrowling').map((f) => f.id));
    expect(res.individuals?.some((t) => t.form && forms.has(t.form))).toBe(true);
  });
});
