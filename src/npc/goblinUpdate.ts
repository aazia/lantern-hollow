// Goblins each frame: walking routes, fishing, watching you.
// (Split from the single-file client in P2; behaviour unchanged.)
import { panOf, soundOn, tock } from '../audio/audio.ts';
import { collide } from '../player/player.ts';
import { camera } from '../render/renderer.ts';
import { ripple } from '../world/riverLife.ts';
import { H, PLAZA, R, V, WY, ZMAX, at, clamp, pick, rand, rw, rx, sstep } from '../world/terrain.ts';
import { angWrap, headWatch, tV2, walkAnim } from './anim.ts';
import { goblins, type Goblin } from './goblins.ts';
import { caveDeckAt } from '../sim/caves.ts';
import { reduced } from '../player/look.ts';
import { townsfolk } from './townsfolk.ts';

/** How close a goblin comes to one of the server's townspeople (Hank, Bagel…): they walk round, not through. */
export const TOWNSFOLK_GAP = 0.9;
/** Step a goblin out of any townsperson's room (they're the server's, so the goblin gives way). */
function keepClear(o: { x: number; z: number }): void {
  for (const f of townsfolk()) {
    const p = f.obj.position;
    const dx = o.x - p.x,
      dz = o.z - p.z,
      d = Math.hypot(dx, dz);
    if (d >= TOWNSFOLK_GAP) continue;
    // dead centre: step out along x
    const k = d > 1e-4 ? TOWNSFOLK_GAP / d : 0;
    o.x = d > 1e-4 ? p.x + dx * k : p.x + TOWNSFOLK_GAP;
    o.z = d > 1e-4 ? p.z + dz * k : p.z;
  }
}

