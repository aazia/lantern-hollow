// The tent frog's help card (npcs.md §5.9): topics, then questions, then answers, plus a box to ask in your own words.
// No AI: characters' scripted answers (src/ui/frogHelp.ts). Space by your frog opens it; ⚙ → "Help (the frog's
// notes)" opens it anywhere (Azia: the first night there's no frog yet). Walking away from the frog, Esc, or a click
// outside closes it. Text only (§15).
import { townsfolk } from '../npc/townsfolk.ts';
import { frogDistance, myFrog } from '../npc/frog.ts';
import { playFrog } from '../world/tentFrog.ts';
import { CONFIG } from '../config.ts';
import { G } from '../state.ts';
import { findAnswer, LINES, noMatch, topics, type HelpEntry } from './frogHelp.ts';
import { makePanel, type Panel } from './panel.ts';

const MET = 'lh_frog_met';
let panel: Panel | null = null;
let atFrog = false;
let view:
  { kind: 'home' } | { kind: 'topic'; menu: string } | { kind: 'answer'; entry: HelpEntry; asked?: string } =
  { kind: 'home' };
let said = '';
let lastAsked: { q: string; id: string | null } | null = null;

const pick = (list: readonly string[] | undefined): string =>
  list?.length ? (list[Math.floor(Math.random() * list.length)] ?? '') : '';

function button(text: string, cls: string, on: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.addEventListener('click', on);
  return b;
}
const para = (text: string, cls = ''): HTMLParagraphElement => {
  const p = document.createElement('p');
  if (cls) p.className = cls;
  p.textContent = text;
  return p;
};

function go(v: typeof view): void {
  view = v;
  if (panel) render(panel.el);
}

function ask(q: string): void {
  const text = q.trim();
  if (!text) return;
  const e = findAnswer(text);
  lastAsked = { q: text, id: e?.id ?? null };
  if (e) return go({ kind: 'answer', entry: e, asked: text });
  const names = townsfolk().map((t) => t.name.split(' ')[0] ?? t.name);
  said = noMatch(names.length ? (names[Math.floor(Math.random() * names.length)] ?? 'Hank') : 'Hank');
  go({ kind: 'home' });
}

function render(el: HTMLElement): void {
  const h = document.createElement('h2');
  h.textContent = atFrog ? 'Your frog' : "The frog's notes";
  const out: HTMLElement[] = [h];
  if (view.kind === 'home') {
    if (said) out.push(para(said, 'says'));
    const form = document.createElement('form');
    form.className = 'ask';
    const box = document.createElement('input');
    box.type = 'text';
    box.id = 'frogAsk';
    box.maxLength = 120;
    box.placeholder = 'Ask a question…';
    box.setAttribute('aria-label', 'Ask the frog a question');
    // keys typed here never reach the game (input.ts); Esc closes the card from here
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeFrog();
    });
    form.append(
      box,
      button('Ask', 'go', () => ask(box.value)),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ask(box.value);
    });
    const list = document.createElement('div');
    list.className = 'topics';
    list.append(...topics().map((t) => button(t.menu, 'topic', () => go({ kind: 'topic', menu: t.menu }))));
    out.push(form, list);
  } else if (view.kind === 'topic') {
    const menu = view.menu;
    const t = topics().find((x) => x.menu === menu);
    out.push(para(menu, 'crumb'));
    const list = document.createElement('div');
    list.className = 'questions';
    for (const e of t?.entries ?? [])
      list.append(button(cap(e.questions[0] ?? e.id), 'question', () => go({ kind: 'answer', entry: e })));
    out.push(
      list,
      button('Back', 'back', () => go({ kind: 'home' })),
    );
  } else {
    const e = view.entry;
    out.push(
      para(view.asked ? `“${view.asked}”` : cap(e.questions[0] ?? ''), 'crumb'),
      para(e.answer, 'answer'),
    );
    out.push(
      button('More about ' + e.menu.toLowerCase(), 'more', () => go({ kind: 'topic', menu: e.menu })),
      button('Back', 'back', () => go({ kind: 'home' })),
    );
  }
  el.replaceChildren(...out);
}
const cap = (s: string): string => (s ? s[0]?.toUpperCase() + s.slice(1) + (/[?.!]$/.test(s) ? '' : '?') : s);

function open(fromFrog: boolean): void {
  if (G.ui === 'settings') G.ui = 'none'; // from ⚙: the card replaces the settings panel
  document.getElementById('settings')?.setAttribute('hidden', '');
  if (G.ui !== 'none') return;
  atFrog = fromFrog;
  view = { kind: 'home' };
  let first = false;
  try {
    first = fromFrog && localStorage.getItem(MET) !== '1';
    if (first) localStorage.setItem(MET, '1');
  } catch {
    /* private mode: it introduces itself again, harmless */
  }
  said = fromFrog ? pick(first ? LINES.intro : [...(LINES.welcome_home ?? []), ...(LINES.idle ?? [])]) : '';
  panel?.open();
  const f = fromFrog && panel && !panel.el.hidden ? myFrog() : null;
  if (f) playFrog(f, 'croak'); // it says hello
}
/** Space by your frog. */
export const openFrog = (): void => open(true);
/** ⚙ → Help (the frog's notes): anywhere, before there's a frog too. */
export const openFrogNotes = (): void => open(false);
export const closeFrog = (t: Node | null = null): void => panel?.close(t);

export function initFrog(): void {
  panel = makePanel('frogCard', 'frog', "The frog's help", render);
}

/** Each frame: walking away from the frog ends it (as with a person). */
export function updFrogCard(): void {
  if (G.ui === 'frog' && atFrog && frogDistance() > CONFIG.controls.talkRange + 1) closeFrog();
}

/** For tests. */
export function frogState(): {
  open: boolean;
  atFrog: boolean;
  view: string;
  said: string;
  answer: string | null;
  asked: { q: string; id: string | null } | null;
} {
  return {
    open: G.ui === 'frog',
    atFrog,
    view:
      view.kind === 'topic'
        ? `topic:${view.menu}`
        : view.kind === 'answer'
          ? `answer:${view.entry.id}`
          : 'home',
    said,
    answer: view.kind === 'answer' ? view.entry.answer : null,
    asked: lastAsked,
  };
}
