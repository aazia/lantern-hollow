// The WebGL renderer, quality choice, render targets, shader-chunk tweaks, scene, fog, camera, time uniforms.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { C, T, V } from '../world/terrain.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';

/** A blur level's two render targets (horizontal pass into [1], vertical back into [0]). */
type RtPair = [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
let renderer: THREE.WebGLRenderer,
  LI: number,
  canvas: HTMLCanvasElement,
  gl2: boolean,
  ro: { type: 1016 | 1009; format: 1023; minFilter: 1006; magFilter: 1006 },
  rtMain: THREE.WebGLRenderTarget,
  rtRay: THREE.WebGLRenderTarget,
  rtRefl: THREE.WebGLRenderTarget,
  blurs: [RtPair, RtPair, RtPair],
  MOONDIR: THREE.Vector3,
  scene: THREE.Scene,
  FOG: THREE.Color,
  fog: THREE.FogExp2,
  camera: THREE.PerspectiveCamera,
  uT: { value: number },
  uS: { value: number };
/** The haze's far-up colour, its tint toward the sun and the sun's (moon's) direction: plain objects, shared by every
 * material (src/render/daylight.ts paints them by the hour). */
const uFogHigh = { value: { x: 0.004, y: 0.012, z: 0.045 } },
  uFogSun = { value: { x: 0.05, y: 0.3, z: 0.42 } },
  uSunDir = { value: { x: 0, y: 0, z: 0 } };
export function initRenderer1(): void {
  // renderer and targets
  renderer = new T.WebGLRenderer({
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: location.search.includes('shot'),
  });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  LI = Math.PI;
  // light units changed in three r155+: legacy intensities x PI
  canvas = renderer.domElement;
  document.body.prepend(canvas);
  // Quality setting: high = full look; low = 1x resolution, no MSAA, cheaper reflections, no god rays, half the grass.
  // Chosen from ?q=, then the saved choice, then a guess from the device.
  let q = new URLSearchParams(location.search).get('q');
  try {
    q = q || localStorage.getItem('lh_quality');
  } catch {}
  G.Q =
    q === 'high' || q === 'low'
      ? q
      : matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4
        ? 'low'
        : 'high';
  G.PR = G.Q === 'high' ? Math.min(devicePixelRatio || 1, 1.5) : 1;
  gl2 = renderer.capabilities.isWebGL2;
  ro = {
    type: gl2 ? T.HalfFloatType : T.UnsignedByteType,
    format: T.RGBAFormat,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  };
  rtMain = new T.WebGLRenderTarget(4, 4, { ...ro, samples: G.Q === 'high' ? 4 : 0 });
  rtMain.depthTexture = new T.DepthTexture(4, 4);
  rtRay = new T.WebGLRenderTarget(4, 4, ro);
  rtRefl = new T.WebGLRenderTarget(4, 4, ro);
  const pair = (): RtPair => [new T.WebGLRenderTarget(4, 4, ro), new T.WebGLRenderTarget(4, 4, ro)];
  blurs = [pair(), pair(), pair()];
  MOONDIR = V(0.05, 0.35, -1).normalize();
  {
    const SC = T.ShaderChunk;
    // every lit material gets the three shared uniforms; the programs made after this clone them by reference
    for (const k of [
      'basic',
      'lambert',
      'phong',
      'standard',
      'physical',
      'toon',
      'matcap',
      'points',
      'line',
    ] as const) {
      const u = T.ShaderLib[k]?.uniforms as Record<string, unknown> | undefined;
      if (u) Object.assign(u, { uFogHigh, uFogSun, uSunDir });
    }
    SC.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
    SC.fog_vertex =
      '#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*(mvPosition.xyz-viewMatrix[3].xyz);\n#endif';
    SC.fog_pars_fragment =
      '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;uniform vec3 uFogHigh,uFogSun,uSunDir;varying vec3 vFogW;\n#endif';
    SC.fog_fragment = `#ifdef USE_FOG
 vec3 fv=vFogW-cameraPosition;float fd=length(fv);vec3 fdir=fv/max(fd,1e-4);
 float dens=fogDensity*(.55+1.1*exp(-max(vFogW.y+1.,0.)*.16));
 float ff=1.-exp(-pow(fd*dens,1.3));
 vec3 fc=mix(fogColor,uFogHigh,smoothstep(3.,40.,vFogW.y));
 fc+=uFogSun*pow(max(dot(fdir,uSunDir),0.),5.)*.55;
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff);
#endif`;
  }
  scene = new T.Scene();
  FOG = C('#0f3150');
  fog = new T.FogExp2(FOG, CONFIG.look.fog);
  scene.fog = fog;
  camera = new T.PerspectiveCamera(72, 1, 0.05, 1200);
  camera.rotation.order = 'YXZ';
  camera.layers.enable(1);
  uT = { value: 0 };
  uS = { value: 600 };
}
export {
  uFogHigh,
  uFogSun,
  uSunDir,
  renderer,
  LI,
  canvas,
  rtMain,
  rtRay,
  rtRefl,
  blurs,
  MOONDIR,
  scene,
  FOG,
  fog,
  camera,
  uT,
  uS,
};