export function updGoblins(dt: number, t: number): void {
  const pp = camera.position;
  goblins.forEach((b) => {
    const o = b.g.position;
    const dP = Math.hypot(pp.x - o.x, pp.z - o.z);
    let moving = false;
    if (b.act && b.act !== 'kid') {
      b.g.rotation.y = b.yaw;
      const y0 = H(o.x, o.z);
      const a = b.arms,
        L = b.legs;
      if (b.act === 'fish' || b.act === 'doze') {
        o.y = y0 - 0.27 * b.sc;
        L[0].rotation.x = L[1].rotation.x = -1.45;
        b.body.position.y = 0;
      } else if (b.act === 'wash') {
        o.y = y0 - 0.15 * b.sc;
        L[0].rotation.x = L[1].rotation.x = -1.6;
        b.body.rotation.x = 0.45;
      } else o.y = y0;
      if (b.act === 'fish') {
        const e = b.ext;
        if (!e) throw new Error('a fisher without gear');
        e.bite -= dt;
        let jerk = 0;
        if (e.bite < 0) {
          jerk = Math.max(0, 1 + e.bite / 1.2);
          if (e.bite < -1.2) {
            e.bite = rand(10, 30);
            b.doing = pick(['caught a tiny glowfish!', 'lost the bait again', 'caught an old boot']);
            setTimeout(() => (b.doing = e.d0 || 'fishing for glowfish'), 6000);
          }
        }
        if (!e.d0) e.d0 = b.doing;
        a[1].rotation.x = -0.9 - jerk * 0.6;
        a[0].rotation.x = -0.7;
        b.body.updateMatrixWorld(true);
        const tip = b.body.localToWorld(tV2.copy(e.tip));
        const bx = tip.x,
          bz = tip.z;
        const dip = e.bite < 0 && e.bite > -1 ? -0.06 * Math.abs(Math.sin(t * 20)) : 0;
        e.bob.position.set(bx, WY + 0.02 + Math.sin(t * 2.2 + b.phase) * 0.015 + dip, bz);
        const lp = e.line.geometry.getAttribute('position');
        lp.setXYZ(0, tip.x, tip.y, tip.z);
        lp.setXYZ(1, bx, e.bob.position.y, bz);
        lp.needsUpdate = true;
        if (e.bite < 0 && e.bite > -dt * 1.5) ripple(bx, bz, 0.4);
        if (Math.sin(t * 0.4 + b.phase) > 0.995) ripple(bx, bz, 0.25);
      } else if (b.act === 'wash') {
        a[0].rotation.x = -1.2 + Math.sin(t * 6 + b.phase) * 0.35;
        a[1].rotation.x = -1.2 - Math.sin(t * 6 + b.phase) * 0.35;
        if (Math.sin(t * 1.5 + b.phase) > 0.99) {
          const w = b.g.localToWorld(tV2.set(0, 0, 0.5));
          ripple(w.x, w.z, 0.35);
        }
      } else if (b.act === 'stir') {
        a[1].rotation.x = -1.1 + Math.sin(t * 2.2) * 0.25;
        a[1].rotation.z = 0.25 + Math.cos(t * 2.2) * 0.35;
        a[0].rotation.x = -0.3;
        b.body.rotation.z = Math.sin(t * 2.2) * 0.05;
      } else if (b.act === 'hammer') {
        const c = (t * 1.4 + b.phase) % 1,
          up = c < 0.7 ? sstep(0, 0.7, c) : 1 - sstep(0.7, 0.8, c);
        a[1].rotation.x = -0.4 - up * 2.2;
        a[0].rotation.x = -0.6;
        if (c > 0.79 && c < 0.79 + dt * 1.4 + 0.001 && soundOn && dP < 14)
          tock(panOf(o), 0.05 * Math.exp(-dP / 6));
      } else if (b.act === 'chat') {
        a[0].rotation.x =
          -0.5 + Math.sin(t * 3 + b.phase) * 0.5 * (Math.sin(t * 0.5 + b.phase) > 0 ? 1 : 0.1);
        a[1].rotation.x = -0.3 + Math.cos(t * 2.6 + b.phase) * 0.3;
        b.head.rotation.x = Math.sin(t * 4 + b.phase) * 0.12;
        b.body.position.y = Math.max(
          0,
          Math.sin(t * 0.9 + b.phase) > 0.97 ? Math.abs(Math.sin(t * 12)) * 0.06 : 0,
        );
      } else if (b.act === 'doze') {
        a[0].rotation.x = a[1].rotation.x = -0.2;
        b.head.rotation.x = 0.4 + Math.sin(t * 0.8) * 0.05;
        b.body.position.y = Math.sin(t * 0.8) * 0.01;
      }
      if (b.act !== 'doze') headWatch(b, dt, t, dP, o);
      return;
    }
    if (b.act === 'kid') {
      b.ka = (b.ka ?? R() * 6) + dt * (1.1 + 0.3 * Math.sin(t * 0.3 + b.phase));
      const r = 1.6 + 0.6 * Math.sin(t * 0.7 + b.phase * 2);
      const tx = PLAZA[0] + 1.4 + Math.cos(b.ka) * r,
        tz = PLAZA[1] + 0.5 + Math.sin(b.ka) * r * 1.3;
      const dx = tx - o.x,
        dz = tz - o.z;
      b.yaw = Math.atan2(dx, dz);
      o.x = tx;
      o.z = tz;
      o.y = H(o.x, o.z);
      b.phase += dt * 14;
      b.g.rotation.y = b.yaw;
      walkAnim(b, true, dt, t);
      b.arms[0].rotation.x = -1.5;
      b.arms[1].rotation.x = -1.5 + Math.sin(t * 8) * 0.4;
      return;
    }
    if (b.route) {
      if (b.visit) {
        caveVisit(b, dt, t);
        return;
      }
      if (b.wait > 0) b.wait -= dt;
      else {
        const tp = at(b.route, b.ri);
        const dx = tp.x - o.x,
          dz = tp.z - o.z,
          l = Math.hypot(dx, dz);
        const cave = b.caves?.[b.ri];
        if (l < 0.4 && cave) {
          // a cave door: go in for a while (the route goes on when the goblin comes back out)
          b.visit = { stage: 'in', cave, left: 0 };
          b.ri = (b.ri + 1) % b.route.length;
        } else if (l < 0.4) {
          b.ri = (b.ri + 1) % b.route.length;
          b.wait = rand(2, 5);
        } else {
          b.yaw += angWrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 4);
          o.x += Math.sin(b.yaw) * b.speed * dt;
          o.z += Math.cos(b.yaw) * b.speed * dt;
          moving = true;
          b.phase += dt * b.speed * 7;
        }
      }
      collide(o, 0.25);
      keepClear(o);
      o.y = H(o.x, o.z);
      b.g.rotation.y = b.yaw;
      walkAnim(b, moving, dt, t);
      headWatch(b, dt, t, dP, o);
      return;
    }
    if (b.lead) {
      const Lp = b.lead.g.position,
        ly = b.lead.yaw;
      const i = goblins.indexOf(b) - goblins.indexOf(b.lead);
      b.tgt = V(
        Lp.x - Math.sin(ly) * 1.3 * i + Math.cos(ly) * 0.3 * (i % 2 ? 1 : -1),
        0,
        Lp.z - Math.cos(ly) * 1.3 * i,
      );
      if (Math.hypot(b.tgt.x - o.x, b.tgt.z - o.z) < 0.35) b.tgt = null;
    } else if (b.wait > 0) b.wait -= dt;
    else if (!b.tgt || Math.hypot(b.tgt.x - o.x, b.tgt.z - o.z) < 0.5) {
      if (b.tgt && !b.dir) {
        b.wait = rand(2, 6);
        b.tgt = null;
      } else {
        let z = b.dir ? o.z + b.dir * rand(8, 18) : o.z + rand(-20, 20);
        if (b.dir && Math.abs(z) > ZMAX - 8) {
          b.dir *= -1;
          z = o.z + b.dir * 10;
        }
        z = clamp(z, -ZMAX + 4, ZMAX - 4);
        const sd = b.side;
        if (sd === undefined) throw new Error('a wandering goblin without a bank');
        b.tgt = V(rx(z) + sd * (rw(z) + rand(3, b.dir ? 7 : 16)), 0, z);
        b.tt = 0;
      }
    }
    if (b.tgt) {
      b.tt = (b.tt || 0) + dt;
      if (b.tt > 40 && !b.lead) {
        b.tgt = null;
      }
    }
    const shy = dP < 1.6,
      watch = dP < 6;
    if (b.tgt && !(watch && !b.lead && b.wait <= 0 && dP < 2.5)) {
      const dx = b.tgt.x - o.x,
        dz = b.tgt.z - o.z,
        l = Math.hypot(dx, dz);
      if (l > 0.05) {
        const sp = b.speed * (b.lead && l > 2 ? 1.5 : 1) * (shy ? 0.5 : 1);
        b.yaw += angWrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 4);
        o.x += Math.sin(b.yaw) * sp * dt;
        o.z += Math.cos(b.yaw) * sp * dt;
        moving = true;
        b.phase += dt * sp * 7;
      }
    }
    if (shy) {
      o.x += ((o.x - pp.x) / dP) * dt * 0.8;
      o.z += ((o.z - pp.z) / dP) * dt * 0.8;
    }
    collide(o, 0.25);
    keepClear(o);
    o.y = Math.max(H(o.x, o.z), WY - 0.3);
    b.g.rotation.y = b.yaw;
    walkAnim(b, moving, dt, t);
    headWatch(b, dt, t, moving ? 99 : dP, o);
    b.head.rotation.x = watch ? -0.25 : 0;
    if (b.lantern) b.lantern.getWorldPosition(b.lp);
  });
}

