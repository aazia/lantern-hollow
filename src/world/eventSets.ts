// The town project's set dressing in the world (content/world/event-sets.json): lantern poles and strings round the
// cooking fire, the paper-lantern crate at Bernardo's stall, the reading circle's stone, seats and pages, and the
// lanterns floated down the river at the end of the lantern evening. What shows when is decided in
// src/sim/event-sets.ts from the server's `townEvents`; this only draws it.
// Stand-ins until Astra's Batch 9 arrives (paper-lantern, lantern-pole, lantern-crate, reading-stone; ids as hers, so
// her models swap in place); the seats are the tent kit's stool and mat. Nothing here draws from the seeded stream or
// adds to the shared glowPts; lights join the light pool's anchors only while their piece shows. ?props=old draws
// none of it but keeps the stone solid.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from '../art/painted.js';
import { anchors, colliders, type Anchor } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { riverX, WATER_Y } from '../core/terrain.ts';
import { EVENT_SETS, type EventSet, type SetPhase, type SetPiece } from '../../shared/event-sets.ts';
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

// ---------- stand-in models ----------
let mats: {
  paper: THREE.MeshBasicMaterial;
  wood: THREE.Material;
  stone: THREE.Material;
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

function pages(m: NonNullable<typeof mats>): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3).rotateX(-Math.PI / 2), m.page);
    p.position.set(0.02 * i - 0.02, STONE_TOP + 0.005 + i * 0.006, 0.015 * i);
    p.rotation.y = (i - 1) * 0.12;
    g.add(p);
  }
  return g;
}

// ---------- the sets ----------
interface Drawn {
  set: EventSet;
  /** Each phase's group (pieces and strings), shown while the phase is. */
  groups: Map<SetPhase, THREE.Group>;
  lights: { phase: SetPhase; a: Anchor }[];
  float: { mesh: THREE.InstancedMesh; a: Anchor } | null;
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
  // the always-solid pieces (the reading stone), with or without drawing them
  for (const s of EVENT_SETS) for (const p of s.pieces) if (p.solid) colliders.push([p.x, p.z, p.solid]);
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
  let tint = 0;
  const lantern = (): THREE.Mesh => {
    const l = new THREE.Mesh(paper, m.paper.clone());
    (l.material as THREE.MeshBasicMaterial).color.set(paperTint(tint++));
    return l;
  };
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
      if (p.model === 'lantern-pole') {
        g.add(new THREE.Mesh(pole, m.wood));
        g.updateMatrixWorld(true);
        tops.set(p.id, POLE_TIE.clone().applyMatrix4(g.matrixWorld));
        if (set.hooks) {
          const l = lantern();
          l.position.copy(POLE_HOOK).setY(POLE_HOOK.y - LANTERN_H - 0.06);
          g.add(l);
        }
      } else if (p.model === 'paper-lantern') g.add(lantern());
      else if (p.model === 'lantern-crate') g.add(crate(m, paper));
      else if (p.model === 'reading-stone') {
        g.add(new THREE.Mesh(stone, m.stone));
        worn.push({ x: p.x, z: p.z, r: WORN_R });
      } else if (p.model === 'pages') g.add(pages(m));
      else if (p.model === 'inside-stool' || p.model === 'inside-mat') seats.push({ piece: p, g });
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
        l.position.set(q.x, q.y - LANTERN_H - 0.04, q.z);
        g.add(l);
      }
    }
    const lights = set.lights.map((l) => ({
      phase: l.phase,
      a: { p: new THREE.Vector3(l.x, H(l.x, l.z) + l.y, l.z), r: l.r, i: l.i, c: new THREE.Color('#ffb070') },
    }));
    let float: Drawn['float'] = null;
    if (set.float) {
      const mesh = new THREE.InstancedMesh(paper, m.paper.clone(), set.float.count);
      mesh.name = `event-float:${set.kind}`;
      mesh.frustumCulled = false;
      for (let i = 0; i < set.float.count; i++) mesh.setColorAt(i, new THREE.Color(paperTint(i)));
      mesh.visible = false;
      top.add(mesh);
      float = { mesh, a: { p: new THREE.Vector3(), r: 8, i: 1.2, c: new THREE.Color('#ffb070') } };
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
      const { mesh, a } = d.float;
      mesh.visible = s.float !== null;
      light(a, mesh.visible);
      if (s.float === null) continue;
      const total = f.minutes * 60;
      const fade = s.float > 1 - FADE ? (1 - s.float) / FADE : 1;
      (mesh.material as THREE.MeshBasicMaterial).opacity = fade;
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
        mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (n) a.p.copy(mean.multiplyScalar(1 / n)).setY(WATER_Y + 0.6);
    }
  }
}

/** For tests (window.__h.eventSets): per set, the phases shown, the pieces drawn and shown, and the floated lanterns. */
export function eventSetsState(): {
  kind: string;
  phases: SetPhase[];
  pieces: { id: string; model: string; shown: boolean; drawn: boolean }[];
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
        return { id: p.id, model: p.model, shown: !!g?.parent?.visible, drawn: !!g && g.children.length > 0 };
      }),
      float: s?.float ?? null,
      floating: d.float?.mesh.visible ? d.float.mesh.count : 0,
      lights: d.lights.filter((l) => on.has(l.a)).length + (d.float && on.has(d.float.a) ? 1 : 0),
    };
  });
}
