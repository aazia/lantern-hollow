// Drawing creature individuals (creature DNA, survival.md §16.4): a missing part is simply not
// attached, and the per-individual shader touches (nick, odd eye) share one program per kind.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { attachParts } from '../../src/assembly/sockets.js';
import { addNick, addIris } from '../../src/assembly/materials.js';

const sock = (bone: string) => ({ bone, pos: [0, 0, 0], normal: [0, 0, 1], fwd: [0, -1, 0] });
const kit = () => ({
  info: { sockets: { headL: sock('head'), headR: sock('head'), tail: sock('root') } },
  byName: {
    partfeelerthin: new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()),
    partcresttuft: new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()),
  },
});
const bones = () => ({ head: new THREE.Bone(), root: new THREE.Bone() });
const parts = [
  { type: 'feeler.thin', socket: 'head', material: (m: THREE.Material) => m },
  { type: 'crest.tuft', socket: 'tail', material: (m: THREE.Material) => m },
];
const pieces = (b: Record<string, THREE.Object3D>) => {
  const out: { index: number; side: string | null }[] = [];
  for (const bone of Object.values(b))
    bone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) out.push(o.userData.part);
    });
  return out;
};

describe('creature individuals', () => {
  it('every piece is tagged with its part, type and side', () => {
    const b = bones();
    attachParts(kit(), b, {}, parts);
    expect(pieces(b)).toEqual(
      expect.arrayContaining([
        { index: 0, type: 'feeler.thin', side: 'L', glow: false },
        { index: 0, type: 'feeler.thin', side: 'R', glow: false },
        { index: 1, type: 'crest.tuft', side: null, glow: false },
      ]),
    );
    expect(pieces(b)).toHaveLength(3);
  });

  it('a missing part leaves a short stub (Azia: yes), the other side whole', () => {
    const b = bones();
    attachParts(kit(), b, {}, parts, (i, s) => i === 0 && s.endsWith('L'));
    expect(pieces(b)).toHaveLength(3);
    const lost = pieces(b).filter((p) => (p as { stub?: boolean }).stub);
    expect(lost).toEqual([{ index: 0, type: 'feeler.thin', side: 'L', glow: false, stub: true }]);
    let stubScale = 1;
    b.head.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.userData.part.stub) stubScale = o.scale.y;
    });
    expect(stubScale).toBeLessThan(0.3);
  });

  it('nicks and odd eyes share one program per kind, with per-individual uniforms', () => {
    const base = () => {
      const m = new THREE.MeshLambertMaterial();
      m.customProgramCacheKey = () => 'creaturePart';
      return m;
    };
    const a = addNick(base(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), 0.2, 0.1),
      b = addNick(base(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), 0.3, 0.7);
    expect(a.customProgramCacheKey()).toBe('creaturePart|nick');
    expect(b.customProgramCacheKey()).toBe(a.customProgramCacheKey());
    const e1 = addIris(base(), '#e06aa0'),
      e2 = addIris(base(), '#6ad0e0');
    expect(e1.customProgramCacheKey()).toBe(e2.customProgramCacheKey());
    // the hooks put their uniforms and code into the shader
    const sh = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\nvoid main() {\n#include <map_fragment>\n}',
    };
    a.onBeforeCompile(sh as never, {} as never);
    e1.onBeforeCompile(sh as never, {} as never);
    expect(Object.keys(sh.uniforms)).toEqual(expect.arrayContaining(['uNick', 'uNickSeed', 'uIris']));
    expect(sh.fragmentShader).toContain('discard');
    expect(sh.fragmentShader).toContain('uIris');
  });
});
