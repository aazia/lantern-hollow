// Props a character carries only during a clip (Bagel's snuffbox, the cards): attached at their
// socket but hidden, and kept out of the merged parts mesh so showPart can turn them on.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { attachParts } from '../../src/assembly/sockets.js';
import { mergeCharacter } from '../../src/assembly/merge.js';

const sock = (bone: string) => ({ bone, pos: [0, 0, 0], normal: [0, 0, 1], fwd: [0, -1, 0] });
const mat = new THREE.MeshLambertMaterial();
const kit = {
  info: { sockets: { handR: sock('hand'), hip: sock('hand') } },
  byName: {
    partsnuffbox: new THREE.Mesh(new THREE.BoxGeometry(), mat),
    partkeysring: new THREE.Mesh(new THREE.BoxGeometry(), mat),
  },
};
const parts = [
  { type: 'keys.ring', socket: 'hip', mirror: false, material: (m: THREE.Material) => m },
  { type: 'snuffbox', socket: 'handR', mirror: false, hidden: true, material: (m: THREE.Material) => m },
];

function person() {
  const bone = new THREE.Bone();
  const root = new THREE.Group();
  root.add(bone);
  const g = new THREE.BoxGeometry();
  const n = g.getAttribute('position').count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  g.setAttribute(
    'skinWeight',
    new THREE.Float32BufferAttribute(
      new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)),
      4,
    ),
  );
  const body = new THREE.SkinnedMesh(g, mat);
  root.add(body);
  body.bind(new THREE.Skeleton([bone]));
  attachParts(kit, { hand: bone }, {}, parts);
  return { root, body, bone };
}
const hidden = (o: THREE.Object3D) => {
  const out: THREE.Object3D[] = [];
  o.traverse((x) => {
    if (x.userData.hiddenPart) out.push(x);
  });
  return out;
};

describe('props shown only during a clip', () => {
  it('a hidden part is attached but starts invisible; the others are visible', () => {
    const { bone } = person();
    const h = hidden(bone);
    expect(h).toHaveLength(1);
    expect(h.map((o) => [o.userData.hiddenPart, o.visible])).toEqual([['snuffbox', false]]);
    expect(bone.children.filter((c) => c.visible)).toHaveLength(1);
  });

  it('merging bakes the visible parts but leaves the hidden one on its bone', () => {
    const { root, body, bone } = person();
    mergeCharacter(root, body, {}, () => mat);
    expect(hidden(bone)).toHaveLength(1);
    const merged = root.children.filter((c) => c.name === 'parts') as THREE.SkinnedMesh[];
    expect(merged).toHaveLength(1);
    const [only] = merged;
    // one box's triangles (the merged mesh is welded and indexed: 24 corners, 12 triangles)
    expect((only?.geometry.index?.count ?? 0) / 3).toBe(12);
  });
});
