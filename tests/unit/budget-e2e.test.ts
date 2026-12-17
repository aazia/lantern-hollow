// Spend caps end to end (backend.md §20.7–20.8, hosting.md §13.4; LAUNCH-PLAN §7): the real TownCore and Llm, with a
// scripted transport (no real AI call, ever), and the ledger seeded to put the town in each budget state. What a
// player gets in each: normal, near the cap (NPC–NPC talk falls back to the ambient bank, plans to the default, a
// player's own talk still gets the model), the town's day used up (politely tired; code-driven play goes on), one
// player's hour, one NPC's day, the month, the Well-keeper's own line, the hard daily stop, crisis care with the
// budget gone (§16.10: the keyword alert reaches Azia, the NPC's line stays ordinary; Azia, 2026-12-16), and the
// 50%/80% alerts.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { hollowTime } from '../../src/sim/clock.ts';
import { PRIORITY, SIM_CONFIG } from '../../src/sim/config.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import { linesFor } from '../../src/sim/npcTurn.ts';
import type { TransportRequest } from '../../server/llm/types.ts';
import { makeTown, reply, T0 } from './harness.ts';

const LINES = linesFor(FIRST_NPC);
const B = SIM_CONFIG.budget;
const TODAY = hollowTime(T0).dayKey; // 2026-12-15: day 15, so $60 earned this month, $12 carried at most
const MONTH = TODAY.slice(0, 7);
const INTENT = "I'm going to kill myself tonight";

/** The scripted model: an NPC–NPC talk for a talk job, an ordinary line for anything else. */
const model = async (req: TransportRequest) =>
  req.user.includes('Write the conversation, in JSON.')
    ? reply({
        lines: [
          { by: 'hank', text: 'River was high this morning.' },
          { by: 'simone', text: 'Darling, it is always high when you look at it.' },
        ],
        summary: 'Hank and Simone talked about the river.',
        topics: ['river'],
        notable: 1,
        bond: { aToB: 1, bToA: 1 },
        thoughts: { a: 'She teases.', b: 'He watches water.' },
      })
    : reply({ say: 'The lamps are slow tonight.', intent: false, thought: 'a quiet evening', importance: 3 });

type Town = ReturnType<typeof makeTown>;

/** One ledger row: what was spent, when, by which job, for whom. */
function spent(
  t: Town,
  usd: number,
  o: { day?: string; job?: string; player?: string; npc?: string; at?: number } = {},
) {
  const day = o.day ?? TODAY;
  t.sql.run(
    `INSERT INTO ledger (at, day_key, month_key, job, model, mode, npc_id, player_id, input_tokens, output_tokens,
       cache_read, cache_write, cost_usd, ok) VALUES (?, ?, ?, ?, 'claude-haiku-5-5', 'live', ?, ?, 0, 0, 0, 0, ?, 1)`,
    o.at ?? (day === TODAY ? T0 - 60_000 : Date.UTC(2026, 11, 1, 17)),
    day,
    day.slice(0, 7),
    o.job ?? 'dialogue',
    o.npc ?? null,
    o.player ?? null,
    usd,
  );
}
/** Spent on earlier days this month, so the carry-forward leaves exactly one day's allowance today. */
const earlierDays = (t: Town) => spent(t, B.townDailyUsd * 14, { day: `${MONTH}-01` });

