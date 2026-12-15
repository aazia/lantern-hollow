// Runtime creature assembler (assets §18.3a): genome JSON + body-plan kit -> a living,
// animated creature. No new model files for new species: everything comes from the kit.
//
// Kit files (tools/blender/plans/<plan>.py -> kit-<plan>.glb) hold, per body plan:
//   body          skinned, with skeleton morphs (long, girth, legs, ...); a baked detail map
//                 (R ambient occlusion, G painted edge light, B belly mask) and a normal map
//   coat:*, layer:*   skinned layers that morph with the body; per-vertex _root/_rand/_region
//                 let us set density and length here
//   part:*        rigid parts in socket space (+Y out of the surface, +Z forward), whose
//                 material names ("slot:<name>") say which palette colour tints them
//   extras.kit    bone and socket morph deltas, feet drop, clip names (Blender axes)
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { painted } from '../art/painted.js';
import { sanitizeGenome } from './schema.js';

const kits = new Map();
const san = (s) => s.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, ''); // three.js node-name sanitising
const b2t = (v) => new THREE.Vector3(v[0], v[2], -v[1]); // Blender (Z up) -> glTF/three (Y up)

/** Load (once) the kit for a body plan. */
export async function loadKit(plan, loader, base = 'assets/src/models/creatures/') {
  if (kits.has(plan)) return kits.get(plan);
  const p = loader.loadAsync(`${base}kit-${plan}.glb`).then((g) => {
    let info = null, armature = null;
    g.scene.traverse((o) => { if (o.userData && o.userData.kit) { info = JSON.parse(o.userData.kit); armature = o; } });
    if (!info) throw new Error(`kit-${plan}: no kit extras`);
    const byName = {};
    g.scene.traverse((o) => { if (o.name) byName[o.name] = byName[o.name] || o; });
    // glTF export converts POSITION to Y-up but not custom attributes: bring _root along
    g.scene.traverse((o) => {
      const r = o.geometry?.attributes?._root; if (!r) return;  // runs once per kit load
      for (let i = 0; i < r.count; i++) { const y = r.getY(i), z = r.getZ(i); r.setY(i, z); r.setZ(i, -y); }
      r.needsUpdate = true;
    });
    return { plan, gltf: g, info, armature, byName };
  });
  kits.set(plan, p);
  return p;
}

const PATTERNS = { none: 0, stripes: 1, spots: 2, rosettes: 3, bands: 4, freckles: 5, plates: 6 };

const GLSL_NOISE = /* glsl */`
  vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  vec2 vor(vec3 p){ vec3 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(x, y, z); vec3 r = g + h33(i + g) - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    return vec2(sqrt(d1), sqrt(d2)); }
  float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float a = h33(i).x, b = h33(i + vec3(1,0,0)).x, c = h33(i + vec3(0,1,0)).x, d = h33(i + vec3(1,1,0)).x;
    float e = h33(i + vec3(0,0,1)).x, f2 = h33(i + vec3(1,0,1)).x, g = h33(i + vec3(0,1,1)).x, h = h33(i + vec3(1,1,1)).x;
    return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(e,f2,f.x), mix(g,h,f.x), f.y), f.z); }
  float patternAt(int kind, vec3 p, float sc){
    vec3 q = p * sc; float w = vn(q * 1.7) * .6;
    if (kind == 1) return smoothstep(.35, .65, .5 + .5 * sin(q.z * 6.2831 + w * 4.));             // stripes across the body
    if (kind == 2) { vec2 v = vor(q * 1.3); return 1. - smoothstep(.18, .32, v.x + w * .1); }    // spots
    if (kind == 3) { vec2 v = vor(q * 1.1); float r = v.x + w * .1; return smoothstep(.2, .26, r) * (1. - smoothstep(.34, .42, r)); } // rosettes
    if (kind == 4) return smoothstep(.4, .6, .5 + .5 * sin(q.x * 6.2831 + w * 3.));              // bands along the body
    if (kind == 5) return smoothstep(.78, .86, vn(q * 4.) + w * .2);                              // freckles
    if (kind == 6) { vec2 v = vor(q * 1.2); return 1. - smoothstep(0., .08, v.y - v.x); }         // plate seams
    return 0.; }`;

