// The town's NPCs from the server (npcs.md §5, §5.5), drawn in the world: Hank, Bagel and the rest walk their
// routines, predicted between snapshots from their route clock (src/sim/routine.ts, the server's own formula) and
// held where the server says while they talk. Bodies are visuals' biped presets; until an NPC has its own, it wears
// the nearest one (Hank: a goblin). Only while connected: solo, the world is exactly as before (CLAUDE.md §9).
import * as THREE from 'three';
import { camera, scene } from '../render/renderer.ts';
import { G } from '../state.ts';
import { H } from '../world/terrain.ts';
import { routinePose } from '../sim/routine.ts';
import { wireErrandPose } from '../sim/errand.ts';
import { buildPerson, SETTLER } from '../player/biped.ts';
import { makeLabel, placeLabel } from '../ui/labels.ts';
import type { BuiltCreature } from '../creatures/assemble.js';
import type { NpcState } from '../../shared/messages.ts';
import bagel from '../../content/creatures/bagel.json';
import hank from '../../content/creatures/hank.json';
import simone from '../../content/creatures/simone.json';
import lune from '../../content/creatures/lune.json';
import augie from '../../content/creatures/augie.json';
import bernardo from '../../content/creatures/bernardo.json';

/** Which body each NPC wears. Anyone not listed wears the plain settler until visuals makes theirs. */
const PRESETS: Record<string, Record<string, unknown>> = { bagel, hank, simone, lune, augie, bernardo };

/**
 * What an NPC carries and plays in the evening (visuals' #190, characters' hank.md §4; Azia 2026-12-16: Hank always
 * has his banjo): they always carry `carry`, and from `from` to `to` o'clock New York time, standing still and not
 * talking, they show `held` instead and play `play`.
 */
const EVENING: Record<string, { from: number; to: number; carry: string; held: string; play: string }> = {
  hank: { from: 19, to: 22, carry: 'banjo', held: 'banjo.held', play: 'play_banjo' },
};
const HEAD = 1.15;

export interface Townsperson {
  id: string;
  name: string;
  obj: THREE.Object3D;
  state: NpcState;
  body: BuiltCreature | null;
  head: number;
  clip: string;
  label: HTMLElement;
}
const folk = new Map<string, Townsperson>();
let clockOffset = 0;
let nightChecked = -Infinity;
let night = false;

/** The server's clock, from the welcome (so route clocks line up). */
export function setServerClock(serverTime: number): void {
  clockOffset = serverTime - Date.now();
}
/** Now, on the server's clock (due days are the server's New York days, never the player's own clock). */
export const serverNow = (): number => Date.now() + clockOffset;

let hourOverride: number | null = null;
/** For tests: pretend it is this hour in New York (null: the real clock). */
export function setTownHour(h: number | null): void {
  hourOverride = h;
  nightChecked = 0;
}
/** The hour in New York now (the hollow's clock, CLAUDE.md Time). */
export function townHour(d = new Date()): number {
  if (hourOverride !== null) return hourOverride;
  return Number(
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'America/New_York',
    }).format(d),
  );
}
/** Evening and night in the hollow are evening and night in New York (CLAUDE.md, Time). */
export function isNight(d = new Date()): boolean {
  const h = townHour(d);
  return h >= 18 || h < 6;
}

function placeholder(): THREE.Object3D {
  const m = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.2, 0.6, 4, 10),
    new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 0.9 }),
  );
  m.position.y = 0.5;
  return m;
}

function add(n: NpcState): Townsperson {
  const obj = new THREE.Group();
  obj.add(placeholder());
  obj.position.set(n.x, H(n.x, n.z), n.z);
  scene.add(obj);
  const t: Townsperson = {
    id: n.id,
    name: n.name,
    obj,
    state: n,
    body: null,
    head: HEAD,
    clip: '',
    label: makeLabel(n.name, 'npc'),
  };
  folk.set(n.id, t);
  buildPerson({ ...SETTLER, ...(PRESETS[n.id] ?? {}), id: n.id, name: n.name })
    .then((b) => {
      if (folk.get(n.id) !== t) return;
      b.object.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(b.object);
      if (Number.isFinite(box.max.y) && box.max.y > 0.3) t.head = box.max.y;
      obj.clear();
      obj.add(b.object);
      t.body = b;
      t.clip = '';
      b.showPart?.('lantern', night);
    })
    .catch(() => {}); // the placeholder stays (§9: the world goes on)
  return t;
}

/** The NPCs in the latest welcome or snap (anyone missing has gone out of range). */
export function setTownsfolk(npcs: readonly NpcState[]): void {
  const keep = new Set(npcs.map((n) => n.id));
  for (const [id, t] of folk)
    if (!keep.has(id)) {
      scene.remove(t.obj);
      t.label.remove();
      folk.delete(id);
    }
  for (const n of npcs) {
    const t = folk.get(n.id) ?? add(n);
    t.state = n;
    if (t.name !== n.name) t.label.textContent = t.name = n.name;
  }
}

