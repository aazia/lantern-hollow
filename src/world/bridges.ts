// The three bridges (content/world/paths.json): PLACEHOLDER decks, plain and readable, not final art
// (decisions/2026-12-16-visuals-paths.md; the models wait on Azia's Astra style test). Built from the same
// deckHeight the movement step walks on (src/core/paths.ts), so what you see is what you stand on.
// All three merge into one mesh: one draw. The goblins' plank bridge carries two lanterns (glow points).
import * as THREE from 'three';
import { deckHeight, PATHS, type Bridge } from '../core/paths.ts';
import { painted } from '../art/painted.js';
import { anchors, colliders, colorize, glowPts, merge } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { C } from './terrain.ts';

const LOOK: Record<Bridge['kind'], { top: string; side: string; thick: number; rail: boolean }> = {
  stem: { top: '#e8dcc8', side: '#c9a98a', thick: 0.55, rail: false },
  planks: { top: '#8a5a34', side: '#5e3a22', thick: 0.12, rail: true },
  root: { top: '#4f6a34', side: '#4a3324', thick: 0.45, rail: true },
};
const SEG = 24;

function deckGeo(b: Bridge): THREE.BufferGeometry[] {
  const L = LOOK[b.kind];
  const dx = b.b[0] - b.a[0],
    dz = b.b[1] - b.a[1],
    len = Math.hypot(dx, dz);
  const ux = dx / len,
    uz = dz / len,
    nx = -uz,
    nz = ux,
    hw = b.width / 2;
  const out: THREE.BufferGeometry[] = [];
  const top = C(L.top),
    side = C(L.side);
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG,
      t1 = (i + 1) / SEG,
      tm = (t0 + t1) / 2;
    const h0 = deckHeight(b, t0),
      h1 = deckHeight(b, t1);
    const seg = len / SEG;
    const g = new THREE.BoxGeometry(b.width, L.thick, seg * 1.02);
    // tilt to follow the arch, then place: deck top at the walking height
    const pitch = Math.atan2(h1 - h0, seg);
    g.translate(0, -L.thick / 2, 0);
    g.rotateX(-pitch);
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(nx, 0, nz),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(ux, 0, uz),
    );
    g.applyMatrix4(m);
    g.translate(b.a[0] + dx * tm, (h0 + h1) / 2, b.a[1] + dz * tm);
    // planks: a darker gap every other board reads as planks from a distance
    const k = b.kind === 'planks' && i % 2 ? 0.82 : 1;
    colorize(g, (_x, _y, _z, ny) => (ny > 0.5 ? top.clone().multiplyScalar(k) : side.clone()));
    out.push(g);
    if (L.rail && i % 4 === 0)
      for (const s of [-1, 1]) {
        const post = new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6);
        post.translate(b.a[0] + dx * t0 + nx * hw * s, h0 + 0.4, b.a[1] + dz * t0 + nz * hw * s);
        colorize(post, () => side.clone());
        out.push(post);
      }
  }
  if (L.rail)
    for (const s of [-1, 1])
      for (let i = 0; i < SEG; i++) {
        const t0 = i / SEG,
          t1 = (i + 1) / SEG;
        const p0 = new THREE.Vector3(
          b.a[0] + dx * t0 + nx * hw * s,
          deckHeight(b, t0) + 0.78,
          b.a[1] + dz * t0 + nz * hw * s,
        );
        const p1 = new THREE.Vector3(
          b.a[0] + dx * t1 + nx * hw * s,
          deckHeight(b, t1) + 0.78,
          b.a[1] + dz * t1 + nz * hw * s,
        );
        const r = new THREE.CylinderGeometry(0.035, 0.035, p0.distanceTo(p1), 5);
        r.applyQuaternion(
          new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            p1.clone().sub(p0).normalize(),
          ),
        );
        r.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
        colorize(r, () => side.clone());
        out.push(r);
      }
  // rails: small circles along both edges that stop only feet near the deck (from 0.3 below it to 2 above), so the
  // river under the bridge stays open; the ends are open, the way on and off
  const step = 0.35;
  for (let d = step; d < len - step / 2; d += step) {
    const t = d / len,
      h = deckHeight(b, t);
    for (const s of [-1, 1])
      colliders.push([
        b.a[0] + dx * t + nx * (hw + 0.12) * s,
        b.a[1] + dz * t + nz * (hw + 0.12) * s,
        0.2,
        h - 0.3,
        h + 2,
      ]);
  }
  if (b.kind === 'planks')
    for (const t of [0.04, 0.96]) {
      const x = b.a[0] + dx * t + nx * (hw + 0.05),
        z = b.a[1] + dz * t + nz * (hw + 0.05),
        y = deckHeight(b, t) + 1.0;
      glowPts.push([x, y, z, 1.0, 0.6, 0.25, 1.0]);
      anchors.push({ p: new THREE.Vector3(x, y, z), r: 4, i: 1.2, c: C('#ffb070') });
    }
  return out;
}

export function initBridges1(): void {
  const gs = PATHS.bridges.flatMap(deckGeo);
  if (!gs.length) return;
  const mat = painted(new THREE.MeshLambertMaterial({ vertexColors: true }), {
    top: 0.35,
    selfLit: 0.25,
    rim: 0.3,
  });
  const m = new THREE.Mesh(merge(gs), mat);
  m.name = 'bridges';
  scene.add(m);
}
