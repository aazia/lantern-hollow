// The quality setting (high / low) and its button.
// (Split from the single-file client in P2; behaviour unchanged.)
import { qual } from '../ui/dom.js';
import { thinable } from './materials.js';
import { resize } from './post.js';
import { rtMain } from './renderer.js';
import { G } from '../state.js';

export function setQuality(q, save = true) {
  G.Q = q;
  if (save)
    try {
      localStorage.setItem('lh_quality', q);
    } catch (e) {}
  G.PR = G.Q === 'high' ? Math.min(devicePixelRatio || 1, 1.5) : 1;
  rtMain.samples = G.Q === 'high' ? 4 : 0;
  rtMain.dispose();
  thinable.forEach((m) => {
    m.count = G.Q === 'high' ? m.userData.n : Math.ceil(m.userData.n / 2);
  });
  resize();
  qual.textContent = 'Quality: ' + (G.Q === 'high' ? 'High' : 'Low');
}
export function initQuality1() {
  qual.onclick = () => setQuality(G.Q === 'high' ? 'low' : 'high');
}
