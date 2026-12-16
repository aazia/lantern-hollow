// The director over 30 simulated days (living-npcs.md §14.6): 6 NPCs, 4 players with evening sessions, bonds
// drifting as they talk. Caps hold every day, pairs stay fair, everyone talks weekly, evenings get their
// overhearable talk, nights get 2–3 talks for The Forum. Prints a short report for the PR.
import { describe, expect, it } from 'vitest';
import { DIRECTOR } from '../../src/sim/config.ts';
import { hollowTime } from '../../src/sim/clock.ts';
import {
  isEvening,
  isOvernight,
  pairKey,
  pickTalk,
  trimLog,
  type DirectorEvent,
  type Pos,
} from '../../src/sim/director.ts';
import { createRng } from '../../src/sim/rng.ts';

const H = 3_600_000;
const D = 24 * H;
const MIN = 60_000;
/** 2027-01-15 00:00 in New York. */
const START = 1_800_000_000_000 - 3 * H;
const TICK = 5 * MIN;
const CAST = ['bagel', 'simone', 'hank', 'bernardo', 'lune', 'augie'];
const SPOTS: Pos[] = CAST.map((id, i) => ({ id, x: Math.cos(i) * 60, z: Math.sin(i) * 60 }));

function run(seed: string) {
  const rng = createRng(seed);
  const bonds = new Map<string, number>();
  const bond = (a: string, b: string) => bonds.get(`${a}>${b}`) ?? 0;
  let log: DirectorEvent[] = [];
  const all: DirectorEvent[] = [];
  const lastActive: Record<string, number> = Object.fromEntries(CAST.map((id) => [id, START]));
  // Each player plays some evenings, 19:00–22:00, near one NPC.
  const sessions = ['kip', 'ada', 'mo', 'zu'].flatMap((p) =>
    Array.from({ length: 30 }, (_, d) => d)
      .filter(() => rng.next() < 0.6)
      .map((d) => ({ p, d, near: rng.int(6) })),
  );
  const evenings = new Set(sessions.map((s) => s.d));
  for (let t = START; t < START + 30 * D; t += TICK) {
    const day = Math.floor((t - START) / D);
    const hour = hollowTime(t).hour;
    const players = sessions
      .filter((s) => s.d === day && hour >= 19 && hour < 22)
      .map((s) => ({ id: s.p, x: (SPOTS[s.near]?.x ?? 0) + 5, z: SPOTS[s.near]?.z ?? 0 }));
    for (let i = 0; i < players.length; i++)
      if (rng.next() < 0.05) lastActive[CAST[rng.int(6)] ?? 'hank'] = t; // they chat
    const pick = pickTalk({ log, lastActive }, { now: t, npcs: SPOTS, players, bond, tickMs: TICK }, rng);
    if (!pick) continue;
    const e: DirectorEvent = {
      kind: 'npcTalk',
      actors: [pick.a, pick.b],
      at: t,
      nearPlayers: pick.nearPlayers,
    };
    log.push(e);
    all.push(e);
    lastActive[pick.a] = t;
    lastActive[pick.b] = t;
    for (const [x, y] of [
      [pick.a, pick.b],
      [pick.b, pick.a],
    ] as const)
      bonds.set(`${x}>${y}`, Math.max(-100, Math.min(100, bond(x, y) + (rng.next() * 16 - 7))));
    if (all.length % 50 === 0) log = trimLog(log, t);
  }
  return { all, evenings };
}

describe('the director over 30 days', { timeout: 30_000 }, () => {
  const { all, evenings } = run('ff');
  const byDay = new Map<string, DirectorEvent[]>();
  for (const e of all) byDay.set(hollowTime(e.at).dayKey, [...(byDay.get(hollowTime(e.at).dayKey) ?? []), e]);

  it('caps hold every day; pairs wait and stay fair', () => {
    for (const [day, es] of byDay)
      for (const id of CAST)
        expect(es.filter((e) => e.actors.includes(id)).length, `${day} ${id}`).toBeLessThanOrEqual(
          DIRECTOR.talk.npcPerDay,
        );
    const last = new Map<string, number>();
    for (const e of all) {
      const k = pairKey(e.actors[0] ?? '', e.actors[1] ?? '');
      expect(e.at - (last.get(k) ?? -Infinity)).toBeGreaterThanOrEqual(DIRECTOR.talk.pairCooldownH * H);
      last.set(k, e.at);
    }
    const pairs = new Map<string, number>();
    for (const e of all)
      pairs.set(
        pairKey(e.actors[0] ?? '', e.actors[1] ?? ''),
        (pairs.get(pairKey(e.actors[0] ?? '', e.actors[1] ?? '')) ?? 0) + 1,
      );
    const busiest = Math.max(...pairs.values()) / all.length;
    expect(busiest).toBeLessThan(DIRECTOR.talk.pairShare.max);
    console.log(
      `director ff: ${all.length} talks in 30 days (${(all.length / 30).toFixed(1)} a day); ${pairs.size} of 15 pairs; busiest pair ${(busiest * 100).toFixed(0)}%`,
    );
  });

  it('every NPC talks at least once a week', () => {
    for (let w = 0; w < 4; w++)
      for (const id of CAST)
        expect(
          all.some(
            (e) => e.actors.includes(id) && e.at >= START + w * 7 * D && e.at < START + (w + 1) * 7 * D,
          ),
          `${id} week ${w}`,
        ).toBe(true);
  });

  it('nights with nobody online get 2–3 talks; most played evenings get a talk players can overhear', () => {
    for (let d = 1; d < 30; d++) {
      const night = all.filter(
        (e) => e.at >= START + d * D && e.at < START + d * D + 6 * H && isOvernight(e.at),
      );
      expect(night.length, `night ${d}`).toBeGreaterThanOrEqual(DIRECTOR.talk.overnight.min);
      expect(night.length, `night ${d}`).toBeLessThanOrEqual(DIRECTOR.talk.overnight.max);
    }
    const served = [...evenings].filter((d) =>
      all.some(
        (e) => e.nearPlayers && isEvening(e.at) && e.at >= START + d * D && e.at < START + (d + 1) * D,
      ),
    ).length;
    console.log(`director ff: ${served} of ${evenings.size} played evenings had an overhearable talk`);
    expect(served / evenings.size).toBeGreaterThan(0.7);
  });

  it('is deterministic', () => {
    expect(run('ff').all).toEqual(all);
  });
});