/** Walking speed on a cave's steps, m/s; how long a goblin stays home in the dark, s. */
const CAVE_WALK = 0.9,
  CAVE_HOME: [number, number] = [6, 14];
/**
 * A goblin going home: up the steps from the door into the dark past the threshold (the passage darkens round it,
 * then it is gone), a while at home, then back down to the door. It walks through the threshold's colliders (they
 * keep players out, not goblins). Reduced motion: it simply goes and comes back.
 */
function caveVisit(b: Goblin, dt: number, t: number): void {
  const v = b.visit;
  if (!v) return;
  const o = b.g.position;
  if (v.stage === 'home') {
    v.left -= dt;
    if (v.left > 0) return;
    b.g.visible = true;
    v.stage = 'out';
    if (reduced()) o.set(v.cave.door.x, v.cave.door.y, v.cave.door.z);
  }
  const to = v.stage === 'in' ? v.cave.inside : v.cave.door,
    dx = to.x - o.x,
    dz = to.z - o.z,
    l = Math.hypot(dx, dz);
  if (l < 0.15 || reduced()) {
    if (v.stage === 'in') {
      v.stage = 'home';
      v.left = rand(...CAVE_HOME);
      b.g.visible = false;
    } else {
      b.visit = null;
      b.wait = rand(2, 5);
    }
    o.set(to.x, v.stage === 'home' ? to.y : Math.max(H(to.x, to.z), caveDeckAt(to.x, to.z, o.y)), to.z);
    return;
  }
  b.yaw += angWrap(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 6);
  const k = Math.min(l, CAVE_WALK * dt) / l;
  o.x += dx * k;
  o.z += dz * k;
  // the steps and the sill are walkable stone (src/sim/caves.ts); past the threshold the passage floor goes on at
  // the sill's height (no deck there: players never get that far), so a sudden drop below is ignored
  const ground = Math.max(H(o.x, o.z), caveDeckAt(o.x, o.z, o.y));
  o.y = ground < o.y - 0.5 ? o.y : ground;
  b.phase += dt * CAVE_WALK * 7;
  b.g.rotation.y = b.yaw;
  walkAnim(b, true, dt, t);
}
