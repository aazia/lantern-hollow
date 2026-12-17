// Camps in the 3D world (survival.md §16.2): every settler's standing tent and the marker on a fresh claim, from the
// server's `camps` (on join and whenever one changes). Built with visuals' tent kit (src/world/tents.ts). Tents face
// the river with their doors. Solo there are no camps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { doorToRiver, tentColliders, type TentShapes } from '../core/tents.ts';
import type { Collider } from '../core/collide.ts';
import { NPC_TENTS, npcTentColliders, npcTentsStanding } from '../../shared/npc-tents.ts';
import { townsfolk } from '../npc/townsfolk.ts';
import { scene } from '../render/renderer.ts';
import {
  type TentKit,
  buildTentLOD,
  claimMarker,
  claimStake,
  tentShape,
  clearClaims,
  loadTents,
  TENT_RULES,
} from '../world/tents.ts';
import { TentInsides } from '../world/tentInsides.ts';
import { frogSpot, layoutSpot } from '../world/tent-layouts.ts';
import {
  type FrogKit,
  disposeTentFrog,
  loadTentFrog,
  makeTentFrog,
  updTentFrogs,
} from '../world/tentFrog.ts';
import { H } from '../world/terrain.ts';
import type { ServerMessage } from '../../shared/messages.ts';

export type CampState = Extract<ServerMessage, { type: 'camps' }>['camps'][number];

let kit: TentKit | null = null;
let loading: Promise<TentKit | null> | null = null;
/** ?props=old: the tents as they were before Astra's repaint (tools/blender/tent.py's build), for comparing. */
const OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('props') === 'old';
const TENTS_URL = OLD ? 'assets/models/tents-old.glb' : 'assets/models/tents.glb';
let frogKit: FrogKit | null = null;
/** The tent models, loaded once on first need (null if they can't load: camps then just aren't drawn). */
export function tentKit(): Promise<TentKit | null> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loading ??= Promise.all([
    loadTents(loader, TENTS_URL),
    // the tent frog (not with ?props=old; if it can't load, client's placeholder frog stands in)
    OLD ? null : loadTentFrog(loader).catch(() => null),
  ])
    .then(([k, f]) => {
      frogKit = f;
      kit = k;
      insides = new TentInsides(k);
      scene.add(insides.group);
      return k;
    })
    .catch(() => null);
  return loading;
}

let insides: TentInsides | null = null;
let camps: CampState[] = [];
const drawn = new Map<string, { key: string; objs: THREE.Object3D[] }>();
let mine = '';

/** The door faces the river: +Z turned toward the water (src/core/tents.ts, shared with the server). */
export { doorToRiver };

function draw(c: CampState): THREE.Object3D[] {
  if (!kit) return [];
  const out: THREE.Object3D[] = [];
  if (c.tent) {
    const t = buildTentLOD(kit, { shape: c.tent.shape, canvas: c.tent.colour });
    t.position.set(c.tent.x, H(c.tent.x, c.tent.z), c.tent.z);
    t.rotation.y = doorToRiver(c.tent.x, c.tent.z);
    t.name = `tent:${c.playerId}`;
    out.push(t);
    // her claim stake stays beside the door once the tent stands (her layout's spot; its own size)
    const shape = tentShape(c.tent.shape);
    const at = layoutSpot(shape, 'tent-claim', {
      x: t.position.x,
      y: t.position.y,
      z: t.position.z,
      yaw: t.rotation.y,
      scale: 1,
    });
    const stake = at && claimStake(kit, c.tent.colour);
    if (at && stake) {
      stake.position.set(at.x, H(at.x, at.z), at.z);
      stake.rotation.y = at.yaw;
      stake.name = `stake:${c.playerId}`;
      out.push(stake);
    }
    // the tent's frog on its lily pad, beside the door (its own size)
    if (frogKit && !c.playerId.startsWith('npc:')) {
      const f = makeTentFrog(frogKit, { playerId: c.playerId });
      const s = frogSpot(shape, {
        x: t.position.x,
        y: t.position.y,
        z: t.position.z,
        yaw: t.rotation.y,
        scale: 1,
      });
      f.position.set(s.x, H(s.x, s.z), s.z);
      f.rotation.y = s.yaw;
      out.push(f);
    }
  }
  if (c.claim) {
    const m = claimMarker(
      kit,
      { shape: c.claim.shape, canvas: c.claim.colour },
      c.claim.x,
      c.claim.z,
      TENT_RULES.claimRadius,
      H,
    );
    m.name = `claim:${c.playerId}`;
    out.push(m);
  }
  return out;
}

/** Every camp's tent, stake and marker, under one group (so the scene's top level stays the world's own). */
let campsGroup: THREE.Group | null = null;
function campsRoot(): THREE.Group {
  if (!campsGroup) {
    campsGroup = new THREE.Group();
    campsGroup.name = 'camps';
    scene.add(campsGroup);
  }
  return campsGroup;
}
function remove(o: THREE.Object3D): void {
  o.removeFromParent();
  if (o.userData.kind === 'tent-frog') disposeTentFrog(o);
}

