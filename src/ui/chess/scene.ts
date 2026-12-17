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
import { Chess } from '../../core/chess/chess.js';
import { reduced } from '../../player/look.ts';
import { boardMode, boardOpen, boardPick, clickSquare, setBoard3d } from './board.ts';
import { chessFen, chessLast, chessOn } from './play.ts';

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
  at: Map<string, Placed[]>;
  /** The picked square, where it can go and the last move, as flat marks on the squares. */
  marks: THREE.InstancedMesh;
}
interface Placed {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sq: string;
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

/** Everything the boards put in the world, so a test can show only them (chessOnly). */
const mine = new Set<THREE.Object3D>();
function own(scene: THREE.Scene, o: THREE.Object3D): void {
  mine.add(o);
  scene.add(o);
}

/** For tests: show only the boards and their pieces (and the lights), so no grass blade or passing moth can cover a
 *  square the test reads; off puts everything back as it was. */
const hidden: THREE.Object3D[] = [];
export function chessOnly(scene: THREE.Scene, on: boolean): void {
  if (!on) {
    for (const o of hidden.splice(0)) o.visible = true;
    return;
  }
  for (const o of scene.children)
    if (!mine.has(o) && !(o instanceof THREE.Light) && o.visible) {
      o.visible = false;
      hidden.push(o);
    }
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
  own(scene, root);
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
          own(scene, im);
          return im;
        };
        designs.set(`${side}-${kind}`, { near: inst(n), far: inst(fr) });
      }),
    ),
  );
  sites.set(id, { root, designs, y, at: new Map(), marks: markMesh(scene, c.square) });
}

/** Start loading the boards (after the world is up); nothing at all without ?chess. */
export function initChess3d(scene: THREE.Scene): void {
  if (!chessOn() || location.protocol === 'file:') return;
  const L = new GLTFLoader();
  addEventListener('click', onWorldClick);
  Promise.all(BOARD_IDS.map((id) => loadSite(L, scene, id))).then(
    () => {
      loaded = true;
      shownFen = '';
      setBoard3d(true);
    },
    (e: unknown) => {
      failed = true;
      console.warn('Chess boards unavailable:', e instanceof Error ? e.message : String(e));
    },
  );
}

