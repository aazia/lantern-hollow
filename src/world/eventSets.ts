// The town project's set dressing in the world (content/world/event-sets.json): lantern poles and strings round the
// cooking fire, the paper-lantern crate at Bernardo's stall, the reading circle's stone, seats and pages, and the
// lanterns floated down the river at the end of the lantern evening. What shows when is decided in
// src/sim/event-sets.ts from the server's `townEvents`; this only draws it.
// Astra's Batch 9 (made by Azia with Astra; assets/models/event-props/, built by tools/assets/event-props.mjs) at
// three levels each, loaded before the world is built; her own stand-ins if they can't load. The seats are the tent
// kit's stool and mat. Nothing here draws from the seeded stream or adds to the shared glowPts; lights join the light
// pool's anchors only while their piece shows. ?props=old draws none of it but keeps the stone and palms solid.
import * as THREE from 'three';
import { z } from 'zod';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import ASTRA from '../../assets/src/astra/batch-9-event-props/manifest.json' with { type: 'json' };
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from '../art/painted.js';
import { anchors, colliders, type Anchor } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { riverX, WATER_Y } from '../core/terrain.ts';
import {
  EVENT_SETS,
  solidCentre,
  type EventSet,
  type SetPhase,
  type SetPiece,
} from '../../shared/event-sets.ts';
import { floatAt, setsShown, type EventTimes, type SetShown } from '../sim/event-sets.ts';
import { serverNow } from '../npc/townsfolk.ts';
import { tentKit } from '../player/camps.ts';
import { clearClaims } from './tents.ts';
import { H } from './terrain.ts';

const OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('props') === 'old';
/** The reading circle's ground is worn bare this far round its stone (a gathering place, palms or not). */
const WORN_R = 3.4;
/** Floated lanterns are let go over the first part of their minutes, and fade in the last. */
const LET_GO = 0.3,
  FADE = 0.15;
/** Floated lanterns are the big kind, to read on the water beside the lily pads. */
const FLOAT_SCALE = 1.6;
const PAPER = ['#ffb46a', '#ffc98a', '#ff9f7a', '#ffd6a0'];
const paperTint = (i: number): string => PAPER[i % PAPER.length] ?? '#ffb46a';
/** Her paper is already painted warm: only a faint shift between lanterns, so it stays bright. */
const HER_PAPER = ['#ffffff', '#fff1dd', '#ffe6d6', '#fff8e8'];

let events: EventTimes[] = [];
/** The server's `townEvents` (shared/messages.ts): the one coming up or under way, and the last few. */
export function setTownEvents(list: readonly EventTimes[]): void {
  events = list.map((e) => ({
    kind: e.kind,
    state: e.state,
    setupAt: e.setupAt,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
  }));
}

// ---------- Astra's models ----------
const URL = 'assets/models/event-props/';
const Entry = z.object({
  id: z.string(),
  file: z.string(),
  lod: z.number().int().min(0).max(2),
  lod1_from_m: z.number(),
  lod2_from_m: z.number(),
  sockets: z.record(z.string(), z.array(z.number())).optional(),
});
/** Her manifest (assets/src/astra/batch-9-event-props/manifest.json): one entry per model and level. */
export const ASTRA_EVENT_PROPS = z.object({ models: z.array(Entry) }).parse(ASTRA).models;
type Astra = { body: THREE.Material; glow: THREE.MeshBasicMaterial; scenes: Map<string, THREE.Object3D> };
let astra: Astra | null = null;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Load her models before the world is built (main.ts waits, as for the bridges); a failure keeps the stand-ins. */
export async function loadEventProps(): Promise<void> {
  if (OLD || typeof location === 'undefined' || location.protocol === 'file:') return;
  try {
    const [atlas, ...scenes] = await Promise.all([
      new THREE.TextureLoader().loadAsync(URL + 'atlas.webp'),
      ...ASTRA_EVENT_PROPS.map((e) => loader.loadAsync(URL + e.file.split('/').pop()).then((g) => g.scene)),
    ]);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.flipY = false; // glTF's convention
    const body = painted(
      new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas, side: THREE.DoubleSide }),
      {
        top: 0.35,
        selfLit: 0.25,
        rim: 0.3,
      },
    );
    // her _glow meshes (the lantern's paper, the stone's candle, the palms' seeds): unlit, warm
    const glow = new THREE.MeshBasicMaterial({
      vertexColors: true,
      map: atlas,
      side: THREE.DoubleSide,
      color: '#ffe2c4',
    });
    const map = new Map<string, THREE.Object3D>();
    scenes.forEach((sc, i) => {
      const e = ASTRA_EVENT_PROPS[i];
      if (!e) return;
      sc.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.material = o.name.endsWith('_glow') ? glow : body;
      });
      map.set(`${e.id}#${e.lod}`, sc);
    });
    astra = { body, glow, scenes: map };
  } catch (e) {
    console.warn('event props: keeping the stand-ins', e);
  }
}

