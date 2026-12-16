// The keyboard controls of CLAUDE.md §3 as a small state machine: keys in, intents out. No DOM, so the double-tap
// rule can be unit-tested with made-up timestamps (tests/unit/controls.test.ts).
//
// Double-tap ↑ (jump on land, rise underwater): a second *fresh* press of ↑ (not keyboard auto-repeat) within
// `doubleTapMs` of the previous fresh press, with ↑ released in between. Holding ↑ or slow taps never count.

export interface Intents {
  /** ↑ is held. */
  forward: boolean;
  /** -1 = turn left (←), 1 = turn right (→), 0 = both or neither. */
  turn: -1 | 0 | 1;
  run: boolean;
  /** ↓ is held: crouch on land, sink underwater. */
  down: boolean;
  /** Set once by a double-tap of ↑; the game takes it with takeJump(). */
  jump: boolean;
  /** Underwater: the double-tapped ↑ is still held. */
  rise: boolean;
}

export interface Controls {
  key(code: string, down: boolean, repeat: boolean, timeMs: number): void;
  /** Read and clear the one-shot jump. */
  takeJump(): boolean;
  /** Release everything (window lost focus). */
  clear(): void;
  readonly state: Readonly<Intents>;
}

/** The keys this module owns; everything else (Space, Enter, A, I, J, F, M...) belongs to the UI. */
export const MOVE_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]);

export function createControls(doubleTapMs: () => number): Controls {
  const held = new Set<string>();
  let lastUpPress = -Infinity;
  let releasedSinceLastPress = true;
  const s: Intents = { forward: false, turn: 0, run: false, down: false, jump: false, rise: false };
  const sync = (): void => {
    s.forward = held.has('ArrowUp');
    s.turn = ((held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0)) as -1 | 0 | 1;
    s.run = held.has('ShiftLeft') || held.has('ShiftRight');
    s.down = held.has('ArrowDown');
    if (!s.forward) s.rise = false;
  };
  return {
    state: s,
    key(code, down, repeat, timeMs) {
      if (!MOVE_KEYS.has(code)) return;
      if (code === 'ArrowUp') {
        if (down && !repeat && !held.has('ArrowUp')) {
          if (releasedSinceLastPress && timeMs - lastUpPress <= doubleTapMs()) {
            s.jump = true;
            s.rise = true;
            lastUpPress = -Infinity; // a triple tap is one jump, not two
          } else lastUpPress = timeMs;
          releasedSinceLastPress = false;
        } else if (!down) releasedSinceLastPress = true;
      }
      if (down) held.add(code);
      else held.delete(code);
      sync();
    },
    takeJump() {
      const j = s.jump;
      s.jump = false;
      return j;
    },
    clear() {
      held.clear();
      s.jump = false;
      releasedSinceLastPress = true;
      lastUpPress = -Infinity;
      sync();
    },
  };
}
