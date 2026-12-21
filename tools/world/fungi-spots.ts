// Places the fungi spots (content/rules/fungi.json `spots`): writes each spot's `at` from the world as the game builds
// it, by its place and its species' substrate (decisions 2026-12-16-visuals-fungi-spots).
//   npx tsx tools/world/fungi-spots.ts     regenerate the `at` of every spot (ids, species and places are kept)
//   npx tsx tools/world/fungi-spots.ts --keep   after a world change: keep every spot still valid, place only the rest
// Run it again after the world moves (hills, giants, trees, paths, colliders). tests/unit/fungi-spots.test.ts checks
// every spot: on its ground or wood, off the trails, outside solids, dry, and a settler can stand within 3 m.
// Giant trees' big surface roots stand in for logs and stumps until Astra's logs and stumps arrive.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { serve } from '../server.mjs';
import { heightAt, bankDistance, inPond, inSite, riverX, riverW, WATER_Y } from '../../src/core/terrain.ts';
import { pathDistance, PATHS, deckHeight } from '../../src/core/paths.ts';
import PLACES from '../../content/world/places.json' with { type: 'json' };
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };

const FILE = 'content/rules/fungi.json';
type At = { world?: 'reef'; x: number; z: number; y?: number };
type V3 = [number, number, number];
interface World {
  caps: { x: number; y: number; z: number; r: number }[];
  trees: { x: number; z: number; y: number; r: number }[];
  roots: { pts: V3[]; r0: number; r1: number }[];
  reef: V3[];
}

// ---- deterministic choice: a small seeded stream per spot id
function rng(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// ---- the world as data
const srv = await serve(5191);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
await page.goto(srv.url + '/index.html?shot');
await page.waitForFunction(() => (window as unknown as { __ready: number }).__ready === 1, null, { timeout: 180000 });
const REEF_TRY: [number, number][] = [];
for (let i = 0; i < 40; i++) REEF_TRY.push([-6 + (i % 8) * 1.7, 56 + Math.floor(i / 8) * 2.5]);
type Hook = { __h: { fungiWorld(r: [number, number][], rays?: number[][]): World & { hits: (V3 | null)[] } } };
const W: World = await page.evaluate((r) => (window as unknown as Hook).__h.fungiWorld(r), REEF_TRY);

const cols = COLLIDERS as { x: number; z: number; r: number; y0?: number; y1?: number }[];
/** Solid at ground level (overhead colliders such as caps and rails don't count). */
const inSolid = (x: number, z: number, pad: number): boolean =>
  cols.some((c) => (c.y1 === undefined || c.y1 - heightAt(c.x, c.z) < 3) && (c.y0 === undefined || c.y0 - heightAt(c.x, c.z) < 1.6) && Math.hypot(x - c.x, z - c.z) < c.r + pad);
const dry = (x: number, z: number): boolean => heightAt(x, z) > WATER_Y + 0.12 && bankDistance(x, z) > 0.3;
const slope = (x: number, z: number): number => Math.hypot(heightAt(x + 0.3, z) - heightAt(x - 0.3, z), heightAt(x, z + 0.3) - heightAt(x, z - 0.3)) / 0.6;
/** Somewhere a settler can stand: dry, gentle, outside every solid, and off the trail is fine. */
const standable = (x: number, z: number): boolean => dry(x, z) && slope(x, z) < 0.6 && !inSolid(x, z, 0.3);
/** A settler can stand within 3 m of (x, z). */
function reachable(x: number, z: number): boolean {
  if (standable(x, z)) return true;
  for (let d = 0.5; d <= 3; d += 0.5) for (let a = 0; a < 6.28; a += 0.4) if (standable(x + Math.cos(a) * d, z + Math.sin(a) * d)) return true;
  return false;
}
/** Open water within d metres of (x, z). */
const waterWithin = (x: number, z: number, d: number): boolean => {
  for (let r = 0.4; r <= d; r += 0.4) for (let a = 0; a < 6.28; a += 0.5) if (heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) < WATER_Y) return true;
  return false;
};
const offTrail = (x: number, z: number): boolean => pathDistance(x, z) - PATHS.width / 2 >= 1;
const inCorridor = (z: number): boolean => z > -60 && z < 150;
const GROVE = (z: number): boolean => z < -4 && z > -60;
const POND = { x: -13.5, z: 112.5, a: 3.5, b: 2.5 };
function place(id: string): { x: number; z: number } {
  const p = PLACES.places.find((q) => q.id === id);
  if (!p) throw new Error(`no place ${id}`);
  return p;
}

