// Materials for assembled kits, all in the painted look (src/art/painted.js), coloured from a
// palette: { back, belly, pattern, accent, coat, glow, glow2?, eye?, eyeGlow? }.
//   bodyMaterial   palette + procedural pattern over the baked detail map
//   layerMaterial  coats and layers: density, length and region set per vertex
//   wingMaterial   painted wing masks coloured from the palette
//   partMaterial   rigid parts by slot ("slot:<name>" material names from the kit)
//   irisMaterial   character eyes: tinted iris, white whites
// Every material takes a look `g` = { palette, pattern: {type, scale, contrast}, glow: {strength} }.
import * as THREE from 'three';
import { painted } from '../art/painted.js';
import { mouthAtlas, mouthCell } from './mouths.js';

const PATTERNS = { none: 0, stripes: 1, spots: 2, rosettes: 3, bands: 4, freckles: 5, plates: 6, marble: 7, patches: 8 };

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
    if (kind == 7) { float m = vn(q * .9 + vec3(vn(q * 1.3) * 2.5, vn(q.yzx * 1.3) * 2.5, 0.));   // marble: warped veins
      return 1. - smoothstep(.04, .14, abs(fract(m * 3.) - .5) * 2. * .5); }
    if (kind == 8) { vec2 v = vor(q * .55 + w * .4); return smoothstep(.62, .5, h33(floor(q * .55 + w * .4 + .5)).y + v.x * .35); } // patches: big soft blotches
    return 0.; }`;

/** Where an individual's pattern sits (its spots, patches and marble differ from its siblings'). */
export function patternOffset(seed = 0) { const k = (Math.abs(seed | 0) % 9973) / 9973; return [k * 37.1, ((k * 7.3) % 1) * 23.7, ((k * 13.9) % 1) * 17.3]; }

/** The body's material: palette + pattern over the baked detail map, in the painted look.
 *  mouth: people only: show a painted mouth (src/assembly/mouths.js) through the body's
 *  mouthUv attribute; material.userData.setMouth(shape) swaps it. */
export function bodyMaterial(src, g, { mouth = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: src.map, normalMap: src.normalMap || null });
  const P = g.palette, u = {
    uBack: { value: new THREE.Color(P.back) }, uBelly: { value: new THREE.Color(P.belly) }, uPat: { value: new THREE.Color(P.pattern) },
    uPatKind: { value: PATTERNS[g.pattern.type] ?? 0 }, uPatScale: { value: g.pattern.scale }, uPatAmt: { value: g.pattern.contrast },
    // per individual (colour forms): where its spots and patches sit, a veilwing's belly marks, a halved moth's other side
    uPatOff: { value: new THREE.Vector3(...patternOffset(g.seed)) }, uMarks: { value: g.bellyMarks ? 1 : 0 },
    uSplit: { value: new THREE.Vector4(...(g.split ? [...new THREE.Color(g.split.back).toArray(), 1] : [0, 0, 0, 0])) },
  };
  if (mouth) {
    u.uMouth = { value: mouthAtlas() }; u.uMouthCell = { value: new THREE.Vector2(...mouthCell('rest')) };
    m.userData.setMouth = (shape) => u.uMouthCell.value.set(...mouthCell(shape));
  }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;' + (mouth ? '\nattribute vec2 mouthUv; varying vec2 vMouth;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;' + (mouth ? '\nvMouth = mouthUv;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest; uniform vec3 uBack, uBelly, uPat, uPatOff; uniform int uPatKind; uniform float uPatScale, uPatAmt, uMarks; uniform vec4 uSplit;
        ${mouth ? 'varying vec2 vMouth; uniform sampler2D uMouth; uniform vec2 uMouthCell;' : ''}
        ${GLSL_NOISE}`)
      .replace('#include <map_fragment>', `
        vec4 det = texture2D(map, vMapUv);  // R ao, G edge light, B belly
        vec3 back = uSplit.w > .5 && vRest.x < 0. ? uSplit.rgb : uBack;  // a halved animal: the other side's colour
        vec3 base = mix(back, uBelly, smoothstep(.15, .7, det.b));
        vec3 pp = vRest + uPatOff;
        float pat = patternAt(uPatKind, pp, uPatScale) * uPatAmt * (1. - .8 * smoothstep(.2, .7, det.b));
        base = mix(base, uPat, pat);
        if (uMarks > .5) base = mix(base, uBack, patternAt(5, pp, 9.) * smoothstep(.3, .7, det.b) * .85);  // freckled belly marks, its own${mouth ? `
        if (all(greaterThan(vMouth, vec2(.01))) && all(lessThan(vMouth, vec2(.99)))) {  // the painted mouth
          vec4 ink = texture2D(uMouth, uMouthCell + vMouth * vec2(.25, 1. / 3.));
          base = mix(base, ink.rgb, ink.a);
        }` : ''}
        base *= .42 + .58 * det.r;
        base *= 1. + det.g * .55;  // painted edge light, relative to the creature's own colour
        diffuseColor.rgb *= base;`);
  };
  m.customProgramCacheKey = () => (mouth ? 'creatureBodyMouth' : 'creatureBody');
  return painted(m, { top: .35, selfLit: .35, rim: .4, shade: '#2a2350' });
}

