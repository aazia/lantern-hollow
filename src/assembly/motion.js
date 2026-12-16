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

/** Kits with face bones (bipeds, extras.kit.faceBones): body clips lose their face tracks and
 *  expression clips (expr_*) keep only theirs, so an expression plays over any body clip. */
export function splitFace(clips, faceBones = []) {
  if (!faceBones.length) return clips;
  const face = new Set(faceBones), isFace = (tr) => face.has(tr.name.split('.')[0]);
  for (const c of Object.values(clips)) c.tracks = c.tracks.filter((tr) => (c.name.startsWith('expr_') ? isFace(tr) : !isFace(tr)));
  return clips;
}

/** A player: play(name) stops the other body clips and starts one at the given speed;
 *  expression(name) holds a face pose (expr_<name>) over whatever the body plays. */
/** Face loops are authored over one clip loop and played slower: about four seconds a loop, one blink in it. */
export const FACE_SPEED = 0.25;

export function player(root, clips, speed) {
  const mixer = new THREE.AnimationMixer(root);
  let face = null, body = null;
  const play = (name) => {
    const c = clips[name] || clips.idle || Object.values(clips)[0]; if (!c) return null;
    if (!face) mixer.stopAllAction(); else if (body) body.stop();
    body = mixer.clipAction(c); body.timeScale = speed; body.play(); return body;
  };
  const expression = (name) => {
    const c = clips['expr_' + name]; if (!c) return null;
    if (face) face.stop();
    face = mixer.clipAction(c); face.timeScale = FACE_SPEED; face.play(); return face;
  };
  return { mixer, play, expression };
}