// giants: a cap above a solid stem (the stem's collider sits right under the cap's centre)
const giants = W.caps
  .map((c) => {
    const st = cols.filter((k) => Math.hypot(k.x - c.x, k.z - c.z) < 1.2 && k.r > 0.5 && k.y0 === undefined).sort((a, b) => b.r - a.r)[0];
    return st ? { x: st.x, z: st.z, stem: st.r, cap: c.r } : null;
  })
  .filter((g): g is { x: number; z: number; stem: number; cap: number } => !!g && inCorridor(g.z) && g.cap > 2);
const treesIn = W.trees.filter((t) => t.z > -60 && t.z < 150);
/** Points along the roots that lie close to the ground, clear of their tree's trunk: [x, top y, z, tree z]. */
const rootPts: [number, number, number, number][] = [];
for (const r of W.roots)
  r.pts.forEach(([x, y, z], i) => {
    const u = i / (r.pts.length - 1),
      rad = r.r0 + (r.r1 - r.r0) * u,
      top = y + rad,
      g = heightAt(x, z);
    if (u > 0.3 && u < 0.85 && rad > 0.25 && top - g > 0.15 && top - g < 1.4 && dry(x, z) && !inSolid(x, z, 0)) rootPts.push([x, top, z, z]);
  });

// trunk growers: on a giant's stem or a grove tree's trunk, 0.6–2.5 m up, right on the bark: a level ray from outside
// finds the real surface (trunks bulge and lean, so a radius alone buries some spots and floats others)
const hosts = [
  ...giants.map((g) => ({ kind: 'giants', x: g.x, z: g.z, r: g.stem })),
  ...treesIn.filter((t) => GROVE(t.z)).map((t) => ({ kind: 'dark-grove', x: t.x, z: t.z, r: t.r * 1.35 })),
];
const rays: number[][] = [],
  rayOf: { kind: string; a: number; cx: number; cz: number; r: number }[] = [];
hosts.forEach((h, i) => {
  const R = rng(`trunk-${i}`);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283 + R() * 0.3,
      y = heightAt(h.x, h.z) + 0.6 + R() * 1.9;
    rays.push([h.x + Math.cos(a) * (h.r + 3), y, h.z + Math.sin(a) * (h.r + 3), -Math.cos(a), -Math.sin(a)]);
    rayOf.push({ kind: h.kind, a, cx: h.x, cz: h.z, r: h.r });
  }
});
const hits = (await page.evaluate(([r, q]) => (window as unknown as Hook).__h.fungiWorld(r, q).hits, [[], rays] as [
  [number, number][],
  number[][],
])) as (V3 | null)[];
await browser.close();
srv.close();
const TRUNKS: { kind: string; at: At }[] = [];
hits.forEach((h, i) => {
  const o = rayOf[i];
  if (!h || !o || Math.hypot(h[0] - o.cx, h[2] - o.cz) > o.r + 0.3) return; // missed, or hit something else first
  const x = h[0] + Math.cos(o.a) * 0.04,
    z = h[2] + Math.sin(o.a) * 0.04;
  if (h[1] - heightAt(x, z) > 2.5 || h[1] - heightAt(x, z) < 0.4) return;
  TRUNKS.push({ kind: o.kind, at: { x, z, y: h[1] } });
});

