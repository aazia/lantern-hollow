// Colour forms, the visual side (docs/design/specs/creature-colour-forms.md): the presets' forms lists, the append-only
// numbering, and how expressGenes shows a form, the eyes, and the age and season changes.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { expressGenes, sanitizeGenome, visibleFormJs, PINK_EYE } from '../../src/creatures/schema.js';
import { visibleForm, sanitizeForms, FormRules } from '../../src/sim/dnaForms.ts';
import { parseGeneRules } from '../../src/sim/dna.ts';
import genesData from '../../content/rules/genes.json' with { type: 'json' };
import IDS from './fixtures/form-ids.json' with { type: 'json' };

const preset = (id: string) => JSON.parse(fs.readFileSync(`content/creatures/${id}.json`, 'utf8'));
const species = Object.keys(IDS).filter((k) => k !== '_note') as (keyof typeof IDS)[];
const idx = (id: string, form: string) =>
  preset(id).forms.findIndex((f: { id: string }) => f.id === form) + 1;
const NOV = { now: Date.UTC(2026, 10, 15) };

describe('colour forms in the presets', () => {
  it('every creature species has exactly five forms with unique ids, valid inheritance and rarity', () => {
    expect(species).toHaveLength(12);
    for (const s of species) {
      const forms = preset(s).forms;
      expect(forms, s).toHaveLength(5);
      expect(new Set(forms.map((f: { id: string }) => f.id)).size, s).toBe(5);
      for (const f of forms) {
        expect(['recessive', 'dominant', 'age', 'season', 'unique'], `${s}/${f.id}`).toContain(f.inheritance);
        if (f.inheritance === 'recessive' || f.inheritance === 'dominant')
          expect(['common', 'uncommon', 'rare', 'veryRare']).toContain(f.rarity);
      }
    }
  });

  it('numbering is append-only: no id moves or disappears', () => {
    for (const s of species) {
      const now = preset(s).forms.map((f: { id: string }) => f.id);
      expect(now.slice(0, IDS[s].length), s).toEqual(IDS[s]);
    }
  });

  it('every look survives sanitizing unchanged, and the sim reads the same list', () => {
    for (const s of species) {
      const raw = preset(s);
      const g = sanitizeGenome(raw);
      g.forms!.forEach((f, i) => expect(f.look, `${s}/${f.id}`).toEqual(raw.forms[i].look));
      expect(sanitizeForms(raw.forms).map((f) => f.id)).toEqual(g.forms!.map((f) => f.id));
    }
  });

  it('genes.json carries the forms rules the sim accepts', () => {
    expect(FormRules.safeParse(genesData.forms).success).toBe(true);
    expect(() => parseGeneRules(genesData)).not.toThrow();
  });

  it('the JS twin of visibleForm agrees with the sim', () => {
    const forms = sanitizeForms(preset('gillfinch').forms);
    for (let a = 0; a <= 5; a++)
      for (let b = 0; b <= 5; b++)
        expect(visibleFormJs({ fm: [a, b] }, forms)).toBe(visibleForm({ fm: [a, b] }, forms));
  });
});

describe('showing a form', () => {
  const wild = expressGenes(preset('burrowling'), { seed: 3 }, NOV).genome.palette;

  it('a recessive carrier looks wild; two copies show the form', () => {
    const k = idx('burrowling', 'leucistic');
    expect(expressGenes(preset('burrowling'), { seed: 3, fm: [k, 0] }, NOV).genome.palette).toEqual(wild);
    const two = expressGenes(preset('burrowling'), { seed: 3, fm: [k, k] }, NOV);
    expect(two.instance.form).toBe('leucistic');
    expect(two.genome.palette.back).toBe('#f4ece8');
  });

  it('a dominant form shows with one copy', () => {
    const k = idx('gillfinch', 'ember-crested');
    const r = expressGenes(preset('gillfinch'), { fm: [k, 0] }, NOV);
    expect(r.instance.form).toBe('ember-crested');
    expect(r.genome.palette.accent).toBe('#e84a3a');
  });

  it('a unique form shows from u', () => {
    const r = expressGenes(preset('veilwing'), { u: idx('veilwing', 'pink') }, NOV);
    expect(r.instance.form).toBe('pink');
    expect(r.genome.palette.back).toBe('#f0a0c0');
  });

  it('albinos get pink eyes; leucistic ones keep theirs; glow-eyed species tint the glow', () => {
    expect(expressGenes(preset('petalfish'), { fm: [5, 5] }, NOV).instance.eyes).toBe(PINK_EYE);
    const leu = idx('burrowling', 'leucistic');
    expect(expressGenes(preset('burrowling'), { fm: [leu, leu] }, NOV).instance.eyes).toBeNull();
    const w = idx('thistlehound', 'white');
    const th = expressGenes(preset('thistlehound'), { fm: [w, w] }, NOV);
    expect(th.genome.palette.eyeGlow).toBe('#9ad0ff');
  });

  it('the glow never goes dark in any form', () => {
    for (const s of species)
      for (let k = 1; k <= 5; k++) {
        const f = preset(s).forms[k - 1];
        const dna = f.inheritance === 'unique' ? { u: k } : { fm: [k, k] };
        const glow = expressGenes(preset(s), dna, NOV).genome.palette.glow ?? '#000000';
        const n = parseInt(glow.slice(1), 16);
        expect(Math.max(n >> 16, (n >> 8) & 255, n & 255), `${s}/${f.id}`).toBeGreaterThan(150);
      }
  });

  it('the halved luna moth carries its other side; the black veilwing its belly marks', () => {
    expect(expressGenes(preset('lunamoth'), { u: 5 }, NOV).instance.split).toEqual({ back: '#e8e070' });
    const b = idx('veilwing', 'black');
    expect(expressGenes(preset('veilwing'), { fm: [b, b] }, NOV).instance.bellyMarks).toBe(true);
  });
});

describe('age and season', () => {
  const day = (d: number) => d * 86400000;

  it('a puffhopper is pale in January and wild in July, the same every time', () => {
    const jan = expressGenes(preset('puffhopper'), { seed: 1 }, { now: Date.UTC(2027, 0, 15) }).genome.palette
      .back;
    const jul = expressGenes(preset('puffhopper'), { seed: 1 }, { now: Date.UTC(2027, 6, 15) }).genome.palette
      .back;
    expect(jan).toBe('#f4eefc');
    expect(jul).toBe(sanitizeGenome(preset('puffhopper')).palette.back);
    expect(
      expressGenes(preset('puffhopper'), { seed: 1 }, { now: Date.UTC(2027, 0, 15) }).genome.palette.back,
    ).toBe(jan);
  });

  it('an old male mossback darkens; a young one and a female do not', () => {
    const now = Date.UTC(2030, 10, 15),
      today = Math.floor(now / day(1));
    const old = expressGenes(preset('mossback'), { sx: 1, born: today - 2000 }, { now });
    const young = expressGenes(preset('mossback'), { sx: 1, born: today - 10 }, { now });
    const she = expressGenes(preset('mossback'), { sx: 0, born: today - 2000 }, { now });
    expect(old.genome.palette.back).toBe('#4a3a38');
    expect(old.instance.form).toBe('melanistic');
    expect(young.instance.form).toBeNull();
    expect(she.genome.palette.back).toBe(sanitizeGenome(preset('mossback')).palette.back);
  });
});
