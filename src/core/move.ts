// The player's movement as a pure step (architecture step 3, decision 2026-12-16-client-core-move): commands in,
// events out, on a fixed step of core time (engineering.md §19.2-8: never tie game rules to frame rate). Walking,
// turning, jumping and crouching on land (CLAUDE.md §3), swimming in the reef world, and the dive and surface
// switches between them, which happen after DIVE_SECONDS of core time while the fade plays. Pure: no three, no DOM,
// no clock; the ground, the reef floor, the colliders and the tuning numbers come in through Env.
import { pushOut, type Collider } from './collide.ts';
import { lerp } from './terrain.ts';

/** One core step: the game's movement always advances by exactly this much core time. */
export const DT = 1 / 60;
/** How long the fade before a dive or surfacing lasts, in core time. */
export const DIVE_SECONDS = 0.65;
/** The same in steps (39 at 60 Hz), counted as a whole number so it never drifts. */
export const DIVE_STEPS = Math.round(DIVE_SECONDS / DT);
/** After surfacing, ↓ in the river doesn't dive again for this long. */
export const DIVE_COOL = 1.2;

export interface Body {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}
export interface LandBody extends Body {
  ground: boolean;
  bob: number;
  eye: number;
}

export interface MoveState {
  /** On land. */
  p: LandBody;
  /** In the reef world. */
  u: Body;
  yaw: number;
  pitch: number;
  turnV: number;
  mode: 'land' | 'uw';
  /** Seconds until ↓ in the river may dive again (set on surfacing). */
  diveCool: number;
  /** A dive or surfacing in progress: the world switches when `steps` reaches 0. */
  transition: { to: 'land' | 'uw'; steps: number } | null;
}

/** What the player means to do this step (keys held, and one-shots taken since the last step). */
export interface Intents {
  forward: boolean;
  /** -1 left, 1 right, 0 neither. */
  turn: -1 | 0 | 1;
  run: boolean;
  /** Crouch on land, sink underwater. */
  down: boolean;
  /** A double-tap of ↑ (one-shot): jump on land; ignored underwater, where `rise` is what counts. */
  jump: boolean;
  /** Underwater: the double-tapped ↑ is still held. */
  rise: boolean;
  /** A dive asked for (one-shot): by ↓ in the river ('key', which waits out the cool-down) or A's menu ('menu'). */
  dive: 'key' | 'menu' | null;
  /** Surfacing asked for from A's menu (one-shot). */
  surface: boolean;
}

export interface Env {
  /** Ground height on land. */
  height(x: number, z: number): number;
  /** A bridge deck under your feet (within a step up), or -Infinity. */
  deck?(x: number, z: number, y: number): number;
  waterY: number;
  colliders: readonly Collider[];
  /** Walking speed multiplier from the body (hunger), 1 when fine. */
  slow: number;
  /** The reef world's floor height and its surface. */
  floorUW(x: number, z: number): number;
  surfaceUW: number;
  move: { walk: number; run: number; wade: number; crouch: number; accel: number; swim: number; swimFast: number };
  jump: { speed: number; gravity: number };
  camera: { eye: number; crouchEye: number; eyeEase: number; bobRate: number; bobAmount: number };
  controls: { turnSpeed: number; turnEase: number };
}

export type MoveEvent =
  | { type: 'splash'; x: number; z: number; n: number; size: number }
  | { type: 'ripple'; x: number; z: number }
  | { type: 'diveStart' }
  | { type: 'surfaceStart' }
  | { type: 'entered'; mode: 'land' | 'uw' };

/** Deep enough to dive. */
export const inWaterAt = (p: { x: number; z: number }, env: Env): boolean => env.height(p.x, p.z) < env.waterY - 0.12;

/** Is a dive allowed now? `key` dives also wait out the cool-down after surfacing. */
export function canDive(s: MoveState, env: Env, by: 'key' | 'menu'): boolean {
  return (
    s.mode === 'land' &&
    !s.transition &&
    inWaterAt(s.p, env) &&
    !((env.deck?.(s.p.x, s.p.z, s.p.y) ?? -Infinity) > -Infinity) &&
    (by === 'menu' || s.diveCool <= 0)
  );
}

function turn(s: MoveState, i: Intents, env: Env, dt: number): void {
  const C = env.controls;
  s.turnV = lerp(s.turnV, -i.turn * C.turnSpeed, 1 - Math.exp(-dt * C.turnEase));
  if (Math.abs(s.turnV) < 1e-4 && i.turn === 0) s.turnV = 0;
  s.yaw += s.turnV * dt;
}

function land(s: MoveState, i: Intents, env: Env, dt: number, out: MoveEvent[]): void {
  const P = s.p;
  turn(s, i, env, dt);
  // ↓ in the river dives instead, so crouching is on dry ground only
  const deckH = env.deck?.(P.x, P.z, P.y) ?? -Infinity;
  // on a bridge you're on dry ground: ↓ crouches, never dives
  const crouch = i.down && (deckH > -Infinity || !inWaterAt(P, env));
  const run = i.run && !crouch;
  const wet = deckH === -Infinity && env.height(P.x, P.z) < env.waterY;
  const M = env.move,
    cam = env.camera;
  const sp = (run ? M.run : M.walk) * (wet ? M.wade : 1) * (crouch ? M.crouch : 1) * env.slow;
  P.eye = lerp(P.eye, crouch ? cam.crouchEye : cam.eye, 1 - Math.exp(-dt * cam.eyeEase));
  const mz = i.forward ? 1 : 0;
  const fx = -Math.sin(s.yaw),
    fz = -Math.cos(s.yaw),
    k = 1 - Math.exp(-dt * M.accel);
  P.vx = lerp(P.vx, fx * mz * sp, k);
  P.vz = lerp(P.vz, fz * mz * sp, k);
  P.x += P.vx * dt;
  P.z += P.vz * dt;
  pushOut(P, 0.3, env.colliders);
  const fl = Math.max(env.height(P.x, P.z), env.waterY - 0.35, env.deck?.(P.x, P.z, P.y) ?? -Infinity);
  if (i.jump && P.ground && !crouch) {
    P.vy = env.jump.speed;
    P.ground = false;
  }
  P.vy -= env.jump.gravity * dt;
  P.y += P.vy * dt;
  if (P.y <= fl) {
    P.y = fl;
    P.vy = 0;
    P.ground = true;
  }
  const v = Math.hypot(P.vx, P.vz);
  P.bob += dt * v * cam.bobRate;
  if (wet && v > 0.5 && Math.sin(P.bob * 0.5) > 0.97) out.push({ type: 'ripple', x: P.x, z: P.z });
}

