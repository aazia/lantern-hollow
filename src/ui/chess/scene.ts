// The two chess boards in 3D (docs/design/chess.md; chess PR D1): Astra's boards and pieces
// (assets/models/chess, manifest in assets/src/astra/chess), loaded lazily and only with ?chess.
//
// Each board is a THREE.LOD (near, 15 m, 40 m: her levels) inside a group with scale.z = −1, the one Z reflection her
// art needs (src/sim/chess-boards.ts explains; three flips the winding for the negative determinant). Pieces are
// not reflected (a mirrored knight is still a knight): each of the 12 designs per board is two InstancedMeshes (near
// and from 6 m), placed in the world at src/sim squareAt from the game's position (the start when no game is on).
// Materials: her colour map (sRGB) × vertex colour (COLOR_0), double-sided; on `_glow` files only the bright amber
// and cyan details glow (her note), so the wood, bone and moss stay readable.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { heightAt } from '../../core/terrain.ts';
import { BOARD_IDS, CHESS_BOARDS, squareAt, standPose, type BoardId } from '../../sim/chess-boards.ts';
import { chessFen, chessOn } from './play.ts';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const FILE: Record<BoardId, string> = { heartwood: 'chess-heartwood', bone: 'chess-bonegarden' };
const KIND: Record<string, string> = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };
const BOARD_LODS = [0, 15, 40];
const PIECE_NEAR = 6;
/** The most of one design on a board: 2 + 8 promoted pawns. */
const CAP = 10;

interface Design {
  near: THREE.InstancedMesh;
  far: THREE.InstancedMesh;
}
interface Site {
  root: THREE.Group;
  designs: Map<string, Design>; // 'w-pawn'
  y: number;
  /** World positions and facings of the pieces now on the board, by design. */
  at: Map<string, { x: number; y: number; z: number; rotY: number }[]>;
}
const sites = new Map<BoardId, Site>();
let shownFen = '';
let loaded = false;
let failed = false;

