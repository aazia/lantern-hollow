// Motion: the kit's clips, with bone-position tracks re-based on the morphed rest pose (so a
// longer-legged variant still walks on its own legs) and speed scaled with body size.
import * as THREE from 'three';

export function rebaseClips(animations, { bones, restLocal, renamed }) {
  const clips = {};
  for (const c of animations) {
    const cc = c.clone();
    for (const tr of cc.tracks) { const [n0, ...rest] = tr.name.split('.'); if (renamed[n0]) tr.name = [renamed[n0], ...rest].join('.'); }
    for (const tr of cc.tracks) {
      const [bn, prop] = tr.name.split('.');
      if (prop !== 'position' || !restLocal[bn]) continue;
      const a = restLocal[bn], b = bones[bn].position;
      for (let i = 0; i < tr.values.length; i += 3) { tr.values[i] += b.x - a.x; tr.values[i + 1] += b.y - a.y; tr.values[i + 2] += b.z - a.z; }
    }
    clips[cc.name] = cc;
  }
  return clips;
}

/** A player: play(name) stops the others and starts one clip at the given speed. */
export function player(root, clips, speed) {
  const mixer = new THREE.AnimationMixer(root);
  const play = (name) => { mixer.stopAllAction(); const c = clips[name] || clips.idle || Object.values(clips)[0]; if (!c) return null; const a = mixer.clipAction(c); a.timeScale = speed; a.play(); return a; };
  return { mixer, play };
}
