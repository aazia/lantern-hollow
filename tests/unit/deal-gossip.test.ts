// Broken deals, told and heard (Azia, 2026-12-16; agreements.md §21.3): the wronged NPC raises it once, at the next
// ordinary talk, in its own voice (characters' wrongedHow; the bank's wronged line when the AI is down), and never in
// the bedside scene; after that it is only lower trust. Other NPCs hear of it in real NPC–NPC talks, by the teller's
// gossip threshold for news about settlers, and get stricter by heardShare; never with the settler's name.
import { describe, expect, it } from 'vitest';
import type { DealTerms } from '../../shared/deals.ts';
import { loadCast, type Npc } from '../../src/sim/cast.ts';
import { DEALS } from '../../src/sim/config.ts';
import { dueTonight } from '../../src/sim/deals.ts';
import { sharesGossip } from '../../src/sim/gossip.ts';
import { readFileSync } from 'node:fs';
import { makeTown, reply } from './harness.ts';
import type { TransportRequest } from '../../server/llm/types.ts';

const HOUR = 3_600_000;
const json = (f: string): unknown => JSON.parse(readFileSync(`content/cast/${f}`, 'utf8'));
const cast = (id: string): Npc =>
  loadCast([{ cast: json(`${id}.json`), voice: json(`${id}.voice.json`) }])[0] as Npc;

/** A town where Kip promised Hank two reed fibres by dawn and never came. */
function brokenWithHank(opts: { down?: boolean; care?: boolean } = {}) {
  const prompts: string[] = [];
  const t = makeTown({
    busy: {},
    script: async (r: TransportRequest) => {
      prompts.push(`${r.system}\n${r.user}`);
      if (opts.down) throw new Error('AI down');
      return reply(
        opts.care ? { say: "I'm here. Sit with me.", intent: true } : { say: 'Mm.', intent: false },
      );
    },
  });
  const kip = t.join('Kip');
  promise(t, kip, 'hank');
  breakAll(t);
  return { ...t, kip: t.join('Kip'), prompts };
}

type Town = ReturnType<typeof makeTown>;
function promise(t: Town, playerId: string, npcId: string, msgId = `agree-${npcId}`) {
  const terms: DealTerms = {
    kind: 'promise',
    npcId,
    give: [{ item: 'reed-fibre', qty: 2 }],
    get: [],
    dueAt: dueTonight(t.clock.now()),
  };
  t.core.deal(playerId, { type: 'deal', v: 1, msgId, seqAck: 0, action: { type: 'agree', terms } });
  const d = t.core.deals.agreedBy(msgId);
  if (!d) throw new Error('not agreed');
  return d;
}
function breakAll(t: Town) {
  t.clock.advance((DEALS.graceH + 30) * HOUR);
  (t.core as unknown as { dealTick(): void }).dealTick();
}
const wrongedIn = (p: string) => p.includes('Raise it once, your way');

describe('the wronged NPC raises a broken deal once', () => {
  it("at the next ordinary talk, in characters' voice, then never again; trust stays hidden", async () => {
    const t = brokenWithHank();
    expect(t.core.deals.agreements(t.kip)[0]?.status).toBe('broken');
    expect(t.core.deals.contextAgreements('hank', t.kip).map((d) => d.status)).toEqual(['broken']);
    await t.talk(t.kip, 'Hello, Hank.');
    await t.talk(t.kip, 'Nice evening.');
    const turns = t.prompts.filter((p) => p.includes('Hello, Hank.') || p.includes('Nice evening.'));
    expect(turns.map(wrongedIn)).toEqual([true, false]);
    expect(t.core.deals.contextAgreements('hank', t.kip)).toEqual([]); // only lower trust from here on
    const first = turns[0] ?? '';
    expect(first).toContain('They never brought you the 2 reed fibre they promised, due');
    expect(first).toContain(
      "You go quiet and short with them; you say it once, plainly, and don't make a show of it.",
    );
    const line = first.split('\n').find(wrongedIn) ?? '';
    expect(line).not.toContain('Kip');
    expect(line).not.toMatch(/trust/i);
  });

  it('with the AI down: the bank line, once, and marked as raised', async () => {
    const t = brokenWithHank({ down: true });
    const m1 = await t.talk(t.kip, 'Hello, Hank.');
    const m2 = await t.talk(t.kip, 'Hello again.');
    const first = t.said(m1)[0]?.text ?? '';
    expect(['2 reed fibre. Yesterday, you said.', "Didn't bring it back, then."]).toContain(first);
    expect(t.said(m2)[0]?.text).not.toBe(first);
    expect(t.core.deals.notes('hank', t.kip, (id) => id).wronged).toEqual([]);
  });

  it('not on a care turn (§16.10): it waits for an ordinary one', async () => {
    const t = brokenWithHank({ care: true });
    await t.talk(t.kip, 'I want to disappear.');
    expect(t.core.deals.notes('hank', t.kip, (id) => id).wronged).toHaveLength(1);
  });

  it('never at the bedside: nothing in the prompt, and still owed afterwards', async () => {
    const t = brokenWithHank();
    const n = t.core.npcPose('hank');
    t.core.bedside.start(t.kip, 'hank', { x: n.x + 1, z: n.z }, { x: n.x, z: n.z });
    await t.talk(t.kip, 'Hank?');
    expect(t.prompts.some(wrongedIn)).toBe(false);
    expect(t.core.deals.notes('hank', t.kip, (id) => id).wronged).toHaveLength(1);
  });

  it('mended before the talk: dropped', async () => {
    const t = brokenWithHank();
    const d = t.core.deals.agreements(t.kip)[0];
    if (!d) throw new Error('no deal');
    const p = t.core.survival.get(t.kip);
    t.core.survival.save(
      t.kip,
      { ...p, bag: { ...p.bag, items: [{ item: 'reed-fibre', qty: 2 }] } },
      t.clock.now(),
    );
    t.core.deal(t.kip, {
      type: 'deal',
      v: 1,
      msgId: 'mend',
      seqAck: 0,
      action: { type: 'settle', dealId: d.id },
    });
    expect(t.core.deals.agreements(t.kip).find((x) => x.id === d.id)?.status ?? 'mended').toBe('mended');
    await t.talk(t.kip, 'Here you go, finally.');
    expect(t.prompts.some(wrongedIn)).toBe(false);
  });
});