/** Where an NPC should be now: on its route, or where the server holds it while it talks. */
/** NPCs talking to each other face each other until the talk's last line (src/npc/overheard.ts). */
const facing = new Map<string, { other: string; until: number }>();
export function faceToward(id: string, otherId: string, untilMs: number): void {
  facing.set(id, { other: otherId, until: untilMs });
}
function faced(n: NpcState, rotY: number): number {
  const f = facing.get(n.id);
  if (!f) return rotY;
  const o = folk.get(f.other);
  if (Date.now() > f.until || !o) {
    facing.delete(n.id);
    return rotY;
  }
  return Math.atan2(o.obj.position.x - n.x, o.obj.position.z - n.z);
}

function target(n: NpcState): { x: number; z: number; rotY: number; still: boolean } {
  // on an errand (walking to a chess seat, sitting, walking home): the server's walker, from its start time
  if (n.errand) {
    const p = wireErrandPose(n.errand, serverNow());
    return { x: p.x, z: p.z, rotY: p.rotY, still: false };
  }
  if (n.pausedAt !== null || n.spots.length === 0)
    return { x: n.x, z: n.z, rotY: faced(n, n.rotY), still: true };
  const p = routinePose(n.spots, Date.now() + clockOffset - n.routeOffsetMs, n.legs); // the server's path round trees (#205)
  // trust the server if the prediction wandered (a route change, a missed snapshot)
  if (Math.hypot(p.x - n.x, p.z - n.z) > 3) return { x: n.x, z: n.z, rotY: n.rotY, still: false };
  return { x: p.x, z: p.z, rotY: p.rotY, still: false };
}

const want = new THREE.Vector3();
const v = new THREE.Vector3();
/** Each frame: walk the routes, face the right way, play the right clip, place the names. */
export function updTownsfolk(dt: number): void {
  const now = Date.now();
  if (now - nightChecked > 60_000) {
    nightChecked = now;
    const n = isNight();
    if (n !== night) {
      night = n;
      for (const t of folk.values()) t.body?.showPart?.('lantern', night);
    }
  }
  const k = 1 - Math.exp(-6 * dt);
  const hour = townHour();
  for (const t of folk.values()) {
    const g = target(t.state);
    want.set(g.x, H(g.x, g.z), g.z);
    const moving = t.obj.position.distanceTo(want) > 0.03;
    t.obj.position.lerp(want, k);
    let d = g.rotY - t.obj.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    t.obj.rotation.y += d * k;
    t.obj.visible = G.mode === 'land';
    if (t.body) {
      const ev = EVENING[t.id];
      const evening = !!ev && hour >= ev.from && hour < ev.to;
      const talking = t.state.pausedAt !== null && !t.state.errand; // an errand pauses the route, not to talk
      const playing = evening && !talking && !moving;
      const clip = talking ? 'talk' : moving ? 'walk' : playing && ev ? ev.play : 'idle';
      if (clip !== t.clip) {
        if (!t.body.play(clip)) t.body.play('idle');
        t.clip = clip;
      }
      if (ev) {
        t.body.showPart?.(ev.carry, !playing);
        t.body.showPart?.(ev.held, playing);
      }
      t.body.update(dt, camera);
    }
    v.copy(t.obj.position).setY(t.obj.position.y + t.head + 0.12);
    placeLabel(t.label, v, t.obj.visible);
  }
}

export function townsfolk(): readonly Townsperson[] {
  return [...folk.values()];
}

/** The top of an NPC's head now (chat bubbles follow it), or null. */
export function npcHead(id: string): THREE.Vector3 | null {
  const t = folk.get(id);
  return t ? t.obj.position.clone().setY(t.obj.position.y + t.head) : null;
}

/** For tests. */
export function townsfolkState(): {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Where they are heading now (route prediction, or the server's pose). */
  tx: number;
  tz: number;
  /** Which way they face now. */
  rotY: number;
  biped: boolean;
  label: boolean;
  /** The clip playing now, and the props shown (hidden-until-shown parts that are visible). */
  clip: string;
  parts: string[];
}[] {
  return [...folk.values()].map((t) => ({
    id: t.id,
    name: t.name,
    x: t.obj.position.x,
    z: t.obj.position.z,
    tx: target(t.state).x,
    tz: target(t.state).z,
    rotY: t.obj.rotation.y,
    biped: !!t.body,
    clip: t.clip,
    parts: (() => {
      const on: string[] = [];
      t.body?.object.traverse((o) => {
        const type = o.userData.hiddenPart as string | undefined;
        if (type && o.visible && !on.includes(type)) on.push(type);
      });
      return on.sort();
    })(),
    label: !t.label.hidden,
  }));
}