/** Coats and layers: density and length set here from the per-vertex attributes. */
export function layerMaterial(src, colour, { density = 1, length = 1, regionMin = -1, under = null, patches = null } = {}) {
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: new THREE.Color(colour), vertexColors: true, alphaTest: src.map ? .5 : 0, side: THREE.DoubleSide });
  const u = { uDensity: { value: density }, uLen: { value: length }, uRegionMin: { value: regionMin }, uUnder: { value: new THREE.Color(under || colour) }, uCoat: { value: new THREE.Color(colour) },
    // a colour form's patches (pied, broken) show through the coat: strands take the patch colour by their root
    uPatch: { value: new THREE.Color(patches?.colour || colour) }, uPatchAmt: { value: patches ? patches.contrast : 0 }, uPatchScale: { value: patches?.scale ?? 3 },
    uPatchOff: { value: new THREE.Vector3(...patternOffset(patches?.seed ?? 0)) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _root; attribute float _rand; attribute float _region; uniform float uDensity, uLen, uRegionMin; varying float vRegion; varying vec3 vRoot;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed = _root + (position - _root) * uLen;
        if (_rand > uDensity || _region < uRegionMin) transformed = _root;  // strand switched off: collapse it
        vRegion = _region; vRoot = _root;`);
    // strands on the underside take the belly colour (pale breast feathers, belly fur)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vRegion; varying vec3 vRoot; uniform vec3 uUnder, uCoat, uPatch, uPatchOff; uniform float uPatchAmt, uPatchScale;
      ${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cc = mix(uUnder, uCoat, smoothstep(-.55, .15, vRegion));
        if (uPatchAmt > 0.) cc = mix(cc, uPatch, patternAt(8, vRoot + uPatchOff, uPatchScale) * uPatchAmt);
        diffuseColor.rgb *= cc / max(uCoat, vec3(.001));`);
  };
  m.customProgramCacheKey = () => 'creatureLayer';
  return painted(m, { top: .3, selfLit: .4, rim: .35, shade: '#2a2350' });
}

/** Wings: a mask painting (R value root->edge, G leading edge, B eyespot rings, A shape)
 *  coloured from the palette: back (or wing) at the root, belly (or wingEdge) at the edge,
 *  accent, pattern. People set wing/wingEdge, so their wings aren't skin-coloured. */
export function wingMaterial(src, g, w = null) {
  const P = g.palette;
  // a part's own colours win (w: { colour, edge, ring, lead, opacity }); glassy wings (opacity < 1) blend, keeping the
  // painted shape's cut-out
  const glass = (w?.opacity ?? 1) < 1;
  const m = new THREE.MeshLambertMaterial({ map: src.map, side: THREE.DoubleSide, ...(glass ? { transparent: true, opacity: w.opacity, depthWrite: false } : { alphaTest: .5 }) });
  const u = { uRoot: { value: new THREE.Color(w?.colour || P.wing || P.back) }, uEdge: { value: new THREE.Color(w?.edge || w?.colour || P.wingEdge || P.belly) },
    uLead: { value: new THREE.Color(w?.lead || P.accent) }, uRing: { value: new THREE.Color(w?.ring || P.pattern) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRoot, uEdge, uLead, uRing;')
      .replace('#include <map_fragment>', `
        vec4 wm = texture2D(map, vMapUv);
        vec3 wc = mix(uRoot, uEdge, smoothstep(.45, 1., wm.r)) * (.6 + .4 * wm.r);
        wc = mix(wc, uLead, wm.g * .9);
        wc = mix(wc, uRing, wm.b * .92);
        diffuseColor.rgb *= wc; ${glass ? 'if (wm.a < .5) discard;' : 'diffuseColor.a *= wm.a;'}`);
  };
  m.customProgramCacheKey = () => (glass ? 'creatureWingGlass' : 'creatureWing');
  // a wing with its own colours gets its rim from them (a touch of the night's teal kept): edge-on, a thin wing is
  // almost all rim, and the plain teal read as pale blue-white on Lune's grey-gold (PM, after #456)
  const rimColor = w?.colour ? '#' + new THREE.Color('#6fd8e8').lerp(new THREE.Color(w.edge || w.colour), .75).getHexString() : undefined;
  return painted(m, { top: .3, selfLit: .45, rim: w?.colour ? .3 : .5, shade: '#2a2350', ...(rimColor ? { rimColor } : {}) });
}

export function slotOf(name) { const m = /^slot:([a-z]+)/.exec(name || ''); return m ? m[1] : null; }

/** Character eyes: a mask painting (R value, G iris) with the iris coloured from palette.eye,
 *  so the whites stay white. */
export function irisMaterial(src, colour) {
  const m = new THREE.MeshLambertMaterial({ map: src.map });
  const u = { uIris: { value: new THREE.Color(colour) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uIris;')
      .replace('#include <map_fragment>', `
        vec4 em = texture2D(map, vMapUv);
        diffuseColor.rgb *= mix(vec3(1.), uIris, em.g) * em.r;`);
  };
  m.customProgramCacheKey = () => 'creatureIris';
  return painted(m, { top: .2, selfLit: .55, rim: .2, shade: '#2a2350' });
}

export function partMaterial(src, g, own, wing = null) {
  const slot = slotOf(src.name) || 'back', P = own && !/glow|white|eye|wing/.test(slotOf(src.name) || '') ? { ...g.palette, back: own, belly: own, accent: own, coat: own, pattern: own } : g.palette;
  if (slot === 'wing') return wingMaterial(src, g, wing);
  if (slot === 'iris') return irisMaterial(src, P.eye || '#6a4a2a');
  const col = { metal: P.metal || '#b8945a', lining: g.cloth?.lining || P.pattern, back: P.back, belly: P.belly, accent: P.accent, coat: P.coat, pattern: P.pattern, bone: '#ece4d8', dark: '#1a1418', eye: P.eye || '#ffffff', white: '#ffffff', glow: P.glow, glow2: P.glow2 || P.glow, eyeglow: P.eyeGlow || P.glow }[slot] || P.back;
  if (slot === 'glow' || slot === 'glow2' || slot === 'eyeglow' || slot === 'white') {
    const k = slot === 'white' ? 1.4 : 1 + 1.6 * g.glow.strength;
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), vertexColors: true, toneMapped: false });
  }
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: new THREE.Color(slot === 'eye' && !P.eye ? '#ffffff' : col), vertexColors: true,
    alphaTest: src.alphaTest || (src.transparent ? .5 : 0), side: THREE.DoubleSide });
  m.userData.slot = slot;  // which kit slot it paints (an individual's odd eye recolours 'eye')
  painted(m, { top: .35, selfLit: .4, rim: .4, shade: '#2a2350' });
  // the shared painted look and nothing else: merge.js may share its draw, unless something later wraps the shader
  m.userData.mergeFn = m.onBeforeCompile;
  return m;
}

