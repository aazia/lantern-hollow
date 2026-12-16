// Being a ghost, on screen (survival.md §16.6; decisions/2026-12-16-visuals-ghost-look.md): the hollow keeps its colour
// but turns cooler, warm lamps go pale, frost creeps in from the edges of the view and the edges waver like heat
// haze. As you find your way back the frost draws back, warmth returns and the edge glow brightens. Drawn inside the
// final composite (post.ts compM) from these uniforms; when alive uG is 0 and the shader skips it all, so the alive
// picture is untouched. The UI says when (setGhost); every value is in src/ui/ghost-look.ts.
import * as THREE from 'three';
import { GHOST_LOOK } from '../ui/ghost-look.ts';
import { ghostFrame, stepFade } from './ghost-frame.ts';

const FROST_URL = new URL('../../assets/src/textures/fx/frost.png', import.meta.url).href;

const v3 = (hex: string): THREE.IUniform<THREE.Color> => ({ value: new THREE.Color(hex) });
/** The ghost uniforms, shared with compM (post.ts spreads them into its own). */
export const ghostU = {
  uG: { value: 0 },
  uGT: { value: 0 },
  uGR: { value: 0 },
  uGFA: { value: 0 },
  /** cool, drain, waver, split */
  uGC: { value: new THREE.Vector4() },
  uGMoon: v3(GHOST_LOOK.moon),
  uGF1: v3(GHOST_LOOK.frostTint),
  uGF2: v3(GHOST_LOOK.frostTint2),
  uGGlow: { value: new THREE.Vector4() },
  uAsp: { value: 16 / 9 },
  tF: { value: null as THREE.Texture | null },
};

/** GLSL: helpers, declared before main. */
export const GHOST_HEAD = `uniform float uG,uGT,uGR,uGFA,uAsp;uniform vec4 uGC,uGGlow;uniform vec3 uGMoon,uGF1,uGF2;uniform sampler2D tF;
vec3 g2hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));
vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);
return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-10)),d/(q.x+1e-10),q.x);}
vec3 g2rgb(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.);return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);}`;

/** GLSL: distance from the frame (0 there, about 1 in the middle) and the edge waver. Needs uv, ca; sets gd. */
export const GHOST_UV = `float gd=1.;if(uG>0.){gd=min(min(vUv.x,1.-vUv.x)*uAsp,min(vUv.y,1.-vUv.y))*2.;
float gw=1.-smoothstep(.05,.6,gd);
uv+=vec2(sin(vUv.y*23.+uGT*1.1)+sin(vUv.y*9.-uGT*.7),cos(vUv.x*19.-uGT*.9)+sin(vUv.x*7.+uGT*.6))*.5*uGC.z*gw;
ca+=uGC.w*gw;}`;

/** GLSL: breath on glass, a soft blur ahead of the frost (an average, so it never lifts the blacks). Needs c, uv. */
export const GHOST_HAZE = `if(uG>0.){float hz=(1.-smoothstep(uGR*.8,uGR+.1,gd))*min(uG,1.);
vec2 o=vec2(.004,.007)*hz;vec3 s=texture2D(t,uv+o).rgb+texture2D(t,uv-o).rgb+texture2D(t,uv+vec2(o.y,-o.x)).rgb+texture2D(t,uv+vec2(-o.y,o.x)).rgb;
c=mix(c,s*.25,hz*.7);}`;

/** GLSL: moonlit, on the HDR colour: hues turn cooler with saturation kept, warm lamps drain to the moon colour,
 * shadows lean blue by multiplying (black stays black). Needs c. */
export const GHOST_GRADE = `if(uG>0.){vec3 h=g2hsv(max(c,0.));
float w=smoothstep(.02,.06,h.x)*(1.-smoothstep(.16,.21,h.x))*smoothstep(.25,.5,h.y)*smoothstep(.15,.5,h.z);
float sh=(-(1.-smoothstep(.08,.16,h.x))+smoothstep(.1,.2,h.x)*(1.-smoothstep(.33,.45,h.x))-.4*smoothstep(.9,.97,h.x))*(1.-w);
h.x=fract(h.x+sh*uGC.x);c=g2rgb(h);
float gL=dot(c,vec3(.2126,.7152,.0722));c=mix(c,uGMoon*gL*.8,w*uGC.y);
c*=mix(vec3(1.),vec3(.9,.98,1.1),(1.-smoothstep(0.,.3,gL))*min(uG,1.));}`;

/** GLSL: the frost and the edge glow, on the final display colour. The frost is saturated cool colour with dark
 * detail between its needles, and lets some of the scene through, so it never reads milky. Needs c. */
export const GHOST_FROST = `if(uG>0.){vec4 f=texture2D(tF,vUv*vec2(uAsp,1.)*3.2);
float fe=gd+(f.g-.5)*.22+f.r*.05;
float fm=(1.-smoothstep(uGR-.03,uGR+.01,fe))*(.35+.65*(1.-smoothstep(0.,uGR+.001,gd)));
vec3 fc=mix(uGF1,uGF2,f.g)*(.22+1.1*f.r)*(1.-.6*f.b);fc=mix(fc,fc*c*2.5,.3);
c=mix(c,fc,fm*uGFA);
c+=uGGlow.rgb*uGGlow.a*.45*(1.-smoothstep(0.,.12,fe));}`;

let on = false;
let progress = 0;
let fade = 0;
let time = 0;
let loading = false;

/** The UI's word: whether you're a ghost, and how far back you are (0–1). Safe to call on every message. */
export function setGhost(isGhost: boolean, back: number): void {
  on = isGhost;
  progress = Math.min(1, Math.max(0, back));
  if (on && !loading) {
    loading = true;
    new THREE.TextureLoader().load(FROST_URL, (tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.NoColorSpace; // a mask, not a picture
      ghostU.tF.value = tex;
    });
  }
}

/** For tests and the tuning panel: the look's state right now. */
export const ghostView = (): { on: boolean; progress: number; fade: number; amount: number } => ({
  on,
  progress,
  fade,
  amount: ghostU.uG.value,
});

const glowC = new THREE.Color();
const stillQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** Each frame, before the final composite. */
export function updGhost(dt: number, aspect: number): void {
  const L = GHOST_LOOK;
  fade = stepFade(fade, on, dt, L.fadeSeconds);
  const still = stillQuery?.matches ?? false;
  if (!still) time = (time + dt) % 6283.2; // wrapped (about every 1.7 h, one small jump at the edges) so float precision holds
  const f = ghostFrame(L, { fade, progress, still });
  ghostU.uG.value = f.amount;
  ghostU.uGT.value = time;
  ghostU.uGR.value = f.reach;
  ghostU.uGFA.value = f.frostOpacity;
  ghostU.uGC.value.set(f.cool, f.drain, f.waver, f.split);
  glowC.set(L.glow);
  ghostU.uGGlow.value.set(glowC.r, glowC.g, glowC.b, f.glow);
  ghostU.uAsp.value = aspect;
}