/** Only the bright, saturated amber and cyan of a `_glow` file shine (Astra: keep the rest readable). */
function glowOnly(m: THREE.MeshLambertMaterial): void {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
        float sat = (hi - lo) / max(hi, 1e-3);
        totalEmissiveRadiance += c * smoothstep(0.5, 0.8, sat) * smoothstep(0.3, 0.6, hi) * 1.4;
      }`,
    );
  };
  m.customProgramCacheKey = () => 'chess-glow';
}

function materialFor(src: THREE.Material, glow: boolean): THREE.MeshLambertMaterial {
  const s = src as THREE.MeshStandardMaterial;
  const m = new THREE.MeshLambertMaterial({ map: s.map, vertexColors: true, side: THREE.DoubleSide });
  if (glow) glowOnly(m);
  return m;
}

/** The one mesh of one of her files, with our material. */
async function mesh(L: GLTFLoader, file: string): Promise<THREE.Mesh> {
  const g = await L.loadAsync(`assets/models/chess/${file}.glb`);
  let found: THREE.Mesh | null = null;
  g.scene.traverse((o) => {
    if (!found && o instanceof THREE.Mesh) found = o;
  });
  const m = found as THREE.Mesh | null;
  if (!m) throw new Error(`no mesh in ${file}`);
  const src = m.material as THREE.Material;
  m.material = materialFor(src, src.name.endsWith('_glow'));
  return m;
}

async function loadSite(L: GLTFLoader, scene: THREE.Scene, id: BoardId): Promise<void> {
  const c = CHESS_BOARDS.boards[id],
    f = FILE[id];
  const root = new THREE.Group();
  root.name = `chess-${id}`;
  const y = heightAt(c.x, c.z);
  root.position.set(c.x, y, c.z);
  root.rotation.y = c.rotY;
  const mirror = new THREE.Group();
  mirror.scale.z = -1;
  root.add(mirror);
  const lod = new THREE.LOD();
  const levels = await Promise.all(['', '_lod1', '_lod2'].map((s) => mesh(L, f + s)));
  levels.forEach((m, i) => lod.addLevel(m, BOARD_LODS[i]));
  mirror.add(lod);
  scene.add(root);
  const designs = new Map<string, Design>();
  await Promise.all(
    ['w', 'b'].flatMap((side) =>
      Object.values(KIND).map(async (kind) => {
        const name = `${f}-${side === 'w' ? 'white' : 'black'}-${kind}`;
        const [n, fr] = await Promise.all([mesh(L, name), mesh(L, `${name}_lod1`)]);
        const inst = (m: THREE.Mesh) => {
          const im = new THREE.InstancedMesh(m.geometry, m.material, CAP);
          im.count = 0;
          im.name = m.name;
          scene.add(im);
          return im;
        };
        designs.set(`${side}-${kind}`, { near: inst(n), far: inst(fr) });
      }),
    ),
  );
  sites.set(id, { root, designs, y, at: new Map() });
}

/** Start loading the boards (after the world is up); nothing at all without ?chess. */
export function initChess3d(scene: THREE.Scene): void {
  if (!chessOn() || location.protocol === 'file:') return;
  const L = new GLTFLoader();
  Promise.all(BOARD_IDS.map((id) => loadSite(L, scene, id))).then(
    () => {
      loaded = true;
      shownFen = '';
    },
    (e: unknown) => {
      failed = true;
      console.warn('Chess boards unavailable:', e instanceof Error ? e.message : String(e));
    },
  );
}

/** Where every piece of a position stands at a board. */
function place(id: BoardId, fen: string): Map<string, { x: number; y: number; z: number; rotY: number }[]> {
  const out = new Map<string, { x: number; y: number; z: number; rotY: number }[]>();
  const w = standPose(id, 'w'),
    k = standPose(id, 'b');
  // white's pieces face black's end, black's face white's
  const face = { w: Math.atan2(k.x - w.x, k.z - w.z), b: Math.atan2(w.x - k.x, w.z - k.z) };
  const rows = (fen.split(' ')[0] ?? START).split('/');
  rows.forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      const n = Number(ch);
      if (n > 0) {
        file += n;
        continue;
      }
      const side = ch === ch.toUpperCase() ? 'w' : 'b';
      const kind = KIND[ch.toLowerCase()];
      if (kind && file < 8) {
        const sq = `${String.fromCharCode(97 + file)}${8 - i}`;
        const p = squareAt(id, sq);
        const key = `${side}-${kind}`;
        const list = out.get(key) ?? [];
        list.push({ x: p.x, y: (sites.get(id)?.y ?? 0) + p.y, z: p.z, rotY: face[side] });
        out.set(key, list);
      }
      file++;
    }
  });
  return out;
}

const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  S = new THREE.Vector3(1, 1, 1),
  Y = new THREE.Vector3(0, 1, 0),
  V = new THREE.Vector3();

/** Each frame: the position (when it changed) and each piece's level by its distance from the camera. */
export function updChess3d(cam: THREE.Camera): void {
  if (!loaded) return;
  const fen = chessFen() ?? START;
  if (fen !== shownFen) {
    shownFen = fen;
    for (const id of BOARD_IDS) {
      const s = sites.get(id);
      if (s) s.at = place(id, fen);
    }
  }
  for (const s of sites.values()) {
    const far = cam.position.distanceTo(s.root.position) > 60;
    for (const [key, d] of s.designs) {
      const list = far ? [] : (s.at.get(key) ?? []);
      let n = 0,
        f = 0;
      for (const p of list) {
        Q.setFromAxisAngle(Y, p.rotY);
        M.compose(V.set(p.x, p.y, p.z), Q, S);
        if (Math.hypot(cam.position.x - p.x, cam.position.y - p.y, cam.position.z - p.z) < PIECE_NEAR)
          d.near.setMatrixAt(n++, M);
        else d.far.setMatrixAt(f++, M);
      }
      for (const [im, c] of [
        [d.near, n],
        [d.far, f],
      ] as const) {
        if (im.count !== c || c > 0) {
          im.count = c;
          im.instanceMatrix.needsUpdate = true;
          im.computeBoundingSphere();
        }
      }
    }
  }
}

/** For tests: loaded, failed, and per board the pieces shown and how many are near. */
export function chess3dState(): {
  loaded: boolean;
  failed: boolean;
  boards: Record<string, { pieces: number; near: number; lod: number }>;
} {
  const boards: Record<string, { pieces: number; near: number; lod: number }> = {};
  for (const [id, s] of sites) {
    let pieces = 0,
      near = 0;
    for (const d of s.designs.values()) {
      pieces += d.near.count + d.far.count;
      near += d.near.count;
    }
    const lod = s.root.getObjectByProperty('type', 'LOD') as THREE.LOD | undefined;
    boards[id] = { pieces, near, lod: lod?.getCurrentLevel() ?? -1 };
  }
  return { loaded, failed, boards };
}

const SP = new THREE.Vector3();
/** For tests: where a square's centre shows on screen (−1…1, y up), and whether it is in front of the camera. */
export function squareOnScreen(id: BoardId, sq: string, cam: THREE.Camera): { x: number; y: number; front: boolean } {
  const p = squareAt(id, sq);
  SP.set(p.x, (sites.get(id)?.y ?? 0) + p.y, p.z).project(cam);
  return { x: SP.x, y: SP.y, front: SP.z < 1 };
}
