// Simple deals with NPCs (src/sim/deals.ts; agreements.md §21.3, §21.7): valuation, refusals, Agree, due dates,
// keeping and breaking, trust, and a 30-day run with a reliable settler and a flaky one.
import { describe, expect, it } from 'vitest';
import items from '../../content/items.json' with { type: 'json' };
import raw from '../../content/rules/deals.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import type { Deal, DealTerms } from '../../shared/deals.ts';
import { hollowTime } from '../../src/sim/clock.ts';
import { DEALS } from '../../src/sim/config.ts';
import {
  agree,
  checkDue,
  clampTrust,
  dealContextLines,
  dueWord,
  heardLine,
  heardTrust,
  wrongedLine,
  fromProposal,
  dueBy,
  dueTonight,
  effectiveTrust,
  evaluate,
  initialStock,
  maxTermDays,
  parseDealRules,
  restock,
  settle,
  worth,
  type DealRules,
  type Offer,
  type Stock,
} from '../../src/sim/deals.ts';
import { parseSurvivalContent } from '../../src/sim/survival.ts';

const sc = parseSurvivalContent(items, scavenging, harvests).content;
if (!sc) throw new Error('survival content');
const defs = sc.defs;
const parsed = parseDealRules(raw, defs);
if (!parsed.rules) throw new Error(parsed.errors.join('; '));
const rules: DealRules = parsed.rules;
const npc = (id: string) => {
  const n = rules.npcs[id];
  if (!n) throw new Error(id);
  return n;
};

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

const offer = (terms: DealTerms, more: Partial<Offer> = {}): Offer => ({
  terms,
  rules,
  defs,
  trust: 0,
  stock: rules.npcs[terms.npcId] ? initialStock(npc(terms.npcId)) : {},
  playerHas: { 'reed-fibre': 6, shell: 3, glowcap: 10, 'odd-button': 1, knife: 1 },
  openWithNpc: 0,
  now: NOW,
  ...more,
});
const why = (o: Offer) => {
  const v = evaluate(o);
  return v.ok ? 'ok' : v.why;
};

describe('deals.json', () => {
  it('names only real, tradable items, and every NPC in the cast', () => {
    expect(parsed.errors).toEqual([]);
    expect(Object.keys(rules.npcs).sort()).toEqual(['augie', 'bagel', 'bernardo', 'hank', 'lune', 'simone']);
  });
  it('refuses stock that is not an item or not tradable', () => {
    const bad = structuredClone(raw) as typeof raw;
    bad.npcs.hank.stock.push(
      { item: 'knife', qty: 1, restockPerDay: 0 },
      { item: 'bow', qty: 1, restockPerDay: 0 },
    );
    const r = parseDealRules(bad, defs);
    expect(r.rules).toBeUndefined();
    expect(r.errors.join(' ')).toMatch(/knife isn't tradable.*bow isn't in items/);
  });
});

describe('valuation', () => {
  it('an NPC values what it wants more', () => {
    const fibre = [{ item: 'reed-fibre', qty: 1 }];
    expect(worth(fibre, defs, rules)).toBe(1);
    expect(worth(fibre, defs, rules, npc('hank'))).toBe(1.5);
    expect(worth(fibre, defs, rules, npc('simone'))).toBe(0.5);
  });
});

