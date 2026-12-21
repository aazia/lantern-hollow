// The field guide (plan B2): facts come from what you do (pick, use), a name shows only as the rule says (Hank's, or on
// finding: a data switch), telling a friend is near-only and rate-limited, hearsay stays unconfirmed until you see it
// yourself, and only what you found out yourself can be passed on.
import { describe, expect, it } from 'vitest';
import guideJson from '../../content/rules/field-guide.json' with { type: 'json' };
import type { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import { factId, FieldGuideFile, factText, guideView } from '../../src/sim/field-guide.ts';
import type { PlayerSurvival } from '../../src/sim/survival.ts';
import { survivalContent } from '../../server/core/survival-content.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: 'guide' }> & T;
const RULES = FieldGuideFile.parse(guideJson);
const line = (id: string) => (id === 'glow' ? 'You glow.' : undefined);

describe('the view', () => {
  const species = (id: string) => (id === 'glowcap' ? { label: 'a blue thumb', name: 'Glowcap' } : undefined);
  const rows = [{ species: 'glowcap', foundAt: 5 }];
  const facts = [
    {
      species: 'glowcap',
      fact: factId('effect', 'glow'),
      how: 'experiment' as const,
      learnedAt: 6,
      toldBy: null,
      confirmed: true,
    },
    {
      species: 'glowcap',
      fact: factId('place', 'meadow'),
      how: 'told' as const,
      learnedAt: 7,
      toldBy: 'p2',
      confirmed: false,
    },
    {
      species: 'glowcap',
      fact: 'effect:nonsense',
      how: 'told' as const,
      learnedAt: 8,
      toldBy: 'p2',
      confirmed: false,
    },
  ];
  const view = (rules = RULES, named = false) =>
    guideView(
      rules,
      rows,
      facts,
      species,
      () => named,
      line,
      (id) => (id === 'p2' ? 'Mo' : undefined),
    );

  it('words for each fact; an unknown fact is dropped; who told you is shown', () => {
    const e = view()[0]!;
    expect(e.facts.map((f) => f.text)).toEqual(['Using one: You glow.', 'Found in the meadow.']);
    expect(e.facts[1]).toMatchObject({ how: 'told', by: 'Mo', confirmed: false });
  });

  it('the name shows only as the rule says: Hank named it, or on finding', () => {
    expect(view(RULES, false)[0]!.name).toBeUndefined();
    expect(view(RULES, true)[0]!.name).toBe('Glowcap');
    expect(view({ ...RULES, names: 'find' }, false)[0]!.name).toBe('Glowcap');
    expect(view()[0]!.label).toBe('a blue thumb');
  });

  it('every place and time has words', () => {
    expect(factText(RULES, 'time:dusk', line)).toBe('Found at dusk.');
    expect(factText(RULES, 'place:nowhere', line)).toBeUndefined();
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
      const msgId = `g-${n++}`;
      t.core.act(who, { type: 'act', v: 1, msgId, seqAck: 0, action });
      return answer(msgId);
    };
    const bag = (who: string, items: PlayerSurvival['bag']['items']) => {
      const p = t.core.survival.get(who);
      t.core.survival.save(who, { ...p, bag: { ...p.bag, items } }, t.clock.now());
    };
    const guide = (to: string) =>
      (t.sent.filter((s) => s.m.type === 'guide' && s.to === to).at(-1)?.m as Of<'guide'> | undefined)
        ?.entries ?? [];
    return { ...t, act, bag, guide };
  }

  it('using a mushroom finds it and records what it did; unnamed until Hank names it', () => {
    const t = town();
    const kip = t.join('Kip');
    t.bag(kip, [{ item: 'glowcap', qty: 1, madeAt: t.clock.now() }]);
    t.act(kip, { type: 'use', slot: 0 });
    const e = t.guide(kip).find((x) => x.species === 'glowcap')!;
    expect(e).toMatchObject({ found: true });
    expect(e.name).toBeUndefined();
    expect(e.facts).toEqual([
      expect.objectContaining({ id: 'effect:glow', how: 'experiment', confirmed: true }),
    ]);
  });

  it('telling: near only, only what you found out yourself, and it arrives unconfirmed', () => {
    const t = town();
    const kip = t.join('Kip');
    const mo = t.join('Mo');
    t.bag(kip, [{ item: 'glowcap', qty: 1, madeAt: t.clock.now() }]);
    t.act(kip, { type: 'use', slot: 0 });
    const tell = { type: 'tell' as const, toPlayerId: mo, species: 'glowcap', fact: 'effect:glow' };
    expect(t.act(kip, { ...tell, fact: 'effect:float' })).toMatchObject({ code: 'act_refused' });
    expect(t.act(kip, tell)).toMatchObject({ type: 'survival' });
    const heard = t.guide(mo).find((x) => x.species === 'glowcap')!;
    expect(heard.found).toBe(false);
    expect(heard.facts[0]).toMatchObject({ how: 'told', confirmed: false, by: 'Kip' });
    // Mo can't pass hearsay on
    expect(t.act(mo, { ...tell, toPlayerId: kip })).toMatchObject({ code: 'act_refused' });
    // trying it themselves confirms it
    t.bag(mo, [{ item: 'glowcap', qty: 1, madeAt: t.clock.now() }]);
    t.act(mo, { type: 'use', slot: 0 });
    const own = t.guide(mo).find((x) => x.species === 'glowcap')!;
    expect(own.found).toBe(true);
    expect(own.facts[0]).toMatchObject({ how: 'experiment', confirmed: true });
  });

  it('telling someone who already knows changes nothing', () => {
    const t = town();
    const kip = t.join('Kip');
    const mo = t.join('Mo');
    t.bag(kip, [{ item: 'glowcap', qty: 1, madeAt: t.clock.now() }]);
    t.act(kip, { type: 'use', slot: 0 });
    // Kip has one confirmed fact, so only a first telling can change anything; the limit counts changes
    const tell = { type: 'tell' as const, toPlayerId: mo, species: 'glowcap', fact: 'effect:glow' };
    expect(t.act(kip, tell)).toMatchObject({ type: 'survival' });
    expect(t.act(kip, tell)).toMatchObject({ type: 'survival' }); // already knows: nothing changes, nothing counted
  });

  it('picking finds it and records where and when you saw it', () => {
    const t = town();
    const kip = t.join('Kip');
    const me = t.core.npcPose();
    const spot = survivalContent().fungi!.spots.find((x) => x.species === 'pockmark')!;
    const had = spot.at;
    (spot as { at?: unknown }).at = { world: 'land', x: me.x + 2, z: me.z };
    try {
      expect(t.act(kip, { type: 'pick', spotId: spot.id })).toMatchObject({ type: 'survival' });
    } finally {
      (spot as { at?: unknown }).at = had;
    }
    const e = t.guide(kip).find((x) => x.species === 'pockmark')!;
    expect(e.found).toBe(true);
    const ids = e.facts.map((f) => f.id);
    expect(ids).toContain(`place:${spot.place}`);
    expect(ids.some((id) => id.startsWith('time:'))).toBe(true);
    expect(ids).toHaveLength(2);
    expect(e.facts.every((f) => f.how === 'observation' && f.confirmed)).toBe(true);
  });
});
