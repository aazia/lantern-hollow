// The deal card (agreements.md §21.3, §21.7; backend2's #245): trade, borrow, or promise with a town NPC, face to face
// (within 5 m). Opened from the talk box or A; it asks what the NPC has (`wares`) and opens only when that comes back,
// so an NPC who won't deal right now just says why. Structured choices only, never a text field (security.md §15):
// items from your bag and the NPC's shelf, a quantity, a due day. Every change asks the NPC (`offer`, debounced); its
// line is the only feedback: no prices, no values, no trust (§0, the PM). Agree binds, and only for exactly the terms
// the NPC last said yes to. Your open, late and broken deals are a "Promises" page in the journal, with Settle.
import type { DealItem, DealKind, DealTerms, Deal } from '../../shared/deals.ts';
import type { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import { dueBy, dueTonight } from '../sim/deals.ts';
import { isOff } from './features.ts';
import { serverNow, townsfolk } from '../npc/townsfolk.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import { ITEMS, itemName } from './items.ts';
import { bagNow, setJournalPage } from './inventory.ts';
import { note } from './notes.ts';

type Action = Extract<ClientMessage, { type: 'deal' }>['action'];
type Wares = Extract<ServerMessage, { type: 'dealWares' }>;
type Card = Extract<ServerMessage, { type: 'dealCard' }>;
type Done = Extract<ServerMessage, { type: 'dealDone' }>;
type Agreements = Extract<ServerMessage, { type: 'agreements' }>;
/** The NPC put a deal forward in talk (backend2's #264): the card opens with these terms when you choose to look. */
export type Suggestion = Pick<Extract<ServerMessage, { type: 'dealSuggest' }>, 'terms' | 'ok' | 'line'>;

/** Face to face: the server's DEALS.rangeM. */
export const DEAL_RANGE_M = 5;
const MAX_SIDE = 4;
const MAX_PROMISE_QTY = 9;
const MAX_DAYS = 7;
const DEBOUNCE_MS = 400;
const MIN_GAP_MS = 1000;

let send: ((a: Action) => string) | null = null;
/** Set by src/player/online.ts while connected; solo there is nobody to deal with. */
export function setDealSender(f: ((a: Action) => string) | null): void {
  send = f;
}
export const canDeal = (): boolean => send !== null && !isOff('deals');

// ---- wordings: characters' ([DEFAULT, Azia to confirm]) ----
const TAB_LABEL: Record<DealKind, string> = { trade: 'Trade', lend: 'Borrow', promise: 'Promise' };
// names go through items.ts, so an unnamed mushroom shows only what it looks like (the server refuses it anyway)
const lower = (id: string): string => itemName(id).toLowerCase();
const listOf = (items: readonly DealItem[]): string =>
  items.map((i) => (i.qty > 1 ? `${i.qty} ${lower(i.item)}` : lower(i.item))).join(', ');
export const DEAL_NOTES = {
  remind: (who: string, what: string, when: string) => `You promised ${who} ${what}. It's due ${when}.`,
  late: (who: string, what: string) => `${who} is still waiting for ${what}.`,
  broken: (who: string, what: string) =>
    `${who} has given up waiting for ${what}. You'll have to make it right.`,
};

/** "until dawn", "tomorrow", "by Friday": New York days, from the server's clock (never the player's). */
const weekday = (ms: number): string =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'America/New_York' }).format(ms);
const nyDay = (ms: number): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(ms);
const nyHm = (ms: number): string =>
  new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/New_York',
  }).format(ms);
export function dueChoices(now: number): { days: number; label: string; dueAt: number }[] {
  const out = [{ days: 0, label: 'until dawn', dueAt: dueTonight(now) }];
  for (let d = 1; d <= MAX_DAYS; d++) {
    const at = dueBy(now, d);
    out.push({
      days: d,
      label: d === 1 ? 'tomorrow' : d === 7 ? `by next ${weekday(at)}` : `by ${weekday(at)}`,
      dueAt: at,
    });
  }
  return out;
}
/** When a stored deal is due, said the same way. */
export function whenDue(dueAt: number, now: number): string {
  if (nyHm(dueAt) === '05:30')
    return nyDay(dueAt) === nyDay(now) || dueAt - now < 86_400_000
      ? 'by dawn'
      : `by dawn on ${weekday(dueAt)}`;
  if (nyDay(dueAt) === nyDay(now)) return 'by tonight';
  if (nyDay(dueAt) === nyDay(dueBy(now, 1))) return 'by tomorrow';
  return `by ${weekday(dueAt)}`;
}

