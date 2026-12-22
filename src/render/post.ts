// Post-processing: bloom, god rays, the final composite, and resizing.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { T } from '../world/terrain.ts';
import { blurs, camera, renderer, rtMain, rtRay, rtRefl, uS, uT } from './renderer.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';
import { GHOST_FROST, GHOST_GRADE, GHOST_HAZE, GHOST_HEAD, GHOST_UV, ghostU } from './ghost-post.ts';

/** A full-screen shader whose uniforms are known by name. */
export type Shader<U> = THREE.ShaderMaterial & { uniforms: U };
type Tex = THREE.IUniform<THREE.Texture | null>;
const tex = (t: THREE.Texture | null = null): Tex => ({ value: t });
const num = (v: number): THREE.IUniform<number> => ({ value: v });
/** The veil's lace over the edges of the view (src/world/veil.ts): how much (0 off) and its colour, linear. */
export const laceU = { uLace: num(0), uLaceC: { value: { x: 0.9, y: 0.85, z: 1 } } };

let pScene: THREE.Scene,
  pCam: THREE.OrthographicCamera,
  fsq: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>,
  vsQ: string,
  brightM: Shader<{ t: Tex; uTh: THREE.IUniform<number> }>,
  blurM: Shader<{ t: Tex; dir: THREE.IUniform<THREE.Vector2> }>,
  rayM: Shader<{ t: Tex; tD: Tex; uM: THREE.IUniform<THREE.Vector2>; uOn: THREE.IUniform<number> }>,
  compM: Shader<
    {
      t: Tex;
      b0: Tex;
      b1: Tex;
      b2: Tex;
      uT: THREE.IUniform<number>;
      uE: THREE.IUniform<number>;
      uB: THREE.IUniform<number>;
      tR: Tex;
      uUW: THREE.IUniform<number>;
      tD: Tex;
    } & typeof ghostU
  >,
  W: number,
  Hh: number;
