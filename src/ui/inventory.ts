// I = inventory, J = journal (CLAUDE.md §3), also opened by their on-screen buttons. The inventory shows what the
// server says you carry (a local stub until then, src/ui/items.ts). The journal button only appears once you have
// one; for now it is empty (the writing buddy comes with arcs.md §6.1).
import { usable } from './effects.ts';
import { isOff } from './features.ts';
import { ITEMS, freshness, itemAbout, itemName, stubInventory, type Inventory } from './items.ts';
import { makePanel, type Panel } from './panel.ts';
import { act, canAct } from './survival.ts';

let inv: Inventory;
let hasJournal = false;
let bag: Panel, journal: Panel;
let bagBtn: HTMLButtonElement, bookBtn: HTMLButtonElement;

function slotEl(i: number, detail: HTMLElement): HTMLElement {
  const s = inv.items[i];
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'slot';
  if (!s) {
    cell.disabled = true;
    cell.setAttribute('aria-label', 'Empty slot');
    return cell;
  }
  const def = ITEMS.get(s.item);
  const name = itemName(s.item);
  const fresh = def && !isOff('spoilage') ? freshness(def, s, Date.now()) : 'fresh';
  cell.dataset.item = s.item;
  cell.setAttribute('aria-label', name);
  const glyph = document.createElement('span');
  glyph.className = 'glyph';
  glyph.textContent = name.slice(0, 1);
  cell.append(glyph);
  if (s.qty > 1) {
    const n = document.createElement('small');
    n.textContent = String(s.qty);
    cell.append(n);
  }
  if (fresh !== 'fresh') cell.classList.add(fresh);
  const show = (): void => {
    const b = document.createElement('b');
    b.textContent = name + (fresh !== 'fresh' ? ` (${fresh})` : '');
    const p = document.createElement('p');
    p.textContent = itemAbout(s.item);
    detail.replaceChildren(b, p);
    if (!canAct()) return;
    const row = document.createElement('div');
    row.className = 'acts';
    const btn = (label: string, run: () => void): void => {
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = label;
      x.addEventListener('click', run);
      row.append(x);
    };
    if (usable(s.item)) btn('Use', () => act({ type: 'use', slot: i }));
    if (def?.kind === 'food' && !isOff('cooking')) btn('Eat', () => act({ type: 'eat', slot: i }));
    if (def?.tradable !== false) btn('Drop', () => act({ type: 'drop', slot: i, qty: 1 }));
    if (row.children.length) detail.append(row);
  };
  cell.addEventListener('pointerenter', show);
  cell.addEventListener('focus', show);
  return cell;
}

function renderBag(el: HTMLElement): void {
  const title = document.createElement('h2');
  title.textContent = 'Your bag';
  const grid = document.createElement('div');
  grid.className = 'slots';
  const detail = document.createElement('div');
  detail.className = 'detail';
  const empty = inv.items.length === 0;
  detail.textContent = empty
    ? 'Nothing in here yet. Things you gather, scavenge or are given end up here.'
    : '';
  for (let i = 0; i < inv.capacity; i++) grid.append(slotEl(i, detail));
  el.replaceChildren(title, grid, detail);
}

/** The writing pages (src/ui/journal.ts), and what to do when the journal closes. */
let writing: ((el: HTMLElement) => void) | null = null;
let onJournalClose: (() => void) | null = null;
export function setWritingPage(render: (el: HTMLElement) => void, closed: () => void): void {
  writing = render;
  onJournalClose = closed;
}

/** Another page of the journal (Promises, src/ui/deal.ts), and whether it has anything on it. */
let page: ((el: HTMLElement, inJournal: boolean) => void) | null = null;
let pageHas = false;
/** The field guide page (src/ui/guide.ts), and whether it has anything on it. */
let guide: ((el: HTMLElement) => void) | null = null;
let guideHas = false;
const anyPage = (): boolean => hasJournal || pageHas || guideHas;

function renderJournal(el: HTMLElement): void {
  // before a friend gives you the journal (arcs.md §6), this is only "Promises": no writing buddy, no other pages
  const title = document.createElement('h2');
  const name = hasJournal ? 'Journal' : pageHas || !guideHas ? 'Promises' : 'Field guide';
  title.textContent = hasJournal ? 'Your journal' : name;
  el.setAttribute('aria-label', name);
  el.replaceChildren(title);
  if (hasJournal && writing) writing(el);
  else if (hasJournal) {
    const p = document.createElement('p');
    p.textContent = 'The pages are blank, waiting. Write when something is worth keeping.';
    el.append(p);
  }
  if (page && (pageHas || hasJournal)) page(el, hasJournal);
  if (guide && guideHas) guide(el);
}
const bookLabel = (): string =>
  hasJournal ? 'Journal (J)' : pageHas || !guideHas ? 'Promises (J)' : 'Field guide (J)';

/** The field guide page of the J panel: shown once you have found something out. */
export function setGuidePage(render: (el: HTMLElement) => void, has: boolean): void {
  guide = render;
  guideHas = has;
  bookBtn.hidden = !anyPage();
  bookBtn.textContent = bookLabel();
  if (!journal.el.hidden) renderJournal(journal.el);
  else if (!anyPage()) journal.close();
}

/** Set the Promises page: while it has something on it, the journal opens even before a friend gives you one. */
export function setJournalPage(render: (el: HTMLElement, inJournal: boolean) => void, has: boolean): void {
  page = render;
  pageHas = has;
  bookBtn.hidden = !anyPage();
  bookBtn.textContent = bookLabel();
  if (!journal.el.hidden) renderJournal(journal.el);
  else if (!anyPage()) journal.close();
}

/** What you carry now (the server's last word), for the A menu. */
export const bagNow = (): Inventory => inv;

/** Show what you carry (the server's `inventory` message, later); re-renders an open bag. */
export function setInventory(s: Inventory): void {
  inv = s;
  if (!bag.el.hidden) renderBag(bag.el);
}

/** Whether you have a journal yet (a friend gives you one, arcs.md §6.1): shows or hides its button. */
export function setJournal(has: boolean): void {
  hasJournal = has;
  bookBtn.hidden = !anyPage();
  bookBtn.textContent = bookLabel();
  if (!anyPage()) journal.close();
}

export function toggleBag(): void {
  bag.toggle();
}
export function toggleJournal(): void {
  if (anyPage()) journal.toggle();
}
export function closePanels(clicked: Node | null = null): void {
  bag.close(clicked);
  journal.close(clicked);
}

export function initInventory(): void {
  const bar = document.createElement('div');
  bar.id = 'bar';
  bagBtn = document.createElement('button');
  bagBtn.id = 'bagBtn';
  bagBtn.type = 'button';
  bagBtn.textContent = 'Bag (I)';
  bookBtn = document.createElement('button');
  bookBtn.id = 'bookBtn';
  bookBtn.type = 'button';
  bookBtn.textContent = 'Journal (J)';
  bar.append(bagBtn, bookBtn);
  bar.hidden = true;
  document.body.append(bar);
  bag = makePanel('inventory', 'inventory', 'Bag', renderBag, bagBtn);
  journal = makePanel('journal', 'journal', 'Journal', renderJournal, bookBtn, () => onJournalClose?.());
  const dev = /[?&]dev\b/.test(location.search);
  inv = stubInventory(dev);
  setJournal(dev);
}

/** The bag and journal buttons appear once the game has started. */
export function showBar(): void {
  const bar = document.getElementById('bar');
  if (bar) bar.hidden = false;
}