// ---- the card ----
interface Open {
  npcId: string;
  name: string;
  kind: DealKind;
  give: Map<string, number>;
  get: Map<string, number>;
  /** Due day for borrow and promise: 0 = until dawn. */
  days: number;
  wares: { stock: DealItem[]; lends: string[] };
  /** Extra things you'd bring on a promise that aren't in your bag. */
  extra: string[];
  /** The NPC's last word on exactly these terms. */
  card: { key: string; ok: boolean; terms: DealTerms } | null;
  /** The terms last asked about: when they drift on their own (dueAt at midnight or dawn), ask again. */
  asked: string | null;
  line: string;
  offerId: string | null;
  agreeId: string | null;
}
let card: HTMLElement | null = null;
let cur: Open | null = null;
let waiting: { id: string; npcId: string; name: string; suggest?: Suggestion } | null = null;
let checkTimer: ReturnType<typeof setTimeout> | undefined;
let lastOfferAt = -Infinity;

const npcPos = (id: string): { x: number; z: number } | null => {
  const t = townsfolk().find((n) => n.id === id);
  return t ? { x: t.obj.position.x, z: t.obj.position.z } : null;
};
export const npcName = (id: string): string =>
  townsfolk().find((n) => n.id === id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);
const distTo = (id: string): number => {
  const p = npcPos(id);
  return p ? Math.hypot(P.x - p.x, P.z - p.z) : Infinity;
};
/** The nearest town NPC within reach of a deal, if any. */
export function dealPartner(): { id: string; name: string } | null {
  let best: { id: string; name: string; d: number } | null = null;
  for (const t of townsfolk()) {
    const d = Math.hypot(P.x - t.obj.position.x, P.z - t.obj.position.z);
    if (d <= DEAL_RANGE_M && (!best || d < best.d)) best = { id: t.id, name: t.name, d };
  }
  return best && { id: best.id, name: best.name };
}

/** What you carry that can change hands (no knife, no tent kit), summed by item. */
function bagTradable(): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of bagNow().items) {
    if (ITEMS.get(s.item)?.tradable === false) continue;
    m.set(s.item, (m.get(s.item) ?? 0) + s.qty);
  }
  return m;
}

function terms(o: Open): DealTerms {
  const items = (m: Map<string, number>): DealItem[] =>
    [...m].filter(([, q]) => q > 0).map(([item, qty]) => ({ item, qty }));
  const t: DealTerms = {
    kind: o.kind,
    npcId: o.npcId,
    give: o.kind === 'lend' ? [] : items(o.give),
    get: items(o.get),
  };
  if (o.kind !== 'trade') t.dueAt = dueChoices(serverNow())[o.days]?.dueAt ?? dueBy(serverNow(), o.days);
  return t;
}
const keyOf = (t: DealTerms): string => JSON.stringify(t);
/** Something worth asking about: a trade with anything in it, a borrow of something, a promise to bring something. */
function shaped(t: DealTerms): string | null {
  if (t.kind === 'trade' && !t.give.length && !t.get.length)
    return 'What will you give, and what would you like?';
  if (t.kind === 'lend' && !t.get.length) return 'What would you like to borrow?';
  if (t.kind === 'promise' && !t.give.length) return 'What will you bring them, and when?';
  return null;
}

/** Ask the NPC what it has; the card opens when it answers, filled in with `suggest` if the NPC put a deal forward. */
export function openDeal(npcId: string, name = npcName(npcId), suggest?: Suggestion): void {
  if (!send || !canDeal() || G.mode !== 'land') return;
  if (distTo(npcId) > DEAL_RANGE_M) {
    note(`${name} is too far away to make a deal. Walk closer.`);
    return;
  }
  const id = send({ type: 'wares', npcId });
  if (id) waiting = suggest ? { id, npcId, name, suggest } : { id, npcId, name };
}

