// Azia's relationship panel (decision #161, backend1's #167): every player × NPC's real friendship and its recent
// changes with reasons. Relationship values are never shown to players, so this exists only after the server's
// `adminWelcome` (it is the server that decides who is Azia; GET /admin/relationships answers 403 to anyone else).
// Fetched only when opened, never stored. Always closed on load: nothing remembers it open. Text only (§15).
import { G } from '../state.ts';
import { makePanel, type Panel } from './panel.ts';

/** The server's answer (server/core/relationships.ts RelationshipsView), as the client reads it. */
interface Change {
  at: number;
  delta: number;
  value: number;
  kind: string;
  turnId: string | null;
  scores: Record<string, number> | null;
  flags: string[] | null;
  capped: boolean;
  reason: string;
}
interface View {
  npcs: {
    npcId: string;
    name: string;
    players: {
      playerId: string;
      name: string | null;
      value: number;
      highest: number;
      band: string;
      cooled: 'slight' | 'neglect' | null;
      recent: Change[];
    }[];
  }[];
}

let url = '/admin/relationships';
let panel: Panel | null = null;
let button: HTMLButtonElement | null = null;
let fetches = 0;

/** Where the panel fetches from (online.ts adds the dev identity). */
export function setRelationshipsUrl(u: string): void {
  url = u;
}

const el = (tag: string, text = '', cls = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const when = (ms: number): string =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/New_York',
  }).format(ms);
const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

function changeRow(c: Change): HTMLElement {
  const li = el('li');
  const parts = [`${when(c.at)}`, `${signed(c.delta)} → ${c.value}`, c.kind];
  if (c.scores)
    parts.push(
      Object.entries(c.scores)
        .map(([k, v]) => `${k} ${v}`)
        .join(', '),
    );
  if (c.flags?.length) parts.push(`flags: ${c.flags.join(', ')}`);
  if (c.capped) parts.push('capped');
  li.append(el('span', parts.join(' · '), 'meta'), el('span', c.reason, 'reason'));
  return li;
}

function show(body: HTMLElement, v: View): void {
  body.replaceChildren();
  if (!v.npcs.length) body.append(el('p', 'No townsfolk yet.'));
  for (const n of v.npcs) {
    const sec = el('section');
    sec.append(el('h3', n.name));
    if (!n.players.length) sec.append(el('p', 'Nobody has talked with them yet.', 'none'));
    for (const p of n.players) {
      const d = document.createElement('details');
      const s = document.createElement('summary');
      const cooled = p.cooled ? ` · cooled: ${p.cooled}` : '';
      s.textContent = `${p.name ?? p.playerId} · ${p.value} (highest ${p.highest}) · ${p.band}${cooled}`;
      const ul = el('ul');
      ul.append(...p.recent.map(changeRow));
      if (!p.recent.length) ul.append(el('li', 'No changes recorded.'));
      d.append(s, ul);
      sec.append(d);
    }
    body.append(sec);
  }
}

async function load(root: HTMLElement): Promise<void> {
  const body = root.querySelector<HTMLElement>('.rel-body');
  if (!body) return;
  body.replaceChildren(el('p', 'Loading…'));
  fetches++;
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    show(body, (await r.json()) as View);
  } catch {
    body.replaceChildren(el('p', "Couldn't load relationships. Try Refresh.", 'err'));
  }
}

function build(root: HTMLElement): void {
  const head = el('header');
  head.append(el('h2', 'Relationships (only you see this)'));
  const refresh = el('button', 'Refresh') as HTMLButtonElement;
  refresh.type = 'button';
  refresh.addEventListener('click', () => void load(root));
  head.append(refresh);
  root.replaceChildren(head, el('div', '', 'rel-body'));
  void load(root);
}

/** The server said this player is Azia (adminWelcome): add the button. Idempotent across reconnects. */
export function enableRelationships(): void {
  if (button) return;
  button = document.createElement('button');
  button.id = 'relButton';
  button.type = 'button';
  button.textContent = 'Relationships';
  document.body.append(button);
  panel = makePanel('relationships', 'relationships', 'Relationships', build, button);
}

export const closeRelationships = (clicked: Node | null = null): void => panel?.close(clicked);

/** For tests. */
export const relationshipsState = () => ({
  button: !!button,
  open: G.ui === 'relationships',
  fetches,
  rows: [...document.querySelectorAll('#relationships summary')].map((s) => s.textContent),
});
