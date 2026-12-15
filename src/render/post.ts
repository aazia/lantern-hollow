// Post-processing: bloom, god rays, the final composite, and resizing.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { T } from '../world/terrain.ts';
import { blurs, camera, renderer, rtMain, rtRay, rtRefl, uS, uT } from './renderer.ts';
import { G } from '../state.ts';

let pScene: THREE.Scene, pCam: THREE.OrthographicCamera, fsq: THREE.Mesh<THREE.PlaneGeometry, THREE.Material<THREE.MaterialEventMap> | THREE.Material<THREE.MaterialEventMap>[], THREE.Object3DEventMap>, vsQ: string, qm, brightM: THREE.ShaderMaterial, blurM: THREE.ShaderMaterial, rayM: THREE.ShaderMaterial, compM: THREE.ShaderMaterial, W: number, Hh: number;
export function pass(m, rt) {
  fsq.material = m;
  renderer.setRenderTarget(rt);
  renderer.render(pScene, pCam);
}
export function resize() {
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
export function initPost1() {
  // post processing
  pScene = new T.Scene();
  pCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  fsq = new T.Mesh(new T.PlaneGeometry(2, 2));
  fsq.frustumCulled = false;
  pScene.add(fsq);
  vsQ = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  qm = (u, fs) =>
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: vsQ,
      fragmentShader: fs,
      depthTest: false,
      depthWrite: false,
    });
  brightM = qm(
    { t: { value: null } },
    `uniform sampler2D t;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(l-.45,0.)/max(l,1e-4),1.);}`,
  );
  blurM = qm(
    { t: { value: null }, dir: { value: new T.Vector2() } },
    `uniform sampler2D t;uniform vec2 dir;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*.227;c+=(texture2D(t,vUv+dir*1.385).rgb+texture2D(t,vUv-dir*1.385).rgb)*.316;c+=(texture2D(t,vUv+dir*3.231).rgb+texture2D(t,vUv-dir*3.231).rgb)*.07;gl_FragColor=vec4(c,1.);}`,
  );
  rayM = qm(
    {
      t: { value: rtMain.texture },
      tD: { value: rtMain.depthTexture },
      uM: { value: new T.Vector2(0.5, 0.6) },
      uOn: { value: 0 },
    },
    `uniform sampler2D t,tD;uniform vec2 uM;uniform float uOn;varying vec2 vUv;
float sky(vec2 p){if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)return 0.;return step(.99999,texture2D(tD,p).r)*dot(texture2D(t,p).rgb,vec3(.3,.5,.2));}
void main(){if(uOn<=0.){gl_FragColor=vec4(0.);return;}vec2 d=(vUv-uM)/40.;vec2 p=vUv;float a=0.,w=1.;
for(int i=0;i<40;i++){a+=sky(p)*w;w*=.965;p-=d;}gl_FragColor=vec4(vec3(a/40.)*uOn,1.);}`,
  );
  compM = qm(
    {
      t: { value: rtMain.texture },
      b0: { value: blurs[0][0].texture },
      b1: { value: blurs[1][0].texture },
      b2: { value: blurs[2][0].texture },
      uT,
      uE: { value: 0.95 },
      tR: { value: rtRay.texture },
      uUW: { value: 0 },
      tD: { value: rtMain.depthTexture },
    },
    `uniform sampler2D t,b0,b1,b2,tR,tD;uniform float uT,uE,uUW;varying vec2 vUv;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 pal(float h){return .5+.5*cos(6.283*(vec3(0.,.33,.67)+h));}
void main(){vec2 uv=vUv;uv+=uUW*vec2(sin(vUv.y*24.+uT*1.3),cos(vUv.x*20.+uT*1.1))*.0022;
vec2 q=uv-.5;float ca=dot(q,q)*.006;
vec3 c=vec3(texture2D(t,uv-q*ca).r,texture2D(t,uv).g,texture2D(t,uv+q*ca).b);
vec3 bl=(texture2D(b0,uv).rgb*.6+texture2D(b1,uv).rgb*.85+texture2D(b2,uv).rgb*1.25)*.7;
c+=texture2D(tR,uv).r*vec3(.25,.75,1.)*1.6*(1.-uUW);
{float d=texture2D(tD,uv).r;float z=(.05*1200.)/(1200.-d*(1200.-.05));
 float fg=(1.-smoothstep(1.2,7.,z))*(1.-uUW);c=mix(c,c*vec3(.22,.3,.38),fg*.85);}
c+=bl;c*=uE;
float L=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(L),c,1.15),0.);
c*=1.-smoothstep(.12,.55,dot(q,q)*1.6)*.55;c=mix(c,c*vec3(.7,1.05,1.2),uUW*.5);
c=pow(aces(c),vec3(1./2.2));
c+=(fract(sin(dot(vUv*1000.+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/128.;gl_FragColor=vec4(c,1.);}`,
  );
  W = 1;
  Hh = 1;
  addEventListener('resize', resize);
  resize();
}
export { brightM, blurM, rayM, compM };