function el(): HTMLElement {
  if (card) return card;
  card = document.createElement('section');
  card.id = 'deal';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Make a deal');
  document.body.append(card);
  return card;
}

function button(label: string, run: () => void, cls = ''): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (cls) b.className = cls;
  b.addEventListener('click', run);
  return b;
}

function changed(): void {
  if (!cur) return;
  cur.card = null;
  render();
  clearTimeout(checkTimer);
  const t = terms(cur);
  if (shaped(t)) return;
  const wait = Math.max(DEBOUNCE_MS, lastOfferAt + MIN_GAP_MS - performance.now());
  checkTimer = setTimeout(check, wait);
}
function check(): void {
  if (!cur || !send) return;
  const t = terms(cur);
  if (shaped(t)) return;
  lastOfferAt = performance.now();
  cur.asked = keyOf(t);
  cur.offerId = send({ type: 'offer', terms: t });
}

function column(
  title: string,
  rows: { item: string; have: number | null }[],
  side: Map<string, number>,
  cap: (item: string, have: number | null) => number,
  extraPick?: (string | undefined)[],
): HTMLElement {
  const col = document.createElement('div');
  col.className = 'deal-col';
  const h = document.createElement('h4');
  h.textContent = title;
  col.append(h);
  const chosen = [...side.values()].filter((q) => q > 0).length;
  if (!rows.length) {
    const p = document.createElement('p');
    p.className = 'deal-none';
    p.textContent = 'Nothing.';
    col.append(p);
  }
  for (const r of rows) {
    const q = side.get(r.item) ?? 0;
    const row = document.createElement('div');
    row.className = 'deal-row' + (q > 0 ? ' in' : '');
    row.dataset.item = r.item;
    const name = document.createElement('span');
    name.textContent = r.have === null ? itemName(r.item) : `${itemName(r.item)} (${r.have})`;
    const qty = document.createElement('b');
    qty.textContent = String(q);
    const minus = button('−', () => {
      side.set(r.item, Math.max(0, q - 1));
      changed();
    });
    minus.disabled = q === 0;
    minus.setAttribute('aria-label', `One less ${itemName(r.item)}`);
    const plus = button('+', () => {
      side.set(r.item, q + 1);
      changed();
    });
    plus.disabled = q >= cap(r.item, r.have) || (q === 0 && chosen >= MAX_SIDE);
    plus.setAttribute('aria-label', `One more ${itemName(r.item)}`);
    row.append(name, minus, qty, plus);
    col.append(row);
  }
  if (extraPick && cur) {
    const o = cur;
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Something else to bring');
    const first = document.createElement('option');
    first.textContent = 'Something else…';
    first.value = '';
    sel.append(first);
    for (const id of extraPick) {
      if (!id) continue;
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = itemName(id);
      sel.append(opt);
    }
    sel.addEventListener('change', () => {
      if (!sel.value) return;
      if (!o.extra.includes(sel.value)) o.extra.push(sel.value);
      if (chosen < MAX_SIDE && !(o.give.get(sel.value) ?? 0)) o.give.set(sel.value, 1);
      changed();
    });
    col.append(sel);
  }
  return col;
}

