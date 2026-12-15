// The kit descriptors are the single source of truth for what each body plan offers
// (engineering §19.11). These tests fail when the generated plans drift from the built kits,
// or when hand-written plan data or a preset names something no kit has.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
// @ts-expect-error plain ES module tool
import { buildPlans, render } from '../../tools/assets/kits.mjs';
import { PLANS } from '../../src/creatures/schema.js';

describe('body plan kits', () => {
  const { plans, errs } = buildPlans();

  it('plan data only names parts, sockets, layers and clips the kits really have', () => {
    expect(errs).toEqual([]);
  });

  it('src/creatures/plans.gen.js is up to date (run node tools/assets/kits.mjs)', () => {
    expect(fs.readFileSync('src/creatures/plans.gen.js', 'utf8')).toBe(render(plans));
  });

  it('every preset uses only what its kit offers', () => {
    for (const f of fs.readdirSync('content/creatures').filter((x) => x.endsWith('.json'))) {
      const g = JSON.parse(fs.readFileSync(`content/creatures/${f}`, 'utf8'));
      const P = PLANS[g.plan];
      expect(P, `${f}: plan ${g.plan}`).toBeTruthy();
      if (!P) continue;
      for (const m of Object.keys(g.morphs || {})) expect(P.morphs, `${f}: morph ${m}`).toContain(m);
      for (const p of g.parts || []) {
        expect(P.parts, `${f}: part ${p.type}`).toContain(p.type);
        expect(
          P.sockets.some((s: string) => p.socket.startsWith(s)),
          `${f}: socket ${p.socket}`,
        ).toBe(true);
      }
      for (const c of g.coats || []) expect(P.coats, `${f}: coat ${c.type}`).toContain(c.type);
      for (const l of g.layers || []) expect(P.layers, `${f}: layer ${l.type}`).toContain(l.type);
    }
  });
});
