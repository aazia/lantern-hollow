// The field guide on J (plan B2): your own notes on each mushroom, what you found out and how. The server sends it
// (`guide`), to you alone. A name shows only when the server says so; until then, what it looks like.
import type { ServerMessage } from '../../shared/messages.ts';
import { settlersNear } from '../player/others.ts';
import { P } from '../player/player.ts';
import { setGuidePage } from './inventory.ts';
import { act } from './survival.ts';
import GUIDE from '../../content/rules/field-guide.json';

type Entries = Extract<ServerMessage, { type: 'guide' }>['entries'];
let entries: Entries = [];
/** How far you may be from a friend to tell them something (content/rules/field-guide.json). */
const TELL_RANGE_M = GUIDE.tell.rangeM;

const HOW = { experiment: 'you tried it', observation: 'you saw it', told: 'you were told' } as const;

/** The three things a page can come to say about a mushroom; until it does, an empty outline stands there. */
const SLOTS = [
  { key: 'effect', title: 'What it does' },
  { key: 'place', title: 'Where' },
  { key: 'time', title: 'When' },
] as const;
const slotOf = (factId: string): string => factId.split(':')[0] ?? '';

/** An empty outline for what you haven't found out: no words in it, so nothing is given away. */
function blank(title: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'guide-slot blank';
  const t = document.createElement('small');
  t.textContent = title;
  const gap = document.createElement('span');
  gap.className = 'guide-gap';
  gap.setAttribute('role', 'img');
  gap.setAttribute('aria-label', 'Not found out yet');
  row.append(t, gap);
  return row;
}

function entry(e: Entries[number]): HTMLElement {
  const card = document.createElement('li');
  card.className = 'guide-entry';
  card.dataset.species = e.species;
  const head = document.createElement('div');
  head.className = 'guide-head';
  if (e.name) {
    const n = document.createElement('b');
    n.textContent = e.name;
    head.append(n);
  } else {
    // the name isn't yours yet (Hank hasn't named it): an outline in its place, and what it looks like
    const gap = document.createElement('span');
    gap.className = 'guide-gap name';
    gap.setAttribute('role', 'img');
    gap.setAttribute('aria-label', 'Not named yet');
    head.append(gap);
  }
  const look = document.createElement('p');
  look.className = 'guide-look';
  look.textContent = e.label + (e.found ? '' : ' (heard of)');
  card.append(head, look);
  for (const slot of SLOTS) {
    const mine = e.facts.filter((f) => slotOf(f.id) === slot.key);
    if (!mine.length) {
      card.append(blank(slot.title));
      continue;
    }
    for (const f of mine) {
      const row = document.createElement('div');
      row.className = 'guide-slot';
      row.dataset.how = f.how;
      const t = document.createElement('small');
      t.textContent = slot.title;
      const text = document.createElement('span');
      const how = f.how === 'told' ? `${f.by ? `${f.by} told you` : HOW.told}, not yet tried` : HOW[f.how];
      text.textContent = `${f.text} (${how})`;
      row.append(t, text);
      if (f.confirmed) {
        const near = settlersNear(P.x, P.z, TELL_RANGE_M)[0];
        if (near) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `Tell ${near.name}`;
          b.addEventListener('click', () =>
            act({ type: 'tell', toPlayerId: near.id, species: e.species, fact: f.id }),
          );
          row.append(b);
        }
      }
      card.append(row);
    }
  }
  return card;
}

function page(el: HTMLElement): void {
  const h = document.createElement('h3');
  h.textContent = 'Field guide';
  const list = document.createElement('ul');
  list.className = 'guide';
  for (const e of entries) list.append(entry(e));
  el.append(h, list);
}

export function onGuide(m: Extract<ServerMessage, { type: 'guide' }>): void {
  entries = m.entries;
  setGuidePage(page, entries.length > 0);
}