// ---------- the cast's tents (shared/npc-tents.ts) ----------
/**
 * Cast who have arrived: the server's `townsfolk` list (founders and arrivals, sent on hello and at each arrival).
 * Until one comes (an older server, or offline), anyone seen in a snapshot, kept for the session.
 */
const arrived = new Set<string>();
let toldByServer = false;
let npcSolid: Collider[] = npcTentColliders(arrived);
/** The cast's standing tents as camps: drawn like a settler's (furniture, stake; no frog), not in the camps list. */
const castCamps = (): CampState[] =>
  OLD
    ? []
    : npcTentsStanding(arrived).map((t) => ({
        playerId: `npc:${t.npc}`,
        name: t.npc,
        tent: { x: t.x, z: t.z, shape: t.shape, colour: t.colour },
      }));
const ARRIVING = new Set(NPC_TENTS.filter((t) => t.stands === 'arrival').map((t) => t.npc));
let castStarted = false;

function redraw(): void {
  const keep = new Set<string>();
  const all = [...camps, ...castCamps()];
  for (const c of all) {
    keep.add(c.playerId);
    const key = JSON.stringify([c.tent, c.claim]);
    const had = drawn.get(c.playerId);
    if (had?.key === key) continue;
    had?.objs.forEach(remove);
    const objs = draw(c);
    objs.forEach((o) => campsRoot().add(o));
    drawn.set(c.playerId, { key: kit ? key : '', objs });
  }
  for (const [id, d] of drawn)
    if (!keep.has(id)) {
      d.objs.forEach(remove);
      drawn.delete(id);
    }
  // the furniture inside, drawn for all tents at once
  insides?.setTents(
    all.flatMap((c) =>
      c.tent
        ? [
            {
              x: c.tent.x,
              y: H(c.tent.x, c.tent.z),
              z: c.tent.z,
              yaw: doorToRiver(c.tent.x, c.tent.z),
              scale: 1,
              shape: tentShape(c.tent.shape),
            },
          ]
        : [],
    ),
  );
  // plants step aside inside standing camps
  clearClaims(all.flatMap((c) => (c.tent ? [{ x: c.tent.x, z: c.tent.z, r: TENT_RULES.claimRadius }] : [])));
}

/** The server's whole list of camps; `me` is your player id. */
export function setCamps(list: readonly CampState[], me: string): void {
  camps = [...list];
  mine = me;
  // standing tents are solid for everyone, their owners too; claims aren't (src/core/tents.ts, as the server does)
  solid = tentColliders(
    camps.flatMap((c) => (c.tent ? [{ x: c.tent.x, z: c.tent.z, shape: c.tent.shape }] : [])),
    TENT_RULES.shapes as unknown as TentShapes,
  );
  solidAll = [...solid, ...npcSolid];
  if (kit) redraw();
  else void tentKit().then(() => redraw());
}

let solid: Collider[] = [];
let solidAll: Collider[] = [];
/** The standing tents' boxes, the cast's included, for movement (src/player/move.ts). */
export const tentSolids = (): readonly Collider[] => solidAll;

function castChanged(): void {
  npcSolid = npcTentColliders(arrived);
  solidAll = [...solid, ...npcSolid];
  if (kit) redraw();
}

/** The server's `townsfolk` message: who is in the hollow now (their tents stand, and are solid). */
export function setCastArrived(npcIds: readonly string[]): void {
  toldByServer = true;
  const next = new Set(npcIds.filter((id) => ARRIVING.has(id)));
  if (next.size === arrived.size && [...next].every((id) => arrived.has(id))) return;
  arrived.clear();
  for (const id of next) arrived.add(id);
  castChanged();
}

export const allCamps = (): readonly CampState[] => camps;
export const myCamp = (): CampState | undefined => camps.find((c) => c.playerId === mine);

/** Each frame, after the camera moves: the furniture follows its tents' detail levels, and near frogs move. */
export function updCamps(camera: THREE.Camera, dt = 0): void {
  // the cast's tents stand from the start (Bernardo's) even solo, and as their NPC is first seen
  if (!castStarted) {
    castStarted = true;
    solidAll = [...solid, ...npcSolid];
    void tentKit().then(() => redraw());
  }
  if (!toldByServer) {
    let more = false;
    for (const t of townsfolk())
      if (ARRIVING.has(t.id) && !arrived.has(t.id)) {
        arrived.add(t.id);
        more = true;
      }
    if (more) castChanged();
  }
  insides?.update(camera.position);
  updTentFrogs(dt, camera.position);
}

/** This player's tent frog (client's frog card targets it), or null with no standing tent or no frog model. */
export function tentFrogOf(playerId: string): THREE.Object3D | null {
  return drawn.get(playerId)?.objs.find((o) => o.userData.kind === 'tent-frog') ?? null;
}

/** For tests. */
export function campsState(): { playerId: string; tent: boolean; claim: boolean; drawn: number }[] {
  return camps.map((c) => ({
    playerId: c.playerId,
    tent: !!c.tent,
    claim: !!c.claim,
    drawn: drawn.get(c.playerId)?.objs.length ?? 0,
  }));
}

/** For tests and the perf harness: draw calls the tent furniture costs right now. */
export function insidesDraws(): number {
  return insides?.draws() ?? 0;
}