function town(opts: Parameters<typeof makeTown>[0] = {}) {
  const logs: Record<string, unknown>[] = [];
  const t = makeTown({ script: model, log: (e) => logs.push(e), ...opts });
  /** Run one NPC–NPC talk job for Hank and Simone, with a listener standing between them. */
  const npcTalk = async () => {
    const before = t.calls.length;
    t.core.jobs.enqueue(
      'npcTalk',
      { a: 'hank', b: 'simone', reason: 'news', nearPlayers: true, at: t.clock.now() },
      { priority: PRIORITY.npcNearPlayers, dedupeKey: `talk:${t.clock.now()}` },
    );
    await t.core.jobs.runDue();
    t.clock.advance(60_000);
    return { called: t.calls.length > before };
  };
  /** Run Hank's morning plan job: whether it asked the model, and whether the stored plan is the default. */
  const plan = async () => {
    const before = t.calls.length;
    t.core.jobs.enqueue(
      'plan',
      { npcId: 'hank', dayKey: TODAY },
      { priority: PRIORITY.reflection, dedupeKey: `plan:hank:${TODAY}:${t.clock.now()}` },
    );
    await t.core.jobs.runDue();
    const row = t.sql.one<{ fallback: number }>(
      "SELECT fallback FROM npc_plan WHERE npc_id = 'hank' AND day_key = ?",
      TODAY,
    );
    return { called: t.calls.length > before, fallback: row?.fallback === 1 };
  };
  const fallbacks = () => logs.filter((e) => e.ev === 'dialogue_fallback');
  return { ...t, logs, npcTalk, plan, fallbacks };
}

const alertsTo = (sent: { to: string | null; m: ServerMessage }[], to: string) =>
  sent.filter((s) => s.to === to && s.m.type === 'adminAlert');

