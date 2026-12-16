// Being a ghost (survival.md §16.6; backend1's #257): when you would die, your body is gone but you are still here.
// A quiet card says so (only on dying, not on logging in as one); the world goes pale; a line says how many days are
// left; A offers only "Reach for it", the practice that brings you back. Each step's words come as a note, and how far
// you've come shows only as a brightening glow, never a number (skill numbers are never shown). Returning shows its
// own card. All the words are characters' (content/cast/near-death/words.json); the look is ./ghost-look.ts.
// Final death (PR C) waits for Azia's answers and isn't here.
import type { ServerMessage } from '../../shared/messages.ts';
import WORDS from '../../content/cast/near-death/words.json';
import { serverNow } from '../npc/townsfolk.ts';
import { GHOST_LOOK } from './ghost-look.ts';
import { note } from './notes.ts';

type Ghost = Extract<ServerMessage, { type: 'ghost' }>;
type Step = 'touch' | 'nudge' | 'hold' | 'use';
const DAY = 86_400_000;
/** The words, with placeholders for the two short lines until characters' land (#262 makes them optional). */
const W = WORDS as typeof WORDS & { daysLeft?: string; unheard?: string };
const fill = (s: string, k: string, v: string): string => s.split(`{${k}}`).join(v);

let ghost = false;
let progress = 0;
let veil: HTMLElement | null = null;
let line: HTMLElement | null = null;
let card: HTMLElement | null = null;

export const isGhost = (): boolean => ghost;

/** What an NPC who can't see you says to you, as a line in the talk box. */
export const unheard = (name: string): string =>
  fill(W.unheard ?? '{name} doesn’t seem to hear you.', 'name', name);

function daysText(m: Ghost): string {
  if (m.lastDay) return W.lastDay;
  const days = Math.max(1, Math.ceil((m.msLeft ?? 0) / DAY));
  return fill(W.daysLeft ?? '{days} days to find your way back.', 'days', String(days));
}

function els(): void {
  if (veil) return;
  veil = document.createElement('div');
  veil.id = 'ghostVeil';
  veil.hidden = true;
  veil.setAttribute('aria-hidden', 'true');
  line = document.createElement('div');
  line.id = 'ghostLine';
  line.hidden = true;
  line.setAttribute('role', 'status');
  card = document.createElement('section');
  card.id = 'ghostCard';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  document.body.append(veil, line, card);
}

function paint(): void {
  if (!veil) return;
  const L = GHOST_LOOK;
  const glow = L.glowMin + (L.glowMax - L.glowMin) * progress;
  veil.style.setProperty('--ghost-tint', L.tint);
  veil.style.setProperty('--ghost-tint-strength', String(L.tintStrength));
  veil.style.setProperty('--ghost-desaturate', String(L.desaturate));
  veil.style.setProperty('--ghost-glow', L.glow);
  veil.style.setProperty('--ghost-glow-strength', glow.toFixed(3));
}

let dismiss: (() => void) | null = null;
function showCard(title: string, ...text: string[]): void {
  els();
  const c = card as HTMLElement;
  const h = document.createElement('h2');
  h.textContent = title;
  c.replaceChildren(h, ...text.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
  c.hidden = false;
  dismiss?.();
  // any click or key closes it, after a moment so the key that was already down doesn't
  const shownAt = performance.now();
  const close = (): void => {
    if (performance.now() - shownAt < 400) return;
    c.hidden = true;
    dismiss?.();
  };
  addEventListener('pointerdown', close, true);
  addEventListener('keydown', close, true);
  dismiss = () => {
    removeEventListener('pointerdown', close, true);
    removeEventListener('keydown', close, true);
    dismiss = null;
  };
}

/** The server's word: you died (a ghost now), you're still one (on arrival, after each reach), or you're back. */
export function onGhost(m: Ghost): void {
  els();
  if (m.state === 'returned') {
    ghost = false;
    progress = 0;
    (veil as HTMLElement).hidden = true;
    (line as HTMLElement).hidden = true;
    showCard(W.returned.title, W.returned.text, W.returnedWarning);
    return;
  }
  const was = ghost;
  ghost = true;
  progress = Math.min(1, Math.max(0, m.progress ?? progress));
  // the card only when it has just happened; arriving as a ghost goes straight to being one
  if (!was && !m.replyTo && m.diedAt !== undefined && serverNow() - m.diedAt < 60_000)
    showCard(
      W.death.title,
      W.death.text,
      fill(W.ghost, 'days', String(Math.max(1, Math.ceil((m.msLeft ?? 0) / DAY)))),
    );
  (veil as HTMLElement).hidden = false;
  (line as HTMLElement).hidden = false;
  (line as HTMLElement).textContent = daysText(m);
  paint();
  if (m.stepUp && m.step && m.step !== 'embodied') {
    const words = W.steps[m.step as Step];
    if (words) note(words, true);
  }
}

/** For tests. */
export function ghostState(): { ghost: boolean; line: string | null; card: string[] | null; glow: string } {
  return {
    ghost,
    line: line && !line.hidden ? line.textContent : null,
    card: card && !card.hidden ? [...card.children].map((c) => c.textContent ?? '') : null,
    glow: veil?.style.getPropertyValue('--ghost-glow-strength') ?? '',
  };
}
