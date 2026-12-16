// Overhearing the town (npcs.md §5.5, multiplayer.md §12): when two NPCs talk near you, the server sends the whole
// exchange at once (npcLine, one message per line). Line i shows i × gapMs later as a bubble over its speaker, who
// turns to face the one they're talking to. Only players near enough get them, so every line that arrives is shown.
// Unsequenced: drop mid-talk and you miss the rest. Text only (§15). Kept on the game's own clock, so frames stepped
// by hand in tests play it out the same way.
import { addBubble } from '../ui/bubbles.ts';
import { faceToward, npcHead, townsfolk } from './townsfolk.ts';

interface Line {
  due: number;
  npcId: string;
  toNpcId: string;
  text: string;
  lastMs: number;
}
let clock = 0;
const queue: Line[] = [];

export function npcLine(m: {
  npcId: string;
  toNpcId: string;
  text: string;
  i: number;
  n: number;
  gapMs: number;
}): void {
  queue.push({
    due: clock + (m.i * m.gapMs) / 1000,
    npcId: m.npcId,
    toNpcId: m.toNpcId,
    text: m.text,
    // they keep facing each other until a gap after the last line
    lastMs: (m.n - m.i) * m.gapMs,
  });
  queue.sort((a, b) => a.due - b.due);
}

/** Each frame: show the lines that are due. */
export function updOverheard(dt: number): void {
  clock += dt;
  while (queue.length && (queue[0]?.due ?? Infinity) <= clock) {
    const l = queue.shift() as Line;
    const who = townsfolk().find((t) => t.id === l.npcId);
    if (!who) continue; // out of sight now
    faceToward(l.npcId, l.toNpcId, Date.now() + l.lastMs);
    faceToward(l.toNpcId, l.npcId, Date.now() + l.lastMs);
    addBubble(who.name, l.text, who.obj.position.x, who.obj.position.z, () => npcHead(l.npcId), 'npc');
  }
}

/** For tests. */
export const overheardQueue = (): number => queue.length;
