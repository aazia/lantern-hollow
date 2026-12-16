// Three lives (survival.md §16.6; backend1's #303): a small row of lanterns by the stomach, lit for each life left,
// dark for each one lost. Only you see yours (`welcome.you.lives` is on your own welcome); no number on screen, only a
// plain title for a screen reader. A death lowers it (`ghost.livesLeft`) and the lantern that goes out fades once. As a
// ghost the lanterns stay, with the days-left line (./ghost.ts). Between lives, on the final card and while making a
// new person, nothing; the new person's welcome brings three again. Solo, or a server that doesn't send lives: nothing.
import type { ServerMessage } from '../../shared/messages.ts';

type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
type Ghost = Extract<ServerMessage, { type: 'ghost' }>;

let row: HTMLElement | null = null;
let left = 0;
let of = 0;
let shown = false;

function el(): HTMLElement {
  if (row) return row;
  row = document.createElement('div');
  row.id = 'lives';
  row.hidden = true;
  row.setAttribute('role', 'img');
  document.body.append(row);
  return row;
}

function draw(goingOut = -1): void {
  const r = el();
  r.hidden = !shown || of <= 0;
  if (r.hidden) return;
  const label = `Lanterns: ${left} of ${of} still lit`;
  r.title = label;
  r.setAttribute('aria-label', label);
  r.replaceChildren(
    ...Array.from({ length: of }, (_, i) => {
      const l = document.createElement('i');
      l.className = i < left ? 'lit' : i === goingOut ? 'dark out' : 'dark';
      return l;
    }),
  );
}

/** Your welcome: how many lives you have, or nothing (between lives, or a server without lives). */
export function livesOnWelcome(m: Welcome): void {
  const l = m.you?.lives;
  shown = !!l && !m.between;
  left = l ? Math.min(l.left, l.of) : 0;
  of = l?.of ?? 0;
  draw();
}

/** A death you weren't saved from: one lantern goes out. Final death hides them (the final card, then a new person). */
export function livesOnGhost(m: Ghost): void {
  if (m.state === 'final') {
    shown = false;
    draw();
    return;
  }
  if (m.livesLeft === undefined || !of) return;
  const was = left;
  left = Math.max(0, Math.min(m.livesLeft, of));
  if (left !== was) draw(left < was ? left : -1); // the ghost's progress updates repeat it: don't restart the fade
}

/** For tests: what's on screen. */
export function livesState(): {
  shown: boolean;
  lit: number;
  dark: number;
  going: number;
  label: string | null;
} {
  const r = row;
  const on = !!r && !r.hidden;
  return {
    shown: on,
    lit: on ? r.querySelectorAll('.lit').length : 0,
    dark: on ? r.querySelectorAll('.dark').length : 0,
    going: on ? r.querySelectorAll('.out').length : 0,
    label: on ? r.getAttribute('aria-label') : null,
  };
}
