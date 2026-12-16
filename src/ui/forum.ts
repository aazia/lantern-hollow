// The Forum (npcs.md §5.7, living-npcs.md §14.7, specs/forum.md): Bernardo's notice board by the river. The server
// sends the last 7 days after `welcome`; at the board, A → "Read the Forum" opens it. What's new since your last visit
// comes first, under "Since you were last here", older items below. Closed by A again, Esc, a click outside, or
// walking away. Text only (§15): everything here was written by an AI and checked by code, still never HTML.
import type { ServerMessage } from '../../shared/messages.ts';
import { placeById } from '../../shared/places.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import { makePanel, type Panel } from './panel.ts';

type Forum = Extract<ServerMessage, { type: 'forum' }>;
let forum: Forum | null = null;
let panel: Panel;
/** How near the board you must stand to read it, and how far you can walk before it closes. */
const READ_M = 3,
  CLOSE_M = 5;

const board = (): { x: number; z: number } | undefined => placeById('forum-board');
const distToBoard = (): number => {
  const b = board();
  return b ? Math.hypot(P.x - b.x, P.z - b.z) : Infinity;
};

/** The edition arrived (after welcome). */
export function setForum(m: Forum): void {
  forum = m;
  if (G.ui === 'forum') render(panel.el);
}
export const canReadForum = (): boolean => forum !== null && G.mode === 'land' && distToBoard() <= READ_M;

const day = (ms: number): string =>
  new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/New_York',
  }).format(ms);

function itemEl(it: Forum['items'][number]): HTMLElement {
  const a = document.createElement('article');
  a.className = `forum-item ${it.kind}`;
  const when = document.createElement('small');
  when.textContent = day(it.postedAt);
  const h = document.createElement('h3');
  h.textContent = it.headline;
  const body = document.createElement('p');
  body.textContent = it.body;
  a.append(when, h, body);
  if (it.ps) {
    const ps = document.createElement('p');
    ps.className = 'ps';
    ps.textContent = `P.S. ${it.ps}`;
    a.append(ps);
  }
  const by = document.createElement('p');
  by.className = 'byline';
  by.textContent = `— ${it.byline}`;
  a.append(by);
  return a;
}

function render(el: HTMLElement): void {
  const title = document.createElement('h2');
  title.textContent = forum?.masthead ?? 'The Forum';
  const tag = document.createElement('p');
  tag.className = 'tagline';
  tag.textContent = forum?.tagline ?? '';
  el.replaceChildren(title, tag);
  const items = forum?.items ?? [];
  if (!items.length) {
    const p = document.createElement('p');
    p.textContent = 'Nothing pinned up yet.';
    el.append(p);
    return;
  }
  const seen = forum?.lastVisit ?? null;
  const fresh = seen === null ? [] : items.filter((i) => i.postedAt > seen);
  const older = seen === null ? items : items.filter((i) => i.postedAt <= seen);
  const section = (heading: string | null, list: typeof items): void => {
    if (!list.length) return;
    const s = document.createElement('section');
    if (heading) {
      const h = document.createElement('h4');
      h.textContent = heading;
      s.append(h);
    }
    s.append(...list.map(itemEl));
    el.append(s);
  };
  section(fresh.length ? 'Since you were last here' : null, fresh);
  section(fresh.length ? 'Earlier' : null, older);
}

export function initForum(): void {
  panel = makePanel('forum', 'forum', 'The Forum', render);
}
export const openForum = (): void => {
  if (canReadForum()) panel.open();
};
export const closeForum = (clicked: Node | null = null): void => panel.close(clicked);

/** Each frame: walking away from the board closes it. */
export function updForum(): void {
  if (G.ui === 'forum' && distToBoard() > CLOSE_M) panel.close();
}

/** For tests. */
export const forumState = () => ({
  open: G.ui === 'forum',
  sections: [...panel.el.querySelectorAll('h4')].map((h) => h.textContent),
  headlines: [...panel.el.querySelectorAll('h3')].map((h) => h.textContent),
  canRead: canReadForum(),
});