/** Where every piece of a position stands at a board. */
function place(id: BoardId, fen: string): Map<string, Placed[]> {
  const out = new Map<string, Placed[]>();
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
        list.push({ x: p.x, y: (sites.get(id)?.y ?? 0) + p.y, z: p.z, rotY: face[side], sq });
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

/** A move being shown: the piece now on `to` travels from `from` (world) for MOVE_S; a taken piece shrinks away. */
let moving: { board: BoardId; to: string; from: THREE.Vector3; t: number } | null = null;
let taken: { board: BoardId; key: string; at: THREE.Vector3; rotY: number; t: number } | null = null;
const MOVE_S = 0.5,
  TAKE_S = 0.35;

/** Where a square's centre is in the world (on the playing surface). */
function squareWorld(id: BoardId, sq: string): THREE.Vector3 {
  const p = squareAt(id, sq);
  return new THREE.Vector3(p.x, (sites.get(id)?.y ?? 0) + p.y, p.z);
}

/** A new position: show its last move travelling, and what it took shrinking away (not with reduced motion). */
function startMove(prevFen: string): void {
  moving = taken = null;
  const last = chessLast();
  if (!last || reduced() || !prevFen) return;
  const from = last.slice(0, 2),
    to = last.slice(2, 4);
  for (const id of BOARD_IDS) {
    if (!sites.has(id)) continue;
    moving = { board: id, to, from: squareWorld(id, from), t: 0 };
    let was: ReturnType<Chess['get']> | undefined;
    try {
      was = new Chess(prevFen.includes(' ') ? prevFen : `${prevFen} w - - 0 1`).get(to as never);
    } catch {
      was = undefined;
    }
    if (was) {
      const side = was.color;
      const key = `${side}-${KIND[was.type]}`;
      const on = sites.get(id)?.at; // the new placement has already replaced it; face it as its side does
      const rotY = [...(on?.values() ?? [])].flat().find((p) => p.sq === to)?.rotY ?? 0;
      taken = { board: id, key, at: squareWorld(id, to), rotY: rotY + Math.PI, t: 0 };
    }
    return; // one game, shown at its own board (the other board's pieces simply jump)
  }
}

/** Each frame: the position (when it changed), moves in flight, marks, and each piece's level by distance. */
export function updChess3d(cam: THREE.Camera, dt = 1 / 60): void {
  if (!loaded) return;
  lastCam = cam;
  const fen = chessFen() ?? START;
  if (fen !== shownFen) {
    const prev = shownFen;
    shownFen = fen;
    for (const id of BOARD_IDS) {
      const s = sites.get(id);
      if (s) s.at = place(id, fen);
    }
    startMove(prev);
  }
  if (moving && (moving.t += dt) >= MOVE_S) moving = null;
  if (taken && (taken.t += dt) >= TAKE_S) taken = null;
  const pick = boardPick();
  for (const [id, s] of sites) {
    const far = cam.position.distanceTo(s.root.position) > 60;
    const c = CHESS_BOARDS.boards[id];
    for (const [key, d] of s.designs) {
      const list = far ? [] : (s.at.get(key) ?? []);
      let n = 0,
        f = 0;
      const put = (x: number, y: number, z: number, rotY: number, scale = 1) => {
        Q.setFromAxisAngle(Y, rotY);
        M.compose(V.set(x, y, z), Q, S.setScalar(scale));
        if (Math.hypot(cam.position.x - x, cam.position.y - y, cam.position.z - z) < PIECE_NEAR)
          d.near.setMatrixAt(n++, M);
        else d.far.setMatrixAt(f++, M);
      };
      for (const p of list) {
        if (moving?.board === id && moving.to === p.sq) {
          // eased; a table piece arcs over its neighbours, a Bone Garden piece lifts and glides
          const e = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, moving.t / MOVE_S));
          const lift = Math.sin(Math.PI * e) * (c.kind === 'ground' ? 0.4 : 0.05);
          put(moving.from.x + (p.x - moving.from.x) * e, p.y + lift, moving.from.z + (p.z - moving.from.z) * e, p.rotY);
        } else put(p.x, p.y, p.z, p.rotY);
      }
      if (taken?.board === id && taken.key === key && n + f < CAP)
        put(taken.at.x, taken.at.y, taken.at.z, taken.rotY, Math.max(0.01, 1 - taken.t / TAKE_S));
      S.setScalar(1);
      for (const [im, c2] of [
        [d.near, n],
        [d.far, f],
      ] as const) {
        if (im.count !== c2 || c2 > 0) {
          im.count = c2;
          im.instanceMatrix.needsUpdate = true;
          im.computeBoundingSphere();
        }
      }
    }
    drawMarks(id, s, pick && pick.board === id && boardMode() !== 'flat' ? pick : null);
  }
}

// --- marks on the squares: your picked piece, where it can go, the last move ---
const MARK = { picked: new THREE.Color(0xffd27a), to: new THREE.Color(0x7fe6ff), last: new THREE.Color(0xc9925a) };
function markMesh(scene: THREE.Scene, square: number): THREE.InstancedMesh {
  const g = new THREE.RingGeometry(square * 0.28, square * 0.42, 24).rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
  const im = new THREE.InstancedMesh(g, m, 32);
  im.count = 0;
  im.renderOrder = 2;
  im.frustumCulled = false;
  own(scene, im);
  return im;
}
function drawMarks(id: BoardId, s: Site, pick: ReturnType<typeof boardPick>): void {
  const im = s.marks;
  let n = 0;
  const mark = (sq: string, col: THREE.Color) => {
    const w = squareWorld(id, sq);
    M.compose(V.set(w.x, w.y + 0.004, w.z), Q.identity(), S.setScalar(1));
    im.setMatrixAt(n, M);
    im.setColorAt(n++, col);
  };
  if (pick) {
    if (pick.last) for (const sq of [pick.last.slice(0, 2), pick.last.slice(2, 4)]) mark(sq, MARK.last);
    if (pick.picked) mark(pick.picked, MARK.picked);
    for (const sq of pick.targets) if (n < 32) mark(sq, MARK.to);
  }
  if (im.count !== n || n > 0) {
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
}

// --- looking at the board: at it from your side, or straight down; and clicking its squares ---
let lastCam: THREE.Camera | null = null;
/** The camera for the open board in a 3D mode (null: the game's own camera). */
export function chessCamera(): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const pick = boardPick();
  const mode = boardMode();
  if (!loaded || !pick || mode === 'flat') return null;
  const s = sites.get(pick.board);
  if (!s) return null;
  const c = CHESS_BOARDS.boards[pick.board];
  const side = pick.me ?? 'w';
  const centre = new THREE.Vector3(c.x, s.y + c.surfaceY, c.z);
  const st = standPose(pick.board, side);
  const back = new THREE.Vector2(st.x - c.x, st.z - c.z).normalize(); // from the centre toward your side
  const ground = c.kind === 'ground';
  if (mode === 'above') {
    // straight down, your side at the bottom of the screen (a nudge toward you keeps "up" away from you)
    const h = ground ? 26 : 1.1;
    const nudge = ground ? 0.6 : 0.02;
    return {
      pos: new THREE.Vector3(c.x + back.x * nudge, centre.y + h, c.z + back.y * nudge),
      look: centre,
    };
  }
  // at the board: seated eye height at the Heartwood; an overlook from behind your end at the Bone Garden
  const off = ground ? 2 : 0;
  return {
    pos: new THREE.Vector3(st.x + back.x * off, s.y + (ground ? 6 : 0.95), st.z + back.y * off),
    look: centre,
  };
}

