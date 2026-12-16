// Tents (survival.md §16.2): two draw calls each, a bad canvas colour still draws in a curated
// swatch, the rules' spots sit inside each footprint, and the dawn clearing caps its circles.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildTent,
  setTentLit,
  tentCanvas,
  tentShape,
  clearClaims,
  clearings,
  claimMarker,
  MAX_CLEARINGS,
  TENT_RULES,
  type TentKit,
} from '../../src/world/tents.ts';
import { TENT_CANVAS, TENT_SHAPES } from '../../shared/settler.ts';

const kit: TentKit = {};
for (const s of TENT_SHAPES)
  for (const part of ['canvas', 'gear'])
    for (const lod of ['', '_lod1']) kit[`tent_${s}_${part}${lod}`] = new THREE.BoxGeometry();
kit.claim_peg = kit.claim_stick = kit.claim_flag = new THREE.BoxGeometry();
const calls = (o: THREE.Object3D) => {
  let n = 0;
  o.traverseVisible((m) => {
    if ((m as THREE.Mesh).isMesh) n++;
  });
  return n;
};

describe('tents', () => {
  it('every shape is two draw calls, at both detail levels', () => {
    for (const shape of TENT_SHAPES)
      for (const lod of [0, 1] as const)
        expect(calls(buildTent(kit, { shape, canvas: '#6a8a5a' }, { lod })), shape).toBe(2);
  });

  it('a lit tent adds only its light pool; unlit again takes it away', () => {
    const t = buildTent(kit, { shape: 'dome', canvas: '#3a7a7a' });
    setTentLit(t, true);
    expect(calls(t)).toBe(3);
    setTentLit(t, false);
    expect(calls(t)).toBe(2);
  });

  it('tents of one colour share their materials (a camp stays a few programs)', () => {
    const a = buildTent(kit, { shape: 'ridge', canvas: '#a85a3a' }),
      b = buildTent(kit, { shape: 'dome', canvas: '#a85a3a' });
    const mat = (t: THREE.Object3D, n: string) => (t.getObjectByName(n) as THREE.Mesh).material;
    expect(mat(a, 'canvas')).toBe(mat(b, 'canvas'));
    expect(mat(a, 'gear')).toBe(mat(b, 'gear'));
  });

  it('a bad record still draws: unknown shape → ridge, any colour → the nearest swatch', () => {
    expect(tentShape('yurt')).toBe('ridge');
    const hexes = TENT_CANVAS.map((c) => c.hex as string);
    for (const h of ['#ff0000', 'nonsense', '#d8ccb1', '']) expect(hexes).toContain(tentCanvas(h));
    expect(tentCanvas('#d8ccb1')).toBe('#d8ccb0');
  });

  it('sleep and sit spots sit inside each footprint, for every shape', () => {
    expect(TENT_RULES.claimRadius).toBeGreaterThan(1);
    for (const s of TENT_SHAPES) {
      const r = TENT_RULES.shapes[s];
      const [fx = 0, fz = 0] = r.footprint;
      expect(fx * fz, s).toBeGreaterThan(0);
      for (const p of [r.sleep, r.sit]) {
        expect(Math.abs(p.x), s).toBeLessThanOrEqual(fx);
        expect(Math.abs(p.z), s).toBeLessThanOrEqual(fz);
      }
    }
  });

  it('the claim marker stands at its spot with pegs round the circle', () => {
    const m = claimMarker(kit, { shape: 'ridge', canvas: '#c0903a' }, 3, -2);
    expect(m.position.x).toBe(3);
    expect(m.position.z).toBe(-2);
    const pegs = m.children.find((c) => (c as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
    expect(pegs.count).toBe(8);
  });

  it('the dawn clearing takes at most MAX_CLEARINGS circles', () => {
    const many = Array.from({ length: MAX_CLEARINGS + 10 }, (_, i) => ({ x: i, z: 0, r: 2 }));
    expect(clearClaims(many)).toBe(MAX_CLEARINGS);
    expect(clearings.uClearN.value).toBe(MAX_CLEARINGS);
    expect(clearClaims([{ x: 5, z: 6, r: 2.2 }])).toBe(1);
    expect(clearings.uClear.value[0]?.toArray()).toEqual([5, 6, 2.2]);
  });
});
