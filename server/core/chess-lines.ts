// What an NPC says when you try to talk to them mid-game (docs/design/chess.md): characters' banked lines,
// content/cast/chess/busy.json, never AI. An NPC without lines says Azia's "Mid-game. After."
import { z } from 'zod';
import BUSY from '../../content/cast/chess/busy.json' with { type: 'json' };

const Lines = z.record(z.string(), z.array(z.string().min(1).max(80)).min(1));
const LINES = Lines.parse(BUSY);
const FALLBACK = 'Mid-game. After.';

/** One of this NPC's lines (`pick` in [0, 1)). */
export function chessBusyLine(npcId: string, pick: number): string {
  const xs = LINES[npcId];
  if (!xs) return FALLBACK;
  return xs[Math.min(xs.length - 1, Math.floor(pick * xs.length))] ?? FALLBACK;
}
