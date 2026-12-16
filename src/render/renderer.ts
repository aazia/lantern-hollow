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
    SC.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
    SC.fog_vertex =
      '#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*(mvPosition.xyz-viewMatrix[3].xyz);\n#endif';
    SC.fog_pars_fragment =
      '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;\n#endif';
    SC.fog_fragment = `#ifdef USE_FOG
 vec3 fv=vFogW-cameraPosition;float fd=length(fv);vec3 fdir=fv/max(fd,1e-4);
 float dens=fogDensity*(.55+1.1*exp(-max(vFogW.y+1.,0.)*.16));
 float ff=1.-exp(-pow(fd*dens,1.3));
 vec3 fc=mix(fogColor,vec3(.004,.012,.045),smoothstep(3.,40.,vFogW.y));
 fc+=vec3(.05,.3,.42)*pow(max(dot(fdir,vec3(${MOONDIR.x.toFixed(4)},${MOONDIR.y.toFixed(4)},${MOONDIR.z.toFixed(4)})),0.),5.)*.55;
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
export { renderer, LI, canvas, rtMain, rtRay, rtRefl, blurs, MOONDIR, scene, FOG, fog, camera, uT, uS };