describe('evaluate', () => {
  const trade: DealTerms = {
    kind: 'trade',
    npcId: 'hank',
    give: [{ item: 'reed-fibre', qty: 3 }],
    get: [{ item: 'tallow', qty: 2 }],
  };
  it('accepts a fair trade and refuses a lowball', () => {
    expect(why(offer(trade))).toBe('ok');
    expect(
      why(
        offer({
          ...trade,
          get: [
            { item: 'tallow', qty: 3 },
            { item: 'thistle-spine', qty: 2 },
          ],
        }),
      ),
    ).toBe('too_little');
  });
  it('low trust raises the price, then stops deals', () => {
    const dear = { ...trade, get: [{ item: 'tallow', qty: 3 }] };
    expect(why(offer(dear))).toBe('ok');
    expect(why(offer(dear, { trust: -45 }))).toBe('too_little');
    expect(why(offer(trade, { trust: -60 }))).toBe('no_deals');
  });
  it('refuses what it lacks, what the player lacks, unknown and untradable items, and malformed cards', () => {
    expect(why(offer({ ...trade, get: [{ item: 'tallow', qty: 9 }] }))).toBe('not_in_stock');
    expect(why(offer({ ...trade, give: [{ item: 'reed-fibre', qty: 9 }] }))).toBe('player_lacks');
    expect(why(offer({ ...trade, give: [{ item: 'bow', qty: 1 }] }))).toBe('unknown_item');
    expect(why(offer({ ...trade, give: [{ item: 'knife', qty: 1 }] }))).toBe('untradable');
    expect(why(offer({ ...trade, get: [] }))).toBe('bad_terms');
    expect(why(offer({ ...trade, dueAt: NOW + DAY }))).toBe('bad_terms');
    expect(why(offer({ ...trade, npcId: 'frog' }))).toBe('bad_terms');
    expect(
      why(
        offer({
          ...trade,
          give: [
            { item: 'shell', qty: 1 },
            { item: 'shell', qty: 1 },
          ],
        }),
      ),
    ).toBe('bad_terms');
  });
  it('lends only what it lends, for as long as trust allows', () => {
    const lend: DealTerms = {
      kind: 'lend',
      npcId: 'hank',
      give: [],
      get: [{ item: 'capcrab-cap', qty: 1 }],
      dueAt: NOW + 3 * DAY,
    };
    expect(why(offer(lend))).toBe('ok');
    expect(why(offer({ ...lend, get: [{ item: 'tallow', qty: 1 }] }))).toBe('not_lendable');
    expect(why(offer({ ...lend, dueAt: NOW + 4 * DAY }))).toBe('too_long');
    expect(why(offer(lend, { trust: -10 }))).toBe('too_long');
    expect(maxTermDays('lend', npc('hank'), -10)).toBe(2);
    expect(why(offer({ ...lend, dueAt: NOW + DAY }, { trust: -25 }))).toBe('no_lends');
    expect(why(offer(lend, { openWithNpc: DEALS.maxOpenPerNpc }))).toBe('too_many_open');
    expect(why(offer({ ...lend, dueAt: NOW - 1 }))).toBe('bad_terms');
  });
  it('a promise paid now must be worth it; a plain promise is fine', () => {
    const p: DealTerms = {
      kind: 'promise',
      npcId: 'simone',
      give: [{ item: 'shell', qty: 1 }],
      get: [],
      dueAt: NOW + 2 * DAY,
    };
    expect(why(offer(p))).toBe('ok');
    expect(why(offer({ ...p, get: [{ item: 'moon-seed', qty: 2 }] }))).toBe('ok');
    expect(why(offer({ ...p, get: [{ item: 'coil-squash-seed', qty: 2 }] }))).toBe('too_little');
    expect(why(offer({ ...p, dueAt: NOW + 8 * DAY }))).toBe('too_long');
  });
});