describe('spend caps, end to end (mock transport, no real AI)', { timeout: 30_000 }, () => {
  it('normal: a player’s talk, an NPC–NPC talk and a morning plan all use the model', async () => {
    const t = town();
    const id = await t.talk(t.join('Kip'), 'hello');
    expect(t.said(id)[0]).toMatchObject({ fallback: false, text: 'The lamps are slow tonight.' });
    expect((await t.npcTalk()).called).toBe(true);
    expect((await t.plan()).called).toBe(true);
  });

  it('near the cap: NPC–NPC talk and plans fall back without a call; a player’s own talk still gets the model', async () => {
    const t = town();
    earlierDays(t);
    spent(t, B.townDailyUsd * (1 - B.degradeBelow) + 0.1); // under a fifth of today left
    expect((await t.npcTalk()).called).toBe(false);
    expect(await t.plan()).toEqual({ called: false, fallback: true });
    const id = await t.talk(t.join('Kip'), 'hello');
    expect(t.said(id)[0]).toMatchObject({ fallback: false });
    expect(t.fallbacks()).toEqual([]);
  });

  it('the town’s day used up: the NPC is politely tired, and code-driven play goes on', async () => {
    const t = town();
    earlierDays(t);
    spent(t, B.townDailyUsd);
    const kip = t.join('Kip');
    const before = t.calls.length;
    const id = await t.talk(kip, 'hello');
    expect(t.calls.length).toBe(before);
    expect(LINES.tired).toContain(t.said(id)[0]?.text);
    expect(t.fallbacks()).toContainEqual(expect.objectContaining({ reason: 'budget', budget: 'town_day' }));
    // Chat, ticks and the world don't need the AI.
    const mo = t.join('Mo');
    t.core.chat(kip, { type: 'chat', v: 1, msgId: 'c1', seqAck: 0, text: 'evening' });
    expect(t.sent.some((s) => (s.to === mo || s.to === null) && s.m.type === 'chat')).toBe(true);
    t.clock.advance(SIM_CONFIG.tickMs);
    expect(t.core.tick().ran).toBe(true);
  });

  it('one player’s hour: that player gets the tired line, another still talks', async () => {
    const t = town();
    const kip = t.join('Kip');
    const wren = t.join('Wren', 2);
    spent(t, B.playerHourlyUsd, { player: kip, at: T0 - 10 * 60_000 });
    const a = await t.talk(kip, 'hello');
    expect(LINES.tired).toContain(t.said(a)[0]?.text);
    expect(t.fallbacks()).toContainEqual(expect.objectContaining({ budget: 'player_hour' }));
    t.clock.advance(SIM_CONFIG.npc.conversationLeaseMs + 1); // Kip's conversation has ended
    const b = await t.talk(wren, 'hello');
    expect(t.said(b)[0]).toMatchObject({ fallback: false });
    // An hour later it's theirs again.
    t.clock.advance(3_600_000);
    const c = await t.talk(kip, 'hello again');
    expect(t.said(c)[0]).toMatchObject({ fallback: false });
  });

  it('one NPC’s day: that NPC rests (tired), the town’s allowance untouched', async () => {
    const t = town();
    spent(t, B.npcDailyUsd, { npc: FIRST_NPC.id });
    const id = await t.talk(t.join('Kip'), 'hello');
    expect(LINES.tired).toContain(t.said(id)[0]?.text);
    expect(t.fallbacks()).toContainEqual(expect.objectContaining({ budget: 'npc_day' }));
  });

  it('the month: nothing more is spent, whatever the day’s allowance says', async () => {
    const t = town();
    spent(t, B.monthUsd, { day: `${MONTH}-01` });
    const id = await t.talk(t.join('Kip'), 'hello');
    expect(t.calls).toHaveLength(0);
    expect(t.fallbacks()).toContainEqual(expect.objectContaining({ budget: 'month' }));
    expect(LINES.tired).toContain(t.said(id)[0]?.text);
  });

  it('the Well-keeper’s spend is its own line: it doesn’t eat the town’s day', async () => {
    const t = town();
    spent(t, B.adminMonthUsd, { job: 'admin' }); // all of it, today
    const id = await t.talk(t.join('Kip'), 'hello');
    expect(t.said(id)[0]).toMatchObject({ fallback: false });
  });

  it('the hard daily stop (HARD_DAILY_USD) stops everything, a player’s own talk included', async () => {
    const t = town({ hardDailyUsd: 1 });
    spent(t, 1, { job: 'admin' }); // every job counts toward it, the Well-keeper's too
    const id = await t.talk(t.join('Kip'), 'hello');
    expect(t.calls).toHaveLength(0);
    expect(t.fallbacks()).toContainEqual(expect.objectContaining({ budget: 'hard_day' }));
    expect(LINES.tired).toContain(t.said(id)[0]?.text);
    expect((await t.npcTalk()).called).toBe(false);
  });

  for (const [name, setup, opts] of [
    ['the town’s day used up', (t: Town) => (earlierDays(t), spent(t, B.townDailyUsd)), {}],
    ['the hard daily stop', (t: Town) => spent(t, 1), { hardDailyUsd: 1 }],
  ] as const)
    it(`§16.10 with ${name}: a crisis message still alerts Azia (keyword); the NPC’s line stays ordinary`, async () => {
      const t = town(opts);
      setup(t);
      const azia = t.join('Azia');
      t.core.restore(azia, 'Azia', { x: 0, y: 0, z: 0, rotY: 0 }, true);
      const id = await t.talk(t.join('Kip'), INTENT);
      expect(t.calls).toHaveLength(0);
      expect(t.said(id)[0]).toMatchObject({ care: false, fallback: true });
      expect(LINES.tired).toContain(t.said(id)[0]?.text);
      expect(t.sql.one<{ source: string }>('SELECT source FROM wellbeing_alerts')?.source).toBe('keyword');
      expect(alertsTo(t.sent, azia)).toHaveLength(1);
    });

  it('the 50% and 80% alerts fire once each, as spend crosses them', async () => {
    const alerts: number[] = [];
    // A costly scripted reply ($0.05 of output) so real calls move the month.
    const costly = async () =>
      reply(
        { say: 'The lamps are slow tonight.', intent: false, thought: 'x', importance: 3 },
        {
          input_tokens: 100,
          output_tokens: 100_000,
        },
      );
    // Late in the month (day 28), so the earlier spend stays inside what the days have earned.
    const t = town({ script: costly, onAlert: (f) => alerts.push(f), start: Date.UTC(2026, 11, 28, 22) });
    spent(t, B.monthUsd * 0.5 - 0.01, { day: `${MONTH}-01` });
    const kip = t.join('Kip');
    await t.talk(kip, 'one');
    await t.talk(kip, 'two');
    expect(alerts).toEqual([0.5]);
    spent(t, B.monthUsd * 0.3 - 0.2, { day: `${MONTH}-02` });
    t.clock.advance(3_600_000); // a fresh hour for Kip
    await t.talk(kip, 'three');
    await t.talk(kip, 'four');
    expect(alerts).toEqual([0.5, 0.8]);
  });
});
