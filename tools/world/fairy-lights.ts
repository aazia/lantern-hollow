// Picks which neighbouring giant mushrooms get fairy lights (content/world/fairy-lights.json `pairs`), from the world
// as the game builds it (decisions 2026-12-16-visuals-fairy-lights). Run it again after the giants change:
//   npx tsx tools/world/fairy-lights.ts
// A strand joins the facing rim hooks of two giants 8–28 m apart (`span`), sagging `sag` of its length. Every bulb
// clears the ground by `clear.ground` m, and trails, bridges and places by `clear.routes`; the cord keeps
// `clear.caps` m off every cap, clear of every stem and trunk. The `count` best strands near the `near` places win,
// at most two strands per giant (different hooks), within `within` m of those places.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { serve } from '../server.mjs';
import { heightAt } from '../../src/core/terrain.ts';
import { pathDistance, PATHS } from '../../src/core/paths.ts';
import PLACES from '../../content/world/places.json' with { type: 'json' };

const FILE = 'content/world/fairy-lights.json';
const F = JSON.parse(fs.readFileSync(FILE, 'utf8'));
type V3 = [number, number, number];
interface Giant { x: number; z: number; h: number; hooks: Record<string, V3> }
interface Cap { x: number; y: number; z: number; r: number }
interface Trunk { r: number; pts: V3[] }
type H = {
  __h: {
    giantHooks(): Giant[];
    fungiWorld(r: [number, number][]): { caps: Cap[] };
    treeTrunks(): Trunk[];
    colliders(): { kind: string; x: number; z: number; r: number; y0?: number; y1?: number }[];
  };
};

const srv = await serve(5191);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
await page.goto(srv.url + '/index.html?shot');
await page.waitForFunction(() => (window as unknown as { __ready: number }).__ready === 1, null, { timeout: 180000 });
const W = await page.evaluate(() => {
  const h = (window as unknown as H).__h;
  return { giants: h.giantHooks(), caps: h.fungiWorld([]).caps, trunks: h.treeTrunks() };
});
await browser.close();
srv.close();

const SPOTS = PLACES.places.filter((p) => p.id !== 'river' && p.id !== 'reef');
const BR = PATHS.bridges;
/** How much clearance a bulb needs here: more over trails, bridges and places. */
function needs(x: number, z: number): number {
  const onRoute =
    pathDistance(x, z) - PATHS.width / 2 < 1.5 ||
    SPOTS.some((p) => Math.hypot(p.x - x, p.z - z) < 4) ||
    BR.some((b) => {
      const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1], L = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - b.a[0]) * dx + (z - b.a[1]) * dz) / L));
      return Math.hypot(x - b.a[0] - t * dx, z - b.a[1] - t * dz) < b.width / 2 + 1;
    });
  return onRoute ? F.clear.routes : F.clear.ground;
}
const at = (p: V3, q: V3, sag: number, t: number): V3 => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t - 4 * sag * t * (1 - t),
  p[2] + (q[2] - p[2]) * t,
];
/** The lowest a bulb hangs below its cord (long drop + bulb). */
const HANG = 0.36 + 0.13 * 2.4;
const segDist = (p: V3, a: V3, b: V3): number => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]);
};
function clearPath(A: Giant, B: Giant, p: V3, q: V3, sag: number): boolean {
  for (let i = 1; i < 40; i++) {
    const t = i / 40, c = at(p, q, sag, t);
    // bulbs above the ground (and higher over routes)
    if (c[1] - HANG - heightAt(c[0], c[2]) < needs(c[0], c[2])) return false;
    // the cord off every cap but where it leaves its own two rims
    for (const k of W.caps) {
      // its own two caps: it leaves from their facing rims, outward
      if (Math.hypot(k.x - A.x, k.z - A.z) < 4 || Math.hypot(k.x - B.x, k.z - B.z) < 4) continue;
      if (Math.hypot(c[0] - k.x, c[2] - k.z) < k.r + F.clear.caps && c[1] > k.y - F.clear.caps && c[1] < k.y + k.r * 0.9) return false;
    }
    // clear of other giants' stems (up to their caps) and of tree trunks
    for (const g of W.giants) {
      if (g === A || g === B) continue;
      if (Math.hypot(c[0] - g.x, c[2] - g.z) < g.h * 0.13 + 0.5 && c[1] < heightAt(g.x, g.z) + g.h) return false;
    }
    for (const tr of W.trunks)
      for (let j = 1; j < tr.pts.length; j++)
        if (segDist(c, tr.pts[j - 1] as V3, tr.pts[j] as V3) < tr.r * 1.2 + 0.5) return false;
  }
  return true;
}

const near = (F.near as string[]).map((id) => SPOTS.find((p) => p.id === id)).filter((p) => p !== undefined);
const cands: { pr: object; score: number; A: Giant; B: Giant; mid: [number, number] }[] = [];
for (let i = 0; i < W.giants.length; i++)
  for (let j = i + 1; j < W.giants.length; j++) {
    const A = W.giants[i] as Giant, B = W.giants[j] as Giant;
    let best: { d: number; f: string; t: string } | null = null;
    for (const [f, p] of Object.entries(A.hooks))
      for (const [t, q] of Object.entries(B.hooks)) {
        const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        if (!best || d < best.d) best = { d, f, t };
      }
    if (!best || best.d < F.span[0] || best.d > F.span[1]) continue;
    const p = A.hooks[best.f] as V3, q = B.hooks[best.t] as V3, sag = Math.round(best.d * F.sag * 100) / 100;
    if (!clearPath(A, B, p, q, sag)) continue;
    const mid: [number, number] = [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2];
    const score = Math.min(...near.map((n) => Math.hypot(n.x - mid[0], n.z - mid[1])));
    const r2 = (v: number) => Math.round(v * 100) / 100;
    cands.push({ pr: { a: [r2(A.x), r2(A.z)], b: [r2(B.x), r2(B.z)], from: best.f, to: best.t, sag }, score, A, B, mid });
  }
cands.sort((a, b) => a.score - b.score);
// a giant may carry two strands (on different hooks), so strands can chain from cap to cap; only near the places
const used = new Map<string, number>(), chosen: typeof cands = [];
const key = (g: Giant, h: string) => `${g.x},${g.z}:${h}`;
for (const c of cands) {
  if (chosen.length >= F.count || c.score > F.within) break;
  const pr = c.pr as { from: string; to: string };
  const nA = used.get(`${c.A.x},${c.A.z}`) ?? 0, nB = used.get(`${c.B.x},${c.B.z}`) ?? 0;
  if (nA >= 2 || nB >= 2 || used.has(key(c.A, pr.from)) || used.has(key(c.B, pr.to))) continue;
  if (chosen.some((o) => Math.hypot(o.mid[0] - c.mid[0], o.mid[1] - c.mid[1]) < 6)) continue;
  chosen.push(c);
  used.set(`${c.A.x},${c.A.z}`, nA + 1);
  used.set(`${c.B.x},${c.B.z}`, nB + 1);
  used.set(key(c.A, pr.from), 1);
  used.set(key(c.B, pr.to), 1);
}
F.pairs = chosen.map((c) => c.pr);
fs.writeFileSync(FILE, JSON.stringify(F, null, 2) + '\n');
console.log(`${FILE}: ${chosen.length} strands of ${F.count} (${cands.length} clear pairs); nearest place ${chosen.map((c) => c.score.toFixed(0) + ' m').join(', ')}`);