/** The body's material: palette + pattern over the baked detail map, in the painted look. */
function bodyMaterial(src, g) {
  const m = new THREE.MeshLambertMaterial({ map: src.map, normalMap: src.normalMap || null });
  const P = g.palette, u = {
    uBack: { value: new THREE.Color(P.back) }, uBelly: { value: new THREE.Color(P.belly) }, uPat: { value: new THREE.Color(P.pattern) },
    uPatKind: { value: PATTERNS[g.pattern.type] ?? 0 }, uPatScale: { value: g.pattern.scale }, uPatAmt: { value: g.pattern.contrast },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest; uniform vec3 uBack, uBelly, uPat; uniform int uPatKind; uniform float uPatScale, uPatAmt;
        ${GLSL_NOISE}`)
      .replace('#include <map_fragment>', `
        vec4 det = texture2D(map, vMapUv);  // R ao, G edge light, B belly
        vec3 base = mix(uBack, uBelly, smoothstep(.15, .7, det.b));
        float pat = patternAt(uPatKind, vRest, uPatScale) * uPatAmt * (1. - .8 * smoothstep(.2, .7, det.b));
        base = mix(base, uPat, pat);
        base *= .42 + .58 * det.r;
        base *= 1. + det.g * .55;  // painted edge light, relative to the creature's own colour
        diffuseColor.rgb *= base;`);
  };
  m.customProgramCacheKey = () => 'creatureBody';
  return painted(m, { top: .35, selfLit: .35, rim: .4, shade: '#2a2350' });
}

/** Coats and layers: density and length set here from the per-vertex attributes. */
function layerMaterial(src, colour, { density = 1, length = 1, regionMin = -1, under = null } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: new THREE.Color(colour), vertexColors: true, alphaTest: src.map ? .5 : 0, side: THREE.DoubleSide });
  const u = { uDensity: { value: density }, uLen: { value: length }, uRegionMin: { value: regionMin }, uUnder: { value: new THREE.Color(under || colour) }, uCoat: { value: new THREE.Color(colour) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _root; attribute float _rand; attribute float _region; uniform float uDensity, uLen, uRegionMin; varying float vRegion;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed = _root + (position - _root) * uLen;
        if (_rand > uDensity || _region < uRegionMin) transformed = _root;  // strand switched off: collapse it
        vRegion = _region;`);
    // strands on the underside take the belly colour (pale breast feathers, belly fur)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRegion; uniform vec3 uUnder, uCoat;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(uUnder, uCoat, smoothstep(-.55, .15, vRegion)) / max(uCoat, vec3(.001));');
  };
  m.customProgramCacheKey = () => 'creatureLayer';
  return painted(m, { top: .3, selfLit: .4, rim: .35, shade: '#2a2350' });
}

/** Wings: a mask painting (R value root->edge, G leading edge, B eyespot rings, A shape)
 *  coloured from the palette: back at the root, belly at the edge, accent, pattern. */
function wingMaterial(src, g) {
  const P = g.palette;
  const m = new THREE.MeshLambertMaterial({ map: src.map, alphaTest: .5, side: THREE.DoubleSide });
  const u = { uRoot: { value: new THREE.Color(P.back) }, uEdge: { value: new THREE.Color(P.belly) }, uLead: { value: new THREE.Color(P.accent) }, uRing: { value: new THREE.Color(P.pattern) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRoot, uEdge, uLead, uRing;')
      .replace('#include <map_fragment>', `
        vec4 wm = texture2D(map, vMapUv);
        vec3 wc = mix(uRoot, uEdge, smoothstep(.45, 1., wm.r)) * (.6 + .4 * wm.r);
        wc = mix(wc, uLead, wm.g * .9);
        wc = mix(wc, uRing, wm.b * .92);
        diffuseColor.rgb *= wc; diffuseColor.a *= wm.a;`);
  };
  m.customProgramCacheKey = () => 'creatureWing';
  return painted(m, { top: .3, selfLit: .45, rim: .5, shade: '#2a2350' });
}

function slotOf(name) { const m = /^slot:([a-z]+)/.exec(name || ''); return m ? m[1] : null; }

function partMaterial(src, g, own) {
  const slot = slotOf(src.name) || 'back', P = own && !/glow|white|eye|wing/.test(slotOf(src.name) || '') ? { ...g.palette, back: own, belly: own, accent: own, coat: own, pattern: own } : g.palette;
  if (slot === 'wing') return wingMaterial(src, g);
  const col = { back: P.back, belly: P.belly, accent: P.accent, coat: P.coat, pattern: P.pattern, bone: '#ece4d8', dark: '#1a1418', eye: P.eye || '#ffffff', white: '#ffffff', glow: P.glow, glow2: P.glow2 || P.glow, eyeglow: P.eyeGlow || P.glow }[slot] || P.back;
  if (slot === 'glow' || slot === 'glow2' || slot === 'eyeglow' || slot === 'white') {
    const k = slot === 'white' ? 1.4 : 1 + 1.6 * g.glow.strength;
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), vertexColors: true, toneMapped: false });
  }
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: new THREE.Color(slot === 'eye' && !P.eye ? '#ffffff' : col), vertexColors: true,
    alphaTest: src.alphaTest || (src.transparent ? .5 : 0), side: THREE.DoubleSide });
  return painted(m, { top: .35, selfLit: .4, rim: .4, shade: '#2a2350' });
}