function qm<U extends Record<string, THREE.IUniform>>(u: U, fs: string): Shader<U> {
  // three types uniforms as a string-keyed map; this material's are exactly u
  return new T.ShaderMaterial({
    uniforms: u,
    vertexShader: vsQ,
    fragmentShader: fs,
    depthTest: false,
    depthWrite: false,
  }) as Shader<U>;
}
export function pass(m: THREE.Material, rt: THREE.WebGLRenderTarget | null): void {
  fsq.material = m;
  renderer.setRenderTarget(rt);
  renderer.render(pScene, pCam);
}
export function resize(): void {
  const w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(G.PR);
  renderer.setSize(w, h, false);
  W = Math.max(1, Math.floor(w * G.PR));
  Hh = Math.max(1, Math.floor(h * G.PR));
  rtMain.setSize(W, Hh);
  rtRay.setSize(Math.max(1, W >> 2), Math.max(1, Hh >> 2));
  rtRefl.setSize(W >> (G.Q === 'high' ? 1 : 2), Hh >> (G.Q === 'high' ? 1 : 2));
  blurs.forEach((p, i) => p.forEach((r) => r.setSize(Math.max(1, W >> (i + 1)), Math.max(1, Hh >> (i + 1)))));
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  uS.value = Hh / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
export function initPost1(): void {
  // post processing
  pScene = new T.Scene();
  pCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fsq = new T.Mesh(new T.PlaneGeometry(2, 2));
  fsq.frustumCulled = false;
  pScene.add(fsq);
  vsQ = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  brightM = qm(
    { t: tex(), uTh: num(CONFIG.look.bloomThreshold) },
    `uniform sampler2D t;uniform float uTh;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(l-uTh,0.)/max(l,1e-4),1.);}`,
  );
  blurM = qm(
    { t: tex(), dir: { value: new T.Vector2() } },
    `uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+dir*1.385).rgb+texture2D(t,vUv-dir*1.385).rgb)*.316;c+=(texture2D(t,vUv+dir*3.231).rgb+texture2D(t,vUv-dir*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}`,
  );
  rayM = qm(
    {
      t: tex(rtMain.texture),
      tD: tex(rtMain.depthTexture),
      uM: { value: new T.Vector2(0.5, 0.6) },
      uOn: num(0),
    },
    `uniform sampler2D t,tD;uniform vec2 uM;uniform float uOn;varying vec2 vUv;
float sky(vec2 p){if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)return 0.;return step(.99999,texture2D(tD,p).r)*dot(texture2D(t,p).rgb,vec3(.3,.5,.2));}
void main(){if(uOn<=0.){gl_FragColor=vec4(0.);return;}vec2 d=(vUv-uM)/40.;vec2 p=vUv;float a=0.,w=1.;
for(int i=0;i<40;i++){a+=sky(p)*w;w*=.965;p-=d;}gl_FragColor=vec4(vec3(a/40.)*uOn,1.);}`,
  );
  compM = qm(
    {
      t: tex(rtMain.texture),
      b0: tex(blurs[0][0].texture),
      b1: tex(blurs[1][0].texture),
      b2: tex(blurs[2][0].texture),
      uT,
      uE: num(CONFIG.look.exposure),
      uB: num(CONFIG.look.bloom),
      tR: tex(rtRay.texture),
      uUW: num(0),
      ...laceU,
      tD: tex(rtMain.depthTexture),
      ...ghostU,
    },
    `uniform sampler2D t,b0,b1,b2,tR,tD;uniform float uT,uE,uB,uUW,uLace;uniform vec3 uLaceC;varying vec2 vUv;
${GHOST_HEAD}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 pal(float h){return .5+.5*cos(6.283*(vec3(0.,.33,.67)+h));}
void main(){vec2 uv=vUv;uv+=uUW*vec2(sin(vUv.y*24.+uT*1.3),cos(vUv.x*20.+uT*1.1))*.0022;
float ca=0.;${GHOST_UV}
vec2 q=uv-.5;ca+=dot(q,q)*.006;
vec3 c=vec3(texture2D(t,uv-q*ca).r,texture2D(t,uv).g,texture2D(t,uv+q*ca).b);
${GHOST_HAZE}
vec3 bl=(texture2D(b0,uv).rgb*.6+texture2D(b1,uv).rgb*.85+texture2D(b2,uv).rgb*1.25)*uB;
c+=texture2D(tR,uv).r*vec3(.25,.75,1.)*1.6*(1.-uUW);
{float d=texture2D(tD,uv).r;float z=(.05*1200.)/(1200.-d*(1200.-.05));
 float fg=(1.-smoothstep(1.2,7.,z))*(1.-uUW);c=mix(c,c*vec3(.22,.3,.38),fg*.85);}
c+=bl;c*=uE;
${GHOST_GRADE}
float L=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(L),c,1.15),0.);
c*=1.-smoothstep(.12,.55,dot(q,q)*1.6)*.55;
if(uLace>0.){float r=length(q)*2.,a=atan(q.y,q.x);
 float d=r-(.97+.04*abs(sin(a*13.)));
 vec2 g=vUv*vec2(170.,100.)+.5*vec2(floor(vUv.y*100.)*.5,0.);float cell=length(fract(g)-.5);
 float fill=smoothstep(0.,.3,d),rim=1.-smoothstep(0.,.012,abs(d)),holes=smoothstep(.26,.4,cell);
 float lace=(fill*(.2+.55*holes)+rim*.75)*(.9+.1*sin(uT*1.4+a*5.));
 c=mix(c,uLaceC*1.1,clamp(lace*uLace,0.,.8));}c=mix(c,c*vec3(.7,1.05,1.2),uUW*.5);
c=pow(aces(c),vec3(1./2.2));
${GHOST_FROST}
c+=(fract(sin(dot(vUv*1000.+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/128.;gl_FragColor=vec4(c,1.);}`,
  );
  W = 1;
  Hh = 1;
  addEventListener('resize', resize);
  resize();
}
export { brightM, blurM, rayM, compM };