function render(): void {
  if (!cur || !card) return;
  const o = cur;
  const head = document.createElement('b');
  head.textContent = `A deal with ${o.name}`;
  const tabs = document.createElement('div');
  tabs.className = 'deal-tabs';
  tabs.setAttribute('role', 'tablist');
  for (const k of ['trade', 'lend', 'promise'] as const) {
    const t = button(TAB_LABEL[k], () => {
      if (o.kind === k) return;
      o.kind = k;
      o.give.clear();
      o.get.clear();
      o.days = 1;
      changed();
    });
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', String(o.kind === k));
    t.dataset.kind = k;
    tabs.append(t);
  }
  const line = document.createElement('p');
  line.className = 'deal-line';
  line.setAttribute('aria-live', 'polite');
  const hint = shaped(terms(o));
  line.textContent = o.line || hint || '';
  const cols = document.createElement('div');
  cols.className = 'deal-cols';
  const bag = bagTradable();
  const stock = new Map(o.wares.stock.map((s) => [s.item, s.qty]));
  const shelf = o.wares.stock.map((s) => ({ item: s.item, have: s.qty }));
  const capHave = (_: string, have: number | null): number => have ?? MAX_PROMISE_QTY;
  if (o.kind === 'trade') {
    cols.append(
      column(
        'You give',
        [...bag].map(([item, have]) => ({ item, have })),
        o.give,
        capHave,
      ),
      column(`${o.name} gives`, shelf, o.get, capHave),
    );
  } else if (o.kind === 'lend') {
    const lendable = o.wares.lends
      .filter((i) => stock.has(i))
      .map((item) => ({ item, have: stock.get(item) ?? 0 }));
    cols.append(column(`${o.name} lends`, lendable, o.get, capHave));
  } else {
    const bring = [...new Set([...bag.keys(), ...o.extra])].map((item) => ({ item, have: null }));
    const others = [...ITEMS.values()]
      .filter((d) => d.tradable !== false && !bag.has(d.id) && !o.extra.includes(d.id))
      .map((d) => d.id)
      .sort((a, b) => itemName(a).localeCompare(itemName(b)));
    cols.append(
      column('You will bring', bring, o.give, () => MAX_PROMISE_QTY, others),
      column(`${o.name} gives now`, shelf, o.get, capHave),
    );
  }
  card.replaceChildren(head, tabs, line, cols);
  if (o.kind !== 'trade') {
    const due = document.createElement('div');
    due.className = 'deal-due';
    const lab = document.createElement('span');
    lab.textContent = o.kind === 'lend' ? 'Back' : 'Due';
    due.append(lab);
    for (const c of dueChoices(serverNow())) {
      const b = button(c.label, () => {
        o.days = c.days;
        changed();
      });
      b.setAttribute('aria-pressed', String(o.days === c.days));
      b.dataset.days = String(c.days);
      due.append(b);
    }
    card.append(due);
  }
  const foot = document.createElement('div');
  foot.className = 'deal-foot';
  const agree = button('Agree', agreeNow, 'agree');
  agree.disabled = !canAgree();
  foot.append(
    agree,
    button('Never mind', () => closeDeal()),
  );
  card.append(foot);
}

const canAgree = (): boolean =>
  !!cur && !cur.agreeId && !!cur.card?.ok && cur.card.key === keyOf(terms(cur)) && !shaped(terms(cur));

function agreeNow(): void {
  if (!cur || !send || !canAgree()) return;
  const echoed = cur.card?.terms;
  if (!echoed) return;
  cur.agreeId = send({ type: 'agree', terms: echoed }); // exactly what the NPC said yes to, as it echoed them
  render();
}

export function dealOpen(): boolean {
  return G.ui === 'deal';
}
/** Close; with a click target, only if the click was outside the card. */
export function closeDeal(clicked: Node | null = null): void {
  if (G.ui !== 'deal' || (clicked && card?.contains(clicked))) return;
  clearTimeout(checkTimer);
  if (card) card.hidden = true;
  cur = null;
  G.ui = 'none';
}

// ---- answers from the server ----
/** What the NPC has: opens the card (only if you're still near and free). */
export function onDealWares(m: Wares): void {
  if (!waiting || m.replyTo !== waiting.id) return;
  const w = waiting;
  waiting = null;
  if (G.ui !== 'none' || G.mode !== 'land' || distTo(w.npcId) > DEAL_RANGE_M) return;
  cur = {
    npcId: w.npcId,
    name: w.name,
    kind: 'trade',
    give: new Map(),
    get: new Map(),
    days: 1,
    wares: { stock: m.stock, lends: m.lends },
    extra: [],
    card: null,
    line: '',
    offerId: null,
    agreeId: null,
    asked: null,
  };
  if (w.suggest) fill(cur, w.suggest);
  el().hidden = false;
  G.ui = 'deal';
  render();
}