/** The square under a point on screen (−1…1, y up) at a board, or null. */
export function squareUnder(id: BoardId, ndc: { x: number; y: number }, cam: THREE.Camera): string | null {
  const s = sites.get(id);
  if (!s) return null;
  const c = CHESS_BOARDS.boards[id];
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), cam);
  const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(s.y + c.surfaceY)), new THREE.Vector3());
  if (!hit) return null;
  const dx = hit.x - c.x,
    dz = hit.z - c.z,
    k = Math.cos(c.rotY),
    sn = Math.sin(c.rotY);
  const lx = dx * k - dz * sn,
    lz = dx * sn + dz * k;
  const f = Math.round((lx - c.a1[0]) / c.square),
    r = Math.round((c.a1[1] - lz) / c.square);
  return f >= 0 && f < 8 && r >= 0 && r < 8 ? `${String.fromCharCode(97 + f)}${r + 1}` : null;
}

/** A click on the world while the board is open in a 3D view picks the square under it. */
function onWorldClick(e: MouseEvent): void {
  if (!boardOpen() || boardMode() === 'flat' || !lastCam || e.button !== 0) return;
  const pick = boardPick();
  const el = e.target as HTMLElement;
  if (!pick || el.tagName !== 'CANVAS') return;
  const r = el.getBoundingClientRect();
  const sq = squareUnder(pick.board, { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 }, lastCam);
  if (sq) clickSquare(sq);
}

/** For tests: loaded, failed, and per board the pieces shown and how many are near. */
export function chess3dState(): {
  loaded: boolean;
  failed: boolean;
  boards: Record<string, { pieces: number; near: number; lod: number; marks: number }>;
  moving: boolean;
  view: boolean;
} {
  const boards: Record<string, { pieces: number; near: number; lod: number; marks: number }> = {};
  for (const [id, s] of sites) {
    let pieces = 0,
      near = 0;
    for (const d of s.designs.values()) {
      pieces += d.near.count + d.far.count;
      near += d.near.count;
    }
    const lod = s.root.getObjectByProperty('type', 'LOD') as THREE.LOD | undefined;
    boards[id] = { pieces, near, lod: lod?.getCurrentLevel() ?? -1, marks: s.marks.count };
  }
  return { loaded, failed, boards, moving: !!moving, view: !!chessCamera() };
}

const SP = new THREE.Vector3();
/** For tests: where a square's centre shows on screen (−1…1, y up), and whether it is in front of the camera. */
export function squareOnScreen(id: BoardId, sq: string, cam: THREE.Camera): { x: number; y: number; front: boolean } {
  const p = squareAt(id, sq);
  SP.set(p.x, (sites.get(id)?.y ?? 0) + p.y, p.z).project(cam);
  return { x: SP.x, y: SP.y, front: SP.z < 1 };
}
