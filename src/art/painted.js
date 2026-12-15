// Shared "painted" look for asset sample sheets (and later the game):
// light from above painted into the colour, shadows tinted violet instead of black,
// a soft teal rim from the night air. Works on MeshLambertMaterial / MeshStandardMaterial.
import * as THREE from 'three';

// selfLit: how much of the painted texture shows regardless of lights (hand-painted assets carry their own light)
export function painted(mat, { top = .45, shade = '#2a2350', rim = .35, rimColor = '#6fd8e8', selfLit = .45 } = {}) {
  // colours: hex strings, or THREE.Color objects already in linear space
  const uShade = { value: new THREE.Color(shade) }, uRim = { value: new THREE.Color(rimColor).multiplyScalar(rim) };
  // chains onto an existing onBeforeCompile (e.g. the game's wind sway), so both apply
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey && mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => (prevKey || '') + 'painted' + top + '/' + selfLit;
  mat.onBeforeCompile = (s, r) => {
    if (prev) prev(s, r);
    s.uniforms.uShade = uShade; s.uniforms.uRim = uRim;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        #ifdef USE_INSTANCING
          vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
        #else
          vWN = normalize(mat3(modelMatrix) * objectNormal);
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;uniform vec3 uShade,uRim;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float up = smoothstep(-.6, 1., vWN.y);
        diffuseColor.rgb *= mix(1. - ${(top * .6).toFixed(3)}, 1. + ${(top * .35).toFixed(3)}, up);`)
      .replace('#include <opaque_fragment>', `
        float fres = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * .85, ${selfLit.toFixed(3)});
        outgoingLight = max(outgoingLight, diffuseColor.rgb * uShade * .35) + uRim * fres * (.4 + .6 * up);
        #include <opaque_fragment>`);
  };
  return mat;
}
