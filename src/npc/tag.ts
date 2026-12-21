// The name tag shown for the creature or person you look at.
// (Split from the single-file client in P2; behaviour unchanged.)
import { currentView, eyePos } from '../player/view.ts';
import { bubbleNearTop } from '../ui/bubbles.ts';
import { inWater } from '../player/player.ts';
import { camera } from '../render/renderer.ts';
import { tagEl } from '../ui/dom.ts';
import { dflies, frogs, jellies, moths, snails } from '../world/fauna.ts';
import { V } from '../world/terrain.ts';
import { camF, tmpV } from './anim.ts';
import { faes } from './fae.ts';
import { memorialTrees } from '../world/memorials.ts';
import { fairies } from './fairies.ts';
import { goblins } from './goblins.ts';
import type * as THREE from 'three';
import { G, type Tag } from '../state.ts';

export function updTag(dt: number): void {
  camera.getWorldDirection(camF);
  // from where you stand, level: a high camera looks down at your own feet
  if (currentView() === 'high') camF.setY(0).normalize();
  const pp = eyePos();
  // (assigned inside look(), so not narrowed to null here)
  let best = null as Tag | null,
    bs = 0;
  const look = (o: THREE.Vector3, txt: Tag, md = 8): void => {
    tmpV.subVectors(o, pp);
    const d = tmpV.length();
    if (d > md || d < 0.2) return;
    const dot = tmpV.dot(camF) / d;
    const s = dot - (d / md) * 0.25;
    if (dot > 0.93 && s > bs) {
      bs = s;
      best = txt;
    }
  };
  if (G.mode === 'uw') {
    if (!G.UW) throw new Error('underwater before the reef world was built');
    G.UW.tags(look);
  } else {
    goblins.forEach((b) => look(b.g.position.clone().add(V(0, 0.6, 0)), ['Goblin · ' + b.name, b.doing]));
    fairies.forEach((f) =>
      look(f.g.position.clone(), [
        'Fairy · ' + f.name,
        f.curious ? 'curious about you' : 'shy, keeps its distance',
      ]),
    );
    faes.forEach((f) =>
      look(
        f.g.position.clone().add(V(0, 0.8, 0)),
        [
          'Fae · ' + f.name,
          f.role === 'dance'
            ? 'dancing round the fire'
            : f.role === 'commune'
              ? 'communing with the river spirits'
              : f.role === 'vendor'
                ? 'trading ' + f.stall?.goods
                : f.state === 'trade'
                  ? 'bartering ' + f.offer + ' for ' + f.want
                  : f.last || 'browsing the market',
        ],
        9,
      ),
    );
    frogs.forEach((f) =>
      look(f.g.position.clone(), ['Frog · ' + f.name, 'sings when it thinks no one is listening'], 10),
    );
    snails.forEach((s) => look(s.g.position.clone(), ['Glow snail · ' + s.name, 'in no hurry at all'], 6));
    moths.forEach((m) => look(m.g.position.clone(), ['Luna moth', 'drawn to the lantern flowers'], 8));
    jellies.forEach((j) => look(j.g.position.clone(), ['Sky jelly', 'drifting on the night air'], 25));
    dflies.forEach((d) => look(d.g.position.clone(), ['Dragonfly', 'hunting gnats over the water'], 8));
    // memorial trees: the name of the life that ended, as plain text (none for a deleted account's: it stays unnamed)
    memorialTrees().forEach(
      (m) =>
        m.name &&
        look(
          m.at,
          [
            'In memory of ' + m.name,
            m.stage === 'seedling' ? 'a seedling where they fell' : 'a tree where they fell',
          ],
          10,
        ),
    );
    if (!best && inWater()) best = ['The river', 'press ↓ to dive into the reef below'];
  }
  // while you talk with someone, the card doesn't name whoever else is behind them; while you choose a tent spot the
  // hint has the top of the screen; and a speech bubble up there isn't covered by it
  if (G.ui === 'talk' || G.ui === 'pitch' || bubbleNearTop()) {
    best = null;
    G.tagT = 0;
  }
  if (best) {
    if (!G.tagWho || G.tagWho[0] !== best[0] || G.tagWho[1] !== best[1]) {
      const title = tagEl.querySelector('b'),
        sub = tagEl.querySelector('span');
      if (!title || !sub) throw new Error('the name tag needs a <b> and a <span>');
      title.textContent = best[0];
      sub.textContent = best[1];
    }
    G.tagWho = best;
    G.tagT = 1.2;
  } else G.tagT -= dt;
  tagEl.style.opacity = G.tagT > 0 ? '1' : '0';
}
