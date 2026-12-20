// The river surface with real reflections and painted flow.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { FOG, rtRefl, scene, uT } from '../render/renderer.ts';
import { GL, GW } from './ground.ts';
import { T, WY } from './terrain.ts';

/** The river's blues, shared with src/render/daylight.ts (plain vec3s). */
const v3 = (x: number, y: number, z: number) => ({ value: { x, y, z } });
const waterU = { deep: v3(0.0006, 0.0025, 0.011), mid: v3(0.0018, 0.008, 0.028), tint: v3(0.5, 0.6, 0.8) };
let texM: THREE.Matrix4, water: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
export function initWater1(): void {
  // water with real reflections
  texM = new T.Matrix4();
  water = new T.Mesh(
    new T.PlaneGeometry(GW, GL).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        uT,
        uDeep: waterU.deep,
        uMid: waterU.mid,
        uTint: waterU.tint,
        tR: { value: rtRefl.texture },
        tM: { value: texM },
        fogC: { value: FOG },
      },
      vertexShader: `uniform mat4 tM;varying vec4 vR;varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=tM*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform sampler2D tR;uniform float uT;uniform vec3 fogC,uDeep,uMid,uTint;varying vec4 vR;varying vec3 vW;
float h2(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vW.xz;
vec2 dd=vec2(n2(p*.6+vec2(uT*.3,uT*.5))-.5,n2(p*.7-vec2(uT*.4,-uT*.2)+7.)-.5)+.5*vec2(n2(p*2.1+uT*.8)-.5,n2(p*1.9-uT*.7)-.5);
vec3 v=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
vec4 uv=vR;uv.xy+=dd*.05*uv.w*clamp(5./dist,.25,1.);
vec3 r=texture2DProj(tR,uv).rgb;
float fr=.35+.65*pow(1.-max(v.y,0.),3.);
// deep painted blue, a little lighter where the river is shallow toward the banks of each bend
vec3 deep=uDeep,mid=uMid; // linear light (night: sRGB ~#020818 / #071b33)
vec3 rr=r*uTint;rr=rr*rr*1.6+rr*.25; // keep bright reflections, sink the haze
vec3 c=mix(mix(deep,mid,n2(p*.08)*.8),rr,fr);
// swirling painted flow lines drifting downstream (like brushed water), fading with distance
vec2 q=p*vec2(.5,.2)+vec2(0.,uT*.25);
vec2 w=vec2(n2(q*1.3+vec2(3.,uT*.05)),n2(q*1.3-vec2(uT*.04,5.)))-.5;
float f=n2(q+w*2.2)*1.4+n2(q*2.7-w)*.6;
float ln=smoothstep(.06,.0,abs(fract(f*3.)-.5)-.38);
float fade=smoothstep(60.,6.,dist);
c+=vec3(.25,.55,.85)*ln*.03*fade*(.4+.6*n2(p*.3+uT*.1));
c+=vec3(.5,.8,1.)*pow(n2(p*3.+uT)*n2(p*2.3-uT*1.3),6.)*.45*smoothstep(25.,4.,dist);
c=mix(fogC*vec3(.417,.39,.274),c,exp(-pow(dist*.012,2.)));gl_FragColor=vec4(c,1.);}`,
    }),
  );
  water.position.y = WY;
  scene.add(water);
}
export { texM, water, waterU };
