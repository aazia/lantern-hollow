// Diving into the reef world and surfacing: what the player sees and hears. The timing and the movement are the core's
// (src/core/move.ts); this turns its events into the splash, the fade card, the sounds and the reef itself.
// Underwater (CLAUDE.md §3): ↑ swims forward, ←/→ turn, double-tap and hold ↑ rises, ↓ sinks; swimming up to the
// top surfaces you.
import type { MoveEvent } from '../core/move.ts';
import { actx, master, noise, setAudioUW, soundOn } from '../audio/audio.ts';
import { fade, fadeT } from '../ui/dom.ts';
import { setHud } from '../ui/hud.ts';
import { buildUW } from '../world/reef.ts';
import { ripple, splash } from '../world/riverLife.ts';
import { withSeed } from '../world/terrain.ts';
import { G } from '../state.ts';

/** The reef's own seed: it's built on the first dive, the same every session (decisions 2026-12-17-client-reef-seed). */
export const REEF_SEED = 20261216;
/** The reef world, built on first need from its own seeded stream. */
export function reef(): NonNullable<typeof G.UW> {
  G.UW ??= withSeed(REEF_SEED, buildUW);
  return G.UW;
}

/** The effects of one movement event (called right after the core step that made it). */
export function onMoveEvent(ev: MoveEvent): void {
  switch (ev.type) {
    case 'splash':
      splash(ev.x, ev.z, ev.n, ev.size);
      break;
    case 'ripple':
      ripple(ev.x, ev.z, 0.35);
      break;
    case 'diveStart':
      fadeT.textContent = 'The water world';
      fade.classList.add('on');
      if (soundOn && actx) noise(0.8, 500, 0.6, 0.3, 0, master);
      break;
    case 'surfaceStart':
      fadeT.textContent = 'Lantern Hollow';
      fade.classList.add('on');
      break;
    case 'entered':
      if (ev.mode === 'uw') reef();
      setAudioUW(ev.mode === 'uw');
      setHud();
      G.tagT = 0;
      fade.classList.remove('on');
      break;
  }
}