describe('other NPCs hear of it in real talks, by the teller’s threshold', () => {
  it("each NPC's threshold for news about settlers: Hank at 30, Bernardo sooner (players −5)", () => {
    const hank = cast('hank');
    expect(sharesGossip(hank.cast, { kind: 'player' }, 29)).toBe(false);
    expect(sharesGossip(hank.cast, { kind: 'player' }, 30)).toBe(true);
    expect(sharesGossip(cast('bernardo').cast, { kind: 'player' }, 10)).toBe(true);
    expect(sharesGossip(hank.cast, { kind: 'player' }, -50)).toBe(false);
  });

  it('passes only if the teller would; one hop at a time; never back to the one wronged; never twice', () => {
    const t = brokenWithHank();
    const deals = t.core.deals;
    const now = t.clock.now();
    expect(deals.onNpcTalk('hank', 'simone', now, () => false)).toBe(0);
    expect(deals.onNpcTalk('hank', 'simone', now, (teller) => teller === 'hank')).toBe(1);
    expect(deals.onNpcTalk('hank', 'simone', now, () => true)).toBe(0); // already heard; Hank isn't told his own
    expect(deals.onNpcTalk('simone', 'bagel', now, () => true)).toBe(1); // second-hand
    const heard = deals.notes('bagel', t.kip, (id) => id[0]?.toUpperCase() + id.slice(1));
    expect(heard.text).toBe(
      "Simone told you this settler didn't keep a promise to Hank. Don't raise it yourself; if they bring it up, you know.",
    );
    expect(heard.wronged).toEqual([]);
  });

  it('hearing makes them stricter: two broken promises heard, and Bagel no longer lends', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Mm.', intent: false }) });
    const kip = t.join('Kip');
    promise(t, kip, 'hank', 'a1');
    promise(t, kip, 'hank', 'a2');
    breakAll(t);
    const lend: DealTerms = {
      kind: 'lend',
      npcId: 'bagel',
      give: [],
      get: [{ item: 'spinning-top', qty: 1 }],
      dueAt: dueTonight(t.clock.now()),
    };
    expect(t.core.deals.check(kip, lend, {})).toBeNull();
    t.core.deals.onNpcTalk('hank', 'bagel', t.clock.now(), () => true);
    expect(t.core.deals.check(kip, lend, {})).toBe('no_lends');
    // Fades after heardDays.
    t.clock.advance((DEALS.heardDays + 1) * 24 * HOUR);
    const later: DealTerms = { ...lend, dueAt: dueTonight(t.clock.now()) };
    expect(t.core.deals.check(kip, later, {})).toBeNull();
  });

  it('a mended deal stops travelling and weighs less', () => {
    const t = brokenWithHank();
    t.core.deals.onNpcTalk('hank', 'simone', t.clock.now(), () => true);
    const before = t.core.deals.heard('simone', t.kip, t.clock.now());
    const d = t.core.deals.agreements(t.kip)[0];
    if (!d) throw new Error('no deal');
    const p = t.core.survival.get(t.kip);
    t.core.survival.save(
      t.kip,
      { ...p, bag: { ...p.bag, items: [{ item: 'reed-fibre', qty: 2 }] } },
      t.clock.now(),
    );
    t.core.deal(t.kip, {
      type: 'deal',
      v: 1,
      msgId: 'mend',
      seqAck: 0,
      action: { type: 'settle', dealId: d.id },
    });
    expect(t.core.deals.heard('simone', t.kip, t.clock.now())).toBeGreaterThan(before);
    expect(t.core.deals.onNpcTalk('simone', 'bagel', t.clock.now(), () => true)).toBe(0);
    expect(t.core.deals.notes('simone', t.kip, (id) => id).text).toBeUndefined();
  });
});
