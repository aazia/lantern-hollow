// Mushroom effects (plan B1): the data parses and cross-checks, the primitive set is closed, the pick is seeded, and on
// the server Use is self-only, one at a time, uses up one mushroom, tells you and the people who can see it, comes with
// you on arrival, and moves the speed cap.
import { describe, expect, it } from 'vitest';
import effectsJson from '../../content/rules/effects.json' with { type: 'json' };
import items from '../../content/items.json' with { type: 'json' };
import fungi from '../../content/rules/fungi.json' with { type: 'json' };
import type { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import {
  effectMaxSpeed,
  EffectsFile,
  MAX_EFFECT_SECONDS,
  parseEffects,
  pickEffect,
} from '../../src/sim/effects.ts';
import { createRng } from '../../src/sim/rng.ts';
import type { PlayerSurvival } from '../../src/sim/survival.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const FX = parseEffects(effectsJson);

describe('the data', () => {
  it('parses; every effect is short; every use names a real mushroom item and real effects', () => {
    for (const e of FX.byId.values()) expect(e.seconds).toBeLessThanOrEqual(MAX_EFFECT_SECONDS);
    const itemIds = new Set((items as { id: string }[]).map((i) => i.id));
    const mushrooms = new Set((fungi as { species: { item: string }[] }).species.map((s) => s.item));
    for (const item of FX.uses.keys()) {
      expect(itemIds.has(item), item).toBe(true);
      expect(mushrooms.has(item), item).toBe(true);
    }
  });

  it('the first set: pockmark, veil lace, violet shelf (stretch or shrink), glowcap, beadtuft, nettlecrown, jellylamp', () => {
    expect([...FX.uses.keys()].sort()).toEqual(
      ['beadtuft', 'glowcap', 'jellylamp', 'nettlecrown', 'pockmark', 'veil-lace', 'violet-shelf'].sort(),
    );
    expect(FX.uses.get('violet-shelf')).toEqual(['stretch', 'shrink']);
  });

  it('the primitive set is closed: an unknown key, a long effect or a dangling use is refused', () => {
    const e = { id: 'x', name: 'X', seconds: 30, line: 'x', visible: true };
    const bad = (more: object, uses = { pockmark: ['x'] }) =>
      EffectsFile.safeParse({ effects: [{ ...e, ...more }], uses }).success;
    expect(bad({})).toBe(true);
    expect(bad({ teleport: true })).toBe(false);
    expect(bad({ seconds: MAX_EFFECT_SECONDS + 1 })).toBe(false);
    expect(bad({ scale: 5 })).toBe(false);
    expect(bad({}, { pockmark: ['nope'] })).toBe(false);
  });

  it('a pick is seeded, so a retry gives the same effect, and both shelf effects happen', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const a = pickEffect(FX, 'violet-shelf', createRng(`p:${i}`))!;
      expect(pickEffect(FX, 'violet-shelf', createRng(`p:${i}`))!.id).toBe(a.id);
      seen.add(a.id);
    }
    expect([...seen].sort()).toEqual(['shrink', 'stretch']);
    expect(pickEffect(FX, 'hushcap', createRng('x'))).toBeUndefined();
  });

  it('speed cap: the base times the effect, and unchanged without one', () => {
    expect(effectMaxSpeed(8, undefined)).toBe(8);
    expect(effectMaxSpeed(8, FX.byId.get('fizz'))).toBeCloseTo(10.4);
  });
});

describe('on the server', () => {
  function town() {
    const t = makeTown({
      busy: {},
      script: async () =>
        reply({
          say: 'Mm.',
          intent: false,
          scores: { relevance: 2, recognition: 1, continuity: 1, warmth: 2 },
          flags: [],
          reason: 'fine',
        }),
    });
    let n = 0;
    const answer = (msgId: string) => t.sent.find((s) => 'replyTo' in s.m && s.m.replyTo === msgId)?.m;
    const act = (who: string, action: Extract<ClientMessage, { type: 'act' }>['action']) => {
      const msgId = `use-${n++}`;
      t.core.act(who, { type: 'act', v: 1, msgId, seqAck: 0, action });
      return answer(msgId);
    };
    const setBag = (who: string, bag: PlayerSurvival['bag']['items']) => {
      const p = t.core.survival.get(who);
      t.core.survival.save(who, { ...p, bag: { ...p.bag, items: bag } }, t.clock.now());
    };
    const fx = (to: string) =>
      t.sent.filter((s) => s.m.type === 'effect' && s.to === to).map((s) => s.m as Of<'effect'>);
    return { ...t, act, setBag, fx };
  }

  it('uses up one, tells you the line, and refuses a second while it works', () => {
    const t = town();
    const kip = t.join('Kip');
    t.setBag(kip, [{ item: 'glowcap', qty: 2, madeAt: t.clock.now() }]);
    expect(t.act(kip, { type: 'use', slot: 0 })).toMatchObject({ type: 'survival' });
    expect(t.core.survival.get(kip).bag.items[0]?.qty).toBe(1);
    const mine = t.fx(kip).at(-1)!;
    expect(mine).toMatchObject({ playerId: kip, effect: 'glow' });
    expect(mine.line).toMatch(/glow/);
    expect(mine.endsAt).toBe(t.clock.now() + 300_000);
    expect(t.act(kip, { type: 'use', slot: 0 })).toMatchObject({
      code: 'act_refused',
      reason: 'it is still working',
    });
    expect(t.core.survival.get(kip).bag.items[0]?.qty).toBe(1);
    t.clock.advance(301_000);
    expect(t.act(kip, { type: 'use', slot: 0 })).toMatchObject({ type: 'survival' });
  });

  it('others see a visible effect (without the line); a private one stays yours; a mushroom with no use does nothing', () => {
    const t = town();
    const kip = t.join('Kip');
    const mo = t.join('Mo');
    t.setBag(kip, [
      { item: 'glowcap', qty: 1, madeAt: t.clock.now() },
      { item: 'veil-lace', qty: 1, madeAt: t.clock.now() },
      { item: 'hushcap', qty: 1, madeAt: t.clock.now() },
    ]);
    expect(t.act(kip, { type: 'use', slot: 2 })).toMatchObject({
      code: 'act_refused',
      reason: 'nothing happens',
    });
    expect(t.act(kip, { type: 'use', slot: 0 })).toMatchObject({ type: 'survival' });
    const seen = t.fx(mo).at(-1)!;
    expect(seen).toMatchObject({ playerId: kip, effect: 'glow' });
    expect(seen.line).toBeUndefined();
    t.clock.advance(301_000);
    const before = t.fx(mo).length;
    expect(t.act(kip, { type: 'use', slot: 0 })).toMatchObject({ type: 'survival' }); // the veil lace
    expect(t.fx(kip).at(-1)).toMatchObject({ effect: 'lace' });
    expect(t.fx(mo).length).toBe(before);
  });
});
