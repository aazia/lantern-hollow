// Near-fade (decisions/2026-12-16-visuals-camera-near-fade.md): the camera is your eye, 0.92 m up, among plants as tall
// as you. A blade you push through would fill the screen, so walk-through plants dissolve close to the eye: fully
// gone nearer than NEAR_FADE[0], whole from NEAR_FADE[1], a screen-door dither between (no blending, no sorting).
// Distance is from the eye, so the ground cover at your feet (about a metre down) is never touched. Static: reduced
// motion changes nothing.
import type * as THREE from 'three';

/** Metres from the eye: fully dissolved nearer than [0], whole beyond [1]. */
export const NEAR_FADE: readonly [number, number] = [0.25, 0.8];

/** `?nearfade=off`: plants are drawn whole however near (the rollback, and the "before" for the camera-clear test). */
const OFF = typeof location !== 'undefined' && /[?&]nearfade=off\b/.test(location.search);

/** Dissolve this material's fragments near the eye. Chains onto any onBeforeCompile already set (wind, clearing). */
export function nearFade<M extends THREE.Material>(mat: M, near: readonly [number, number] = NEAR_FADE): M {
  if (OFF || mat.userData.nearFade) return mat;
  mat.userData.nearFade = true;
  const prev = mat.onBeforeCompile.bind(mat),
    prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey()}|near${near[0]}-${near[1]}`;
  mat.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vNearD;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNearD = length(mvPosition.xyz);');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vNearD;
float nearBayer(vec2 p) { // 4×4 ordered dither, 0..1
  ivec2 q = ivec2(mod(p, 4.));
  int i = q.x + q.y * 4;
  int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(b[i]) + .5) / 16.;
}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
  if (smoothstep(${near[0].toFixed(3)}, ${near[1].toFixed(3)}, vNearD) < nearBayer(gl_FragCoord.xy)) discard;`,
      );
  };
  return mat;
}
