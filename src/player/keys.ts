// The one controls instance the game reads each frame (filled by src/player/input.ts).
import { createControls } from './controls.ts';
import { CONFIG } from '../config.ts';

export const ctl = createControls(() => CONFIG.controls.doubleTapMs);