const FWD = new THREE.Vector3(), UP = new THREE.Vector3(), X = new THREE.Vector3();
function socketMatrix(pos, normal, fwd) {
  UP.copy(normal).normalize();
  FWD.copy(fwd).addScaledVector(UP, -fwd.dot(UP)).normalize();
  if (FWD.lengthSq() < 1e-6) FWD.set(0, 0, 1);
  X.crossVectors(UP, FWD).normalize();
  return new THREE.Matrix4().makeBasis(X, UP, FWD).setPosition(pos);
}

/** Build a creature from a genome. Returns { object, mixer, clips, play(name), genome }. */
export async function buildCreature(genomeIn, loader, opts = {}) {
  const g = sanitizeGenome(genomeIn);
  const kit = await loadKit(g.plan, loader, opts.base);
  const { info } = kit;
  // clone the armature and the skinned meshes we need (body + chosen layers)
  const root = cloneSkinned(kit.armature);  // the armature node holds the bones and the skinned meshes
  // a bone and the body mesh can share a name ('body'); the loader then calls the bone 'body_1'.
  // Give the mesh its own name and the bones their kit names back (clip tracks are remapped below).
  const renamed = {};
  root.traverse((o) => { if (o.isSkinnedMesh && o.name === 'body') o.name = 'bodyskin'; });
  const boneNames = new Set(); root.traverse((o) => { if (o.isBone) boneNames.add(o.name); });
  root.traverse((o) => {
    const m = o.isBone && /^(.*)_(\d+)$/.exec(o.name);
    if (m && !boneNames.has(m[1]) && (info.bones[info.morphs[0]]?.[m[1]] || Object.values(info.sockets).some((s) => s.bone === m[1]) || m[1] === 'body')) { renamed[o.name] = m[1]; o.name = m[1]; }
  });
  const keep = new Set(['bodyskin', ...g.coats.map((c) => san('coat:' + c.type)), ...g.layers.map((l) => san('layer:' + l.type))]);
  const drop = [];
  root.traverse((o) => { if ((o.isMesh || o.isGroup) && o.parent === root && o.name && !keep.has(o.name) && !o.isBone && o.type !== 'Bone') drop.push(o); });
  drop.forEach((o) => o.removeFromParent());
  const weights = g.morphs;
  // 1. morph the body and its layers
  root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.morphTargetDictionary) return;
    for (const [k, i] of Object.entries(o.morphTargetDictionary)) o.morphTargetInfluences[i] = weights[k] || 0;
  });
  // 2. move the bones' rest positions with the same morphs, then rebind the skin
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  root.updateMatrixWorld(true);
  const restWorld = {}, restLocal = {};
  for (const [n, b] of Object.entries(bones)) { restWorld[n] = b.getWorldPosition(new THREE.Vector3()); restLocal[n] = b.position.clone(); }
  const target = {};
  const order = []; root.traverse((o) => { if (o.isBone) order.push(o); });  // parents first
  for (const b of order) {
    const n = b.name, p = restWorld[n].clone();
    const own = Object.keys(info.bones).some((m) => info.bones[m]?.[n]);
    if (own) { for (const [m, w] of Object.entries(weights)) { const d = info.bones[m]?.[n]; if (d && w) p.addScaledVector(b2t(d[0]), w); } }
    else if (b.parent?.isBone && target[b.parent.name]) p.add(target[b.parent.name]).sub(restWorld[b.parent.name]);  // e.g. frond bones ride the head
    target[n] = p;
  }
  for (const b of order) {
    b.parent.updateMatrixWorld(true);
    b.position.copy(b.parent.worldToLocal(target[b.name].clone()));
    b.updateMatrixWorld(true);
  }
  root.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.calculateInverses(); o.bind(o.skeleton, o.matrixWorld); } });
  // 3. materials
  root.traverse((o) => {
    if (!o.isMesh) return;
    const top = o.parent === root ? o : o.parent;
    if (top.name === 'bodyskin' || o.name === 'bodyskin') o.material = bodyMaterial(o.material, g);
    else {
      const coat = g.coats.find((c) => san('coat:' + c.type) === top.name);
      const layer = g.layers.find((l) => san('layer:' + l.type) === top.name);
      const spec = coat || layer || {};
      const colour = coat ? (g.palette.coat || g.palette.back) : layer?.type === 'teeth' ? '#ece4d8' : g.palette.accent;
      o.material = layerMaterial(o.material, colour, { density: spec.density ?? 1, length: spec.length ?? 1, regionMin: spec.regionMin ?? -1, under: coat ? g.palette.belly : null });
    }
    o.frustumCulled = false;
  });
  // 4. parts at sockets
  const glowMeshes = [];
  const expand = (sock) => (info.sockets[sock] ? [sock] : Object.keys(info.sockets).filter((s) => s.startsWith(sock) && /^(?:[LR]|\d[LR])$/.test(s.slice(sock.length))));
  for (const p of g.parts) {
    // a part's pieces: 'part:<type>' at the genome's socket, 'part:<type>@<socket>' pinned to another
    // socket (a lure's bulb, a hindwing), each with an optional ':glow' twin
    const re = new RegExp('^part' + san(p.type) + '(?:@([A-Za-z0-9_]+?))?(glow)?$');
    const pieces = Object.keys(kit.byName).map((k) => [k, re.exec(k)]).filter(([, m]) => m);
    for (const [key, m] of pieces) for (const sname of expand(m[1] || p.socket)) {
      const s = info.sockets[sname]; const bone = bones[s.bone]; if (!bone) continue;
      const pos = b2t(s.pos); for (const [mm, w] of Object.entries(weights)) { const d = s.morph?.[mm]; if (d && w) pos.addScaledVector(b2t(d), w); }
      const M = socketMatrix(pos, b2t(s.normal), b2t(s.fwd));
      {
        const suffix = m[2] || '';
        const src = kit.byName[key];
        const inst = src.clone(true);
        inst.traverse((o) => { if (o.isMesh) { o.material = partMaterial(o.material, g, p.colour); o.frustumCulled = false; if (suffix) glowMeshes.push(o); } });
        const holder = new THREE.Object3D();
        holder.matrixAutoUpdate = true;
        bone.updateMatrixWorld(true);
        const local = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(M);
        local.decompose(holder.position, holder.quaternion, holder.scale);
        inst.position.set(0, 0, 0); inst.quaternion.identity();
        const k = p.scale ?? 1; inst.scale.set(sname.endsWith('L') && p.mirror !== false ? -k : k, k, k);
        holder.add(inst); bone.add(holder);
      }
    }
  }
  // 5. stand on the ground whatever the legs morph did; overall size
  let drop2 = 0; for (const [m, w] of Object.entries(weights)) drop2 += (info.feetDrop?.[m] || 0) * w;
  const body = new THREE.Group(); body.add(root); root.position.y = -drop2;
  body.scale.setScalar(g.size / (info.neutralLength || 1.75));  // size = body length
  // 6. motion: the kit's clips, with bone translation tracks re-based on the morphed rest
  const mixer = new THREE.AnimationMixer(root), clips = {};
  for (const c of kit.gltf.animations) {
    const cc = c.clone();
    for (const tr of cc.tracks) { const [n0, ...rest] = tr.name.split('.'); if (renamed[n0]) tr.name = [renamed[n0], ...rest].join('.'); }
    for (const tr of cc.tracks) {
      const [bn, prop] = tr.name.split('.');
      if (prop !== 'position' || !restLocal[bn]) continue;
      const a = restLocal[bn], b = bones[bn].position;
      for (let i = 0; i < tr.values.length; i += 3) { tr.values[i] += b.x - a.x; tr.values[i + 1] += b.y - a.y; tr.values[i + 2] += b.z - a.z; }
    }
    clips[cc.name] = cc;
  }
  const speed = g.anim.speed / Math.sqrt(Math.max(.2, g.size / 1.75));
  const play = (name) => { mixer.stopAllAction(); const c = clips[name] || clips.idle || Object.values(clips)[0]; if (!c) return null; const a = mixer.clipAction(c); a.timeScale = speed; a.play(); return a; };
  return { object: body, mixer, clips, play, genome: g, glowMeshes };
}
