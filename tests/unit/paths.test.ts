// Paths and bridges (content/world/paths.json, src/core/paths.ts) and walking on a bridge deck (src/core/move.ts).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CONFIG } from '../../src/config.ts';
import { type Env, type Intents, type MoveState, canDive, stepMove } from '../../src/core/move.ts';
import {
  PATHS,
  STEP,
  bridgesAt,
  curve,
  deckAt,
  deckHeight,
  deckTop,
  onPath,
  pathDistance,
} from '../../src/core/paths.ts';
import { bankDistance, isWater, WATER_Y } from '../../src/core/terrain.ts';
import PLACES from '../../content/world/places.json' with { type: 'json' };

const XZ = z.tuple([z.number().finite(), z.number().finite()]);
const PathsFile = z
  .object({
    about: z.string().min(1),
    width: z.number().positive(),
    glow: z.object({ spacing: z.number().positive() }),
    paths: z
      .array(z.object({ id: z.string().min(1), name: z.string().min(1), points: z.array(XZ).min(2) }))
      .min(1),
    bridges: z.array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        kind: z.enum(['stem', 'planks', 'root']),
        a: XZ,
        b: XZ,
        width: z.number().positive(),
        rise: z.number().finite(),
      }),
    ),
  })
  .strict();

describe('content/world/paths.json', () => {
  const raw = JSON.parse(readFileSync('content/world/paths.json', 'utf8'));
  it('matches its schema, with unique ids', () => {
    const f = PathsFile.parse(raw);
    const ids = [...f.paths.map((p) => p.id), ...f.bridges.map((b) => b.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('is what core reads (tools/world/paths.mjs has been run)', () => {
    const data: Record<string, unknown> = { ...raw };
    delete data.about;
    expect(PATHS).toEqual(data);
  });
  it('every waypoint is on land, off the water by a step or more', () => {
    for (const p of PATHS.paths)
      for (const [x, z] of p.points) {
        expect(isWater(x, z), `${p.id} ${x},${z}`).toBe(false);
        expect(bankDistance(x, z), `${p.id} ${x},${z}`).toBeGreaterThanOrEqual(1.2);
      }
  });
  it('every bridge reaches dry land at both ends and crosses water', () => {
    for (const b of PATHS.bridges) {
      expect(isWater(...b.a), b.id).toBe(false);
      expect(isWater(...b.b), b.id).toBe(false);
      expect(isWater((b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2), b.id).toBe(true);
    }
  });
  // a trail reaches each place it was drawn for: through it, or to the rim of what stands at its centre (the dance
  // orb, the brew pot; decisions/2026-12-16-visuals-trail-fix.md), so the trail itself is never under something solid
  it('the trails reach the places they were drawn for (within 2 m)', () => {
    const P = (PLACES as { places: { id: string; x: number; z: number }[] }).places;
    for (const id of [
      'arrival',
      'fairy-glade',
      'cooking-fire',
      'dance-ground',
      'goblin-plaza',
      'goblin-caves',
      'wishing-well',
    ]) {
      const p = P.find((q) => q.id === id);
      expect(p, id).toBeDefined();
      if (p) expect(pathDistance(p.x, p.z), id).toBeLessThan(2);
    }
  });
});

describe('core paths', () => {
  it('the curve passes through every waypoint', () => {
    const pts: [number, number][] = [
      [0, 0],
      [4, 1],
      [8, -2],
    ];
    const c = curve(pts);
    for (const [x, z] of pts) expect(c.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 1e-9)).toBe(true);
  });
  it('onPath is the trail plus its margin, and nothing far away', () => {
    const [x, z] = PATHS.paths[0]?.points[1] ?? [0, 0];
    expect(pathDistance(x, z)).toBeLessThan(1e-6);
    expect(onPath(x + PATHS.width / 2 + 0.2, z)).toBe(onPath(x + PATHS.width / 2 + 0.2, z, 0));
    expect(onPath(55, -25)).toBe(false);
    expect(pathDistance(55, -25)).toBe(Infinity);
  });
  it('a deck sits above the water and meets the banks', () => {
    for (const b of PATHS.bridges) {
      for (let t = 0; t <= 1; t += 0.1) expect(deckHeight(b, t)).toBeGreaterThan(WATER_Y);
      const mid = [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2] as const;
      expect(bridgesAt(...mid).map((o) => o.b.id)).toEqual([b.id]);
      expect(deckTop(...mid)).toBeCloseTo(deckHeight(b, 0.5), 6);
    }
  });
  it('deckAt: on the deck within a step, never from below (swimming under the root arch)', () => {
    const b3 = PATHS.bridges.find((b) => b.id === 'b3-root');
    expect(b3).toBeDefined();
    if (!b3) return;
    const mx = (b3.a[0] + b3.b[0]) / 2,
      mz = (b3.a[1] + b3.b[1]) / 2,
      h = deckTop(mx, mz);
    expect(h - WATER_Y).toBeGreaterThan(2); // room to swim under
    expect(deckAt(mx, mz, h)).toBe(h);
    expect(deckAt(mx, mz, h - STEP + 0.01)).toBe(h);
    expect(deckAt(mx, mz, WATER_Y)).toBe(-Infinity);
    expect(deckAt(mx, mz, h - STEP - 0.01)).toBe(-Infinity);
    expect(deckAt(mx + 30, mz, 50)).toBe(-Infinity);
  });
});

// a river (deep, -2) between x = -6 and x = -1, flat ground at 0 either side, and a flat deck at 0 over it
const deck = (x: number, _z: number, y: number): number =>
  x > -6.5 && x < -0.5 && y >= -STEP ? 0 : -Infinity;
const river = (x: number): number => (x < -1 && x > -6 ? -2 : 0);
const env = (withDeck: boolean): Env => ({
  height: river,
  ...(withDeck ? { deck } : {}),
  waterY: -0.8,
  colliders: [],
  slow: 1,
  floorUW: () => 0,
  surfaceUW: 20,
  move: CONFIG.move,
  jump: CONFIG.jump,
  camera: CONFIG.camera,
  controls: CONFIG.controls,
});
const at = (x: number, y = 0): MoveState => ({
  p: { x, y, z: 0, vx: 0, vy: 0, vz: 0, ground: true, bob: 0, eye: CONFIG.camera.eye },
  u: { x: 0, y: 9, z: 62, vx: 0, vy: 0, vz: 0 },
  yaw: Math.PI / 2, // facing −x, across the river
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

describe('walking on a bridge deck (src/core/move.ts)', () => {
  it('walks across at deck height, dry, and drops into the river without the deck', () => {
    for (const withDeck of [true, false]) {
      const s = at(1),
        e = env(withDeck);
      let lowest = 0;
      for (let i = 0; i < 60 * 8 && s.p.x > -7.5; i++) {
        stepMove(s, { ...none, forward: true }, e);
        if (s.p.x < -2 && s.p.x > -5) lowest = Math.min(lowest, s.p.y);
      }
      if (withDeck) {
        expect(lowest).toBeCloseTo(0, 6);
        expect(s.p.x).toBeLessThan(-7);
      } else expect(lowest).toBeLessThan(-1);
    }
  });
  it('↓ on the deck crouches; no dive from it, by key or menu', () => {
    const s = at(-3.5),
      e = env(true);
    for (let i = 0; i < 30; i++) stepMove(s, { ...none, down: true }, e);
    expect(s.p.eye).toBeLessThan(CONFIG.camera.eye);
    expect(canDive(s, e, 'key')).toBe(false);
    expect(canDive(s, e, 'menu')).toBe(false);
    const ev = stepMove(s, { ...none, dive: 'key' }, e);
    expect(s.mode).toBe('land');
    expect(ev.some((x) => x.type === 'entered')).toBe(false);
  });
  it('in the water under the deck, the deck is ignored and you can dive', () => {
    const s = at(-3.5, -1.15),
      e = env(true);
    s.p.ground = false;
    for (let i = 0; i < 20; i++) stepMove(s, none, e);
    expect(s.p.y).toBeLessThan(-0.8);
    expect(canDive(s, e, 'key')).toBe(true);
  });
  it('off the deck nothing changes: the same steps with and without a deck function', () => {
    const a = at(3),
      b = at(3);
    const ea = env(true),
      eb = { ...env(false), deck: () => -Infinity };
    for (let i = 0; i < 120; i++) {
      const it: Intents = { ...none, forward: i < 60, turn: i > 60 ? 1 : 0, jump: i === 30 };
      stepMove(a, it, ea);
      stepMove(b, it, eb);
    }
    expect(a).toEqual(b);
  });
});

describe('thin solids by a trail (decisions/2026-12-16-visuals-trail-fix.md)', () => {
  it('a thin unbanded post at a trail is not solid; a thick one, a banded rail or a far post is', async () => {
    const { thinBesideTrail, THIN_R, TRAIL_MARGIN } = await import('../../src/core/paths.ts');
    const [x, z] = PATHS.paths[0]?.points[1] ?? [0, 0];
    expect(thinBesideTrail(x, z, 0.05)).toBe(true);
    expect(thinBesideTrail(x, z, THIN_R + 0.01)).toBe(false);
    expect(thinBesideTrail(x, z, 0.05, true)).toBe(false);
    expect(thinBesideTrail(x + PATHS.width / 2 + TRAIL_MARGIN + 3, z, 0.05)).toBe(false);
  });
});
