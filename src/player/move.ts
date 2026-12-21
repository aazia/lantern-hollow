// The adapter for the player's movement (src/core/move.ts is the pure step). Each frame it adds the frame's real time
// to an accumulator and runs whole fixed steps of core time (engineering.md §19.2-8), feeding them the controls as
// they are at that step (keys held, and one-shots like the double-tap jump or a dive asked for since the last step).
// It turns the core's events into effects (splashes, the fade card, sounds, building the reef) and draws the camera
// between the last two steps, so motion stays smooth at any display rate. Controls: CLAUDE.md §3. A ghost
// (src/ui/ghost.ts) walks through trees and stems: no colliders, only the world's edges.
import {
  DT,
  type Env,
  type Intents,
  type MoveState,
  canDive,
  eyeOf,
  fixedSteps,
  stepMove,
} from '../core/move.ts';
import { waterG } from '../audio/audio.ts';
import { SURF, uwH } from '../world/reef.ts';
import { H, WY, lerp, rx } from '../world/terrain.ts';
import { deckAt } from '../core/paths.ts';
import { hungerSlow } from './body.ts';
import { moveMods, myEffect } from '../ui/effects.ts';
import { underwaterOn } from '../ui/features.ts';
import { onMoveEvent } from './dive.ts';
import { ctl } from './keys.ts';
import { P, U, collidersData } from './player.ts';
import { isGhost } from '../ui/ghost.ts';
import { tentSolids } from './camps.ts';
import type { Collider } from '../core/collide.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';
import { CROUCH_CLEAR, EYE_CLEAR, eyeClearance } from '../core/eyeClearance.ts';
import { reduced } from './look.ts';
import { placeView } from './view.ts';

/** Core state that lives only here (the rest is P, U and G's yaw, pitch and mode, which the game reads). */
let turnV = 0,
  diveCool = 0,
  transition: MoveState['transition'] = null;
/** One-shots asked for since the last step. */
let diveAsk: Intents['dive'] = null,
  surfaceAsk = false;
let acc = 0;
/** No more than this many steps in one frame (a long stall drops the backlog rather than fast-forwarding). */
const MAX_STEPS = 8;
type Eye = { x: number; y: number; z: number; yaw: number; pitch: number };
let prev: Eye | null = null,
  curr: Eye | null = null;

/** The world's colliders and the standing tents', joined only when either list changes. */
let joined: { world: readonly Collider[]; tents: readonly Collider[]; all: readonly Collider[] } | null =
  null;
function solids(): readonly Collider[] {
  const world = collidersData(),
    tents = tentSolids();
  if (!tents.length) return world;
  if (joined?.world !== world || joined.tents !== tents) joined = { world, tents, all: [...world, ...tents] };
  return joined.all;
}

function env(): Env {
  const mods = moveMods(myEffect()?.prims);
  return {
    height: H,
    deck: deckAt,
    waterY: WY,
    // a ghost passes through solid things (Azia); the world's edges still hold (pushOut keeps you in the world)
    colliders: isGhost() ? [] : solids(),
    slow: hungerSlow() * mods.speed,
    floorUW: uwH,
    surfaceUW: SURF,
    move: CONFIG.move,
    jump: { speed: CONFIG.jump.speed * mods.jump, gravity: CONFIG.jump.gravity * mods.gravity },
    camera: CONFIG.camera,
    controls: CONFIG.controls,
  };
}
const state = (): MoveState => ({
  p: P,
  u: U,
  yaw: G.yaw,
  pitch: G.pitch,
  turnV,
  mode: G.mode,
  diveCool,
  transition,
});

/** ↓ in the river (`key`, which waits out the cool-down after surfacing) or A → Dive here (`menu`). */
export function askDive(by: 'key' | 'menu'): void {
  if (!underwaterOn()) return;
  if (diveAsk !== 'menu') diveAsk = by;
}
/** A → Surface. */
export function askSurface(): void {
  surfaceAsk = true;
}
/** Could a dive start now (A's menu)? */
export const diveOpen = (): boolean => underwaterOn() && canDive(state(), env(), 'menu');

