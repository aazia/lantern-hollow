// The director on the server (server/core/director.ts, living-npcs.md §14.6): it keeps a 30-day log in SQL, may pick
// an NPC–NPC talk on each tick among the free NPCs, and logs it; until the npcTalk job exists (7b) nothing else
// happens. Its own seeded stream, so it never shifts anyone else's.
import { describe, expect, it } from 'vitest';
import { DIRECTOR } from '../../src/sim/config.ts';
import { manualClock } from '../../src/sim/clock.ts';
import { pairKey, type Pos } from '../../src/sim/director.ts';
import { TownDirector } from '../../server/core/director.ts';
import { migrate } from '../../server/migrations/index.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { makeTown, T0 } from './harness.ts';

const MIN = 60_000;
const CAST = ['bagel', 'simone', 'hank', 'bernardo', 'lune', 'augie'];
// A 40 m stretch, so some pairs are within meetM of each other.
const npcs: Pos[] = CAST.map((id, i) => ({ id, x: i * 8, z: 0 }));

function evening(seed = 'w') {
  const sql = nodeSql();
  migrate(sql);
  const clock = manualClock(T0); // 17:00 in New York
  const events: Record<string, unknown>[] = [];
  const d = new TownDirector({ sql, clock, seed, bond: () => 0, log: (e) => events.push(e) });
  const kip: Pos[] = [{ id: 'kip', x: 2, z: 0 }]; // by Bagel
  for (let i = 0; i < 6 * 60; i++) {
    clock.advance(MIN);
    d.tick(npcs, kip, {}, MIN);
  }
  return { sql, d, events };
}

describe('the director on the server', { timeout: 30_000 }, () => {
  it('logs picks in SQL within the caps, and says so in the log', () => {
    const { sql, events } = evening();
    const log = sql.all<{ kind: string; actors: string; at: number; near_players: number }>(
      'SELECT kind, actors, at, near_players FROM director_log ORDER BY seq',
    );
    expect(log.length).toBeGreaterThan(2);
    expect(events.filter((e) => e.ev === 'director_pick')).toHaveLength(log.length);
    const last = new Map<string, number>();
    for (const e of log) {
      const [a, b] = JSON.parse(e.actors) as [string, string];
      expect(e.at - (last.get(pairKey(a, b)) ?? -Infinity)).toBeGreaterThanOrEqual(
        DIRECTOR.talk.pairCooldownH * 3_600_000,
      );
      last.set(pairKey(a, b), e.at);
    }
    expect(log.some((e) => e.near_players === 1)).toBe(true);
  });

  it('the admin summary shows today’s talks, what tonight owes, quiet NPCs and runaway flags', () => {
    const s = evening().d.summary(CAST);
    expect(s.talksToday.length).toBeGreaterThan(0);
    expect(s.tonight.talkNear).toBe(false); // the evening got its overhearable talk
    expect(s.grudges).toEqual([]);
  });

  it('allow and forumPicks read the same log', () => {
    const { d } = evening();
    expect(d.allow('duel', ['hank']).ok).toBe(false);
    expect(d.forumPicks([{ key: 'k', npcs: ['hank', 'lune'], bondChange: 20 }]).map((c) => c.key)).toEqual([
      'k',
    ]);
  });

  it('is the same every run for a world, different for another', () => {
    const rows = (s: string) => evening(s).sql.all('SELECT kind, actors, at FROM director_log ORDER BY seq');
    expect(rows('w')).toEqual(rows('w'));
    expect(rows('w')).not.toEqual(rows('other'));
  });

  it('runs on the town tick without calling the AI (one NPC in town yet: nobody to talk to)', () => {
    const t = makeTown({ mode: 'mock' });
    t.joinAt('Kip', { x: 0, z: 0 });
    for (let i = 0; i < 30; i++) {
      t.clock.advance(MIN);
      t.core.tick();
    }
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM director_log')?.n).toBe(0);
    expect(t.sql.one<{ n: number }>("SELECT COUNT(*) AS n FROM jobs WHERE kind = 'npcTalk'")?.n).toBe(0);
  });
});
