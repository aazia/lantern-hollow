// NPC–NPC talk on the server, 7b-1 (server/core/npc-talk.ts): a pick plays a pre-written ambient exchange, line by
// line, to the players close enough to overhear it; nobody near, nothing is played; it changes nothing but who has
// heard what, and doesn't repeat to a listener within a week.
import { describe, expect, it } from 'vitest';
import type { ServerPayload } from '../../shared/messages.ts';
import { AMBIENT, DIRECTOR } from '../../src/sim/config.ts';
import { manualClock } from '../../src/sim/clock.ts';
import type { Pos, TalkPick } from '../../src/sim/director.ts';
import { listeners, NpcTalks } from '../../server/core/npc-talk.ts';
import { Outbox } from '../../server/core/net.ts';
import { migrate } from '../../server/migrations/index.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { T0 } from './harness.ts';

const DAY = 86_400_000;
const hank: Pos = { id: 'hank', x: 0, z: 0 };
const bagel: Pos = { id: 'bagel', x: 10, z: 0 };
const pick: TalkPick = { a: 'bagel', b: 'hank', reason: 'catch-up', nearPlayers: true };

function setup() {
  const sql = nodeSql();
  migrate(sql);
  const clock = manualClock(T0); // 17:00 in New York
  const sent: { to: string | null; m: ServerPayload }[] = [];
  const outbox = new Outbox(sql, { deliver: (to, m) => sent.push({ to, m }), connected: () => [] });
  const talks = new NpcTalks({ sql, clock, outbox, seed: 'w', log: () => {} });
  return { sql, clock, sent, talks };
}

describe('who overhears', () => {
  const players: Pos[] = [
    { id: 'near-hank', x: -DIRECTOR.talk.overhearM, z: 0 },
    { id: 'near-bagel', x: 10 + DIRECTOR.talk.overhearM - 1, z: 0 },
    { id: 'far', x: 200, z: 0 },
    { id: 'close', x: 3, z: 0 },
  ];
  it('players within overhearing range of either NPC; a confidence only up close', () => {
    expect(listeners(hank, bagel, players)).toEqual(['near-hank', 'near-bagel', 'close']);
    expect(listeners(hank, bagel, players, true)).toEqual(['close']);
  });
});

describe('an ambient talk', () => {
  it('sends each line, in order, to each listener, marked ambient', () => {
    const t = setup();
    const p = t.talks.playAmbient(pick, bagel, hank, [
      { id: 'kip', x: 5, z: 0 },
      { id: 'far', x: 500, z: 0 },
    ]);
    expect(p?.listeners).toEqual(['kip']);
    const lines = t.sent.map((s) => s.m).filter((m) => m.type === 'npcLine');
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(t.sent.every((s) => s.to === 'kip')).toBe(true);
    lines.forEach((m, i) => {
      if (m.type !== 'npcLine') throw new Error();
      expect(m).toMatchObject({ talkId: p?.talkId, i, n: lines.length, gapMs: AMBIENT.gapMs, ambient: true });
      expect(['bagel', 'hank']).toContain(m.npcId);
      expect(m.toNpcId).toBe(m.npcId === 'bagel' ? 'hank' : 'bagel');
    });
  });

  it('nobody near: nothing is played or remembered', () => {
    const t = setup();
    expect(t.talks.playAmbient(pick, bagel, hank, [{ id: 'far', x: 500, z: 0 }])).toBeNull();
    expect(t.sent).toEqual([]);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM ambient_heard')?.n).toBe(0);
  });

  it('changes nothing in the world: no bonds, episodes or memories', () => {
    const t = setup();
    const count = () =>
      ['bonds', 'bond_events', 'episodes', 'npc_memories'].map(
        (x) => t.sql.one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${x}`)?.n,
      );
    const before = count();
    t.talks.playAmbient(pick, bagel, hank, [{ id: 'kip', x: 5, z: 0 }]);
    expect(count()).toEqual(before);
  });

  it('never repeats an exchange to the same listener within the week, and runs out rather than repeat', () => {
    const t = setup();
    const kip = [{ id: 'kip', x: 5, z: 0 }];
    const heard: string[] = [];
    for (let i = 0; i < 20; i++) {
      const p = t.talks.playAmbient(pick, bagel, hank, kip);
      if (p) heard.push(p.exchangeId);
      t.clock.advance(60_000);
    }
    expect(heard.length).toBeGreaterThan(0);
    expect(new Set(heard).size).toBe(heard.length);
    t.clock.advance(AMBIENT.noRepeatDays * DAY);
    expect(t.talks.playAmbient(pick, bagel, hank, kip)).not.toBeNull();
  });

  it('a newcomer can hear what a regular has already heard', () => {
    const t = setup();
    for (let i = 0; i < 20; i++) t.talks.playAmbient(pick, bagel, hank, [{ id: 'kip', x: 5, z: 0 }]);
    expect(t.talks.playAmbient(pick, bagel, hank, [{ id: 'new', x: 5, z: 0 }])).not.toBeNull();
  });
});