function oneStep(e: Env): void {
  const c = ctl.state;
  const s = state();
  const i: Intents = {
    forward: c.forward,
    turn: c.turn,
    run: c.run,
    down: c.down,
    jump: ctl.takeJump(), // always taken, so one made in mid-air doesn't fire on landing
    rise: c.rise,
    dive: diveAsk,
    surface: surfaceAsk,
  };
  diveAsk = null;
  surfaceAsk = false;
  const events = stepMove(s, i, e, DT);
  G.yaw = s.yaw;
  G.pitch = s.pitch;
  G.mode = s.mode;
  G.fading = !!s.transition;
  turnV = s.turnV;
  diveCool = s.diveCool;
  transition = s.transition;
  for (const ev of events) onMoveEvent(ev);
  prev = curr;
  clearEye(s, e);
  curr = cleared(s, e, s.yaw, s.pitch);
}

/** Eye clearance (src/core/eyeClearance.ts): on a steep bank the eye rises and tips up so the view isn't all dirt;
 *  eased with camera.eyeEase, at once under reduced motion. Land only. */
let lift = 0,
  tilt = 0;
function clearEye(s: MoveState, e: Env): void {
  if (s.mode !== 'land') {
    lift = tilt = 0;
    return;
  }
  const cam = e.camera;
  const crouched = s.p.eye < (cam.eye + cam.crouchEye) / 2;
  const eye = eyeOf(s, e);
  const c = eyeClearance(eye.x, eye.z, eye.y, s.yaw, e.height, crouched ? CROUCH_CLEAR : EYE_CLEAR);
  const k = reduced() ? 1 : 1 - Math.exp(-DT * cam.eyeEase);
  lift = lerp(lift, c.lift, k);
  tilt = lerp(tilt, c.tilt, k);
}
/** The eye with its clearance, for drawing. */
function cleared(s: MoveState, e: Env, yaw: number, pitch: number): Eye {
  const eye = eyeOf(s, e);
  return s.mode === 'land' ? { ...eye, y: eye.y + lift, yaw, pitch: pitch + tilt } : { ...eye, yaw, pitch };
}
/** For tests: the clearance now. */
export const eyeClearState = (): { lift: number; tilt: number } => ({ lift, tilt });

/**
 * Run the fixed steps this frame's real time covers. Returns how far the drawing sits between the last two steps
 * (1: at the last one). The tests step exactly 1/60 s a frame, so every test frame is one step, drawn at alpha 1.
 */
export function advanceMove(dt: number): number {
  const f = fixedSteps(acc, dt, MAX_STEPS);
  const e = env();
  for (let i = 0; i < f.steps; i++) oneStep(e);
  acc = f.owed;
  return f.alpha;
}

/** The camera between the last two steps (a jump of more than 5 m, like a world switch, isn't smoothed). */
export function viewAt(alpha: number): Eye {
  const e = env();
  const s = state();
  const now = curr ?? cleared(s, e, s.yaw, s.pitch);
  // something outside the step moved you (tests, a world switch): draw where you are
  const fresh = Math.abs(now.yaw - G.yaw) > 1e-12 || Math.abs(now.pitch - tilt - G.pitch) > 1e-12;
  const at = fresh ? cleared(s, e, G.yaw, G.pitch) : now;
  const from = prev && !fresh && Math.hypot(at.x - prev.x, at.y - prev.y, at.z - prev.z) < 5 ? prev : at;
  return {
    x: lerp(from.x, at.x, alpha),
    y: lerp(from.y, at.y, alpha),
    z: lerp(from.z, at.z, alpha),
    yaw: lerp(from.yaw, at.yaw, alpha),
    pitch: lerp(from.pitch, at.pitch, alpha),
  };
}

/** On land, once started: the camera at the eye or on the third-person boom (./view.ts), and the river's sound. */
export function placeLandCamera(v: Eye, dt = DT): void {
  const e = env();
  placeView(v, P.y, { colliders: e.colliders, deck: e.deck ?? (() => -Infinity) }, dt, reduced());
  if (waterG) waterG.gain.value = 0.06 + 0.5 * Math.exp(-Math.abs(P.x - rx(P.z)) / 8);
}

/** Forget the camera's history (a reset, or a teleport by a test hook). */
export function resetMoveView(): void {
  prev = curr = null;
  acc = 0;
  lift = tilt = 0;
}

/** For tests. */
export const moveState = () => ({ turnV, diveCool, transition: transition && { ...transition }, acc });
