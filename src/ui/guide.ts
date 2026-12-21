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

function page(el: HTMLElement): void {
  const h = document.createElement('h3');
  h.textContent = 'Field guide';
  const list = document.createElement('ul');
  list.className = 'guide';
  for (const e of entries) {
    const li = document.createElement('li');
    const t = document.createElement('b');
    t.textContent = (e.name ?? e.label) + (e.found ? '' : ' (heard of)');
    li.append(t);
    if (!e.facts.length) {
      const p = document.createElement('p');
      p.textContent = 'Nothing found out yet.';
      li.append(p);
    }
    for (const f of e.facts) {
      const p = document.createElement('p');
      const how = f.how === 'told' ? `${f.by ? `${f.by} told you` : HOW.told}, not yet tried` : HOW[f.how];
      p.textContent = `${f.text} (${how})`;
      if (f.confirmed) {
        const near = settlersNear(P.x, P.z, TELL_RANGE_M)[0];
        if (near) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = `Tell ${near.name}`;
          b.addEventListener('click', () =>
            act({ type: 'tell', toPlayerId: near.id, species: e.species, fact: f.id }),
          );
          p.append(' ', b);
        }
      }
      li.append(p);
    }
    list.append(li);
  }
  el.append(h, list);
}

export function onGuide(m: Extract<ServerMessage, { type: 'guide' }>): void {
  entries = m.entries;
  setGuidePage(page, entries.length > 0);
}