describe('agree, settle, due dates', () => {
  const lendTerms: DealTerms = {
    kind: 'lend',
    npcId: 'hank',
    give: [],
    get: [{ item: 'capcrab-cap', qty: 1 }],
    dueAt: NOW + 2 * DAY,
  };
  const ids = { id: 'd1', playerId: 'p1' };

  it('a trade is done at once and moves both sides through the stock', () => {
    const terms: DealTerms = {
      kind: 'trade',
      npcId: 'hank',
      give: [{ item: 'reed-fibre', qty: 3 }],
      get: [{ item: 'tallow', qty: 2 }],
    };
    const { deal, stock } = agree(terms, initialStock(npc('hank')), ids, NOW);
    expect(deal).toMatchObject({ status: 'done', settledAt: NOW });
    expect(stock).toMatchObject({ tallow: 1, 'reed-fibre': 3 });
  });

  it('a lend returned on time is kept and earns trust and a little warmth', () => {
    const a = agree(lendTerms, initialStock(npc('hank')), ids, NOW);
    expect(a.stock['capcrab-cap']).toBeUndefined();
    const s = settle(a.deal, { 'capcrab-cap': 1 }, a.stock, defs, rules, NOW + DAY);
    expect(s).toMatchObject({ ok: true, outcome: 'kept', bond: DEALS.bond.kept, deal: { status: 'kept' } });
    if (s.ok) {
      expect(s.trust).toBeGreaterThan(0);
      expect(s.stock['capcrab-cap']).toBe(1);
    }
    expect(settle(a.deal, {}, a.stock, defs, rules, NOW + DAY)).toEqual({ ok: false, why: 'player_lacks' });
  });

  it('reminds a day before, goes late at the due date, breaks after the grace; a broken deal can be mended', () => {
    const { deal } = agree(lendTerms, initialStock(npc('hank')), ids, NOW);
    let ds: Deal[] = [deal];
    const kinds: string[] = [];
    for (let t = NOW; t <= NOW + 5 * DAY; t += 3_600_000) {
      const r = checkDue(ds, t);
      ds = r.deals;
      kinds.push(...r.events.map((e) => e.kind));
    }
    expect(kinds).toEqual(['remind', 'late', 'broken']);
    expect(ds[0]?.status).toBe('broken');
    const late = checkDue([deal], NOW + 2 * DAY + 1).deals[0];
    const lateSettle = late && settle(late, { 'capcrab-cap': 1 }, {}, defs, rules, NOW + 2 * DAY + 1);
    expect(lateSettle).toMatchObject({ ok: true, outcome: 'late', trust: DEALS.trust.late, bond: 0 });
    const broken = ds[0];
    const mend = broken && settle(broken, { 'capcrab-cap': 1 }, {}, defs, rules, NOW + 5 * DAY);
    expect(mend).toMatchObject({ ok: true, outcome: 'mended', deal: { status: 'mended' } });
    if (mend?.ok && broken)
      expect(settle(mend.deal, { 'capcrab-cap': 1 }, {}, defs, rules, NOW)).toMatchObject({ ok: false });
  });

  it('tiny promises earn little trust', () => {
    const tiny = agree(
      { kind: 'promise', npcId: 'lune', give: [{ item: 'twig', qty: 1 }], get: [], dueAt: NOW + DAY },
      {},
      ids,
      NOW,
    );
    const s = settle(tiny.deal, { twig: 1 }, {}, defs, rules, NOW + 1);
    expect(s.ok && s.trust).toBeCloseTo(DEALS.trust.kept / DEALS.trust.keptFullValue);
  });
});

describe('trust, stock and gossip', () => {
  it('trust stays in bounds; heard broken deals count at heardShare, mended ones less, and fade', () => {
    expect(clampTrust(500)).toBe(100);
    expect(clampTrust(-500)).toBe(-100);
    expect(DEALS.gossip).toBe(true);
    expect(effectiveTrust(10, -50)).toBe(10 - 50 * DEALS.heardShare);
    const broken = heardTrust([{ status: 'broken', at: NOW }], NOW + DAY);
    expect(broken).toBe(DEALS.trust.broken);
    expect(heardTrust([{ status: 'mended', at: NOW }], NOW + DAY)).toBe(
      DEALS.trust.broken * (1 - DEALS.trust.mendedShare),
    );
    expect(heardTrust([{ status: 'broken', at: NOW }], NOW + (DEALS.heardDays + 1) * DAY)).toBe(0);
    expect(heardTrust([{ status: 'kept', at: NOW }], NOW + DAY)).toBe(0);
  });
  it('the wronged line and the heard line: code-made facts, a day word, no name', () => {
    const d = agree(
      { kind: 'lend', npcId: 'hank', give: [], get: [{ item: 'capcrab-cap', qty: 1 }], dueAt: dueBy(NOW, 1) },
      initialStock(npc('hank')),
      { id: 'x', playerId: 'p' },
      NOW,
    ).deal;
    const line = wrongedLine(d, () => 'outgrown cap', (d.dueAt ?? 0) + 2 * DAY, 'You go quiet.');
    expect(line).toMatch(/^They never returned the 1 outgrown cap you lent them, due \w+\. Raise it once/);
    expect(line.endsWith('You go quiet.')).toBe(true);
    expect(dueWord(NOW, NOW + DAY)).toBe('yesterday');
    expect(dueWord(NOW, NOW + 30 * DAY)).toBe('a while back');
    expect(heardLine('promise', 'Hank', 'Simone')).toBe(
      "Simone told you this settler didn't keep a promise to Hank. Don't raise it yourself; if they bring it up, you know.",
    );
  });
  it('stock restocks toward its base, not beyond', () => {
    const hank = npc('hank');
    const s: Stock = { tallow: 0, 'thistle-spine': 4, shell: 2 };
    expect(restock(s, hank, 2)).toMatchObject({
      tallow: 2,
      'thistle-spine': 4,
      shell: 2,
      'puffhopper-meat': 2,
    });
    expect(restock(s, hank, 30).tallow).toBe(3);
  });
});

