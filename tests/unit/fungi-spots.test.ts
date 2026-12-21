// The fungi spots' positions (content/rules/fungi.json `at`, written by tools/world/fungi-spots.ts): every spot is
// placed, in its place, off the trails, out of the river and of solids (trunk growers sit on their trunk), a settler
// can stand within 3 m, and spots keep apart.
import { describe, expect, it } from 'vitest';
import FUNGI from '../../content/rules/fungi.json' with { type: 'json' };
import PLACES from '../../content/world/places.json' with { type: 'json' };
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };
import { bankDistance, heightAt, inPond, inSite, WATER_Y } from '../../src/core/terrain.ts';
import { PATHS, pathDistance } from '../../src/core/paths.ts';
import { FungiFile } from '../../src/sim/fungi.ts';

type At = { world?: 'land' | 'reef'; x: number; z: number; y?: number };
type Spot = { id: string; species: string; place: string; at?: At };
const spots = FUNGI.spots as Spot[];
const substrate = new Map(FUNGI.species.map((s) => [s.id, s.substrate]));
const cols = COLLIDERS as { x: number; z: number; r: number; y0?: number; y1?: number }[];
const ground = (c: (typeof cols)[number]) =>
  (c.y1 === undefined || c.y1 - heightAt(c.x, c.z) < 3) &&
  (c.y0 === undefined || c.y0 - heightAt(c.x, c.z) < 1.6);
const inSolid = (x: number, z: number, pad: number) =>
  cols.some((c) => ground(c) && Math.hypot(x - c.x, z - c.z) < c.r + pad);
const dry = (x: number, z: number) => heightAt(x, z) > WATER_Y + 0.12 && bankDistance(x, z) > 0.3;
const slope = (x: number, z: number) =>
  Math.hypot(heightAt(x + 0.3, z) - heightAt(x - 0.3, z), heightAt(x, z + 0.3) - heightAt(x, z - 0.3)) / 0.6;
const standable = (x: number, z: number) => dry(x, z) && slope(x, z) < 0.6 && !inSolid(x, z, 0.3);
function reachable(x: number, z: number): boolean {
  if (standable(x, z)) return true;
  for (let d = 0.5; d <= 3; d += 0.5)
    for (let a = 0; a < 6.28; a += 0.4) if (standable(x + Math.cos(a) * d, z + Math.sin(a) * d)) return true;
  return false;
}
const land = spots.filter((s) => s.at && (s.at.world ?? 'land') === 'land');

describe('fungi spots: where they are', () => {
  it('every spot is placed, and the file still loads in the sim', () => {
    expect(spots.filter((s) => !s.at).map((s) => s.id)).toEqual([]);
    expect(FungiFile.safeParse(FUNGI).success).toBe(true);
  });
  it('trunk, stump and wood growers carry a height; ground growers leave it to the ground', () => {
    for (const s of land) {
      const sub = substrate.get(s.species);
      const raised =
        sub === 'trunk' || sub === 'stump' || sub === 'wood' || s.place === 'logs' || s.place === 'b2-planks';
      expect(s.at!.y !== undefined, s.id).toBe(raised);
      if (s.at!.y !== undefined) expect(s.at!.y - heightAt(s.at!.x, s.at!.z), s.id).toBeLessThan(2.6);
    }
  });
  it('stays in its place', () => {
    const at = (id: string) => PLACES.places.find((p) => p.id === id)!;
    const b2 = PATHS.bridges.find((b) => b.id === 'b2-planks')!;
    for (const s of spots) {
      const a = s.at!;
      if (s.place === 'reef') expect(a.world, s.id).toBe('reef');
      else expect(a.world ?? 'land', s.id).toBe('land');
      if (s.place === 'dark-grove') expect(a.z, s.id).toBeLessThan(-2);
      if (s.place === 'glade-pond')
        expect(Math.hypot((a.x + 13.5) / 3.5, (a.z - 112.5) / 2.5), s.id).toBeLessThan(1.6);
      if (s.place === 'market')
        expect(Math.hypot(a.x - at('bernardo-stand').x, a.z - at('bernardo-stand').z), s.id).toBeLessThan(
          8.5,
        );
      if (s.place === 'riverbank') expect(bankDistance(a.x, a.z), s.id).toBeLessThan(6.5);
      if (s.place === 'b2-planks') {
        const t =
          ((a.x - b2.a[0]) * (b2.b[0] - b2.a[0]) + (a.z - b2.a[1]) * (b2.b[1] - b2.a[1])) /
          Math.hypot(b2.b[0] - b2.a[0], b2.b[1] - b2.a[1]) ** 2;
        expect(t, s.id).toBeGreaterThan(0.1);
        expect(t, s.id).toBeLessThan(0.9);
      }
    }
  });
  it('is off the trails (the plank bridge is its own place), dry, out of sites and solids, and reachable', () => {
    for (const s of land) {
      const { x, z } = s.at!;
      if (s.place === 'b2-planks') continue;
      expect(pathDistance(x, z) - PATHS.width / 2, s.id).toBeGreaterThanOrEqual(1);
      expect(dry(x, z), s.id).toBe(true);
      expect(inSite(x, z, 1), `${s.id} in a site`).toBe(false);
      expect(inPond(x, z), `${s.id} in a pond`).toBe(false);
      if (substrate.get(s.species) !== 'trunk') expect(inSolid(x, z, 0.15), s.id).toBe(false);
      expect(reachable(x, z), s.id).toBe(true);
    }
  });
  it('keeps spots apart: 3 m between any two, 8 m between two of a species (3 m in the small places)', () => {
    const small = new Set(['glade-pond', 'market', 'b2-planks']);
    for (const a of spots)
      for (const b of spots) {
        if (a === b || (a.at!.world ?? 'land') !== (b.at!.world ?? 'land')) continue;
        const d = Math.hypot(a.at!.x - b.at!.x, a.at!.z - b.at!.z);
        expect(d, `${a.id} ${b.id}`).toBeGreaterThanOrEqual(
          a.species === b.species && !small.has(a.place) ? 8 : 3,
        );
      }
  });
});
