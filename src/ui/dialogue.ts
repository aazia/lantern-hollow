// Space = talk to the nearest person in front of you (CLAUDE.md §3). The town's NPCs (online) get a real
// conversation (./talk.ts); everyone else (the goblins, fairies and fae drawn by the world itself) still answers
// with a small pre-written line. Either box closes on a click outside it, on walking out of range, or on Esc
// (outside fullscreen); the stub also on Space again.
import { frogInFront } from '../npc/frog.ts';
import { openFrog } from './frog.ts';
import * as THREE from 'three';
import { faes } from '../npc/fae.ts';
import { fairies } from '../npc/fairies.ts';
import { goblins } from '../npc/goblins.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';
import { townsfolk } from '../npc/townsfolk.ts';
import { canTalkOnline, closeNpcTalk, npcTalkContains, npcTalkOpen, openNpcTalk } from './talk.ts';

interface Who {
  pos: THREE.Vector3;
  kind: string;
  name: string;
  /** A town NPC the server talks for. */
  npcId?: string;
}
let box: HTMLElement | null = null;
let with_: Who | null = null;

/** Everyone you can talk to on land right now. */
export function people(): Who[] {
  return [
    ...townsfolk().map((t) => ({ pos: t.obj.position, kind: '', name: t.name, npcId: t.id })),
    // a goblin at home in its cave (src/npc/goblinUpdate.ts caveVisit) is out of reach
    ...goblins.filter((b) => b.g.visible).map((b) => ({ pos: b.g.position, kind: 'Goblin', name: b.name })),
    ...fairies.map((f) => ({ pos: f.g.position, kind: 'Fairy', name: f.name })),
    ...faes.map((f) => ({ pos: f.g.position, kind: 'Fae', name: f.name })),
  ];
}

/** Ground distance from the player, in metres. */
const dist = (p: THREE.Vector3): number => Math.hypot(p.x - P.x, p.z - P.z);

/** The nearest person within talkRange and roughly in front of you (within ~60° of where you face). A town NPC in
 * reach wins over the world's own goblins, fairies and fae, who only have a pre-written line: Space should reach
 * whoever can actually answer. */
export function nearestInFront(): Who | null {
  const fx = -Math.sin(G.yaw),
    fz = -Math.cos(G.yaw);
  let best: Who | null = null,
    bd = Infinity;
  for (const w of people()) {
    const d = dist(w.pos);
    if (d > CONFIG.controls.talkRange) continue;
    const dot = d < 0.3 ? 1 : ((w.pos.x - P.x) * fx + (w.pos.z - P.z) * fz) / d;
    if (dot < 0.5) continue;
    const better = !best || (!!w.npcId && !best.npcId) || (!!w.npcId === !!best.npcId && d < bd);
    if (!better) continue;
    best = w;
    bd = d;
  }
  return best;
}

function el(): HTMLElement {
  if (box) return box;
  box = document.createElement('div');
  box.id = 'talk';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.append(document.createElement('b'), document.createElement('p'));
  document.body.append(box);
  return box;
}

export function toggleTalk(): void {
  if (G.ui === 'talk') return closeTalk();
  if (G.ui !== 'none' || G.mode !== 'land') return;
  const w = nearestInFront();
  // a townsperson who can answer wins; else your own frog, if it's the one in front of you
  if (!w?.npcId && frogInFront()) return openFrog();
  if (!w) return;
  with_ = w;
  if (w.npcId && canTalkOnline()) return openNpcTalk(w.npcId, w.name);
  const b = el();
  const [title, line] = [b.querySelector('b'), b.querySelector('p')];
  if (title) title.textContent = `${w.kind} · ${w.name}`;
  if (line)
    line.textContent = `${w.name} looks up at you and smiles, but the words will have to wait: conversations come to the hollow soon.`;
  b.hidden = false;
  G.ui = 'talk';
}

/** Close the talk box; with a click target, only if the click was outside it. */
export function closeTalk(clicked: Node | null = null): void {
  if (G.ui !== 'talk' || (clicked && (box?.contains(clicked) || npcTalkContains(clicked)))) return;
  if (npcTalkOpen()) closeNpcTalk();
  if (box) box.hidden = true;
  with_ = null;
  G.ui = 'none';
}

let talkCheck = 0;
/** Each frame: walking away ends the conversation; every few frames, the talk cursor shows when someone is in reach. */
export function updDialogue(): void {
  if (++talkCheck % 6 === 0)
    document.body.classList.toggle(
      'can-talk',
      G.ui === 'none' && G.mode === 'land' && nearestInFront() !== null,
    );
  if (G.ui === 'talk' && (!with_ || G.mode !== 'land' || dist(with_.pos) > CONFIG.controls.talkRange + 1))
    closeTalk();
}
