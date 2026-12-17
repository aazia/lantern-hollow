// Glow sprites, fireflies, drifting dust, light shafts and mist, and the dynamic glow points creatures use.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { glowPts, type GlowPt } from '../render/materials.ts';
import { scene, uS, uT } from '../render/renderer.ts';
import { GL, GW } from './ground.ts';
import { H, R, T, V, WY, rand, rx, type RGB } from './terrain.ts';
import { inPond, inSite } from '../core/terrain.ts';
import { G } from '../state.ts';

let shaftMat: THREE.ShaderMaterial,
  dynN: number,
  dyn: THREE.BufferGeometry,
  dynPts: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>,
  DA: DynAttrs;
// glow sprites
export function glowMat(moving: boolean, fd = 0.02): THREE.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: { uT, uS },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float uT,uS;attribute vec3 aC;attribute float aS,aP;varying vec3 vC;void main(){vec3 p=position;${moving ? 'p+=vec3(sin(uT*.5+aP*40.)*1.6,sin(uT*.8+aP*23.)*.7,cos(uT*.4+aP*31.)*1.6);' : ''}
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float d=-mv.z;float f=${moving ? '.12+pow(max(sin(uT*1.3+aP*60.),0.),2.)' : '.85+.15*sin(uT*2.+aP*30.)'};
 vC=aC*f*exp(-pow(d*${fd},2.));gl_PointSize=min(aS*uS/max(d,.05),300.);}`,
    fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*(exp(-d*d*5.)+exp(-d*d*40.)*1.2)*smoothstep(1.,.8,d),1.);}`,
  });
}
export function glowGeo(n: number): THREE.BufferGeometry {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aC', new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aS', new T.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute(
    'aP',
    new T.BufferAttribute(
      new Float32Array(n).map(() => R()),
      1,
    ),
  );
  return g;
}
export function points(
  list: GlowPt[],
  moving: boolean,
  sc: THREE.Object3D = scene,
  fd = 0.02,
): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const g = glowGeo(list.length);
  list.forEach((q, i) => {
    g.getAttribute('position').setXYZ(i, q[0], q[1], q[2]);
    g.getAttribute('aC').setXYZ(i, q[3], q[4], q[5]);
    g.getAttribute('aS').setX(i, q[6]);
  });
  const p = new T.Points(g, glowMat(moving, fd));
  p.frustumCulled = false;
  sc.add(p);
  return p;
}
/** Add one glow point for this frame (position, colour, size); dropped when the buffer is full. */
export function dpush(x: number, y: number, z: number, r: number, g: number, b: number, s: number): void {
  if (G.dk >= dynN) return;
  DA.position.setXYZ(G.dk, x, y, z);
  DA.aC.setXYZ(G.dk, r, g, b);
  DA.aS.setX(G.dk, s);
  G.dk++;
}
export function initParticles1(): void {
  // nothing grows in a site or a pond: the low glows of plants dropped there go too (caps overhead stay)
  points(
    glowPts.filter((g) => !((inSite(g[0], g[2], 0.3) || inPond(g[0], g[2])) && g[1] - H(g[0], g[2]) < 2.5)),
    false,
  );
  {
    const ff: GlowPt[] = [];
    for (let i = 0; i < 1100; i++) {
      const z = rand(-175, 175),
        x = rx(z) + rand(-30, 30),
        k = R(),
        c: RGB =
          k < 0.2 ? [0.5, 1.8, 2.6] : k < 0.35 ? [2.4, 0.6, 2.2] : k < 0.45 ? [0.8, 2.6, 1] : [2.6, 1.7, 0.5];
      ff.push([x, Math.max(H(x, z), WY) + rand(0.4, 5), z, ...c, 0.22]);
    }
    points(ff, true);
  }
  // drifting dust and spores
  {
    const du: GlowPt[] = [];
    for (let i = 0; i < 3500; i++) {
      const z = rand(-150, 150),
        x = rx(z) + rand(-26, 26);
      du.push([
        x,
        Math.max(H(x, z), WY) + rand(0.2, 9),
        z,
        ...((R() < 0.8 ? [0.25, 0.55, 0.65] : [0.7, 0.5, 0.25]) satisfies RGB),
        0.05,
      ]);
    }
    points(du, true);
  }
  // light shafts and mist
  shaftMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { uK: { value: 0.05 } },
    vertexShader: `varying vec2 vU;varying vec3 vN,vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform float uK;varying vec2 vU;varying vec3 vN,vW;void main(){vec3 v=normalize(cameraPosition-vW);float d=length(cameraPosition-vW);float a=pow(abs(dot(v,vN)),2.5)*smoothstep(0.,.8,vU.y)*uK*smoothstep(4.,20.,d);gl_FragColor=vec4(vec3(.35,.75,1.)*a,1.);}`,
  });
  {
    const q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0.08, 1, -0.4).normalize());
    for (let i = 0; i < 7; i++) {
      const z = rand(-130, 80),
        g = new T.CylinderGeometry(rand(3, 6), rand(1, 2.5), 80, 20, 1, true);
      g.translate(0, 40, 0);
      const s = new T.Mesh(g, shaftMat);
      s.position.set(rx(z) + rand(-6, 6), WY, z);
      s.quaternion.copy(q);
      s.layers.set(1);
      scene.add(s);
    }
  }
  {
    const mk = (o: number): THREE.ShaderMaterial =>
      new T.ShaderMaterial({
        uniforms: { uT },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform float uT;varying vec3 vW;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 p=vW.xz*.06+vec2(uT*.015+${o}.,uT*.01);float v=n(p)*.55+n(p*2.3-uT*.02)*.3+n(p*5.)*.15;float d=length(cameraPosition-vW);vec3 c=mix(vec3(.08,.45,.55),vec3(.2,.6,.75),n(p*.4));gl_FragColor=vec4(c*.22*smoothstep(.45,.85,v)*smoothstep(2.,14.,d)*exp(-pow(d*.02,2.))*.15,1.);}`,
      });
    (
      [
        [0.5, 0],
        [1.8, 7],
      ] as const
    ).forEach(([y, o]) => {
      const m = new T.Mesh(new T.PlaneGeometry(GW, GL).rotateX(-Math.PI / 2), mk(o));
      m.position.y = WY + y;
      m.layers.set(1);
      scene.add(m);
    });
  }
  // ===== creatures =====
  dynN = 1800;
  dyn = glowGeo(dynN);
  dynPts = new T.Points(dyn, glowMat(false));
  dynPts.frustumCulled = false;
  scene.add(dynPts);
  G.dk = 0;
  DA = glowAttrs(dyn);
}
/** A glow-point geometry's buffers: position, colour and size per point. */
export interface DynAttrs {
  position: THREE.BufferAttribute;
  aC: THREE.BufferAttribute;
  aS: THREE.BufferAttribute;
}
export function glowAttrs(g: THREE.BufferGeometry): DynAttrs {
  return { position: attr(g, 'position'), aC: attr(g, 'aC'), aS: attr(g, 'aS') };
}
function attr(g: THREE.BufferGeometry, n: string): THREE.BufferAttribute {
  const a = g.getAttribute(n);
  if (!(a instanceof T.BufferAttribute)) throw new Error(`glow points have no ${n} buffer`);
  return a;
}
export { shaftMat, dynN, DA };
