// The sky dome with aurora, the moon and the ambient light.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { LI, scene, uT } from '../render/renderer.ts';
import { C, T } from './terrain.ts';

let sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>,
  moon: THREE.DirectionalLight,
  hemi: THREE.HemisphereLight;
/** A plain vec3 the sky shader shares with src/render/daylight.ts. */
const v3 = (x: number, y: number, z: number) => ({ value: { x, y, z } });
export function initSky1(): void {
  // sky with aurora
  sky = new T.Mesh(
    new T.SphereGeometry(800, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        uT,
        uHor: v3(0.02, 0.04, 0.1),
        uZen: v3(0.004, 0.004, 0.03),
        uGlowW: v3(0.044, 0.33, 0.55),
        uGlowT: v3(0.55, 1.65, 2.42),
        uDisc: { value: 8 },
        uStars: { value: 1 },
        uAurora: { value: 1 },
        uSunDir: v3(0.05, 0.35, -1),
      },
      vertexShader: `varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      fragmentShader: `uniform float uT,uDisc,uStars,uAurora;uniform vec3 uHor,uZen,uGlowW,uGlowT,uSunDir;varying vec3 vP;float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){vec3 d=normalize(vP-cameraPosition);vec3 m=normalize(uSunDir);float g=max(dot(d,m),0.);float y=max(d.y,0.);
vec3 c=mix(uHor,uZen,pow(y,.6));
c+=uGlowW*pow(g,4.)+uGlowT*pow(g,30.)+vec3(1.)*pow(g,900.)*uDisc;
float az=atan(d.x,d.z);
for(int i=0;i<2;i++){float fi=float(i);float cy=.42+fi*.13+.06*sin(az*3.+uT*.07+fi*2.)+.03*sin(az*9.-uT*.11);float b=exp(-pow((d.y-cy)*(9.+fi*6.),2.));float cur=.55+.45*sin(az*26.+uT*.6+fi*3.+sin(az*7.)*2.);
 vec3 ac=mix(vec3(.1,.7,.8),vec3(.5,.3,.9),.5+.5*sin(az*2.+uT*.02+fi));c+=ac*b*cur*.05*uAurora;}
vec3 p=d*260.;float s=h3(floor(p));
if(s>.996){float st=smoothstep(.3,0.,length(fract(p)-.5))*(s-.996)*700.*(.6+.4*sin(uT*2.+s*80.));c+=vec3(.8,.9,1.)*st*smoothstep(0.,.15,d.y)*uStars;}
gl_FragColor=vec4(c,1.);}`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  hemi = new T.HemisphereLight(C('#4f86c0'), C('#1c1030'), 0.6 * LI);
  scene.add(hemi);
  moon = new T.DirectionalLight(C('#8fd0ff'), 0.65 * LI);
  moon.position.set(-10, 40, -80);
  scene.add(moon);
}
export { sky, hemi, moon as sun };