/**
 * The NPC's suggested terms on the card, as far as the card can show them: what you give from your bag (or, on a
 * promise, anything), what you get from its shelf. Its yes counts for Agree only if the card then shows exactly those
 * terms, due day included; otherwise the card asks the NPC about what it shows. Agree re-checks either way.
 */
function fill(o: Open, s: Suggestion): void {
  const t = s.terms;
  o.kind = t.kind;
  const bag = bagTradable();
  const shelf = new Set(t.kind === 'lend' ? o.wares.lends : o.wares.stock.map((i) => i.item));
  if (t.kind !== 'lend')
    for (const { item, qty } of t.give) {
      if (t.kind === 'promise') {
        if (!bag.has(item) && !o.extra.includes(item)) o.extra.push(item);
      } else if (!bag.has(item)) continue;
      o.give.set(item, qty);
    }
  for (const { item, qty } of t.get) if (shelf.has(item)) o.get.set(item, qty);
  if (t.kind !== 'trade' && t.dueAt !== undefined) {
    const due = t.dueAt;
    const choices = dueChoices(serverNow());
    o.days =
      (choices.find((c) => c.dueAt === due) ?? choices.find((c) => c.dueAt >= due) ?? choices.at(-1))?.days ??
      1;
  }
  o.line = s.line;
  const shown = terms(o);
  const want: DealTerms = {
    kind: t.kind,
    npcId: o.npcId,
    give: t.kind === 'lend' ? [] : [...t.give],
    get: [...t.get],
  };
  if (t.dueAt !== undefined) want.dueAt = t.dueAt;
  if (t.npcId === o.npcId && keyOf(shown) === keyOf(want)) {
    o.card = { key: keyOf(shown), ok: s.ok, terms: shown };
    o.asked = keyOf(shown);
  } else if (!shaped(shown)) setTimeout(check, 0);
}

/** The NPC's word on an offer, or a refused agree. Only the latest offer for the current terms counts. */
export function onDealCard(m: Card): void {
  if (!cur) return;
  const forAgree = m.replyTo === cur.agreeId;
  if (!forAgree && m.replyTo !== cur.offerId) return;
  if (forAgree) cur.agreeId = null;
  cur.line = m.line;
  cur.card = { key: keyOf(m.terms), ok: m.ok && !forAgree, terms: m.terms };
  render();
}

/** A deal agreed (the card closes) or settled (from the Promises page). */
export function onDealDone(m: Done): void {
  const who = npcName(m.deal.npcId);
  if (cur && m.replyTo === cur.agreeId) {
    closeDeal();
    note(`${who}: ${m.line}`);
    return;
  }
  if (settling.has(m.replyTo)) {
    settling.delete(m.replyTo);
    note(`${who}: ${m.line}`);
  }
}

/** A refusal (act_refused) that answers one of ours: `wares` (no card opens), or a settle. True if it was ours. */
export function onDealRefused(replyTo: string | undefined, reason: string | undefined): boolean {
  if (!replyTo) return false;
  if (waiting && replyTo === waiting.id) {
    const w = waiting;
    waiting = null;
    note(reason ? `${w.name}: ${reason}` : `${w.name} won't make a deal just now.`);
    return true;
  }
  const s = settling.get(replyTo);
  if (s) {
    settling.delete(replyTo);
    note(reason ? `${npcName(s)}: ${reason}` : `${npcName(s)} can't settle that just now.`);
    renderPromises();
    return true;
  }
  return false;
}

// ---- Promises (the journal) ----
let deals: Deal[] = [];
const settling = new Map<string, string>();
let inReach = '';

const owing = (d: Deal): boolean => d.status === 'open' || d.status === 'late' || d.status === 'broken';
/** One line for a deal you owe on. */
export function promiseText(d: Deal, now: number): string {
  const who = npcName(d.npcId);
  const when = d.dueAt ? whenDue(d.dueAt, now) : '';
  const base =
    d.kind === 'lend'
      ? `${who}'s ${listOf(d.get)}, back ${when}`
      : `You owe ${who} ${listOf(d.give)} ${when}`;
  return (
    base.trim() +
    (d.status === 'late' ? ' (late)' : d.status === 'broken' ? ` (${who} has given up waiting)` : '')
  );
}