describe('30 days: a reliable settler and a flaky one', () => {
  it('the reliable one keeps dealing; the flaky one ends up refused', () => {
    const hank = npc('hank');
    let stock: Stock = { ...initialStock(hank), 'capcrab-cap': 2 };
    const trust: Record<string, number> = { good: 0, flaky: 0 };
    const deals: Deal[] = [];
    let n = 0;
    const lastRefusal: Record<string, string> = {};
    for (let day = 0; day < 30; day++) {
      const now = NOW + day * DAY;
      stock = restock(stock, hank, 1);
      const due = checkDue(deals, now);
      deals.splice(0, deals.length, ...due.deals);
      for (const e of due.events) trust[e.playerId] = clampTrust((trust[e.playerId] ?? 0) + e.trust);
      for (const who of ['good', 'flaky']) {
        const t = trust[who] ?? 0;
        // Settle what's owed: the good one always on time; the flaky one never.
        if (who === 'good')
          for (const [i, d] of deals.entries()) {
            if (d.playerId !== who || (d.status !== 'open' && d.status !== 'late')) continue;
            const s = settle(d, { 'capcrab-cap': 1 }, stock, defs, rules, now);
            if (s.ok) {
              deals[i] = s.deal;
              stock = s.stock;
              trust[who] = clampTrust(t + s.trust);
            }
          }
        const terms: DealTerms = {
          kind: 'lend',
          npcId: 'hank',
          give: [],
          get: [{ item: 'capcrab-cap', qty: 1 }],
          dueAt: now + DAY,
        };
        const open = deals.filter(
          (d) => d.playerId === who && (d.status === 'open' || d.status === 'late'),
        ).length;
        const v = evaluate({
          terms,
          rules,
          defs,
          trust: trust[who] ?? 0,
          stock,
          playerHas: {},
          openWithNpc: open,
          now,
        });
        if (!v.ok) {
          lastRefusal[who] = v.why;
          continue;
        }
        const a = agree(terms, stock, { id: `d${n++}`, playerId: who }, now);
        stock = a.stock;
        deals.push(a.deal);
      }
    }
    expect(trust.good).toBeGreaterThan(20);
    expect(trust.flaky).toBeLessThan(DEALS.noLends);
    expect(lastRefusal.flaky).toMatch(/no_lends|no_deals|too_many_open/);
    expect(deals.filter((d) => d.playerId === 'good' && d.status === 'kept').length).toBeGreaterThan(5);
  });
});

describe('due dates are whole New York days', () => {
  it('dueBy is the last moment of that day in New York', async () => {
    const tonight = dueBy(NOW, 0);
    expect(hollowTime(tonight)).toMatchObject({ hour: 23, minute: 59, dayKey: hollowTime(NOW).dayKey });
    expect(hollowTime(tonight + 1)).toMatchObject({ hour: 0, minute: 0 });
    expect(hollowTime(dueBy(NOW, 3)).dayKey).toBe(hollowTime(NOW + 3 * DAY).dayKey);
    // across the March clock change
    const march = Date.UTC(2027, 2, 13, 15);
    expect(hollowTime(dueBy(march, 1))).toMatchObject({ dayKey: '2027-03-14', hour: 23, minute: 59 });
  });
  it('"by" the last allowed day is never too long', () => {
    const lend: DealTerms = {
      kind: 'lend',
      npcId: 'hank',
      give: [],
      get: [{ item: 'capcrab-cap', qty: 1 }],
      dueAt: 0,
    };
    for (let h = 0; h < 24; h++) {
      const now = NOW + h * 3_600_000;
      expect(why(offer({ ...lend, dueAt: dueBy(now, 3) }, { now }))).toBe('ok');
      expect(why(offer({ ...lend, dueAt: dueBy(now, 4) }, { now }))).toBe('too_long');
    }
  });
});

