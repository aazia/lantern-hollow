// The first-login notices (accounts.md §17 step 4; launch PR B): three short screens a new player sees once, after
// "Are you 18 or older?" and before creating a settler: where your words go, that the hollow has ears, and the one
// wellbeing promise (§16.10). Wording: docs/design/drafts/notices.md (Azia edits it there; this copies it).
// Seen once per device for now (localStorage, NOTICES_VERSION); once backend's `noticesSeen` lands, per account.
// ⚙ → "Privacy and data" shows the first screen again. Text is set with textContent only (security.md §15).
import { exportSection } from './exportData.ts';
import { onAccountDeleted, renderDelete } from './accountDelete.ts';
import { G } from '../state.ts';

/** Raise when the wording changes enough that everyone should read it again. */
export const NOTICES_VERSION = 1;
const KEY = 'lh_notices_seen';

interface Screen {
  title: string;
  paras: string[];
  /** Shown under "The longer version". */
  more?: string[];
}
export const SCREENS: readonly Screen[] = [
  {
    title: 'Before you step in',
    paras: [
      "The townsfolk here are written by an AI. When you talk to them, what you say is sent to Anthropic's AI " +
        "service so they can answer you, and it's stored on the game's server so they remember you.",
      "Kept while you play: your conversations, your journal, what you've made and traded, and what the townsfolk " +
        'remember about you.',
      'You can export all of it, or delete your account, any time from ⚙ → Privacy and data. If you leave, the town ' +
        'keeps the shape of what you did but not who you were: the townsfolk remember “a drifter”, in their ' +
        'own words, never yours, and your name, settler, journal and chats are deleted.',
      'Lantern Hollow is for adults (18+).',
    ],
    more: [
      'Deleted when you delete your account: your account, settler, bag and storage, private journal entries and ' +
        'drafts, chat logs, and the record of what your conversations cost (kept only as totals).',
      // Azia's words, exactly (2026-12-16)
      'Your journal drafts are never read by the AI or by anyone; only pieces you choose to share with your writing ' +
        'buddy are.',
      'Kept without your name: what the townsfolk remember of you, as paraphrase with anything identifying taken ' +
        'out; Forum pieces you helped write, signed “a drifter”; your memorial trees, unnamed.',
      "The game's own logs of what happened and what the AI cost stay in the game for 90 days, then move to " +
        'long-term storage.',
    ],
  },
  {
    title: 'People talk here',
    paras: [
      'This is a small town. If others are near when you speak, they may hear you, and that includes the ' +
        'townsfolk, who gossip. Something said by the river can travel.',
      'To speak to one person only, start your message with /w and their name.',
    ],
  },
  {
    title: 'One promise',
    paras: [
      "The hollow isn't afraid of sadness, and you can talk about hard things here.",
      'But if you tell anyone here that you are about to kill yourself, Azia (who made this place) is told, so that ' +
        'a real person knows and can reach out. Nothing else you say is ever passed on like this.',
    ],
  },
];

let card: HTMLElement | null = null;
let at = -1;
let onDone: (() => void) | null = null;
let only = false;

export function noticesSeen(): boolean {
  try {
    return Number(localStorage.getItem(KEY)) >= NOTICES_VERSION;
  } catch {
    return false;
  }
}

function el(): HTMLElement {
  if (card) return card;
  card = document.createElement('section');
  card.id = 'noticesCard';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  document.body.append(card);
  return card;
}

function render(): void {
  const s = SCREENS[at];
  if (!s) return;
  const c = el();
  const h = document.createElement('h2');
  h.textContent = s.title;
  const body = document.createElement('div');
  body.className = 'paras';
  for (const t of s.paras) {
    const p = document.createElement('p');
    p.textContent = t;
    body.append(p);
  }
  const parts: HTMLElement[] = [h, body];
  if (s.more) {
    const d = document.createElement('details');
    const sum = document.createElement('summary');
    sum.textContent = 'The longer version';
    d.append(sum);
    for (const t of s.more) {
      const p = document.createElement('p');
      p.textContent = t;
      d.append(p);
    }
    parts.push(d);
  }
  // ⚙ → Privacy and data: the first screen, then what you can do about it
  if (only) parts.push(exportSection());
  const row = document.createElement('div');
  row.className = 'choices';
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = only ? 'Close' : 'Continue';
  go.addEventListener('click', next);
  row.append(go);
  if (only) {
    // …and Delete my account is there too (accounts.md §17)
    const del = document.createElement('button');
    del.type = 'button';
    del.id = 'deleteOpen';
    del.textContent = 'Delete my account';
    del.addEventListener('click', () => renderDelete(c, render));
    row.append(del);
  }
  if (!only) {
    const step = document.createElement('span');
    step.className = 'step';
    step.textContent = `${at + 1} of ${SCREENS.length}`;
    row.append(step);
  }
  parts.push(row);
  c.replaceChildren(...parts);
  c.hidden = false;
  go.focus();
}

function next(): void {
  if (!only && at < SCREENS.length - 1) {
    at++;
    render();
    return;
  }
  if (!only)
    try {
      localStorage.setItem(KEY, String(NOTICES_VERSION));
    } catch {
      /* private mode: shown again next time, which is fine */
    }
  if (card) card.hidden = true;
  at = -1;
  if (G.ui === 'notices') G.ui = 'none';
  const done = onDone;
  onDone = null;
  done?.();
}

/** The three screens, then `done` (straight away when already seen). */
export function showNotices(done: () => void): void {
  if (noticesSeen()) return done();
  only = false;
  onDone = done;
  at = 0;
  G.ui = 'notices';
  render();
}

/** ⚙ → Privacy and data: the first screen again, on its own. */
export function showPrivacy(): void {
  if (G.ui !== 'none' && G.ui !== 'settings') return;
  only = true;
  onDone = null;
  at = 0;
  G.ui = 'notices';
  render();
}

/** The account is gone: its one closing line, over everything, for good (the socket closes next). */
export function showDeleted(): void {
  only = true;
  onDone = null;
  at = -1;
  G.ui = 'notices';
  onAccountDeleted(el());
}

/** For tests. */
export function noticesState(): { open: boolean; title: string | null; seen: boolean } {
  return {
    open: !!card && !card.hidden,
    title: card && !card.hidden ? (card.querySelector('h2')?.textContent ?? null) : null,
    seen: noticesSeen(),
  };
}
