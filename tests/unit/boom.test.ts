// The third-person camera's boom (src/core/boom.ts): full length in the open, short of anything in the way, first
// person when there's no room.
import { describe, it, expect } from 'vitest';
import { BOOM, HIGH, boomBlocked, boomCamera, type BoomWorld } from '../../src/core/boom.ts';

const flat: BoomWorld = { colliders: [], caps: [], height: () => 0, deck: () => -Infinity };
const eye = { x: 0, y: 0.92, z: 0 };

describe('the high view', () => {
  it('sits about 6 m back and 4.5 m up, looking down 35 degrees, in the open', () => {
    const b = boomCamera(eye, 0, HIGH.pitch, flat, HIGH);
    expect(b.length).toBeCloseTo(HIGH.length, 6);
    expect(b.z).toBeGreaterThan(5.5);
    expect(b.z).toBeLessThan(6.5);
    expect(b.y - eye.y).toBeGreaterThan(4.5);
    expect(b.y - eye.y).toBeLessThan(5.5);
    expect(Math.atan2(b.y - (eye.y + HIGH.up), b.z)).toBeCloseTo(-HIGH.pitch, 6);
  });
  it('comes in for a stem behind you, and is first person only when there is no room at all', () => {
    const stem = { kind: 'circle' as const, x: 0, z: 4, r: 0.5 };
    const b = boomCamera(eye, 0, HIGH.pitch, { ...flat, colliders: [stem] }, HIGH);
    expect(b.length).toBeGreaterThan(HIGH.minLength);
    expect(b.length).toBeLessThan(HIGH.length);
    const wall = { kind: 'circle' as const, x: 0, z: 0.9, r: 0.5 };
    expect(boomCamera(eye, 0, HIGH.pitch, { ...flat, colliders: [wall] }, HIGH).length).toBe(0);
  });
});

describe('the third-person boom', () => {
  it('reaches its full length straight back and up in the open (yaw 0 looks along -z)', () => {
    const b = boomCamera(eye, 0, 0, flat);
    expect(b.length).toBeCloseTo(BOOM.length, 6);
    expect(b.z).toBeCloseTo(BOOM.length, 6);
    expect(b.x).toBeCloseTo(0, 6);
    expect(b.y).toBeCloseTo(eye.y + BOOM.up, 6);
  });
  it('follows the yaw and rises when you look down', () => {
    const b = boomCamera(eye, Math.PI / 2, -0.3, flat);
    expect(b.x).toBeGreaterThan(1.5);
    expect(Math.abs(b.z)).toBeLessThan(1e-6);
    expect(b.y).toBeGreaterThan(eye.y + BOOM.up + 0.5);
  });
  it('stops short of a stem behind you', () => {
    const w = { ...flat, colliders: [{ kind: 'circle' as const, x: 0, z: 1.5, r: 0.3 }] };
    const b = boomCamera(eye, 0, 0, w);
    expect(b.length).toBeGreaterThan(BOOM.minLength);
    expect(b.z).toBeLessThanOrEqual(1.5 - 0.3 - BOOM.clear + 1e-9);
    expect(boomBlocked(b.x, b.y, b.z, w)).toBe(false);
  });
  it('is first person with something right behind you', () => {
    const w = { ...flat, colliders: [{ kind: 'circle' as const, x: 0, z: 0.7, r: 0.3 }] };
    expect(boomCamera(eye, 0, 0, w)).toEqual({ ...eye, length: 0 });
  });
  it("passes over a bridge rail's band but not through it", () => {
    const rail = { kind: 'circle' as const, x: 0, z: 1.2, r: 0.1, y0: 3, y1: 3.2 };
    expect(boomCamera(eye, 0, 0, { ...flat, colliders: [rail] }).length).toBeCloseTo(BOOM.length, 6);
    const high = { x: 0, y: 3.4, z: 0 };
    expect(boomCamera(high, 0, 0, { ...flat, colliders: [rail] }).length).toBeLessThan(1.2);
  });
  it("stays out of a giant's cap and above rising ground", () => {
    const cap = { x: 0, y: 1.6, z: 1.6, r: 1.0 };
    const b = boomCamera(eye, 0, 0, { ...flat, caps: [cap] });
    expect(b.length).toBeLessThan(BOOM.length);
    expect(boomBlocked(b.x, b.y, b.z, { ...flat, caps: [cap] })).toBe(false);
    const slope: BoomWorld = { ...flat, height: (_x, z) => Math.max(0, z - 0.5) * 1.2 };
    const s = boomCamera(eye, 0, 0, slope);
    expect(s.y).toBeGreaterThanOrEqual(slope.height(s.x, s.z) + BOOM.aboveGround - 1e-9);
  });
  it('keeps clear of a tent box', () => {
    const tent = { kind: 'box' as const, x: 0, z: 2, hw: 1, hd: 0.8, rotY: 0 };
    const b = boomCamera(eye, 0, 0, { ...flat, colliders: [tent] });
    expect(b.z).toBeLessThanOrEqual(2 - 0.8 - BOOM.clear + 1e-9);
  });
});