/** Her model `id` at its three levels (copies sharing her meshes), or null without it. */
function astraLOD(id: string): THREE.LOD | null {
  if (!astra) return null;
  const lod = new THREE.LOD();
  lod.name = `eventProp:${id}`;
  for (const e of ASTRA_EVENT_PROPS.filter((q) => q.id === id).sort((p, q) => p.lod - q.lod)) {
    const sc = astra.scenes.get(`${e.id}#${e.lod}`);
    if (!sc) return null;
    lod.addLevel(sc.clone(), [0, e.lod1_from_m, e.lod2_from_m][e.lod] ?? 0);
  }
  return lod.levels.length === 3 ? lod : null;
}
/** One of her markers, in the model's own space. */
function sock(id: string, name: string): THREE.Vector3 | null {
  const v = ASTRA_EVENT_PROPS.find((e) => e.id === id && e.lod === 0)?.sockets?.[name];
  return v ? new THREE.Vector3(v[0], v[1], v[2]) : null;
}
/** Her lantern, its paper tinted: the glow material copied once per tint. */
const tinted = new Map<string, THREE.MeshBasicMaterial>();
function astraLantern(tint: string): THREE.LOD | null {
  const lod = astraLOD('paper-lantern');
  if (!lod || !astra) return null;
  let m = tinted.get(tint);
  if (!m) {
    m = astra.glow.clone();
    m.color.set(tint);
    tinted.set(tint, m);
  }
  const mat = m;
  lod.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name.endsWith('_glow')) (o as THREE.Mesh).material = mat;
  });
  return lod;
}
/** Her lantern's meshes as plain geometry at one level (for the floated ones, instanced): body and paper. */
function astraLanternGeos(level: number): { body: THREE.BufferGeometry; glow: THREE.BufferGeometry } | null {
  const sc = astra?.scenes.get(`paper-lantern#${level}`);
  if (!sc) return null;
  sc.updateMatrixWorld(true);
  let body: THREE.BufferGeometry | null = null,
    glow: THREE.BufferGeometry | null = null;
  sc.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    if (o.name.endsWith('_glow')) glow = g;
    else body = g;
  });
  return body && glow ? { body, glow } : null;
}

// ---------- stand-in models ----------
let mats: {
  paper: THREE.MeshBasicMaterial;
  wood: THREE.Material;
  stone: THREE.Material;
  leaf: THREE.Material;
  page: THREE.Material;
} | null = null;
function matsOf(): NonNullable<typeof mats> {
  mats ??= {
    paper: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1 }),
    wood: painted(new THREE.MeshLambertMaterial({ color: '#6b4a33' }), {
      top: 0.3,
      selfLit: 0.35,
      rim: 0.25,
    }),
    stone: painted(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      top: 0.35,
      selfLit: 0.12,
      rim: 0.25,
    }),
    leaf: painted(new THREE.MeshLambertMaterial({ color: '#2f8f84', side: THREE.DoubleSide }), {
      selfLit: 0.3,
    }),
    page: painted(new THREE.MeshLambertMaterial({ color: '#efe4cf', side: THREE.DoubleSide }), {
      selfLit: 0.6,
    }),
  };
  return mats;
}

