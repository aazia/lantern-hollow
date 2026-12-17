// The Forum board (npcs.md §5.7): a noticeboard in Palm Court, by the ancient hall (Azia 2026-12-16; it stood by
// Bernardo's stand before), where A → "Read the Forum" opens the paper
// (src/ui, at content/world/places.json 'forum-board'). Model: Astra's forum-board from assets/models/landmarks.glb
// (src/world/landmarks.ts; her lamp on the reader's right). Without it (?props=old, or it didn't load) board.py's,
// assets/models/board.glb (tools/blender/board.py):
// forum_board (painted vertex colours), forum_board_lod1, and forum_board_glow, the lamp's core.
// The board stands even when the model can't load (opened as a file): its collider and lamp light are always there.
import * as THREE from 'three';
import { placeById } from '../../shared/places.ts';
import { painted } from '../art/painted.js';
import { anchors, colliders, glowB, glowPts } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { BOARD } from './models.ts';
import { landmarkLOD } from './landmarks.ts';
import { SOCKETS } from './landmarkSpots.ts';
import { C, H } from './terrain.ts';

/** Its collider: inside the posts, so you can stand close enough to read (the menu offers it within 3 m). */
export const BOARD_R = 0.55;
/** Where the lamp hangs, in the board's own space (tools/blender/board.py: right of the board, out front). */
const LAMP = new THREE.Vector3(0.75, 1.35, 0.14);

export function initBoard1(): void {
  const at = placeById('forum-board');
  if (!at) return;
  const { x, z } = at;
  const y = H(x, z);
  // face the end of the trail into Palm Court, where people arrive (content/world/paths.json)
  const pc = placeById('palm-court') ?? { x: x + 1, z };
  const fx = pc.x - x,
    fz = pc.z - z;
  const g = new THREE.Group();
  g.name = 'forumBoard';
  g.position.set(x, y, z);
  // Astra's board (Batch 3, landmarks.glb; Azia 2026-12-16: her lamp on the right as delivered) when it loaded,
  // else board.py's. Hers faces +Z, board.py's −Z (Blender +Y); same collider, one lamp light and glow either way.
  const astra = landmarkLOD('forum-board');
  g.rotation.y = astra ? Math.atan2(fx, fz) : Math.atan2(-fx, -fz);
  colliders.push([x, z, BOARD_R]);
  g.updateMatrixWorld(true);
  const sock = SOCKETS['forum-board@lamp'];
  const lp = (
    astra && sock ? new THREE.Vector3(...sock) : new THREE.Vector3(LAMP.x, LAMP.y, -LAMP.z)
  ).applyMatrix4(g.matrixWorld);
  glowPts.push([lp.x, lp.y, lp.z, 1.0, 0.55, 0.2, 1.0]);
  anchors.push({ p: lp, r: 4.5, i: 1.5, c: C('#ffb070') });
  if (astra) {
    astra.name = 'forumBoard:forum-board';
    g.add(astra);
    scene.add(g);
    return;
  }
  const kit = BOARD;
  if (!kit?.forum_board) return;
  const wood = painted(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
    top: 0.35,
    selfLit: 0.3,
    rim: 0.25,
  });
  const glow = glowB(3.2, 1.9, 0.7);
  const level = (name: string): THREE.Group => {
    const l = new THREE.Group();
    const geo = kit[name];
    if (geo) l.add(new THREE.Mesh(geo, wood));
    if (kit.forum_board_glow) l.add(new THREE.Mesh(kit.forum_board_glow, glow));
    return l;
  };
  const lod = new THREE.LOD();
  lod.addLevel(level('forum_board'), 0);
  lod.addLevel(level(kit.forum_board_lod1 ? 'forum_board_lod1' : 'forum_board'), 22);
  g.add(lod);
  scene.add(g);
}
