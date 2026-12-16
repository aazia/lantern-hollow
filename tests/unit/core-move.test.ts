// Architecture step 3: the player's movement as a pure step on fixed core time (src/core/move.ts).
import { describe, expect, it } from 'vitest';
import {
  DIVE_COOL,
  DIVE_STEPS,
  DT,
  type Env,
  type Intents,
  type MoveState,
  canDive,
  fixedSteps,
  stepMove,
} from '../../src/core/move.ts';
import { CONFIG } from '../../src/config.ts';

// flat ground at 0, a river (deep water at -2) for x < 0
const env: Env = {
  height: (x) => (x < 0 ? -2 : 0),
  waterY: -0.8,
  colliders: [],
  slow: 1,
  floorUW: () => 0,
  surfaceUW: 20,
  move: CONFIG.move,
  jump: CONFIG.jump,
  camera: CONFIG.camera,
  controls: CONFIG.controls,
};
const fresh = (x = 5): MoveState => ({
  p: { x, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: true, bob: 0, eye: CONFIG.camera.eye },
  u: { x: 0, y: 9, z: 62, vx: 0, vy: 0, vz: 0 },
  yaw: 0,
  pitch: 0,
  turnV: 0,
  mode: 'land',
  diveCool: 0,
  transition: null,
});
const none: Intents = {
  forward: false,
  turn: 0,
  run: false,
  down: false,
  jump: false,
  rise: false,
  dive: null,
  surface: false,
};

/** Run `seconds` of frames at `fps` through the fixed-step clock; `at(step)` gives each step's intents. */
function play(s: MoveState, fps: number, seconds: number, at: (step: number) => Partial<Intents>) {
  let owed = 0,
    step = 0,
    t = 0;
  const switches: number[] = [];
  for (let f = 0; f < Math.round(seconds * fps); f++) {
    t += 1 / fps;
    const k = fixedSteps(owed, 1 / fps);
    owed = k.owed;
    for (let i = 0; i < k.steps; i++) {
      const ev = stepMove(s, { ...none, ...at(step++) }, env);
      if (ev.some((e) => e.type === 'entered')) switches.push(t);
    }
  }
  return { steps: step, switches };
}

describe('the fixed-step clock', () => {
  it('runs one step per 1/60 s frame (drawn at the last step), two per 1/30 s, and steps through 144 Hz', () => {
    expect(fixedSteps(0, 1 / 60)).toEqual({ steps: 1, owed: 0, alpha: 1 });
    expect(fixedSteps(0, 1 / 30)).toEqual({ steps: 2, owed: 0, alpha: 1 });
    let owed = 0,
      steps = 0;
    for (let f = 0; f < 144; f++) {
      const k = fixedSteps(owed, 1 / 144);
      owed = k.owed;
      steps += k.steps;
      expect(k.alpha).toBeGreaterThanOrEqual(0);
      expect(k.alpha).toBeLessThanOrEqual(1);
    }
    expect(steps).toBe(60); // one second of frames is 60 steps at any rate
  });
  it('a long stall runs at most 8 steps and drops the rest', () => {
    expect(fixedSteps(0, 2)).toMatchObject({ steps: 8, owed: 0 });
  });
});

describe('moving', () => {
  it('walking for a second ends in the same place at 30, 60 and 144 frames a second', () => {
    const ends = [30, 60, 144].map((fps) => {
      const s = fresh();
      play(s, fps, 1, () => ({ forward: true }));
      return [s.p.x, s.p.z, s.p.y];
    });
    expect(ends[0]).toEqual(ends[1]);
    expect(ends[2]).toEqual(ends[1]);
    expect(ends[1]?.[1]).toBeLessThan(-0.5); // it did walk (facing −z)
  });
  it('the same intents always give the same trace', () => {
    const script = (n: number): Partial<Intents> => ({
      forward: n % 50 < 30,
      turn: n % 70 < 10 ? 1 : 0,
      jump: n === 40,
    });
    const a = fresh(),
      b = fresh();
    for (let n = 0; n < 300; n++) {
      stepMove(a, { ...none, ...script(n) }, env);
      stepMove(b, { ...none, ...script(n) }, env);
    }
    expect(a).toEqual(b);
  });
});

describe('diving and surfacing', () => {
  it(`switches worlds ${DIVE_STEPS} steps (0.65 s of core time) after the dive starts, at any frame rate`, () => {
    expect(DIVE_STEPS).toBe(39);
    expect(DIVE_STEPS * DT).toBeCloseTo(0.65, 12);
    for (const fps of [30, 60, 144]) {
      const s = fresh(-1);
      const { switches } = play(s, fps, 1, (n) => (n === 0 ? { dive: 'key' } : {}));
      expect(switches.length, `${fps} fps`).toBe(1);
      // the switch shows on the frame that covers core time 0.65 s
      expect(Math.abs((switches[0] ?? 0) - 0.65), `${fps} fps`).toBeLessThanOrEqual(1 / fps + 1e-9);
      expect(s).toMatchObject({ mode: 'uw', yaw: 0, pitch: -0.12, transition: null });
      expect(s.u).toMatchObject({ x: 0, y: 9, z: 62 });
    }
  });
  it('starting a dive splashes and starts the fade; the switching step does only the switch', () => {
    const s = fresh(-1);
    expect(stepMove(s, { ...none, dive: 'menu' }, env).map((e) => e.type)).toEqual(['splash', 'diveStart']);
    for (let i = 1; i < DIVE_STEPS; i++) expect(stepMove(s, none, env)).toEqual([]);
    expect(s.mode).toBe('land');
    expect(stepMove(s, none, env)).toEqual([{ type: 'entered', mode: 'uw' }]);
  });
  it('no dive on dry ground, during a fade, or (by ↓) while cooling down after surfacing; A’s menu ignores the cool-down', () => {
    expect(canDive(fresh(5), env, 'menu')).toBe(false);
    const s = fresh(-1);
    stepMove(s, { ...none, dive: 'key' }, env);
    expect(canDive(s, env, 'menu')).toBe(false); // fading
    const c = { ...fresh(-1), diveCool: DIVE_COOL };
    expect(canDive(c, env, 'key')).toBe(false);
    expect(canDive(c, env, 'menu')).toBe(true);
  });
  it('swimming up to the top surfaces you: fade, then land with a hop, the cool-down and a splash', () => {
    const s = { ...fresh(-1), mode: 'uw' as const };
    s.u.y = env.surfaceUW;
    expect(stepMove(s, none, env).map((e) => e.type)).toEqual(['surfaceStart']);
    for (let i = 1; i < DIVE_STEPS; i++) stepMove(s, none, env);
    expect(stepMove(s, none, env).map((e) => e.type)).toEqual(['splash', 'entered']);
    expect(s).toMatchObject({ mode: 'land', pitch: 0.05, diveCool: DIVE_COOL, transition: null });
    expect(s.p).toMatchObject({ vy: 2.5, ground: false });
  });
});
