// The seeded random stream (call order is behaviour), noise, the terrain height and river, the clearings.
// (Split from the single-file client in P2; behaviour unchanged.)

let T,
  seed,
  R,
  lerp,
  rand,
  clamp,
  pick,
  sstep,
  C,
  V,
  ACCS,
  pal,
  ACC,
  rx,
  rw,
  WY,
  ZMAX,
  SZ,
  SX,
  side,
  bankD,
  inGlade,
  inVillage,
  inClear,
  COMM,
  STALLS,
  DANCE,
  PLAZA,
  bankPt,
  edgeD;
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function vn(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    ux = fx * fx * (3 - 2 * fx),
    uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), ux), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy);
}
export function fbm(x, y) {
  let v = 0,
    a = 0.5;
  for (let i = 0; i < 4; i++) {
    v += a * vn(x, y);
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return v / 0.9375;
}
export function H(x, z) {
  const d = Math.abs(x - rx(z)),
    w = rw(z);
  let h = fbm(x * 0.04 + 10, z * 0.04) * 3.2 - 0.3 + fbm(x * 0.18, z * 0.18) * 0.7;
  h += Math.pow(Math.max(0, d - 26), 1.25) * 0.35;
  return lerp(h, -2.3 - fbm(x * 0.1, z * 0.1) * 0.6, sstep(w + 3.5, w - 0.5, d));
}
export function initTerrain1() {
  T = THREE;
  seed = 20261215;
  R = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  lerp = (a, b, t) => a + (b - a) * t;
  rand = (a, b) => a + (b - a) * R();
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  pick = (a) => a[Math.floor(R() * a.length)];
  sstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  C = (h, m = 1) => new T.Color(h).convertSRGBToLinear().multiplyScalar(m);
  V = (x, y, z) => new T.Vector3(x, y, z);
  // accent palette (decision 2026-12-15: rainbow toned down to teal / violet / coral accents)
  ACCS = [
    [0.3, 0.85, 0.95],
    [0.62, 0.45, 1],
    [1, 0.55, 0.7],
  ];
  pal = (h) => {
    h = (((h % 1) + 1) % 1) * 3;
    const i = Math.floor(h),
      f = h - i,
      a = ACCS[i],
      b = ACCS[(i + 1) % 3];
    return a.map((v, k) => v + (b[k] - v) * f);
  };
  ACC =
    'vec3 acc(float h){h=fract(h)*3.;vec3 a=vec3(.3,.85,.95),b=vec3(.62,.45,1.),c=vec3(1.,.55,.7);return h<1.?mix(a,b,h):h<2.?mix(b,c,h-1.):mix(c,a,h-2.);}';
  rx = (z) => Math.sin(z * 0.045) * 9 + Math.sin(z * 0.013 + 1) * 14;
  rw = (z) => 5.5 + 2.5 * Math.sin(z * 0.031 + 2) + 1.5 * Math.sin(z * 0.07);
  WY = -0.8;
  ZMAX = 140;
  SZ = 118;
  SX = 0;
  SX = rx(SZ) - (rw(SZ) + 3);
  // clearings: the fairy glade (left bank) and the goblin village (right bank)
  side = (s, z, d) => [rx(z) + s * (rw(z) + d), z];
  bankD = (x, z) => Math.abs(x - rx(z)) - rw(z);
  inGlade = (x, z) => z > 84 && z < 110 && x < rx(z) && bankD(x, z) > -0.5 && bankD(x, z) < 15;
  inVillage = (x, z) => z > 59 && z < 83 && x > rx(z) && bankD(x, z) > -0.5 && bankD(x, z) < 14;
  inClear = (x, z) =>
    inGlade(x, z) || inVillage(x, z) || Math.hypot(x - (rx(118) - (rw(118) + 3)), z - 118) < 6;
  COMM = side(-1, 104.5, 3.6);
  STALLS = [side(-1, 99.5, 7.5), side(-1, 95, 10)];
  DANCE = side(-1, 90, 6.8);
  PLAZA = side(1, 70.5, 5);
  bankPt = (dmin, dmax, z0, s0) => {
    let r;
    for (let k = 0; k < 16; k++) {
      const z = z0 ?? rand(-175, 175),
        s = s0 ?? (R() < 0.5 ? -1 : 1);
      const x = rx(z) + s * (rw(z) + rand(dmin, dmax));
      r = [x, z, s];
      if (!inClear(x, z)) break;
    }
    return r;
  };
  edgeD = (z, s) => {
    for (let d = 0; d < 5; d += 0.15) {
      const [x] = side(s, z, d);
      if (H(x, z) > WY + 0.12) return d;
    }
    return 5;
  };
}
export {
  T,
  R,
  lerp,
  rand,
  clamp,
  pick,
  sstep,
  C,
  V,
  pal,
  ACC,
  rx,
  rw,
  WY,
  ZMAX,
  SZ,
  SX,
  side,
  bankD,
  inVillage,
  inClear,
  COMM,
  STALLS,
  DANCE,
  PLAZA,
  bankPt,
  edgeD,
};