/** A round paper lantern on a twig frame, 0.28 m tall, its base at y 0 (the loop at the top: `hang`). */
function lanternGeo(): THREE.BufferGeometry {
  const pts = [
    [0.0, 0.0],
    [0.06, 0.01],
    [0.1, 0.06],
    [0.11, 0.12],
    [0.1, 0.18],
    [0.07, 0.23],
    [0.03, 0.25],
    [0.0, 0.25],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.LatheGeometry(pts, 12);
  const cap = new THREE.CylinderGeometry(0.025, 0.035, 0.03, 8).translate(0, 0.265, 0);
  return mergeGeometries([body.toNonIndexed(), cap.toNonIndexed()]) ?? body;
}
const LANTERN_H = 0.28;

/** A bent pole, 2.2 m, with a crook toward +Z (the lantern hook 0.3 m out) and a tie for strings at its top. */
function poleGeo(): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(0.03, 0.05, 2.2, 7).translate(0, 1.1, 0);
  const crook = new THREE.TorusGeometry(0.15, 0.022, 5, 10, Math.PI)
    .translate(0.15, 2.2, 0)
    .rotateY(-Math.PI / 2);
  const mound = new THREE.SphereGeometry(0.16, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1);
  return mergeGeometries([shaft.toNonIndexed(), crook.toNonIndexed(), mound.toNonIndexed()]) ?? shaft;
}
const POLE_TIE = new THREE.Vector3(0, 2.05, 0),
  POLE_HOOK = new THREE.Vector3(0, 2.0, 0.3);

/** A low mossy stone with a flat top, about 1.1 m across and 0.46 m high. Its shape comes from fixed waves, not the
 *  seeded stream. */
function stoneGeo(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.6, 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col: number[] = [];
  const moss = new THREE.Color('#2f4f25'),
    rock = new THREE.Color('#3f3b4c');
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = 1 + 0.08 * Math.sin(x * 9.1 + z * 4.3) + 0.05 * Math.sin(z * 11.7 - y * 3.1);
    x *= k;
    z *= 0.85 * k;
    y = Math.min(y * 0.45, 0.26) + 0.2;
    p.setXYZ(i, x, Math.max(0, y), z);
    const c = rock.clone().lerp(moss, THREE.MathUtils.smoothstep(y, 0.38, 0.46) * 0.8);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const STONE_TOP = 0.46;

function crate(m: NonNullable<typeof mats>, paper: THREE.BufferGeometry): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.4).translate(0, 0.175, 0), m.wood);
  g.add(box);
  // folded lanterns on top, and one opened
  for (const [x, z, s] of [
    [-0.16, -0.06, 0.35],
    [0.02, 0.08, 0.35],
    [0.18, -0.04, 1],
  ] as const) {
    const l = new THREE.Mesh(paper, m.paper);
    l.scale.set(0.9, s, 0.9);
    l.position.set(x, 0.35, z);
    g.add(l);
  }
  return g;
}

function pages(m: NonNullable<typeof mats>, top = STONE_TOP): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3).rotateX(-Math.PI / 2), m.page);
    p.position.set(0.02 * i - 0.02, top + 0.005 + i * 0.006, 0.015 * i);
    p.rotation.y = (i - 1) * 0.12;
    g.add(p);
  }
  return g;
}

