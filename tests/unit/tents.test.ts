// Tents (survival.md §16.2): two draw calls each, a bad canvas colour still draws in a curated
// swatch, the rules' spots sit inside each footprint, and the dawn clearing caps its circles.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  buildTent,
  buildTentLOD,
  setTentLit,
  tentCanvas,
  tentShape,
  clearClaims,
  clearings,
  loadTents,
  claimMarker,
  MAX_CLEARINGS,
  TENT_RULES,
  type TentKit,
} from '../../src/world/tents.ts';
import { TENT_CANVAS, TENT_SHAPES } from '../../shared/settler.ts';

const kit: TentKit = {};
for (const s of TENT_SHAPES)
  for (const part of ['canvas', 'gear'])
    for (const lod of ['', '_lod1', '_lod2']) kit[`tent_${s}_${part}${lod}`] = new THREE.BoxGeometry();
kit.claim_peg = kit.claim_stick = kit.claim_flag = new THREE.BoxGeometry();
const calls = (o: THREE.Object3D) => {
  let n = 0;
  o.traverseVisible((m) => {
    if ((m as THREE.Mesh).isMesh) n++;
  });
  return n;
};

describe('tents', () => {
  it('every shape is two draw calls, at every detail level', () => {
    for (const shape of TENT_SHAPES)
      for (const lod of [0, 1, 2] as const)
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
  it('a compressed tents file keeps its size: quantized positions are not clamped when the node transform is baked', async () => {
    // meshopt stores positions as normalised int16 in −1..1, the real size in the node's scale and translation
    const q = (v: number) => Math.round(v * 32767);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Int16Array([q(-1), q(-1), q(1), q(1), q(1), q(-1), q(1), q(-1), q(1)]),
        3,
        true,
      ),
    );
    const mesh = new THREE.Mesh(geo);
    mesh.name = 'tent_lean-to_gear';
    mesh.scale.setScalar(0.8);
    mesh.position.set(0, 0.5, 0.25);
    const scene = new THREE.Group().add(mesh);
    const kit = await loadTents({ loadAsync: async () => ({ scene }) });
    const g = kit['tent_lean-to_gear'];
    g?.computeBoundingBox();
    const b = g?.boundingBox;
    // the authored box: y −0.3..1.3, z −0.55..1.05, then turned door-forward (z → −z)
    expect(b?.min.y).toBeCloseTo(-0.3, 3);
    expect(b?.max.y).toBeCloseTo(1.3, 3);
    expect(b?.min.z).toBeCloseTo(-1.05, 3);
    expect(b?.max.z).toBeCloseTo(0.55, 3);
  });
  it("a camp tent switches detail at the rules' distances, times its scale, and stays two draw calls", () => {
    const [near, far] = TENT_RULES.lod;
    for (const scale of [1, 2.2]) {
      const t = buildTentLOD(kit, { shape: 'lean-to', canvas: '#3a7a7a' }, { scale });
      expect(t.levels.map((l) => l.distance)).toEqual([0, near! * scale, far! * scale]);
      expect(t.scale.x).toBe(scale);
      const cam = new THREE.PerspectiveCamera();
      for (const [d, level] of [
        [1, 0],
        [near! * scale + 1, 1],
        [far! * scale + 1, 2],
      ] as const) {
        cam.position.set(0, 0, d);
        cam.updateMatrixWorld();
        t.update(cam);
        expect(t.getCurrentLevel(), `${scale}x at ${d} m`).toBe(level);
        const shown = t.levels.filter((l) => l.object.visible);
        expect(shown.length).toBe(1);
        expect(calls(shown[0]!.object)).toBe(2);
      }
    }
  });

  it('lighting a camp tent lights every level, with one pool at the door', () => {
    const t = buildTentLOD(kit, { shape: 'ridge', canvas: '#a85a3a' });
    const canvases = () => {
      const out: THREE.Material[] = [];
      t.traverse((o) => o.name === 'canvas' && out.push((o as THREE.Mesh).material as THREE.Material));
      return out;
    };
    const dark = canvases();
    setTentLit(t, true);
    const lit = canvases();
    expect(lit.length).toBe(3);
    lit.forEach((m, i) => expect(m).not.toBe(dark[i]));
    expect(new Set(lit).size).toBe(1); // one shared lit material (the test kit has no paint sheets)
    let pools = 0;
    t.traverse((o) => o.name === 'tentPool' && pools++);
    expect(pools).toBe(1);
    setTentLit(t, false);
    expect(canvases()).toEqual(dark);
  });
  it('a tents file without LOD2 (?props=old) draws LOD1 far away instead of nothing', () => {
    const old: TentKit = Object.fromEntries(Object.entries(kit).filter(([k]) => !k.endsWith('_lod2')));
    const t = buildTent(old, { shape: 'dome', canvas: '#a85a3a' }, { lod: 2 });
    expect(calls(t)).toBe(2);
    expect((t.getObjectByName('canvas') as THREE.Mesh).geometry).toBe(old.tent_dome_canvas_lod1);
  });
});
