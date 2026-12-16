// Settler-creation helpers (src/ui/creation/look.ts) against the shared rules (shared/settler.ts) and visuals'
// genome clamp (src/creatures/schema.js).
import { describe, expect, it } from 'vitest';
import {
  ACCESSORIES,
  GARMENT_SLOTS,
  HAIR_TYPES,
  KIN,
  RESERVED_PARTS,
  defaultLook,
  parseSettler,
} from '../../shared/settler.ts';
import {
  buildOf,
  buildRange,
  rng,
  shade,
  surprise,
  toGenome,
  withBuild,
  withKin,
  withSkin,
} from '../../src/ui/creation/look.ts';
import { SWATCHES } from '../../src/ui/creation/swatches.ts';
import { sanitizeGenome } from '../../src/creatures/schema.js';
import { colourOk } from '../../shared/settler.ts';

const newTypes = new Set([
  ...HAIR_TYPES.filter((h) => h.new).map((h) => h.type),
  ...ACCESSORIES.filter((a) => a.new).map((a) => a.type),
  ...Object.values(GARMENT_SLOTS).flatMap((s) =>
    (s.options as readonly { type: string; new?: true }[]).filter((o) => o.new).map((o) => o.type),
  ),
  ...Object.values(KIN).flatMap((k) => k.parts.filter((p) => p.new && !p.required).map((p) => p.type)),
]);
const reserved = new Set<string>(RESERVED_PARTS);

describe('surprise', () => {
  it('1000 surprises are all accepted by the server, never reserved, never "coming soon"', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const look = surprise(rng(seed));
      const r = parseSettler({ name: 'Wren', driftedFrom: '', leavingBehind: '', look });
      expect(r.ok, `seed ${seed}: ${r.ok ? '' : r.problems.join('; ')}`).toBe(true);
      const used = [
        ...look.parts.map((p) => p.type),
        ...look.clothes.map((g) => g.type),
        look.hair.type,
        ...look.keepsakes.map((k) => k.type),
      ];
      for (const t of used) {
        expect(reserved.has(t), `${seed} ${t}`).toBe(false);
        expect(newTypes.has(t), `${seed} ${t}`).toBe(false);
      }
    }
  });
  it('is repeatable from a seed, and varied across seeds', () => {
    expect(surprise(rng(7))).toEqual(surprise(rng(7)));
    const kins = new Set(Array.from({ length: 60 }, (_, i) => surprise(rng(i + 1)).kin));
    expect(kins.size).toBe(6);
  });
});

describe('kin, build and skin', () => {
  it('changing kin drops the old kin parts, adds the new required ones and clamps ranges', () => {
    let look = withKin(defaultLook('drifter'), 'ogre-kin');
    look = { ...look, morphs: { ...look.morphs, belly: 0.8 } };
    const fae = withKin(look, 'fae-touched');
    expect(fae.parts.map((p) => p.type)).toContain('ear.fae');
    expect(fae.parts.map((p) => p.type)).not.toContain('ear.ogre');
    expect(fae.morphs.belly).toBe(0.5); // ogre-kin's 0.8 is above the standard 0.5
  });
  it('the build slider is slender or sturdy, never both, within the kin range', () => {
    const d = defaultLook('ogre-kin');
    expect(buildRange('ogre-kin')).toEqual({ min: -0.6, max: 0.8 });
    const sturdy = withBuild(d, 0.7);
    expect(sturdy.morphs).toMatchObject({ girth: 0.7 });
    expect(sturdy.morphs.slender).toBeUndefined();
    const slender = withBuild(sturdy, -0.4);
    expect(slender.morphs.girth).toBeUndefined();
    expect(buildOf(slender)).toBeCloseTo(-0.4);
    expect(buildOf(withBuild(defaultLook('drifter'), 2))).toBeCloseTo(0.6); // clamped
  });
  it('skin sets a lighter belly and darker pattern, all in range', () => {
    const look = withSkin(defaultLook(), '#6a4a3a');
    expect(look.palette.belly).not.toBe(look.palette.back);
    for (const k of ['back', 'belly', 'pattern'] as const) expect(colourOk(look.palette[k])).toBe(true);
    expect(shade('#000000', 0.5)).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('every swatch is inside the hollow range (glow warm)', () => {
    for (const [g, list] of Object.entries(SWATCHES))
      for (const s of list) expect(colourOk(s.hex, g === 'glow'), `${g} ${s.name}`).toBe(true);
  });
});

describe('toGenome', () => {
  it('survives visuals sanitizeGenome unchanged where it matters (ranges sit inside the kit limits)', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const look = surprise(rng(seed));
      const g = sanitizeGenome({ plan: 'biped', ...toGenome(look) }) as unknown as Record<string, unknown> & {
        size: number;
        morphs: Record<string, number>;
        palette: Record<string, string>;
        anim: { speed: number };
      };
      expect(g.size).toBe(look.size);
      for (const [m, v] of Object.entries(look.morphs))
        if (m in g.morphs) expect(g.morphs[m], `${seed} ${m}`).toBe(v);
      for (const [k, v] of Object.entries(look.palette)) expect(g.palette[k]).toBe(v);
      expect(g.anim.speed).toBe(1);
    }
  });
});

describe("visuals' swatches", () => {
  it('are all already inside the hollow range: the client never has to shift one', async () => {
    const file = (await import('../../content/rules/swatches.json')).default as unknown as Record<
      string,
      { name: string; hex: string }[] | string
    >;
    for (const [set, list] of Object.entries(SWATCHES))
      list.forEach((s, i) => {
        const raw = (file[set] as { name: string; hex: string }[])[i];
        expect(s, `${set} ${raw?.name}`).toEqual({ name: raw?.name, hex: raw?.hex.toLowerCase() });
      });
  });
});
