// Newcomers' walks in, planned at build time (src/sim/arrival-paths.ts, tools/world/arrival-paths.ts).
import { describe, expect, it } from 'vitest';
import file from '../../content/world/arrival-paths.json' with { type: 'json' };
import { ArrivalFile } from '../../shared/cast.ts';
import { COLLIDERS } from '../../shared/colliders.ts';
import { PLACES } from '../../shared/places.ts';
import { ArrivalPathsFile, collidersHash, storedPath } from '../../src/sim/arrival-paths.ts';
import { arrivalSeat } from '../../src/sim/arrivals.ts';
import { atNewYork } from '../../src/sim/clock.ts';
import { ARRIVALS } from '../../src/sim/config.ts';
import { planPath } from '../../src/sim/errand.ts';
import { readFileSync } from 'node:fs';
import { makeTown } from './harness.ts';

const F = ArrivalPathsFile.parse(file);
const REGEN = 'run `npx tsx tools/world/arrival-paths.ts` and commit content/world/arrival-paths.json';
const entryOf = (id: string) =>
  ArrivalFile.parse(JSON.parse(readFileSync(`content/cast/arrivals/${id}.json`, 'utf8'))).entry;
const seatOf = (id: string) =>
  arrivalSeat(PLACES.find((p) => p.id === (ARRIVALS.stage[id] ?? 'cooking-fire'))!);

describe('arrival paths', { timeout: 60_000 }, () => {
  it('were planned against the colliders the game has now', () => {
    expect(
      F.colliders,
      `content/world/arrival-paths.json is stale: the world's colliders changed since it was planned. ${REGEN}.`,
    ).toBe(collidersHash(COLLIDERS));
  });

  it('one per newcomer, from its entry to its arrival seat (a moved entry or stage needs them again too)', () => {
    expect(Object.keys(F.paths).sort()).toEqual([...ARRIVALS.order].sort());
    for (const id of ARRIVALS.order) {
      const p = F.paths[id]!;
      expect(p.from, `${id}'s entry moved: ${REGEN}`).toEqual({ x: entryOf(id).x, z: entryOf(id).z });
      expect(p.to, `${id}'s stage moved: ${REGEN}`).toEqual(seatOf(id));
    }
  });

  it('are exactly what the server would plan now', () => {
    for (const id of ARRIVALS.order) {
      const p = F.paths[id]!;
      expect(p.path, `${id}: ${REGEN}`).toEqual(
        planPath(p.from, p.to, COLLIDERS).map((q) => ({ x: q.x, z: q.z })),
      );
    }
  });

  it('are used only for the same walk in the same world; otherwise the server plans as before', () => {
    const p = F.paths['augie']!;
    const hash = collidersHash(COLLIDERS);
    expect(storedPath(F, hash, p.from, p.to)).toEqual(p.path);
    expect(storedPath(F, 'something-else', p.from, p.to)).toBeUndefined(); // the world changed
    expect(storedPath(F, hash, { x: p.from.x + 1, z: p.from.z }, p.to)).toBeUndefined();
    expect(collidersHash([...COLLIDERS].slice(1))).not.toBe(hash);
  });

  it('Augie walks in on his stored path (the server logs it)', () => {
    const OPEN = Date.UTC(2026, 11, 18, 15, 0);
    const log: Record<string, unknown>[] = [];
    const t = makeTown({ start: atNewYork(OPEN, 10), arrivals: true, log: (e) => void log.push(e) });
    expect(t.core.arrivals.arriveNow('lune')).toBe(true);
    for (let i = 0; i < 60 && t.core.errandOf('lune'); i++) {
      t.clock.advance(60_000);
      t.core.tick();
    }
    expect(t.core.arrivals.arriveNow('augie')).toBe(true);
    expect(t.core.errandOf('augie')?.seat).toEqual(F.paths['augie']!.to);
    const paths = log.filter((e) => e.ev === 'arrival_path');
    expect(paths).toEqual([
      { ev: 'arrival_path', npc: 'lune', stored: true },
      { ev: 'arrival_path', npc: 'augie', stored: true },
    ]);
  });
});
