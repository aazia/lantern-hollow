// People on the biped body plan (assets §18.5): presets dress only from what the kit offers,
// keepsakes stay on keepsake sockets (max 3), and creatures never gain people fields.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { sanitizeGenome, PLANS, KEEPSAKE_SOCKETS } from '../../src/creatures/schema.js';

const read = (f: string) => JSON.parse(fs.readFileSync(`content/creatures/${f}`, 'utf8'));
const all = fs
  .readdirSync('content/creatures')
  .filter((f) => f.endsWith('.json'))
  .map(read);
const people = all.filter((g) => g.plan === 'biped');
const B = PLANS.biped as BodyPlan;

describe('people (biped presets)', () => {
  it('the biped kit offers clothes, hair, face bones and expressions', () => {
    expect(B.clothes.length).toBeGreaterThan(5);
    expect(B.hair.length).toBeGreaterThan(0);
    expect((B.faceBones ?? []).length).toBeGreaterThan(0);
    expect(B.clips.filter((c: string) => c.startsWith('expr_')).length).toBeGreaterThan(4);
    for (const s of KEEPSAKE_SOCKETS) expect(B.sockets).toContain(s);
  });

  it('every person preset keeps all its clothes, hair and keepsakes through sanitizing', () => {
    expect(people.length).toBeGreaterThan(0);
    for (const g of people) {
      const s = sanitizeGenome(g);
      expect(
        (s.clothes ?? []).map((c: { type: string }) => c.type),
        g.id,
      ).toEqual(g.clothes.map((c: { type: string }) => c.type));
      expect(s.hair?.type ?? null, g.id).toBe(g.hair?.type ?? null);
      expect((s.keepsakes ?? []).length, g.id).toBe((g.keepsakes || []).length);
      expect(s.parts.length, g.id).toBe(g.parts.length);
    }
  });

  it('drops unknown clothes and keepsakes off keepsake sockets, and keeps at most 3', () => {
    const s = sanitizeGenome({
      plan: 'biped',
      clothes: [
        { type: 'tunic' },
        { type: 'spacesuit' },
        { type: 'boots', colour: '#123456' },
        { type: 'cloak', colour: 'nope' },
      ],
      hair: { type: 'mohawk' },
      keepsakes: [
        { type: 'keepsake.medal', socket: 'eyeL' },
        { type: 'knife', socket: 'lapel' },
        { type: 'keepsake.stone', socket: 'belt' },
        { type: 'keepsake.quill', socket: 'keepsake_wristR' },
        { type: 'keepsake.flower', socket: 'lapel' },
        { type: 'keepsake.feather', socket: 'neck_pin' },
      ],
      expression: 'furious',
    });
    expect(s.clothes).toEqual([
      { type: 'tunic', colour: 'outer' },
      { type: 'boots', colour: '#123456' },
      { type: 'cloak', colour: 'outer' },
    ]);
    expect(s.hair).toBe(null);
    expect((s.keepsakes ?? []).map((k: { type: string }) => k.type)).toEqual([
      'keepsake.stone',
      'keepsake.quill',
      'keepsake.flower',
    ]);
    expect(s.expression).toBe('neutral');
  });

  it('creatures gain no people fields', () => {
    for (const g of all.filter((x) => x.plan !== 'biped')) {
      const s = sanitizeGenome(g);
      expect('clothes' in s || 'keepsakes' in s || 'cloth' in s || 'metal' in s.palette, g.id).toBe(false);
    }
  });
});
