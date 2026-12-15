// The fairy folk each frame: trading, dancing, communing, walking, watching you.
// (Split from the single-file client in P2; behaviour unchanged.)
import { actx, humG, noise, panOf, pluck, soundOn } from '../audio/audio.ts';
import { camera } from '../render/renderer.ts';
import { fireC, fireP, orb, orbC, stalls } from '../world/glade.ts';
import { dpush } from '../world/particles.ts';
import { COMM, DANCE, H, PLAZA, R, T, at, clamp, pal, pick, rand } from '../world/terrain.ts';
import { brewC, chimneys } from '../world/village.ts';
import { angWrap, handW } from './anim.ts';
import { faes, gladePt, offers, wants, type Fae } from './fae.ts';
import { G } from '../state.ts';

/** Walk f toward (tx, tz) at speed sp; true once it's there. */
function faeMove(f: Fae, tx: number, tz: number, dt: number, sp: number): boolean {
  const o = f.g.position,
    dx = tx - o.x,
    dz = tz - o.z,
    l = Math.hypot(dx, dz);
  if (l < 0.12) return true;
  f.yaw += angWrap(Math.atan2(dx, dz) - f.yaw) * Math.min(1, dt * 5);
  const s = Math.min(sp * dt, l);
  o.x += Math.sin(f.yaw) * s;
  o.z += Math.cos(f.yaw) * s;
  f.phase = (f.phase || 0) + dt * sp * 7;
  return false;
}
export function updFae(dt: number, t: number): void {
  const pp = camera.position;
  faes.forEach((f) => {
    const o = f.g.position;
    const dP = Math.hypot(pp.x - o.x, pp.z - o.z);
    let moving = false,
      armL = 0.15,
      armR = 0.15,
      armXL = 0,
      armXR = 0,
      flap = 5,
      amp = 0.35,
      headX = 0,
      seated = false;
    f.st += dt;
    if (f.role === 'dance') {
      const fa = (f.a ?? 0) + dt * 0.55;
      f.a = fa;
      const r = 2.3 + 0.25 * Math.sin(t * 1.3 + f.ph);
      o.x = DANCE[0] + Math.cos(fa) * r;
      o.z = DANCE[1] + Math.sin(fa) * r;
      const hov = Math.pow(Math.max(0, Math.sin(t * 0.7 + f.ph * 3)), 8) * 0.9;
      o.y = H(o.x, o.z) + hov + Math.abs(Math.sin(t * 4 + f.ph)) * 0.07;
      if (Math.sin(t * 0.37 + f.ph * 5) > 0.96) f.spin += dt * 9;
      f.yaw = Math.atan2(-Math.sin(fa), Math.cos(fa)) + f.spin;
      moving = true;
      f.phase = (f.phase || 0) + dt * 5;
      armL = armR = 2.4 + Math.sin(t * 4 + f.ph) * 0.45;
      flap = hov > 0.05 ? 30 : 7;
      amp = hov > 0.05 ? 0.6 : 0.35;
    } else if (f.role === 'commune') {
      seated = true;
      const pu = 0.5 + 0.5 * Math.sin(t * 0.6);
      armL = armR = 1.1 + pu * 1.5;
      headX = 0.35 - pu * 0.7;
      flap = 1.3;
      amp = 0.55;
    } else if (f.role === 'vendor') {
      const s = f.stall;
      if (!s) throw new Error('a vendor without a stall');
      const c = s.busy;
      f.yaw = Math.PI / 2;
      if (c && c.state === 'trade') {
        const k = c.st;
        armXR = k > 1.2 && k < 3.8 ? -1.3 : -0.4;
        armXL = k < 1.2 ? -0.6 + Math.sin(t * 6) * 0.3 : -0.2;
        headX = k > 3.8 ? 0.4 : 0;
      } else {
        armXL = -0.3 + Math.sin(t * 0.8 + f.ph) * 0.1;
        armXR = -0.3;
      }
    } else if (f.role === 'cust') {
      if (f.state === 'idle') {
        f.wait -= dt;
        if (f.wait <= 0) {
          const r = R();
          if (r < 0.6) {
            f.tStall = pick(stalls);
            f.state = 'go';
            const q = f.tStall.busy ? 1.1 : 0;
            f.tgt = [f.tStall.cp.x + q, f.tStall.cp.z + rand(-0.3, 0.3) * (q ? 1 : 0)];
          } else if (r < 0.8) {
            const a = R() * 6.28;
            f.state = 'go';
            f.tStall = null;
            f.tgt = [DANCE[0] + Math.cos(a) * 4.4, DANCE[1] + Math.sin(a) * 4.4];
          } else {
            f.state = 'go';
            f.tStall = null;
            f.tgt = gladePt();
          }
        }
      } else if (f.state === 'go') {
        const tg = f.tgt;
        if (!tg) throw new Error('a fairy walking nowhere');
        if (faeMove(f, tg[0], tg[1], dt, 0.85)) {
          if (f.tStall) {
            if (!f.tStall.busy && Math.hypot(o.x - f.tStall.cp.x, o.z - f.tStall.cp.z) < 0.3) {
              f.tStall.busy = f;
              f.state = 'trade';
              f.st = 0;
              f.offer = pick(offers);
              f.want = pick(wants);
            } else if (!f.tStall.busy) {
              f.tgt = [f.tStall.cp.x, f.tStall.cp.z];
            } else {
              f.state = 'idle';
              f.wait = rand(1, 3);
              if (R() < 0.5) f.tStall = null;
            }
          } else {
            f.state = 'idle';
            f.wait = rand(3, 8);
            if (f.tgt && Math.hypot(f.tgt[0] - DANCE[0], f.tgt[1] - DANCE[1]) < 5)
              f.yaw = Math.atan2(DANCE[0] - o.x, DANCE[1] - o.z);
          }
        } else moving = true;
      } else if (f.state === 'trade') {
        const s = f.tStall,
          v = s?.vendor,
          k = f.st;
        if (!s || !v) throw new Error('trading without a stall');
        f.yaw = -Math.PI / 2;
        armXR = k > 1.2 && k < 3.8 ? -1.3 : -0.3;
        armXL = k < 1.2 ? -0.6 + Math.sin(t * 5 + 1) * 0.3 : -0.2;
        headX = k > 3.8 ? 0.4 : 0;
        const [ta, tb] = s.tok;
        if (k > 1.2 && k < 2.5) {
          const u = (k - 1.2) / 1.3,
            a = handW(f, 1),
            b = handW(v, 1);
          ta.visible = true;
          ta.position.lerpVectors(a, b, u);
          ta.position.y += Math.sin(u * Math.PI) * 0.25;
        } else ta.visible = false;
        if (k > 2.5 && k < 3.8) {
          const u = (k - 2.5) / 1.3,
            a = handW(v, 1),
            b = handW(f, 1);
          tb.visible = true;
          tb.position.lerpVectors(a, b, u);
          tb.position.y += Math.sin(u * Math.PI) * 0.25;
        } else tb.visible = false;
        if (k > 4.6) {
          s.busy = null;
          f.state = 'go';
          f.tStall = null;
          f.tgt = gladePt();
          f.last = 'just traded ' + f.offer + ' for ' + f.want;
        }
      }
    }
    const L = f.legs;
    if (seated) {
      o.y = H(o.x, o.z) - 0.37;
      L[0].rotation.x = L[1].rotation.x = -1.45;
      L[0].rotation.z = -0.3;
      L[1].rotation.z = 0.3;
    } else {
      if (f.role !== 'dance') o.y = H(o.x, o.z);
      const sw = moving ? Math.sin(f.phase ?? 0) : 0;
      L[0].rotation.x = sw * 0.6;
      L[1].rotation.x = -sw * 0.6;
      if (moving && f.role !== 'dance') {
        armXL = -sw * 0.4;
        armXR = sw * 0.4;
      }
    }
    f.arms[0].rotation.z = -armL;
    f.arms[1].rotation.z = armR;
    f.arms[0].rotation.x = armXL;
    f.arms[1].rotation.x = armXR;
    f.g.rotation.y = f.yaw;
    f.body.position.y = moving ? Math.abs(Math.cos(f.phase || 0)) * 0.03 : Math.sin(t * 1.6 + f.ph) * 0.01;
    let hy = 0;
    if (dP < 4.5 && f.role !== 'dance' && f.role !== 'commune')
      hy = clamp(angWrap(Math.atan2(pp.x - o.x, pp.z - o.z) - f.yaw), -1.2, 1.2);
    f.head.rotation.y += (hy - f.head.rotation.y) * Math.min(1, dt * 4);
    f.head.rotation.x += (headX - f.head.rotation.x) * Math.min(1, dt * 3);
    f.wings.forEach(([p, s], i) => (p.rotation.y = -s * (0.45 + Math.sin(t * flap + f.ph + i * 0.3) * amp)));
    if (dP < 1 && f.role === 'cust' && f.state !== 'trade') {
      o.x += ((o.x - pp.x) / dP) * dt * 0.6;
      o.z += ((o.z - pp.z) / dP) * dt * 0.6;
    }
    dpush(o.x, o.y + 0.65, o.z, f.dress.r * 0.25, f.dress.g * 0.25, f.dress.b * 0.25, 0.9);
  });
  // psychedelic bonfire and communing motes
  const fc = pal(t * 0.06);
  fireC.setRGB(0.6 + fc[0] * 0.8, 0.35 + fc[1] * 0.6, 0.15 + fc[2] * 0.6);
  for (let i = 0; i < 46; i++) {
    const l = (t * 0.75 + (i / 46) * 7.3) % 1,
      h = t * 0.06 + l * 0.35 + i * 0.013,
      c = pal(h),
      k = (1 - l) * 1.6;
    dpush(
      fireP.x + Math.sin(i * 7.3 + t * 2) * 0.28 * (1 - l),
      fireP.y - 0.25 + l * 1.8,
      fireP.z + Math.cos(i * 5.1 + t * 1.7) * 0.28 * (1 - l),
      c[0] * k + 0.3 * (1 - l),
      c[1] * k * 0.8,
      c[2] * k * 0.7,
      0.55 * (1 - l) + 0.12,
    );
  }
  const oc = pal(t * 0.08);
  orbC.setRGB(oc[0] * 1.5, oc[1] * 1.5, oc[2] * 1.5);
  orb.position.y = H(...COMM) + 1 + Math.sin(t * 0.6) * 0.15;
  orb.scale.setScalar(1 + 0.15 * Math.sin(t * 0.6));
  for (let i = 0; i < 34; i++) {
    const l = (t * 0.12 + i / 34) % 1,
      a = i * 2.4 + t * 0.5,
      r = 1.6 * (1 - l) + 0.15,
      c = pal(i / 34 + t * 0.05);
    dpush(
      COMM[0] + Math.cos(a) * r,
      orb.position.y - 0.6 + l * 5,
      COMM[1] + Math.sin(a) * r,
      c[0] * 0.6 * (1 - l),
      c[1] * 0.6 * (1 - l),
      c[2] * 0.6 * (1 - l),
      0.18,
    );
  }
  // chimney smoke and brew bubbles
  chimneys.forEach((c, ci) => {
    if (c instanceof T.Mesh) {
      c.rotation.x = Math.sin(t * 1.3 + (c.userData.ph as number)) * 0.25;
      return;
    }
    for (let i = 0; i < 5; i++) {
      const l = (t * 0.22 + i / 5 + ci * 0.13) % 1;
      dpush(
        c.x + Math.sin(t * 0.5 + i) * l * 0.5,
        c.y + l * 3,
        c.z + l * 0.6,
        0.18 * (1 - l),
        0.12 * (1 - l),
        0.28 * (1 - l),
        0.5 + l * 1.2,
      );
    }
  });
  for (let i = 0; i < 10; i++) {
    const l = (t * 0.9 + i / 10) % 1;
    dpush(
      PLAZA[0] + Math.sin(i * 3.1) * 0.25,
      H(...PLAZA) + 0.78 + l * 0.5,
      PLAZA[1] + Math.cos(i * 4.7) * 0.25,
      0.1 * (1 - l),
      0.9 * (1 - l),
      0.25 * (1 - l),
      0.18,
    );
  }
  const pc = pal(t * 0.05 + 0.5);
  brewC.setRGB(0.3 + pc[0] * 0.4, 2.2, 0.5 + pc[2] * 0.6);
  if (soundOn) {
    const dD = Math.hypot(pp.x - DANCE[0], pp.z - DANCE[1]);
    if (dD < 16 && t > G.danceT) {
      G.danceT = t + 0.3;
      const sc = [392, 440, 523, 587, 659, 784, 880];
      const pat = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 4];
      const n = at(pat, G.danceI++ % pat.length);
      if (R() < 0.9) pluck(at(sc, n), 0.06 * Math.exp(-dD / 6), panOf(fireP));
      if (G.danceI % 4 === 0) noise(0.15, 180, 1, 0.05 * Math.exp(-dD / 6), panOf(fireP));
    }
    if (humG && actx && G.frame % 10 === 0)
      humG.gain.setTargetAtTime(
        0.12 * Math.exp(-Math.hypot(pp.x - COMM[0], pp.z - COMM[1]) / 4),
        actx.currentTime,
        0.3,
      );
  }
}
