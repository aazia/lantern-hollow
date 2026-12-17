// The ponds' still water (content/world/ponds.json; the dish itself is carved in src/core/ponds.ts). Dark glassy water,
// painted like the river but still: near-black at the centre, a little lighter only where it is very shallow, with the
// haze as a sheen toward the horizon. No mirror (the river's is rendered for the river's own plane): the glows nearby
// (mushrooms, flowers, the fire) show as soft rippled highlights where their reflections would fall. The surface
// fades out over its last few centimetres of depth, so it meets the (wet, mossy) ground softly. A few reeds stand at
// the rim and pads float near it. Placed from a hash of the position, never the world's seeded stream.
import type * as THREE from 'three';
import { FOG, scene, uT } from '../render/renderer.ts';
import { glowPts } from '../render/materials.ts';
import { PONDS } from '../core/terrain.ts';
import { POND_REACH, pondPlace, type Pond } from '../core/ponds.ts';
import { C, H, T } from './terrain.ts';

const SIDES = 96,
  RINGS = 20,
  /** Highlights: the brightest glows within this many metres. */
  LIGHT_R = 16,
  LIGHTS = 8;

const hash = (x: number, z: number, k: number): number => {
  const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The ellipse's radius along bearing `b` (pond frame). */
const radius = (p: Pond, b: number): number =>
  1 / Math.sqrt(Math.cos(b) ** 2 / (p.a * p.a) + Math.sin(b) ** 2 / (p.b * p.b));

/** How far past the rim the water reaches at bearing `b` (pond frame): 0.3 m, out to 1 m along the wading gap. */
function reach(p: Pond, b: number): number {
  const off = Math.atan2(Math.sin(b - p.gap.angle), Math.cos(b - p.gap.angle));
  const side = Math.abs(Math.sin(off)) * radius(p, p.gap.angle);
  const g = Math.abs(off) < Math.PI / 2 ? 1 - Math.min(1, Math.max(0, (side - p.gap.half) / 0.5)) : 0;
  return 0.3 + (POND_REACH - 0.3) * g * g * (3 - 2 * g);
}

/** The surface: rings out to the rim and past it, each vertex knowing the water's depth there (for the soft edge). */
function surface(p: Pond): THREE.BufferGeometry {
  const pos: number[] = [],
    depth: number[] = [],
    idx: number[] = [];
  const c0 = Math.cos(p.rotY),
    s0 = Math.sin(p.rotY);
  const add = (lx: number, lz: number) => {
    pos.push(lx, 0, lz);
    depth.push(p.water - H(p.x + lx * c0 + lz * s0, p.z - lx * s0 + lz * c0));
  };
  add(0, 0);
  for (let r = 1; r <= RINGS; r++)
    for (let i = 0; i < SIDES; i++) {
      const b = (i / SIDES) * Math.PI * 2,
        R = radius(p, b),
        f = r / RINGS;
      // the inner 70% of the rings reach 85% of the way to the rim; the rest bunch up over the edge, where depth
      // changes fast, out to the water's reach past the rim
      const d = f <= 0.7 ? (f / 0.7) * 0.85 * R : 0.85 * R + ((f - 0.7) / 0.3) * (0.15 * R + reach(p, b));
      add(Math.cos(b) * d, Math.sin(b) * d);
    }
  const at = (r: number, i: number) => 1 + (r - 1) * SIDES + (i % SIDES);
  for (let i = 0; i < SIDES; i++) idx.push(0, at(1, i + 1), at(1, i));
  for (let r = 1; r < RINGS; r++)
    for (let i = 0; i < SIDES; i++) {
      const a = at(r, i),
        b = at(r, i + 1),
        c = at(r + 1, i),
        d = at(r + 1, i + 1);
      idx.push(a, b, d, a, d, c);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('aDepth', new T.Float32BufferAttribute(depth, 1));
  g.setIndex(idx);
  return g;
}

/** The brightest glows near the pond, mirrored in its surface, and their colours. */
function nearLights(p: Pond): { pos: THREE.Vector3[]; col: THREE.Vector3[] } {
  const near = glowPts
    .map((g) => ({ g, d: Math.hypot(g[0] - p.x, g[2] - p.z), w: (g[3] + g[4] + g[5]) * g[6] }))
    .filter((e) => e.d < LIGHT_R && e.g[1] > p.water)
    .sort((a, b) => b.w / (1 + b.d * 0.2) - a.w / (1 + a.d * 0.2))
    .slice(0, LIGHTS);
  const pos = near.map((e) => new T.Vector3(e.g[0], 2 * p.water - e.g[1], e.g[2]));
  const col = near.map((e) => new T.Vector3(e.g[3], e.g[4], e.g[5]));
  while (pos.length < LIGHTS) {
    pos.push(new T.Vector3(0, -1000, 0));
    col.push(new T.Vector3(0, 0, 0));
  }
  return { pos, col };
}

function material(p: Pond): THREE.ShaderMaterial {
  const L = nearLights(p);
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uT, fogC: { value: FOG }, lP: { value: L.pos }, lC: { value: L.col } },
    vertexShader: `attribute float aDepth;varying vec3 vW;varying float vD;void main(){vD=aDepth;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uT;uniform vec3 fogC;uniform vec3 lP[${LIGHTS}];uniform vec3 lC[${LIGHTS}];varying vec3 vW;varying float vD;
float h2(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vW.xz;
vec3 e=cameraPosition-vW;float dist=length(e);vec3 v=e/dist;
float fr=.25+.75*pow(1.-max(v.y,0.),4.);
// dark glass: near-black blue in the deep, a little lighter only where it is very shallow
vec3 c=mix(vec3(.0004,.0016,.006),vec3(.0012,.005,.016),n2(p*.5)*.7);
c=mix(c,vec3(.006,.03,.035),smoothstep(.14,.02,vD)*.7);
// the haze as a sheen toward the horizon
c=mix(c,fogC*.8,fr*.45);
// a faint teal sheen (the look's haze), so it reads as water from above too; stronger at grazing angles
c+=vec3(.011,.05,.056)*(.55+.45*pow(1.-max(v.y,0.),2.));
// the glows nearby as soft rippled highlights, where their mirror images fall
vec2 rip=vec2(n2(p*2.3+uT*.25)-.5,n2(p*2.1-uT*.2+5.)-.5)*.02;
vec3 ray=normalize(normalize(vW-cameraPosition)+vec3(rip.x,0.,rip.y));vec3 hl=vec3(0.);
for(int i=0;i<${LIGHTS};i++){vec3 dl=lP[i]-cameraPosition;float dd=length(dl);
float k=max(dot(ray,dl/dd),0.);hl+=lC[i]*(pow(k,3000.)*.9+pow(k,400.)*.01)*clamp(8./dd,.2,1.);}
c+=min(hl,vec3(.35));
// a few glints, and slow rings of breeze
c+=vec3(.5,.8,1.)*pow(n2(p*3.+uT*.6)*n2(p*2.3-uT*.8),7.)*.35*smoothstep(25.,4.,dist);
c+=vec3(.2,.5,.8)*smoothstep(.64,.7,n2(p*1.6+vec2(uT*.05,-uT*.04)))*.012;
c=mix(vec3(.002,.012,.022),c,exp(-pow(dist*.012,2.)));
// a soft edge: the water fades out over its last few centimetres of depth
gl_FragColor=vec4(c,smoothstep(0.,.07,vD));}`,
  });
}