/** A plain palm (only if hers can't load): a leaning trunk and a crown of fronds, about 3.5 m. */
function palmStandIn(m: NonNullable<typeof mats>): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.CylinderGeometry(0.12, 0.3, 3.2, 7).translate(0, 1.6, 0);
  g.add(new THREE.Mesh(trunk, m.wood));
  const frond = new THREE.ConeGeometry(0.35, 1.6, 4)
    .rotateZ(Math.PI / 2)
    .translate(0.8, 3.2, 0)
    .scale(1, 0.3, 1);
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(frond, m.leaf);
    f.rotation.y = (i / 6) * Math.PI * 2;
    g.add(f);
  }
  return g;
}

// ---------- the sets ----------
interface Drawn {
  set: EventSet;
  /** Each phase's group (pieces and strings), shown while the phase is. */
  groups: Map<SetPhase, THREE.Group>;
  lights: { phase: SetPhase; a: Anchor }[];
  float: { meshes: THREE.InstancedMesh[]; a: Anchor } | null;
  /** Seats wait for the tent kit (loaded on first need). */
  seats: { piece: SetPiece; g: THREE.Group }[];
}
let drawn: Drawn[] = [];
let root: THREE.Group | null = null;

const placeAt = (o: THREE.Object3D, x: number, z: number, rotY: number): void => {
  o.position.set(x, H(x, z), z);
  o.rotation.y = rotY;
};

