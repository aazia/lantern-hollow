// The first session's card (shared/lessons.ts, docs/design/drafts/first-session-v1.md): the objective in the corner, what
// the frog and Simone say (prewritten, each `sayId` once), what an NPC asked you for, and the markers the map shows.
// The server decides everything; this draws it and reports what only the screen knows. Text only, never HTML (§15):
// `**bold**` and `{key:X}` are turned into elements here, never parsed as markup.
import type { LessonReport, LessonView } from '../../shared/lessons.ts';
import { townsfolk } from '../npc/townsfolk.ts';
import { frogHop } from '../npc/frog.ts';

type Send = {
  lessonReport(step: string, what: LessonReport): void;
  lessonSkip(): void;
  offer(npcId: string, item: string): void;
  together(npcId: string): void;
};
let send: Send | null = null;
export const setLessonSender = (s: Send | null): void => {
  send = s;
};

let lesson: LessonView | null = null;
/** The step the server is on (null: no lessons, or they're over). */
export const lessonStep = (): string | null => lesson?.step ?? null;
/** What the map and minimap should point at, if anything: an NPC's id, a place id, or 'home'. */
export const lessonMarker = (): { npc?: string; place?: string } | null => lesson?.marker ?? null;

/** Tell the server something only the screen saw (the view changed, the map or the bag opened). */
export function report(what: LessonReport): void {
  if (send && lesson) send.lessonReport(lesson.step, what);
}

const KEYS: Record<string, string> = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
  shift: 'Shift',
  space: 'Space',
};
/** Text with **bold** and {key:X} in it, as elements. Anything else stays text. */
export function richText(into: HTMLElement, text: string): void {
  into.replaceChildren();
  let at = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|\{key:(\w+)\}/g)) {
    if (m.index > at) into.append(text.slice(at, m.index));
    if (m[1] !== undefined) {
      const b = document.createElement('b');
      b.textContent = m[1];
      into.append(b);
    } else {
      const k = document.createElement('kbd');
      const name = m[2] ?? '';
      k.textContent = KEYS[name] ?? name.toUpperCase();
      into.append(k);
    }
    at = m.index + m[0].length;
  }
  if (at < text.length) into.append(text.slice(at));
}

const TICK_LABEL: Record<string, string> = { forward: 'Walk', left: 'Turn left', right: 'Turn right' };
const TICK_KEY: Record<string, string> = { forward: '↑', left: '←', right: '→' };

let card: HTMLElement | null = null;
function cardEl(): HTMLElement {
  if (card) return card;
  card = document.createElement('section');
  card.id = 'lessonCard';
  card.hidden = true;
  card.setAttribute('aria-label', 'What to do now');
  document.body.append(card);
  return card;
}

function drawCard(): void {
  const c = cardEl();
  if (!lesson) {
    c.hidden = true;
    return;
  }
  const head = document.createElement('div');
  head.className = 'lesson-head';
  const h = document.createElement('h2');
  h.textContent = lesson.title;
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'lesson-skip';
  x.textContent = '✕';
  x.title = 'Leave the lessons';
  x.setAttribute('aria-label', 'Leave the lessons');
  x.addEventListener('click', () => {
    send?.lessonSkip();
    lesson = null;
    drawCard();
  });
  head.append(h, x);
  const p = document.createElement('p');
  richText(p, lesson.line);
  const parts: HTMLElement[] = [head, p];
  if (lesson.ticks.length) {
    const ul = document.createElement('ul');
    ul.className = 'lesson-ticks';
    for (const t of lesson.ticks) {
      const li = document.createElement('li');
      li.dataset.id = t.id;
      li.dataset.done = String(t.done);
      const k = document.createElement('kbd');
      k.textContent = TICK_KEY[t.id] ?? '';
      const label = document.createElement('span');
      label.textContent = TICK_LABEL[t.id] ?? t.id;
      const tick = document.createElement('i');
      tick.textContent = t.done ? '✓' : '';
      li.append(k, label, tick);
      ul.append(li);
    }
    parts.push(ul);
  }
  if (lesson.count) {
    const n = document.createElement('div');
    n.className = 'lesson-count';
    n.textContent = `${lesson.count.n} / ${lesson.count.of}`;
    parts.push(n);
  }
  c.replaceChildren(...parts);
  c.hidden = false;
}

// ---- what the frog, Simone and the others say ----
const said = new Set<string>();
let say: HTMLElement | null = null;
let sayTimer = 0;
/** After the farewell is closed the lesson is done: the server needs to hear it. */
let sayStep: string | null = null;
function sayEl(): HTMLElement {
  if (say) return say;
  say = document.createElement('section');
  say.id = 'sayCard';
  say.hidden = true;
  say.setAttribute('role', 'dialog');
  document.body.append(say);
  return say;
}

/** Someone says `lines` to you (the card's `say`, or `npcLines`): shown at the bottom, closed with ✕ or in time. */
export function showSay(speaker: string, lines: readonly string[], step: string | null = lessonStep()): void {
  const c = sayEl();
  const name = document.createElement('b');
  name.textContent = speaker;
  const body = lines.map((l) => {
    const p = document.createElement('p');
    richText(p, l);
    return p;
  });
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'say-close';
  x.textContent = '✕';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', closeSay);
  c.replaceChildren(name, ...body, x);
  c.dataset.speaker = speaker.toLowerCase();
  c.hidden = false;
  sayStep = step;
  window.clearTimeout(sayTimer);
  // the farewell stays until it is closed (that is the lesson); the rest go on their own
  if (step !== 'farewell') sayTimer = window.setTimeout(closeSay, 9000 + lines.join(' ').length * 45);
}
export function closeSay(): void {
  if (!say || say.hidden) return;
  window.clearTimeout(sayTimer);
  say.hidden = true;
  if (sayStep === 'farewell') {
    frogHop();
    report('dialogueClosed');
  }
}
export const sayOpen = (): boolean => !!say && !say.hidden;

const speakerName = (id: string): string => {
  const n = townsfolk().find((t) => t.id === id)?.name;
  if (n) return n;
  return id === 'frog' ? 'Frog' : id.charAt(0).toUpperCase() + id.slice(1);
};

/** The server's `lesson`: the card; and its `say`, once. */
export function onLesson(next: LessonView | null): void {
  lesson = next;
  drawCard();
  const s = next?.say;
  if (s && !said.has(s.sayId)) {
    said.add(s.sayId);
    showSay(speakerName(s.speaker), s.lines, next?.step ?? null);
  }
}

/** `npcLines`: prewritten lines an NPC says to you (after an offer, say, before the farewell's frog lines). */
export function onNpcLines(npcId: string, lines: readonly string[]): void {
  if (lines.length) showSay(speakerName(npcId), lines, null);
}

// ---- what NPCs have asked for (A → Offer, A → Take mushrooms together) ----
export interface Requests {
  open: { npcId: string; item: string; qty: number }[];
  together: string[];
}
let requests: Requests = { open: [], together: [] };
export const onRequests = (r: Requests): void => {
  requests = r;
};
export const openRequests = (): Requests => requests;
/** Give an NPC what they asked for / take mushrooms together with them (the server checks everything). */
export const sendOffer = (npcId: string, item: string): void => send?.offer(npcId, item);
export const sendTogether = (npcId: string): void => send?.together(npcId);

/** For tests. */
export function lessonState(): { step: string | null; card: boolean; say: string | null } {
  return {
    step: lesson?.step ?? null,
    card: !!card && !card.hidden,
    say: say && !say.hidden ? (say.textContent ?? '') : null,
  };
}