/** Reeds in clumps on the rim (not across the wading gap) and pads floating near it. */
function edges(p: Pond): void {
  const reeds: THREE.Matrix4[] = [],
    pads: THREE.Matrix4[] = [];
  const q = new T.Quaternion();
  for (let i = 0; i < 46; i++) {
    const b = hash(p.x, p.z, i) * Math.PI * 2;
    const off = Math.abs(Math.atan2(Math.sin(b - p.gap.angle), Math.cos(b - p.gap.angle)));
    if (off < 0.75 || hash(p.x, p.z, i + 300) < 0.35) continue;
    const R = radius(p, b) - 0.15 + hash(p.x, p.z, i + 100) * 0.4,
      lx = Math.cos(b) * R,
      lz = Math.sin(b) * R,
      x = p.x + lx * Math.cos(p.rotY) + lz * Math.sin(p.rotY),
      z = p.z - lx * Math.sin(p.rotY) + lz * Math.cos(p.rotY);
    if (pondPlace(p, x, z).out > 0.4) continue;
    const h = 0.45 + hash(p.x, p.z, i + 200) * 0.55;
    // leaning a little out over the bank
    q.setFromAxisAngle(new T.Vector3(-Math.sin(b), 0, Math.cos(b)), 0.08 + hash(p.x, p.z, i + 400) * 0.12);
    reeds.push(
      new T.Matrix4().compose(new T.Vector3(x, H(x, z) + h / 2 - 0.05, z), q.clone(), new T.Vector3(1, h, 1)),
    );
  }
  for (let i = 0; i < 24; i++) {
    const b = hash(p.x, p.z, i + 500) * Math.PI * 2,
      R = radius(p, b) - 0.15 - hash(p.x, p.z, i + 550) * 1.05,
      lx = Math.cos(b) * R,
      lz = Math.sin(b) * R,
      x = p.x + lx * Math.cos(p.rotY) + lz * Math.sin(p.rotY),
      z = p.z - lx * Math.sin(p.rotY) + lz * Math.cos(p.rotY);
    if (p.water - H(x, z) < 0.12) continue;
    const r = 0.16 + hash(p.x, p.z, i + 700) * 0.14;
    q.setFromAxisAngle(new T.Vector3(0, 1, 0), hash(p.x, p.z, i + 600) * 6.283);
    pads.push(
      new T.Matrix4().compose(new T.Vector3(x, p.water + 0.008, z), q.clone(), new T.Vector3(r, 1, r)),
    );
  }
  const reedI = new T.InstancedMesh(
    new T.ConeGeometry(0.025, 1, 5, 1),
    new T.MeshLambertMaterial({ color: C('#2f6a34'), emissive: C('#0a2414') }),
    reeds.length,
  );
  reeds.forEach((r, i) => reedI.setMatrixAt(i, r));
  // a pad: a flat disc with its notch
  const padI = new T.InstancedMesh(
    new T.CircleGeometry(1, 14, 0.35, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({ color: C('#2c5a30'), emissive: C('#081c10'), side: T.DoubleSide }),
    pads.length,
  );
  pads.forEach((r, i) => padI.setMatrixAt(i, r));
  reedI.name = `pond-reeds:${p.id}`;
  padI.name = `pond-pads:${p.id}`;
  scene.add(reedI, padI);
}

/** Needs the glows gathered (after initGlade1), and adds none of its own. */
export function initPonds1(): void {
  for (const p of PONDS) {
    const m = new T.Mesh(surface(p), material(p));
    m.name = `pond:${p.id}`;
    m.position.set(p.x, p.water, p.z);
    m.rotation.y = p.rotY;
    m.renderOrder = 1;
    scene.add(m);
    edges(p);
  }
}