export function initEventSets1(): void {
  // the always-solid pieces (the reading stone, the palms), with or without drawing them
  for (const s of EVENT_SETS)
    for (const p of s.pieces)
      if (p.solid) {
        const [x, z] = solidCentre(p);
        colliders.push([x, z, p.solid]);
      }
  if (OLD) return;
  const m = matsOf();
  const paper = lanternGeo(),
    pole = poleGeo(),
    stone = stoneGeo();
  const top = new THREE.Group();
  top.name = 'event-sets';
  scene.add(top);
  root = top;
  const worn: { x: number; z: number; r: number }[] = [];
  let tints = 0;
  const lantern = (): THREE.Object3D => {
    const i = tints++;
    const her = astraLantern(HER_PAPER[i % HER_PAPER.length] ?? '#ffffff');
    if (her) return her;
    const l = new THREE.Mesh(paper, m.paper.clone());
    (l.material as THREE.MeshBasicMaterial).color.set(paperTint(i));
    return l;
  };
  // her pole's hook is on its +X; turned a quarter so it faces the way the piece does (+Z), like the stand-in's
  const Y = new THREE.Vector3(0, 1, 0);
  const herTie = sock('lantern-pole', 'string')?.applyAxisAngle(Y, -Math.PI / 2),
    herHook = sock('lantern-pole', 'hook')?.applyAxisAngle(Y, -Math.PI / 2);
  const herPage = sock('reading-stone', 'page');
  const hang = sock('paper-lantern', 'hang')?.y ?? LANTERN_H;
  drawn = EVENT_SETS.map((set) => {
    const groups = new Map<SetPhase, THREE.Group>();
    const group = (ph: SetPhase): THREE.Group => {
      let g = groups.get(ph);
      if (!g) {
        g = new THREE.Group();
        g.name = `event-set:${set.kind}:${ph}`;
        g.visible = ph === 'always';
        groups.set(ph, g);
        top.add(g);
      }
      return g;
    };
    const seats: Drawn['seats'] = [];
    const tops = new Map<string, THREE.Vector3>();
    for (const p of set.pieces) {
      const g = new THREE.Group();
      g.name = `event-piece:${set.kind}:${p.id}`;
      g.userData.model = p.model;
      placeAt(g, p.x, p.z, p.rotY);
      group(p.phase).add(g);
      const her =
        p.model.startsWith('inside-') || p.model === 'pages' || p.model === 'paper-lantern'
          ? null
          : astraLOD(p.model);
      g.userData.astra = !!her;
      if (p.model === 'lantern-pole') {
        const tie = her && herTie ? herTie : POLE_TIE,
          hook = her && herHook ? herHook : POLE_HOOK;
        if (her) {
          her.rotation.y = -Math.PI / 2;
          g.add(her);
        } else g.add(new THREE.Mesh(pole, m.wood));
        g.updateMatrixWorld(true);
        tops.set(p.id, tie.clone().applyMatrix4(g.matrixWorld));
        if (set.hooks) {
          const l = lantern();
          l.position.copy(hook).setY(hook.y - hang - 0.02);
          g.add(l);
        }
      } else if (p.model === 'paper-lantern') {
        const l = lantern();
        g.userData.astra = l instanceof THREE.LOD;
        g.add(l);
      } else if (p.model === 'lantern-crate') g.add(her ?? crate(m, paper));
      else if (p.model === 'reading-stone') {
        g.add(her ?? new THREE.Mesh(stone, m.stone));
        worn.push({ x: p.x, z: p.z, r: WORN_R });
      } else if (p.model === 'pages') g.add(pages(m, astra && herPage ? herPage.y : STONE_TOP));
      else if (p.model === 'inside-stool' || p.model === 'inside-mat') seats.push({ piece: p, g });
      else if (p.model.startsWith('palm-small')) g.add(her ?? palmStandIn(m));
      else if (her) g.add(her);
    }
    // strings of lanterns between poles, sagging
    for (const t of set.strings) {
      const a = tops.get(t.from),
        b = tops.get(t.to);
      if (!a || !b) continue;
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y -= 0.45;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const g = group(t.phase);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.007, 4), m.wood);
      cord.name = `event-string:${set.kind}:${t.from}-${t.to}`;
      g.add(cord);
      for (let i = 1; i <= t.lanterns; i++) {
        const l = lantern();
        const q = curve.getPoint(i / (t.lanterns + 1));
        l.position.set(q.x, q.y - hang - 0.04, q.z);
        g.add(l);
      }
    }
    const lights = set.lights.map((l) => ({
      phase: l.phase,
      a: { p: new THREE.Vector3(l.x, H(l.x, l.z) + l.y, l.z), r: l.r, i: l.i, c: new THREE.Color('#ffb070') },
    }));
    let float: Drawn['float'] = null;
    if (set.float) {
      // her lantern's level 1 (they're small on the water), body and paper; or the stand-in's one mesh
      const geos = astraLanternGeos(1);
      const parts: [THREE.BufferGeometry, THREE.Material][] =
        geos && astra
          ? [
              [geos.body, astra.body.clone()],
              [geos.glow, astra.glow.clone()],
            ]
          : [[paper, m.paper.clone()]];
      const meshes = parts.map(([geo, mat], k) => {
        mat.transparent = true;
        const im = new THREE.InstancedMesh(geo, mat, set.float?.count ?? 0);
        im.name = k ? `event-float:${set.kind}:paper` : `event-float:${set.kind}`;
        im.frustumCulled = false;
        if (k === parts.length - 1)
          for (let i = 0; i < (set.float?.count ?? 0); i++)
            im.setColorAt(
              i,
              new THREE.Color(geos ? (HER_PAPER[i % HER_PAPER.length] ?? '#ffffff') : paperTint(i)),
            );
        im.visible = false;
        top.add(im);
        return im;
      });
      float = { meshes, a: { p: new THREE.Vector3(), r: 8, i: 1.2, c: new THREE.Color('#ffb070') } };
    }
    return { set, groups, lights, float, seats };
  });
  if (worn.length) clearClaims(worn, 'event-sets');
}

let seatsAsked = false;
function dressSeats(): void {
  if (seatsAsked) return;
  seatsAsked = true;
  void tentKit().then((kit) => {
    const mat = painted(new THREE.MeshLambertMaterial({ vertexColors: true }), {
      top: 0.35,
      selfLit: 0.4,
      rim: 0.2,
    });
    for (const d of drawn)
      for (const { piece, g } of d.seats) {
        const geo = kit?.[piece.model === 'inside-stool' ? 'inside_stool' : 'inside_mat'];
        if (geo) {
          const m = mat.clone() as THREE.MeshLambertMaterial;
          m.map = (geo.userData.map as THREE.Texture) ?? null;
          g.add(new THREE.Mesh(geo, m));
        } else {
          // no kit (it couldn't load): a plain log seat
          const log = new THREE.CylinderGeometry(0.16, 0.18, 0.36, 8).translate(0, 0.18, 0);
          g.add(new THREE.Mesh(log, matsOf().wood));
        }
      }
  });
}

