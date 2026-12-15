// The quality setting (high / low) and its button.
// (Split from the single-file client in P2; behaviour unchanged.)
import { qual } from '../ui/dom.ts';
import { thinable } from './materials.ts';
import { resize } from './post.ts';
import { rtMain } from './renderer.ts';
import { G } from '../state.ts';

export function setQuality(q: 'high' | 'low', save = true): void {
  G.Q = q;
  if (save)
    try {
      localStorage.setItem('lh_quality', q);
    } catch (e) {}
  G.PR = G.Q === 'high' ? Math.min(devicePixelRatio || 1, 1.5) : 1;
  rtMain.samples = G.Q === 'high' ? 4 : 0;
  rtMain.dispose();
  thinable.forEach((m) => {
    const n = m.userData.n as number;
    m.count = G.Q === 'high' ? n : Math.ceil(n / 2);
  });
  resize();
  qual.textContent = 'Quality: ' + (G.Q === 'high' ? 'High' : 'Low');
}
export function initQuality1(): void {
  qual.onclick = () => setQuality(G.Q === 'high' ? 'low' : 'high');
}