describe('"tonight" lasts until dawn', () => {
  it('is the next 05:30 in New York, and no NPC ever finds it too long', () => {
    const evening = Date.UTC(2027, 0, 15, 23); // 18:00 New York
    expect(hollowTime(dueTonight(evening))).toMatchObject({ dayKey: '2027-01-16', hour: 5, minute: 30 });
    const small = Date.UTC(2027, 0, 16, 8); // 03:00 New York
    expect(hollowTime(dueTonight(small))).toMatchObject({ dayKey: '2027-01-16', hour: 5, minute: 30 });
    const lend: DealTerms = {
      kind: 'lend',
      npcId: 'hank',
      give: [],
      get: [{ item: 'capcrab-cap', qty: 1 }],
      dueAt: 0,
    };
    for (let h = 0; h < 24; h++) {
      const now = NOW + h * 3_600_000;
      expect(why(offer({ ...lend, dueAt: dueTonight(now) }, { now, trust: DEALS.noLends }))).toBe('ok');
    }
  });
});

describe('fromProposal (phase B): a talk turn only pre-fills what a card could offer', () => {
  const ctx = (more: Partial<Parameters<typeof fromProposal>[1]> = {}) => ({
    npcId: 'hank',
    playerHas: { 'reed-fibre': 5, knife: 1 },
    stock: initialStock(npc('hank')),
    rules,
    defs,
    now: NOW,
    ...more,
  });
  it('merges repeats, drops what is not held, and never shrinks a quantity', () => {
    const t = fromProposal(
      {
        kind: 'trade',
        give: [
          { item: 'reed-fibre', qty: 2 },
          { item: 'reed-fibre', qty: 1 },
          { item: 'knife', qty: 1 },
        ],
        get: [
          { item: 'tallow', qty: 2 },
          { item: 'thistle-spine', qty: 50 },
        ],
      },
      ctx(),
    );
    expect(t).toEqual({
      kind: 'trade',
      npcId: 'hank',
      give: [{ item: 'reed-fibre', qty: 3 }],
      get: [{ item: 'tallow', qty: 2 }],
    });
  });
  it('a lend keeps only what the NPC lends, gives nothing, and turns days into an end of day (1 if missing)', () => {
    const t = fromProposal(
      {
        kind: 'lend',
        give: [{ item: 'reed-fibre', qty: 1 }],
        get: [
          { item: 'capcrab-cap', qty: 1 },
          { item: 'tallow', qty: 1 },
        ],
      },
      ctx(),
    );
    expect(t).toEqual({
      kind: 'lend',
      npcId: 'hank',
      give: [],
      get: [{ item: 'capcrab-cap', qty: 1 }],
      dueAt: dueBy(NOW, 1),
    });
    const tonight = fromProposal(
      { kind: 'lend', give: [], get: [{ item: 'capcrab-cap', qty: 1 }], due: 'tonight' },
      ctx(),
    );
    expect(tonight?.dueAt).toBe(dueTonight(NOW));
  });
  it('nothing a card could show: null', () => {
    expect(
      fromProposal({ kind: 'promise', give: [{ item: 'amber-bead', qty: 1 }], get: [] }, ctx()),
    ).toBeNull();
    expect(
      fromProposal(
        { kind: 'trade', give: [{ item: 'reed-fibre', qty: 1 }], get: [] },
        ctx({ npcId: 'frog' }),
      ),
    ).toBeNull();
  });
});

describe('dealContextLines (for the B2 prompt)', () => {
  it('lists the shelf and open agreements as plain facts, no trust or values', () => {
    const lend = agree(
      { kind: 'lend', npcId: 'hank', give: [], get: [{ item: 'capcrab-cap', qty: 1 }], dueAt: NOW + DAY },
      initialStock(npc('hank')),
      { id: 'x', playerId: 'p' },
      NOW,
    ).deal;
    const lines = dealContextLines(
      { stock: [{ item: 'tallow', qty: 3 }], lends: ['capcrab-cap'] },
      [{ ...lend, status: 'late' }],
      (id) => defs.get(id)?.name.toLowerCase() ?? id,
      () => 'Friday',
    );
    expect(lines).toEqual([
      'You have to trade: 3 × tallow [tallow].',
      "You'd lend: outgrown cap [capcrab-cap].",
      "They have your 1 × outgrown cap [capcrab-cap], to return by Friday. It's late.",
    ]);
    expect(lines.join(' ')).not.toMatch(/trust|value|margin/i);
  });
});