// ---- candidates for one spot
function candidates(species: { substrate: string }, where: string, R: () => number): At[] {
  const out: At[] = [];
  const sub = species.substrate;
  const wood = sub === 'wood' || sub === 'stump' || (where === 'logs' && sub === 'moss');
  const trunk = sub === 'trunk';
  if (where === 'reef') return W.reef.map(([x, z, y]) => ({ world: 'reef' as const, x, z, y }));
  if (where === 'b2-planks') {
    const b = PATHS.bridges.find((q) => q.id === 'b2-planks');
    if (!b) throw new Error('no b2-planks bridge');
    for (let t = 0.2; t <= 0.8; t += 0.1)
      for (const s of [-1, 1]) {
        const dx = b.b[0] - b.a[0],
          dz = b.b[1] - b.a[1],
          L = Math.hypot(dx, dz),
          nx = -dz / L,
          nz = dx / L,
          o = s * (b.width / 2 - 0.2);
        out.push({ x: b.a[0] + dx * t + nx * o, z: b.a[1] + dz * t + nz * o, y: deckHeight(b, t) + 0.05 });
      }
    return out;
  }
  if (wood) {
    // logs and stumps: the trees' surface roots (logs anywhere; in the grove, grove roots; under caps, roots near a giant)
    for (const [x, y, z] of rootPts) {
      if (where === 'dark-grove' && !GROVE(z)) continue;
      if (where !== 'dark-grove' && !inCorridor(z)) continue;
      if (where === 'cap-litter' && !giants.some((g) => Math.hypot(g.x - x, g.z - z) < g.cap + 4)) continue;
      out.push({ x, z, y });
    }
    return out;
  }
  if (trunk) return TRUNKS.filter((t) => t.kind === where).map((t) => ({ ...t.at }));
  // ground (and moss, stone, wet stone)
  const ring = (cx: number, cz: number, r0: number, r1: number, n: number) => {
    for (let k = 0; k < n; k++) {
      const a = R() * 6.283,
        d = r0 + R() * (r1 - r0);
      out.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d });
    }
  };
  if (where === 'giants') for (const g of giants) ring(g.x, g.z, g.stem + 1.5, g.stem + 4, 6);
  if (where === 'cap-litter') for (const g of giants) ring(g.x, g.z, g.stem + 0.8, Math.max(g.stem + 1, g.cap * 0.8), 6);
  if (where === 'market') ring(place('bernardo-stand').x, place('bernardo-stand').z, 2, 8, 60);
  if (where === 'glade-pond') for (let k = 0; k < 40; k++) {
    const a = R() * 6.283, f = 1.1 + R() * 0.35;
    out.push({ x: POND.x + Math.cos(a) * POND.a * f, z: POND.z + Math.sin(a) * POND.b * f });
  }
  if (where === 'riverbank' || where === 'meadow' || where === 'dark-grove')
    // 1200 draws: the meadow's rules (5 m off the water, clear of caps and trees, off trails, ponds and sites) leave few
    for (let k = 0; k < 1200; k++) {
      const zr = -55 + R() * 200,
        x =
          where === 'riverbank'
            ? riverX(zr) + (R() < 0.5 ? -1 : 1) * (riverW(zr) + R() * 6 - 0.5)
            : -60 + R() * 120,
        z = where === 'riverbank' ? zr : (where === 'dark-grove' ? -58 : -55) + R() * (where === 'dark-grove' ? 52 : 200);
      const b = bankDistance(x, z);
      // the riverbank: dry ground with the water's edge within 1.2 m (wet stone) or 2.5 m
      if (where === 'riverbank' && (b > 6 || !waterWithin(x, z, sub === 'wet-stone' ? 1.2 : 2.5))) continue;
      if (where === 'meadow' && (b < 5 || giants.some((g) => Math.hypot(g.x - x, g.z - z) < g.cap + 3) || treesIn.some((t) => Math.hypot(t.x - x, t.z - z) < t.r * 3))) continue;
      if (where === 'dark-grove' && (!GROVE(z) || b < 2 || !treesIn.some((t) => Math.hypot(t.x - x, t.z - z) < t.r * 4 + 4))) continue;
      out.push({ x, z });
    }
  return out;
}

