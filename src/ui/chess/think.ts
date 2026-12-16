// Asks the worker (./worker.ts) for the NPC's move. One question at a time; a newer one wins (the older answer is
// dropped). Falls back to thinking on the main thread only where Workers don't exist (tests in Node).
import type { Difficulty } from '../../core/chess/engine.ts';
import type { Answer, Ask } from './worker.ts';

let worker: Worker | null = null;
let next = 0;
const waiting = new Map<number, (uci: string | null) => void>();

function get(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<Answer>) => {
    waiting.get(e.data.id)?.(e.data.uci);
    waiting.delete(e.data.id);
  };
  return worker;
}

/** The NPC's move for this position, or null if there is none (the game is over). */
export function think(fen: string, level: Difficulty): Promise<string | null> {
  const id = ++next;
  for (const [old, done] of waiting) {
    done(null);
    waiting.delete(old);
  }
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    get().postMessage({ id, fen, level } satisfies Ask);
  });
}
