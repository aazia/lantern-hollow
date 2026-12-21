// Paints the look for the hour (s../sim/daylight.ts, content/world/look.json) onto the sky, the lights, the haze, the
// river and the post-processing. Colours and vectors go into plain-object uniforms the shaders share (three clones a
// uniform's value only if it is a three object; a plain {x, y, z} is shared by every material that has it).
import { etHour, lookAt, type LookPalette } from '../sim/daylight.ts';
import { CONFIG } from '../config.ts';
import { C } from '../world/terrain.ts';
import { sky, hemi, sun } from '../world/sky.ts';
import { waterU } from '../world/water.ts';
import { FOG, LI, MOONDIR, fog, uFogHigh, uFogSun, uSunDir } from './renderer.ts';

/** The tuning panel's values when the game loaded: the panel scales the look about these. */
const BASE = { ...CONFIG.look };
const q = new URLSearchParams(location.search);
const fromUrl = q.has('hour') ? Number(q.get('hour')) : null;
/** `?hour=` fixes the hour; ?shot (tests, shots) stays at night unless told, so its pictures do not move with the clock. */
let fixed: number | null = fromUrl !== null && Number.isFinite(fromUrl) ? fromUrl : q.has('shot') ? 23 : null;
/** For tests and shots: hold the look at this New York hour (null: follow the clock). */
export function setLookHour(h: number | null): void {
  fixed = h;
}
export const lookHour = (): number => fixed ?? etHour(new Date());

/** What the frame reads: the palette now, scaled by the tuning panel. */
export const now = {
  exposure: BASE.exposure,
  bloom: BASE.bloom,
  bloomThreshold: BASE.bloomThreshold,
  godRays: BASE.godRays,
  fogDensity: BASE.fog,
  /** Every point light the glowing things cast. */
  lamps: 1,
  look: lookAt(23) as LookPalette,
};

const set3 = (u: { value: { x: number; y: number; z: number } }, v: readonly number[]): void => {
  u.value.x = v[0] ?? 0;
  u.value.y = v[1] ?? 0;
  u.value.z = v[2] ?? 0;
};
let last = NaN,
  lastSig = NaN;
/** Each frame (cheap): blend the palette for the hour and paint it. */
export function updDaylight(): void {
  const h = lookHour();
  const sig =
    CONFIG.look.fog +
    CONFIG.look.exposure +
    CONFIG.look.bloom +
    CONFIG.look.bloomThreshold +
    CONFIG.look.godRays;
  if (h === last && sig === lastSig) return; // nothing moved
  last = h;
  lastSig = sig;
  const p = lookAt(h);
  const col = { set: (h: string) => C(h) };
  now.look = p;
  const su = sky.material.uniforms;
  set3(su.uHor as never, p.skyHorizon);
  set3(su.uZen as never, p.skyZenith);
  set3(su.uGlowW as never, p.skyGlowWide);
  set3(su.uGlowT as never, p.skyGlowTight);
  (su.uDisc as { value: number }).value = p.skyDisc;
  (su.uStars as { value: number }).value = p.stars;
  (su.uAurora as { value: number }).value = p.aurora;
  MOONDIR.set(0.05, p.sunElevation, -1).normalize();
  set3(uSunDir, [MOONDIR.x, MOONDIR.y, MOONDIR.z]);
  set3(su.uSunDir as never, [MOONDIR.x, MOONDIR.y, MOONDIR.z]);
  set3(uFogHigh, p.fogHigh);
  set3(uFogSun, p.sunGlow);
  hemi.color.copy(col.set(p.hemiSky));
  hemi.groundColor.copy(col.set(p.hemiGround));
  hemi.intensity = p.hemiIntensity * LI;
  sun.color.copy(col.set(p.sunColor));
  sun.intensity = p.sunIntensity * LI;
  sun.position.set(-10, 40 * (p.sunElevation / 0.35), -80);
  FOG.copy(col.set(p.fogColor));
  fog.color.copy(FOG);
  set3(waterU.deep as never, p.waterDeep);
  set3(waterU.mid as never, p.waterMid);
  set3(waterU.tint as never, p.waterTint);
  // the tuning panel scales each value about where it started (at night these are exactly its numbers)
  now.exposure = p.exposure * (CONFIG.look.exposure / BASE.exposure);
  now.bloom = p.bloom * (CONFIG.look.bloom / BASE.bloom);
  now.bloomThreshold = p.bloomThreshold * (CONFIG.look.bloomThreshold / BASE.bloomThreshold);
  now.godRays = p.godRays * (CONFIG.look.godRays / BASE.godRays);
  now.fogDensity = BASE.fog * p.fogDensity * (CONFIG.look.fog / BASE.fog);
  now.lamps = p.lamps;
}
