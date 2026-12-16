// The keyboard controls of CLAUDE.md §3: double-tap ↑ jumps (rises underwater); holding ↑ or slow taps never do.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createControls } from '../../src/player/controls.ts';

const make = () => createControls(() => 250);
/** Press and release ↑ at t (ms), held for `hold` ms. */
const tap = (c: ReturnType<typeof make>, t: number, hold = 60) => {
  c.key('ArrowUp', true, false, t);
  c.key('ArrowUp', false, false, t + hold);
};

describe('double-tap ↑', () => {
  it('two quick taps jump', () => {
    const c = make();
    tap(c, 0);
    c.key('ArrowUp', true, false, 200);
    expect(c.takeJump()).toBe(true);
    expect(c.takeJump()).toBe(false); // one-shot
  });
  it('a slow double press does not jump', () => {
    const c = make();
    tap(c, 0);
    c.key('ArrowUp', true, false, 400);
    expect(c.takeJump()).toBe(false);
  });
  it('just over the window does not jump; just inside does', () => {
    const a = make();
    tap(a, 0);
    a.key('ArrowUp', true, false, 251);
    expect(a.takeJump()).toBe(false);
    const b = make();
    tap(b, 0);
    b.key('ArrowUp', true, false, 250);
    expect(b.takeJump()).toBe(true);
  });
  it('holding ↑ (keyboard auto-repeat) never jumps', () => {
    const c = make();
    c.key('ArrowUp', true, false, 0);
    for (let t = 30; t < 2000; t += 30) c.key('ArrowUp', true, true, t);
    expect(c.takeJump()).toBe(false);
    expect(c.state.forward).toBe(true);
  });
  it('a duplicate keydown without a release does not count as a second tap', () => {
    const c = make();
    c.key('ArrowUp', true, false, 0);
    c.key('ArrowUp', true, false, 100);
    expect(c.takeJump()).toBe(false);
  });
  it('slow taps in a row never jump, and a later quick pair still does', () => {
    const c = make();
    for (let t = 0; t < 3000; t += 400) tap(c, t);
    expect(c.takeJump()).toBe(false);
    tap(c, 3200);
    c.key('ArrowUp', true, false, 3380);
    expect(c.takeJump()).toBe(true);
  });
  it('a triple tap is one jump', () => {
    const c = make();
    tap(c, 0);
    tap(c, 150);
    expect(c.takeJump()).toBe(true);
    c.key('ArrowUp', true, false, 300);
    expect(c.takeJump()).toBe(false);
  });
  it('underwater: rise lasts while the second press is held', () => {
    const c = make();
    tap(c, 0);
    c.key('ArrowUp', true, false, 150);
    expect(c.state.rise).toBe(true);
    c.key('ArrowUp', true, true, 600);
    expect(c.state.rise).toBe(true);
    c.key('ArrowUp', false, false, 900);
    expect(c.state.rise).toBe(false);
  });
  it('clear() forgets a half-made double-tap', () => {
    const c = make();
    tap(c, 0);
    c.clear();
    c.key('ArrowUp', true, false, 100);
    expect(c.takeJump()).toBe(false);
  });
  it('the window comes from config each time', () => {
    let ms = 250;
    const c = createControls(() => ms);
    ms = 500;
    tap(c, 0);
    c.key('ArrowUp', true, false, 450);
    expect(c.takeJump()).toBe(true);
  });
});

describe('other keys', () => {
  it('← → turn, ↓ is down, Shift runs; WASD, Space and C do nothing', () => {
    const c = make();
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'KeyE']) c.key(k, true, false, 0);
    expect(c.state).toMatchObject({ forward: false, turn: 0, run: false, down: false });
    expect(c.takeJump()).toBe(false);
    c.key('ArrowLeft', true, false, 0);
    expect(c.state.turn).toBe(-1);
    c.key('ArrowRight', true, false, 0);
    expect(c.state.turn).toBe(0);
    c.key('ArrowLeft', false, false, 0);
    expect(c.state.turn).toBe(1);
    c.key('ArrowDown', true, false, 0);
    c.key('ShiftLeft', true, false, 0);
    expect(c.state).toMatchObject({ down: true, run: true });
  });
});

describe('the cursor is never hidden (CLAUDE.md §3)', () => {
  const files = (d: string): string[] =>
    readdirSync(d).flatMap((f) => {
      const p = join(d, f);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|js|css|html)$/.test(f) ? [p] : [];
    });
  it('no pointer lock and no cursor:none anywhere in the client', () => {
    const bad = [...files('src'), 'index.html'].filter((f) =>
      /requestPointerLock|cursor\s*[:=]\s*['"]?none|cursor\s*=\s*['"]none/.test(readFileSync(f, 'utf8')),
    );
    expect(bad).toEqual([]);
  });
});