function promisesPage(el: HTMLElement, inJournal: boolean): void {
  const mine = deals.filter(owing);
  const h = document.createElement('h3');
  h.textContent = 'Promises';
  h.hidden = !inJournal; // on its own, the panel's title already says it
  const list = document.createElement('ul');
  list.className = 'promises';
  if (!mine.length) {
    const li = document.createElement('li');
    li.textContent = 'Nothing owed. Your word is clear.';
    list.append(li);
  }
  const now = serverNow();
  for (const d of mine) {
    const li = document.createElement('li');
    li.dataset.deal = d.id;
    li.className = d.status;
    const t = document.createElement('span');
    t.textContent = promiseText(d, now);
    const near = distTo(d.npcId) <= DEAL_RANGE_M;
    const b = button(
      near ? (d.kind === 'lend' ? 'Hand back' : 'Bring it') : `Find ${npcName(d.npcId)} to settle`,
      () => {
        if (!send || distTo(d.npcId) > DEAL_RANGE_M) return;
        const id = send({ type: 'settle', dealId: d.id });
        if (id) settling.set(id, d.npcId);
        renderPromises();
      },
    );
    b.disabled = !near || !send || settling.size > 0;
    li.append(t, b);
    list.append(li);
  }
  el.append(h, list);
}
function renderPromises(): void {
  setJournalPage(promisesPage, deals.some(owing));
}

/** Your deals, after every change; `events` when a due date comes near or passes. */
export function onAgreements(m: Agreements): void {
  deals = m.deals;
  renderPromises();
  const now = serverNow();
  for (const e of m.events ?? []) {
    const d = deals.find((x) => x.id === e.dealId);
    if (!d) continue;
    const who = npcName(d.npcId);
    const what = d.kind === 'lend' ? listOf(d.get) : listOf(d.give);
    note(
      e.kind === 'remind'
        ? DEAL_NOTES.remind(who, what, d.dueAt ? whenDue(d.dueAt, now) : 'soon')
        : e.kind === 'late'
          ? DEAL_NOTES.late(who, what)
          : DEAL_NOTES.broken(who, what),
      true,
    );
  }
}

/** Each frame: walking away closes the card; the Promises page follows who is in reach. */
let driftCheck = 0;
export function updDeal(): void {
  if (G.ui === 'deal' && cur && (G.mode !== 'land' || distTo(cur.npcId) > DEAL_RANGE_M)) closeDeal();
  // a card left open across midnight or dawn: the due day now means a new dueAt, so ask again (Agree never greys
  // out silently); the day labels are redrawn too
  if (G.ui === 'deal' && cur && cur.asked && !cur.agreeId && ++driftCheck % 30 === 0) {
    if (keyOf(terms(cur)) !== cur.asked) changed();
  }
  if (G.ui === 'journal' && deals.length) {
    const r = deals
      .filter((d) => owing(d) && distTo(d.npcId) <= DEAL_RANGE_M)
      .map((d) => d.id)
      .join();
    if (r !== inReach) {
      inReach = r;
      renderPromises();
    }
  }
}

/** For tests. */
export function dealState(): {
  open: boolean;
  npc: string | null;
  kind: DealKind | null;
  line: string;
  terms: DealTerms | null;
  canAgree: boolean;
  waiting: boolean;
  inputs: number;
  promises: string[];
} {
  return {
    open: G.ui === 'deal',
    npc: cur?.npcId ?? null,
    kind: cur?.kind ?? null,
    line: card?.querySelector('.deal-line')?.textContent ?? '',
    terms: cur ? terms(cur) : null,
    canAgree: canAgree(),
    waiting: waiting !== null,
    inputs: card?.querySelectorAll('input, textarea, [contenteditable]').length ?? 0,
    promises: [...document.querySelectorAll('#journal .promises li span')].map((s) => s.textContent ?? ''),
  };
}