/** Is a candidate good on its own: dry where it should be, off the trails, out of solids, reachable. */
function ok(at: At, where: string, solidOk: boolean): boolean {
  if (at.world === 'reef') return true;
  if (where !== 'b2-planks' && !offTrail(at.x, at.z)) return false;
  if (where === 'b2-planks') return true;
  if (!dry(at.x, at.z)) return false;
  if (inSite(at.x, at.z, 1)) return false; // nothing grows in a site (the chess clearings, src/core/clearings.ts)
  if (inPond(at.x, at.z)) return false; // nor in a pond (src/core/ponds.ts)
  if (!solidOk && inSolid(at.x, at.z, 0.15)) return false;
  if (at.y === undefined && slope(at.x, at.z) > (where === 'riverbank' ? 1.8 : 0.6)) return false;
  return reachable(at.x, at.z);
}

/** Places too small for 8 m between a species' spots. */
const SMALL = new Set(['glade-pond', 'bernardo-stand', 'market', 'b2-planks']);
// ---- place every spot, keeping spots apart (3 m; 8 m within a species)
const F = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const species = new Map<string, { substrate: string }>(F.species.map((s: { id: string; substrate: string }) => [s.id, s]));
const placed: (At & { sp: string })[] = [];
const missing: string[] = [];
// --keep: spots still valid where they are stay put (an approved layout survives a change to the world); only the
// others are placed again
const KEEP = process.argv.includes('--keep');
const kept = new Set<string>();
if (KEEP)
  for (const s of F.spots) {
    const sp = species.get(s.species);
    if (!s.at || !sp) continue;
    const at = s.at as At;
    const clash = placed.some(
      (p) =>
        (p.world ?? 'land') === (at.world ?? 'land') &&
        Math.hypot(p.x - at.x, p.z - at.z) < (p.sp === s.species ? (SMALL.has(s.place) ? 3 : 8) : 3),
    );
    if (!clash && ok(at, s.place, sp.substrate === 'trunk')) {
      kept.add(s.id);
      placed.push({ ...at, sp: s.species });
    }
  }
for (const s of F.spots) {
  if (kept.has(s.id)) continue;
  const sp = species.get(s.species);
  if (!sp) throw new Error(`${s.id}: no species ${s.species}`);
  const R = rng(s.id);
  const solidOk = sp.substrate === 'trunk';
  const cs = candidates(sp, s.place, R).filter((c) => ok(c, s.place, solidOk));
  // a seeded shuffle so every spot doesn't pile onto the first giant
  for (let i = cs.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    const t = cs[i] as At;
    cs[i] = cs[j] as At;
    cs[j] = t;
  }
  const near = (c: At) =>
    placed.some((p) => (p.world ?? 'land') === (c.world ?? 'land') && Math.hypot(p.x - c.x, p.z - c.z) < (p.sp === s.species ? SMALL.has(s.place) ? 3 : 8 : 3));
  const pick = cs.find((c) => !near(c));
  if (!pick) {
    missing.push(s.id);
    delete s.at;
    continue;
  }
  const r2 = (v: number) => Math.round(v * 100) / 100;
  s.at = { ...(pick.world ? { world: pick.world } : {}), x: r2(pick.x), z: r2(pick.z), ...(pick.y !== undefined ? { y: r2(pick.y) } : {}) };
  placed.push({ ...pick, sp: s.species });
}
fs.writeFileSync(FILE, JSON.stringify(F, null, 2) + '\n');
if (KEEP) console.log(`kept ${kept.size}; placed again: ${F.spots.filter((s: { id: string }) => !kept.has(s.id)).map((s: { id: string }) => s.id).join(', ')}`);
console.log(`${FILE}: ${F.spots.length - missing.length} of ${F.spots.length} spots placed${missing.length ? '; no room for ' + missing.join(', ') : ''}`);