function swim(s: MoveState, i: Intents, env: Env, dt: number, out: MoveEvent[]): void {
  const U = s.u;
  turn(s, i, env, dt);
  const sp = i.run ? env.move.swimFast : env.move.swim;
  const mz = i.forward ? 1 : 0,
    mx = 0,
    my = (i.rise ? 1 : 0) - (i.down ? 1 : 0);
  const cp = Math.cos(s.pitch),
    fx = -Math.sin(s.yaw) * cp,
    fy = Math.sin(s.pitch),
    fz = -Math.cos(s.yaw) * cp,
    k = 1 - Math.exp(-dt * 2.5);
  U.vx = lerp(U.vx, (fx * mz + Math.cos(s.yaw) * mx) * sp, k);
  U.vy = lerp(U.vy, (fy * mz + my * 0.8) * sp, k);
  U.vz = lerp(U.vz, (fz * mz - Math.sin(s.yaw) * mx) * sp, k);
  U.x += U.vx * dt;
  U.y += U.vy * dt;
  U.z += U.vz * dt;
  const r = Math.hypot(U.x, U.z);
  if (r > 100) {
    U.x *= 100 / r;
    U.z *= 100 / r;
  }
  U.y = Math.max(U.y, env.floorUW(U.x, U.z) + 0.7);
  // swimming up to the top surfaces you
  if (U.y > env.surfaceUW - 1.2 && !s.transition) startSurface(s, out);
}

function startDive(s: MoveState, out: MoveEvent[]): void {
  s.transition = { to: 'uw', steps: DIVE_STEPS };
  out.push({ type: 'splash', x: s.p.x, z: s.p.z, n: 40, size: 1 }, { type: 'diveStart' });
}
function startSurface(s: MoveState, out: MoveEvent[]): void {
  s.transition = { to: 'land', steps: DIVE_STEPS };
  out.push({ type: 'surfaceStart' });
}

/** The world switch at the end of the fade: where you come out, and how you're facing. */
function enter(s: MoveState, to: 'land' | 'uw', out: MoveEvent[]): void {
  s.transition = null;
  s.mode = to;
  if (to === 'uw') {
    Object.assign(s.u, { x: 0, y: 9, z: 62, vx: 0, vy: 0, vz: 0 });
    s.yaw = 0;
    s.pitch = -0.12;
  } else {
    s.p.vy = 2.5;
    s.p.ground = false;
    s.pitch = 0.05;
    s.diveCool = DIVE_COOL;
    out.push({ type: 'splash', x: s.p.x, z: s.p.z, n: 30, size: 0.8 });
  }
  out.push({ type: 'entered', mode: to });
}

/**
 * One fixed step of core time (dt is always DT in the game; the tests may pass others). The step that switches
 * worlds does only the switch, as the old timer did between two frames.
 */
export function stepMove(s: MoveState, i: Intents, env: Env, dt = DT): MoveEvent[] {
  const out: MoveEvent[] = [];
  if (s.transition && --s.transition.steps <= 0) {
    enter(s, s.transition.to, out);
    return out;
  }
  if (s.mode === 'land') {
    s.diveCool -= dt;
    if (i.dive && canDive(s, env, i.dive)) startDive(s, out);
    land(s, i, env, dt, out);
  } else {
    if (i.surface && !s.transition) startSurface(s, out);
    swim(s, i, env, dt, out);
  }
  return out;
}

/** Where the eye is (the camera before any view offset); interpolated between steps for drawing. */
export function eyeOf(s: MoveState, env: Env): { x: number; y: number; z: number } {
  if (s.mode === 'uw') return { x: s.u.x, y: s.u.y, z: s.u.z };
  const P = s.p,
    cam = env.camera;
  const v = Math.hypot(P.vx, P.vz);
  return { x: P.x, y: P.y + P.eye + Math.sin(P.bob) * cam.bobAmount * Math.min(v, 1), z: P.z };
}

/**
 * The fixed-step clock: add a frame's real time to what's owed and say how many whole steps to run now (at most
 * `max`; a longer stall drops the rest rather than fast-forwarding). Steps run until nothing is owed, so the last
 * one may be ahead of real time by under a step: `alpha` (0..1) is where real time sits between the last two steps,
 * for drawing. Exact frames of 1/60 s give one step each at alpha 1.
 */
export function fixedSteps(owed: number, frameDt: number, max = 8): { steps: number; owed: number; alpha: number } {
  let acc = owed + frameDt,
    steps = 0;
  while (acc > 1e-9 && steps < max) {
    acc -= DT;
    steps++;
  }
  if (acc > 1e-9) acc = 0;
  return { steps, owed: acc, alpha: Math.min(1, Math.max(0, 1 + acc / DT)) };
}
