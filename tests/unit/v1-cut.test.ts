// What v1 leaves out (Azia, 2026-12-19): with the switches as shipped, the server refuses it and nothing ticks.
import { describe, expect, it } from 'vitest';
import { FEATURES } from '../../src/sim/features.ts';
import { SIM_CONFIG, SURVIVAL } from '../../src/sim/config.ts';
import { makeTown, reply } from './harness.ts';

const HOUR = 3_600_000;
const town = () =>
  makeTown({ busy: {}, features: FEATURES, script: async () => reply({ say: 'Evening.', intent: false }) });

describe('the v1 cut', () => {
  it('refuses eating, cooking, hunting and deals, and says what is off', () => {
    const t = town();
    const kip = t.join('kip');
    const welcome = t.sent.find((s) => s.to === kip && s.m.type === 'welcome')?.m;
    expect(welcome).toMatchObject({ off: expect.arrayContaining(['hunting', 'cooking', 'hunger', 'deals']) });
    const refused = () => t.sent.filter((s) => s.to === kip && s.m.type === 'error').length;
    const actions = [
      { type: 'eat', slot: 0 },
      { type: 'cook', slot: 0 },
      { type: 'hunt', creatureId: 'capcrab:1' },
    ] as const;
    actions.forEach((action, i) =>
      t.core.act(kip, { type: 'act', v: 1, msgId: `a-${i}`, seqAck: 0, action }),
    );
    t.core.deal(kip, {
      type: 'deal',
      v: 1,
      msgId: 'd-1',
      seqAck: 0,
      action: { type: 'draft', npcId: 'hank', terms: { kind: 'trade', give: [], get: [] } },
    } as never);
    expect(refused()).toBe(4);
  });

  it('nobody gets hungry, here or away, and nobody walks up with a welcome or a knife', () => {
    const t = town();
    const kip = t.join('kip');
    const full = () => expect(t.core.survival.get(kip).needs.hunger).toBe(SURVIVAL.hunger.max);
    for (let i = 0; i < 5; i++) {
      t.clock.advance(HOUR);
      t.core.tick();
    }
    full();
    t.core.leave(kip);
    t.online.delete(kip);
    t.clock.advance(72 * HOUR + SIM_CONFIG.tickMs);
    t.online.add(kip);
    t.join('kip');
    full();
    expect(t.core.survival.carries(kip, 'knife')).toBe(0);
    expect(t.sql.all("SELECT 1 FROM meta WHERE key LIKE 'welcomed:%'")).toHaveLength(0);
    expect(t.core.errands.all().filter((e) => e.kind === 'visit')).toHaveLength(0);
  });
});