const on = new Set<Anchor>();
function light(a: Anchor, show: boolean): void {
  if (show === on.has(a)) return;
  if (show) {
    anchors.push(a);
    on.add(a);
  } else {
    const i = anchors.indexOf(a);
    if (i >= 0) anchors.splice(i, 1);
    on.delete(a);
  }
}

let shown = new Map<string, SetShown>();
/** Each frame: show what the rules say, and drift the floated lanterns. */
export function updEventSets(): void {
  if (!root) return;
  const now = serverNow();
  shown = setsShown(EVENT_SETS, events, now);
  for (const d of drawn) {
    const s = shown.get(d.set.kind);
    if (!s) continue;
    for (const [ph, g] of d.groups) g.visible = s.phases.has(ph);
    if (s.phases.has('setup') && d.seats.length) dressSeats();
    for (const l of d.lights) light(l.a, s.phases.has(l.phase));
    const f = d.set.float;
    if (d.float && f) {
      const { meshes, a } = d.float;
      for (const im of meshes) im.visible = s.float !== null;
      light(a, s.float !== null);
      if (s.float === null) continue;
      const total = f.minutes * 60;
      const fade = s.float > 1 - FADE ? (1 - s.float) / FADE : 1;
      for (const im of meshes) (im.material as THREE.Material).opacity = fade;
      const o = new THREE.Object3D();
      const mean = new THREE.Vector3();
      let n = 0;
      for (let i = 0; i < f.count; i++) {
        const secs = s.float * total - (i / f.count) * LET_GO * total;
        if (secs < 0) {
          o.scale.setScalar(0); // not let go yet
        } else {
          const q = floatAt(f.bank, i, f.count, secs, f.speed, riverX);
          o.position.set(q.x, WATER_Y - 0.02 + q.bob, q.z);
          o.rotation.y = i * 0.7;
          o.scale.setScalar(FLOAT_SCALE);
          mean.add(o.position);
          n++;
        }
        o.updateMatrix();
        for (const im of meshes) im.setMatrixAt(i, o.matrix);
      }
      for (const im of meshes) im.instanceMatrix.needsUpdate = true;
      if (n) a.p.copy(mean.multiplyScalar(1 / n)).setY(WATER_Y + 0.6);
    }
  }
}

/** For tests (window.__h.eventSets): per set, the phases shown, the pieces drawn and shown, and the floated lanterns. */
export function eventSetsState(): {
  kind: string;
  phases: SetPhase[];
  pieces: { id: string; model: string; shown: boolean; drawn: boolean; astra: boolean }[];
  float: number | null;
  floating: number;
  lights: number;
}[] {
  return drawn.map((d) => {
    const s = shown.get(d.set.kind);
    return {
      kind: d.set.kind,
      phases: [...(s?.phases ?? [])],
      pieces: d.set.pieces.map((p) => {
        const g = root?.getObjectByName(`event-piece:${d.set.kind}:${p.id}`);
        return {
          id: p.id,
          model: p.model,
          shown: !!g?.parent?.visible,
          drawn: !!g && g.children.length > 0,
          astra: !!g?.userData.astra,
        };
      }),
      float: s?.float ?? null,
      floating: d.float?.meshes[0]?.visible ? d.float.meshes[0].count : 0,
      lights: d.lights.filter((l) => on.has(l.a)).length + (d.float && on.has(d.float.a) ? 1 : 0),
    };
  });
}