/**
 * A nick or tear in one part (creature DNA: a damaged wing, a chipped shell). Cuts a ragged V from
 * `edge` (a point on the part's outline, local space) `depth` deep along `inward`, discarded in
 * the shader, so the silhouette itself is torn. All nicked
 * materials of a kind share one program; the bite's place and shape are uniforms.
 */
export function addNick(m, edge, inward, depth, seed = 0) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  const n = inward.clone().normalize();
  const u = { uNick: { value: new THREE.Vector4(edge.x, edge.y, edge.z, depth) }, uNickDir: { value: n }, uNickSeed: { value: seed * 6.2831 } };
  m.onBeforeCompile = (sh, r) => {
    if (before) before.call(m, sh, r);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNickPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNickPos = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNickPos; uniform vec4 uNick; uniform vec3 uNickDir; uniform float uNickSeed;')
      .replace(/void main\(\)\s*\{/, `void main() {
        { // a V-shaped tear from the edge point inward: wide at the edge, closing to a point
          vec3 d = vNickPos - uNick.xyz; float along = dot(d, uNickDir);
          float side = length(d - uNickDir * along), k = along / uNick.w;
          float ragged = 1. + .25 * sin(along / uNick.w * 23. + uNickSeed) + .15 * sin(side / uNick.w * 31. + 2. * uNickSeed);
          if (k > -.3 && k < 1. && side < uNick.w * .55 * (1. - k) * ragged) discard; }`);
  };
  m.customProgramCacheKey = () => (key ? key.call(m) : '') + '|nick';
  m.needsUpdate = true;
  return m;
}

/**
 * An odd eye (creature DNA): repaint the iris disc of a creature eye in `colour`, with fibres, a
 * limbal ring and a smaller pupil (most species' eyes read as nearly all pupil). The eye maps are polar (tools/paint/creature_tex.py eye()): pupil within
 * r < .24 of either pole, iris to r < .53, then the white, with r = 2·min(v, 1 − v).
 */
export function addIris(m, colour) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey;
  const u = { uIris: { value: new THREE.Color(colour) } };
  m.onBeforeCompile = (sh, r) => {
    if (before) before.call(m, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uIris;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
        { float rr = min(vMapUv.y, 1. - vMapUv.y) * 2.;
          // a big iris disc in the odd colour (most of the visible eye), fibred, with a dark limbal
          // ring and a small pupil: obvious at a glance next to the species' own eye
          float fib = .85 + .15 * sin(vMapUv.x * 238.76 + sin(vMapUv.x * 43.98) * 2.);
          vec3 c = uIris * fib * mix(1.2, .85, smoothstep(.15, .7, rr)) * (1. - .6 * exp(-pow((rr - .74) / .05, 2.)));
          c = mix(c, vec3(.03, .025, .045), smoothstep(.15, .12, rr));
          diffuseColor.rgb = mix(diffuseColor.rgb, c, smoothstep(.8, .76, rr)); }
        #endif`);
  };
  m.customProgramCacheKey = () => (key ? key.call(m) : '') + '|iris';
  m.needsUpdate = true;
  return m;
}
