// Final death (survival.md §16.6; backend1's PR C): this life is over. A card says so in characters' words
// (content/cast/near-death/words.json `final`) and stays until "Begin again", which opens settler creation for a new
// person. Its "Enter the hollow" sends `rebirth`; the server answers `reborn` and closes the socket (4004), and the
// client comes back as the new person with a fresh `welcome`. A refused settler reopens creation on its last step
// with the reason. While between lives nothing else works: no walking, no actions. Text only (§15).
import type { SettlerDraft } from '../../shared/settler.ts';
import { ARRIVAL } from '../../shared/places.ts';
import WORDS from '../../content/cast/near-death/words.json';
import { G } from '../state.ts';
import { P } from '../player/player.ts';
import { clearGhost } from './ghost.ts';
import { closeCreation, openCreation } from './creation/flow.ts';
import { note } from './notes.ts';
import { closeTalk } from './dialogue.ts';
import { closeDeal } from './deal.ts';
import { closeActions } from './actions.ts';
import { closeMap } from './map.ts';
import { closeChat } from './chat.ts';
import { closePanels } from './inventory.ts';

const W = WORDS.final;

let send: ((settler: SettlerDraft) => string) | null = null;
/** Set by src/player/online.ts while connected. */
export function setRebirthSender(f: ((settler: SettlerDraft) => string) | null): void {
  send = f;
}

let between = false;
let card: HTMLElement | null = null;
let asked: { id: string; draft: SettlerDraft } | null = null;
let reborn = false;

export const isBetween = (): boolean => between;

function show(): void {
  if (!card) {
    card = document.createElement('section');
    card.id = 'finalCard';
    card.setAttribute('role', 'dialog');
    document.body.append(card);
  }
  const h = document.createElement('h2');
  h.textContent = W.title;
  const p = document.createElement('p');
  p.textContent = W.text;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'begin';
  b.textContent = W.button;
  b.disabled = asked !== null;
  b.addEventListener('click', beginAgain);
  card.replaceChildren(h, p, b);
  card.hidden = false;
  G.ui = 'final';
}

function beginAgain(): void {
  if (!card || asked) return;
  card.hidden = true;
  G.ui = 'none';
  openCreation(undefined, { done: rebirth });
}

function rebirth(draft: SettlerDraft): void {
  const id = send?.(draft) ?? '';
  if (!id) {
    // not connected right now: back to the card, and the button works again once we are
    show();
    note("You're not connected right now. Try again in a moment.", true);
    return;
  }
  asked = { id, draft };
  show();
}

/** The server's word: this life is over (on dying, and on every arrival until a new life is made). */
export function onFinal(): void {
  between = true;
  clearGhost();
  if (G.ui === 'creation') return; // already making the new person
  // whatever was open closes: nothing else works between lives
  closeTalk();
  closeDeal();
  closeActions();
  closeMap();
  closeChat();
  closePanels();
  show();
}

/** Arriving: `between` until a new life is made. A welcome without it after `reborn` is the new person. */
export function onWelcome(m: { between?: true }): void {
  if (m.between) {
    between = true;
    return;
  }
  if (!between && !reborn) return;
  between = false;
  asked = null;
  if (card) card.hidden = true;
  if (G.ui === 'final') G.ui = 'none';
  if (reborn) {
    reborn = false;
    // the new person arrives where every newcomer does (the server places them within a metre of it)
    Object.assign(P, { x: ARRIVAL.x, z: ARRIVAL.z, vx: 0, vy: 0, vz: 0 });
  }
}

/** The new life is made; the socket closes next (4004) and the client reconnects as the new person. */
export function onReborn(m: { replyTo: string }): void {
  if (!asked || m.replyTo !== asked.id) return;
  reborn = true;
}

/** characters' wording, [DEFAULT, Azia to confirm]; also a first settler's (src/ui/firstSettler.ts). */
export const SETTLER_REFUSED: Record<string, { name: boolean; text: string }> = {
  name_taken: { name: true, text: 'Someone in the hollow already goes by that name. Try another.' },
  bad_settler: { name: false, text: "That didn't quite come through. Try once more." },
};

/** The server turned the new settler down: back into creation, on its last step, with the reason. */
export function onRebirthRefused(replyTo: string | undefined, reason: string | undefined): void {
  if (!asked || replyTo !== asked.id) return;
  const { draft } = asked;
  asked = null;
  if (reason === 'not_between') {
    // this life isn't over after all (an old tab, a race): nothing to begin again
    between = false;
    if (card) card.hidden = true;
    if (G.ui === 'final') G.ui = 'none';
    return;
  }
  if (card) card.hidden = true;
  G.ui = 'none';
  closeCreation();
  openCreation(draft.look, {
    done: rebirth,
    problem: SETTLER_REFUSED[reason ?? ''] ?? SETTLER_REFUSED.bad_settler,
  });
}

/** For tests. */
export function finalState(): { between: boolean; card: string[] | null; waiting: boolean } {
  return {
    between,
    card: card && !card.hidden ? [...card.children].map((c) => c.textContent ?? '') : null,
    waiting: asked !== null,
  };
}
