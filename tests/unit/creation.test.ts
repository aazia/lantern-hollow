// Settler-creation helpers (src/ui/creation/look.ts) against the shared rules (shared/settler.ts) and visuals'
// genome clamp (src/creatures/schema.js).
import { describe, expect, it } from 'vitest';
import {
  ACCESSORIES,
  GARMENT_SLOTS,
  HAIR_TYPES,
  KIN,
  RESERVED_PARTS,
  clampSettler,
  defaultLook,
  parseSettler,
} from '../../shared/settler.ts';
import {
  BODY,
  NEW_GLOW,
  fixedLook,
  rng,
  shade,
  surprise,
  toGenome,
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
  it('is repeatable from a seed, and varies only what a player may choose', () => {
    expect(surprise(rng(7))).toEqual(surprise(rng(7)));
    const all = Array.from({ length: 60 }, (_, i) => surprise(rng(i + 1)));
    for (const l of all) {
      expect(l).toMatchObject({ kin: 'drifter', size: 1, lid: 'open', expression: 'neutral', keepsakes: [] });
      expect(l.morphs).toEqual(BODY);
      expect(l.pattern.type).toBe('none');
      expect(l.palette.glow).toBe(NEW_GLOW);
    }
    expect(new Set(all.map((l) => l.palette.back)).size).toBeGreaterThan(3);
    expect(new Set(all.map((l) => l.hair.type)).size).toBeGreaterThan(2);
  });
});

describe('what is fixed, and skin', () => {
  it('the one body: longest legs and arms, slender, smallest shoulders', () => {
    expect(BODY).toEqual({ slender: 0.6, shoulders: -0.3, leg_length: 0.3, arm_length: 0.3 });
  });
  it('an older look loses its kin, face, keepsake and freckles, and keeps what is still chosen', () => {
    const old = clampSettler({
      ...defaultLook('ogre-kin'),
      morphs: { belly: 0.4 },
      lid: 'sleepy',
      keepsakes: [{ type: ACCESSORIES[0]!.type, socket: 'lapel' }],
      hair: { type: 'short', colour: '#6a4a3a' },
    });
    const now = fixedLook(old);
    expect(now).toMatchObject({ kin: 'drifter', lid: 'open', keepsakes: [], hair: old.hair });
    expect(now.morphs).toEqual(BODY);
    expect(now.parts.map((p) => p.type)).not.toContain('ear.ogre');
  });
  it('skin sets a lighter belly, a darker pattern and the flush, all in range', () => {
    const look = withSkin(fixedLook(defaultLook()), '#6a4a3a');
    expect(look.palette.belly).not.toBe(look.palette.back);
    for (const k of ['back', 'belly', 'pattern', 'accent'] as const)
      expect(colourOk(look.palette[k])).toBe(true);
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
