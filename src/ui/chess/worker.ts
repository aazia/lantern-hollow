// The NPC's chess thinking, off the frame (docs/design/chess.md): Azia's engine (src/core/chess/engine.ts) in a Web
// Worker. The game asks for a move for a position at a difficulty; the answer goes to the server as `npcMove`, which
// checks it like any move.
import { DIFFICULTY, botMove, type Difficulty } from '../../core/chess/engine.ts';

export interface Ask {
  id: number;
  fen: string;
  level: Difficulty;
}
export interface Answer {
  id: number;
  uci: string | null;
}

self.onmessage = (e: MessageEvent<Ask>) => {
  const { id, fen, level } = e.data;
  const uci = botMove(fen, DIFFICULTY[level], Math.random);
  self.postMessage({ id, uci } satisfies Answer);
};
