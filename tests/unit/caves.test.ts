import { describe, expect, it } from 'vitest';
import {
  CAVES,
  DOOR_OUT,
  PASSAGE,
  PASSAGE_HALF,
  doorOf,
  frontOf,
  mouthToWorld,
  plinthOf,
  stepsEnd,
  SILL,
  PLINTH_HALF,
  PLINTH_BACK,
  STEP_RISE,
  STEP_TREAD,
  THRESHOLD_Z,
  caveColliders,
  caveDeckAt,
  worldToMouth,
} from '../../src/sim/caves.ts';
import { heightAt } from '../../src/core/terrain.ts';
import { PATHS, pathDistance } from '../../src/core/paths.ts';

describe('cave mouths (content/world/caves.json)', () => {
  it('parses, with unique ids, and each mouth faces the village plaza within 30°', () => {
    const ids = CAVES.mouths.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of CAVES.mouths) {
      const f = frontOf(m),
        px = 19.8 - m.x,
        pz = 70.5 - m.z,
        l = Math.hypot(px, pz);
      expect((f.x * px + f.z * pz) / l, m.id).toBeGreaterThan(Math.cos(Math.PI / 6));
    }
  });
  it('puts the door DOOR_OUT in front, and the frame turns with yaw like three', () => {
    for (const m of CAVES.mouths) {
      const d = doorOf(m),
        f = frontOf(m),
        out = stepsEnd(m) + DOOR_OUT;
      expect(d.x).toBeCloseTo(m.x + f.x * out, 9);
      expect(d.z).toBeCloseTo(m.z + f.z * out, 9);
      // local +x is the front turned a quarter clockwise seen from above (three's rotation.y)
      const r = mouthToWorld(m, 1, 0);
      expect(r.x - m.x).toBeCloseTo(f.z, 9);
      expect(r.z - m.z).toBeCloseTo(-f.x, 9);
    }
  });
  it('stands each mouth high enough that the hill never comes up through its passage (no terrain cut)', () => {
    for (const m of CAVES.mouths) {
      const { floor, lift, steps } = plinthOf(m);
      for (const lx of [-PASSAGE_HALF, -0.4, 0, 0.4, PASSAGE_HALF])
        for (let lz = -PASSAGE; lz <= 0; lz += 0.1) {
          const p = mouthToWorld(m, lx, lz);
          expect(heightAt(p.x, p.z), m.id).toBeLessThan(floor);
        }
      expect(lift, m.id).toBeLessThan(1.6); // a plinth, not a tower
      expect(steps, m.id).toBeLessThanOrEqual(8);
    }
  });
  it('lets you climb the steps to the sill, one step at a time, and no further than the threshold', () => {
    for (const m of CAVES.mouths) {
      const { floor, steps } = plinthOf(m);
      let y = heightAt(doorOf(m).x, doorOf(m).z);
      // walk from the door up the middle of the stairs to the sill
      for (let lz = SILL + steps * STEP_TREAD + 0.2; lz >= 0; lz -= 0.05) {
        const p = mouthToWorld(m, 0, lz),
          d = Math.max(heightAt(p.x, p.z), caveDeckAt(p.x, p.z, y));
        expect(d - y, `${m.id} at ${lz.toFixed(2)}`).toBeLessThanOrEqual(STEP_RISE + 1e-9);
        y = d;
      }
      expect(y, m.id).toBeCloseTo(floor, 9);
      // a body (r 0.3) on the sill can't pass the threshold row
      const cols = caveColliders(m);
      const blocked = (lx: number) => {
        const p = mouthToWorld(m, lx, THRESHOLD_Z - 0.2);
        return cols.some(([cx, cz, r]) => Math.hypot(cx - p.x, cz - p.z) < r + 0.3);
      };
      for (const lx of [-0.8, -0.4, 0, 0.4, 0.8]) expect(blocked(lx), `${m.id} ${lx}`).toBe(true);
    }
  });
  it("keeps every door clear of every mouth's stone (a goblin stands there)", () => {
    const all = CAVES.mouths.flatMap(caveColliders);
    for (const m of CAVES.mouths) {
      const d = doorOf(m);
      for (const [cx, cz, r] of all) expect(Math.hypot(cx - d.x, cz - d.z) - r, m.id).toBeGreaterThan(0.5);
    }
  });
  it("keeps every trail off the mouths' stone (plinths and steps)", () => {
    for (const m of CAVES.mouths) {
      const { steps } = plinthOf(m);
      for (let lx = -PLINTH_HALF; lx <= PLINTH_HALF; lx += 0.2)
        for (let lz = -PLINTH_BACK; lz <= SILL + steps * STEP_TREAD; lz += 0.2) {
          const p = mouthToWorld(m, lx, lz);
          expect(
            pathDistance(p.x, p.z) - PATHS.width / 2,
            `${m.id} ${lx.toFixed(1)},${lz.toFixed(1)}`,
          ).toBeGreaterThan(0.3);
        }
    }
  });
  it('turns world points back into a mouth frame', () => {
    const m = CAVES.mouths[0];
    if (!m) throw new Error('no mouths');
    const p = mouthToWorld(m, 0.7, -1.1),
      q = worldToMouth(m, p.x, p.z);
    expect(q.lx).toBeCloseTo(0.7, 9);
    expect(q.lz).toBeCloseTo(-1.1, 9);
  });
  it('keeps the mouths apart (each has its own yard)', () => {
    for (const a of CAVES.mouths)
      for (const b of CAVES.mouths) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(5);
  });
});
