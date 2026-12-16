// Every server creature mode has a clip on every plan the server spawns (src/sim/creatures.ts Mode), the clips exist
// in the built kits, and a hunted creature curls up instead of dying (content/plans; src/creatures/modes.js).
import { describe, it, expect } from 'vitest';
import { PLANS } from '../../src/creatures/schema.js';
import { MODES, VANISH, clipForMode, vanishFor } from '../../src/creatures/modes.js';
import INDEX from '../../content/plans/index.json' with { type: 'json' };

const WILD = INDEX.plans.filter((p) => p !== 'biped');

describe('creature modes', () => {
  it("the modes are the server's", async () => {
    const src = await import('node:fs').then((fs) => fs.readFileSync('src/sim/creatures.ts', 'utf8'));
    const union = /export type Mode = ([^;]+);/.exec(src)?.[1] ?? '';
    const server = [...union.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
    for (const m of server) expect(MODES, `server mode ${m}`).toContain(m);
  });

  it('every wild plan has a clip for every mode, and it is in the kit', () => {
    for (const plan of WILD)
      for (const m of MODES) {
        const c = PLANS[plan]?.modeClips?.[m];
        expect(c, `${plan}.${m}`).toBeTruthy();
        expect(PLANS[plan]?.clips, `${plan}.${m} → ${c}`).toContain(c);
        expect(clipForMode(plan, m)).toBe(c);
      }
  });

  it('an unknown mode falls back to the creature default, then the plan first clip', () => {
    expect(clipForMode('hexapod', 'dancing', { anim: { default: 'stalk' } })).toBe('stalk');
    expect(clipForMode('hexapod', 'dancing')).toBe(PLANS.hexapod?.clips[0]);
  });

  it('hunted creatures curl up while they fade; leaving and dying of old age just fade', () => {
    for (const plan of WILD) {
      expect(PLANS[plan]?.clips, plan).toContain(PLANS[plan]?.goneClip);
      expect(vanishFor(plan, 'hunted')).toMatchObject({ clip: 'curl' });
      expect(vanishFor(plan, 'left').clip).toBeNull();
      expect(vanishFor(plan, 'died').clip).toBeNull();
    }
    for (const v of Object.values(VANISH))
      if (typeof v === 'object') expect((v as { fadeMs: number }).fadeMs).toBeGreaterThan(0);
  });
});
