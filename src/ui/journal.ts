// The journal's writing pages (arcs.md §6.1; backend1's J1): once a friend gives you a journal, the J panel lists your
// pieces and opens one to write in (a title and up to 20,000 characters). Drafts are yours alone: they live in memory
// here and on the server, never in localStorage, the console or a bug report, and no AI or code reads them (Azia).
// Saving: after a pause in typing, on Save, on leaving the page or closing the journal (src/ui/journalSave.ts). A
// piece you share with your writing buddy is final (read-only), and their answer shows under it. Hidden until the
// server's `journal` arrives (no message, no journal). Text only, never HTML (§15).
import { Saver } from './journalSave.ts';
import { setJournal, setWritingPage } from './inventory.ts';
import { note } from './notes.ts';

export const TITLE_MAX = 120;
export const BODY_MAX = 20000;

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  promptId: string | null;
  createdAt: number;
  updatedAt: number;
  sharedAt: number | null;
  response: string | null;
}
export interface JournalData {
  buddy: { npcId: string; name: string };
  prompt: { id: string; npcId: string; dayKey: string; text: string } | null;
  entries: JournalEntry[];
}
export interface JournalSender {
  save(d: { entryId?: string; title: string; body: string; promptId?: string }): string;
  del(entryId: string): string;
  /** Sharing comes with J4: without it, no Share button. */
  share?: (entryId: string) => string;
}

/** characters' words, [DEFAULT, Azia to confirm]. */
const WORDS = {
  pieces: 'Your pages',
  empty: 'Nothing written yet. Start anywhere.',
  newPage: 'A new page',
  untitled: 'Untitled',
  titleLabel: 'Title',
  bodyLabel: 'Write here',
  save: 'Save',
  saved: 'Saved.',
  saving: 'Saving…',
  unsaved: 'Not saved yet.',
  back: 'All pages',
  del: 'Delete this page',
  delSure: "Delete this page for good? It can't be brought back.",
  delYes: 'Delete',
  keep: 'Keep it',
  notYet: 'Not yet',
  share: (n: string) => `Share with ${n}`,
  shareSure: (n: string) => `Only this page goes to ${n}. Once it's shared, it stays as it is.`,
  shareYes: 'Share it',
  shared: 'Shared',
  sharedNote: (n: string) => `Shared with ${n}. It stays as it is now.`,
  answer: (n: string) => `${n} wrote back:`,
  prompt: (n: string) => `${n} wonders:`,
  writeToIt: 'Write to this',
  left: (n: number) => `${n} characters left`,
  refused: {
    not_found: 'This page is shared, so it stays as it is. Start a new one to keep going.',
    too_many: 'Your journal is full. Delete a page to write another.',
    no_journal: "You don't have a journal yet. Someone will give you one, when the moment's right.",
  } as Record<string, string>,
  notConnected: "You're not connected just now. Your words are kept here until you are.",
};

let data: JournalData | null = null;
let send: JournalSender | null = null;
/** The page open in the editor: an entry's id, 'new' for a page not saved yet, or null for the list. */
let open: string | null = null;
let draft = { title: '', body: '', promptId: undefined as string | undefined };
const saver = new Saver();
let out: string | null = null; // the save in flight (its msgId)
let now = 0;
let asking: 'del' | 'share' | null = null;
let root: HTMLElement | null = null;
let status: HTMLElement | null = null;
let problem = '';

export function setJournalSender(s: JournalSender | null): void {
  send = s;
}

/** The server's journal (whole, after every change). The first one this session is either the one you already had
 *  (on joining: quietly) or a gift just now: given while you talk with your buddy, they hand it over (characters'
 *  words); arriving any other way, a line of its own. `talking`: whose talk box is open. */
export function onJournal(j: JournalData, talking: string | null = null, onJoin = false): void {
  const first = !data;
  data = j;
  if (first) {
    setJournal(true);
    if (!onJoin && j.entries.length === 0)
      note(
        talking === j.buddy.npcId
          ? `${j.buddy.name} gives you a journal. Press J to write in it.`
          : 'A journal, yours to keep. Press J to write in it.',
      );
  }
  // an entry that's gone (deleted elsewhere) closes; one being edited keeps the draft as typed
  if (open && open !== 'new' && !j.entries.some((e) => e.id === open)) close();
  if (root && !(open && saver.dirty())) render(root);
}

/** A save landed: a new page gets its id. */
export function onJournalSaved(m: { replyTo: string; entryId: string }): void {
  if (m.replyTo !== out) return;
  out = null;
  if (open === 'new') open = m.entryId;
  if (saver.acked(m.replyTo, now)) save();
  showStatus();
}

/** The server said no: one plain line; the draft stays. */
export function onJournalRefused(replyTo: string | undefined, reason: string | undefined): boolean {
  if (!data) return false;
  if (replyTo && replyTo === out) {
    out = null;
    saver.failed(now);
  }
  problem = WORDS.refused[reason ?? ''] ?? WORDS.refused.not_found ?? '';
  showStatus();
  return true;
}

const entry = (id: string | null): JournalEntry | null => data?.entries.find((e) => e.id === id) ?? null;
const firstLine = (e: JournalEntry): string =>
  e.title.trim() || e.body.trim().split('\n')[0]?.slice(0, 60) || WORDS.untitled;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt) e.textContent = txt;
  return e;
}
function button(label: string, cls: string, run: () => void): HTMLButtonElement {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', run);
  return b;
}

function save(): void {
  if (!data || !open || saver.busy() || !saver.dirty()) return;
  const e = entry(open);
  if (e?.sharedAt) return;
  const id =
    send?.save({
      ...(open !== 'new' ? { entryId: open } : {}),
      title: draft.title.slice(0, TITLE_MAX),
      body: draft.body.slice(0, BODY_MAX),
      ...(draft.promptId ? { promptId: draft.promptId } : {}),
    }) ?? '';
  if (!id) {
    problem = WORDS.notConnected;
    showStatus();
    return;
  }
  out = id;
  problem = '';
  saver.sent(id);
  showStatus();
}

function edit(id: string, promptId?: string): void {
  save();
  saver.reset();
  out = null;
  asking = null;
  problem = '';
  open = id;
  const e = entry(id);
  draft = { title: e?.title ?? '', body: e?.body ?? '', promptId: e?.promptId ?? promptId };
  if (root) render(root);
}
function close(): void {
  save();
  open = null;
  asking = null;
  if (root) render(root);
}

function showStatus(): void {
  if (!status) return;
  status.textContent =
    problem ||
    (saver.busy() ? WORDS.saving : saver.dirty() ? WORDS.unsaved : open && open !== 'new' ? WORDS.saved : '');
  status.classList.toggle('problem', !!problem);
}

function renderList(box: HTMLElement): void {
  if (!data) return;
  const d = data;
  if (d.prompt) {
    const p = el('div', 'journal-prompt');
    p.append(el('b', '', WORDS.prompt(d.buddy.name)), el('p', '', d.prompt.text));
    const pid = d.prompt.id;
    p.append(button(WORDS.writeToIt, 'write-prompt', () => edit('new', pid)));
    box.append(p);
  }
  box.append(button(WORDS.newPage, 'new-page', () => edit('new')));
  const list = el('ul', 'journal-list');
  const entries = [...d.entries].reverse(); // newest first
  if (!entries.length) list.append(el('li', 'empty', WORDS.empty));
  for (const e of entries) {
    const li = el('li');
    const b = button(firstLine(e), 'piece', () => edit(e.id));
    b.dataset.entry = e.id;
    li.append(b, el('small', '', new Date(e.updatedAt).toLocaleDateString()));
    if (e.sharedAt) li.append(el('small', 'shared', WORDS.shared));
    list.append(li);
  }
  box.append(el('h3', '', WORDS.pieces), list);
}

function renderEditor(box: HTMLElement): void {
  if (!data || !open) return;
  const d = data;
  const e = entry(open);
  const id = open;
  box.append(button(WORDS.back, 'back', close));
  if (e?.sharedAt) {
    // final: read it, and their answer
    box.append(
      el('h3', '', firstLine(e)),
      el('p', 'body read', e.body),
      el('p', 'note', WORDS.sharedNote(d.buddy.name)),
    );
    if (e.response) {
      const a = el('div', 'journal-answer');
      a.append(el('b', '', WORDS.answer(d.buddy.name)), el('p', '', e.response));
      box.append(a);
    }
  } else {
    const t = el('input', 'title');
    t.type = 'text';
    t.maxLength = TITLE_MAX;
    t.value = draft.title;
    t.placeholder = WORDS.titleLabel;
    t.setAttribute('aria-label', WORDS.titleLabel);
    const body = el('textarea', 'body');
    body.maxLength = BODY_MAX;
    body.value = draft.body;
    body.rows = 12;
    body.setAttribute('aria-label', WORDS.bodyLabel);
    const left = el('small', 'left');
    const count = () => {
      const n = BODY_MAX - body.value.length;
      left.textContent = n <= 1000 ? WORDS.left(n) : '';
    };
    count();
    const changed = () => {
      draft.title = t.value;
      draft.body = body.value;
      problem = '';
      saver.edit(now);
      count();
      showStatus();
    };
    t.addEventListener('input', changed);
    body.addEventListener('input', changed);
    const prompt = draft.promptId && d.prompt?.id === draft.promptId ? d.prompt.text : null;
    if (prompt) box.append(el('p', 'journal-prompt-line', `${WORDS.prompt(d.buddy.name)} ${prompt}`));
    box.append(t, body, left);
  }
  status = el('p', 'status');
  status.setAttribute('aria-live', 'polite');
  box.append(status);
  showStatus();
  const row = el('div', 'acts');
  if (!e?.sharedAt) row.append(button(WORDS.save, 'save', save));
  if (e && !e.sharedAt && send?.share)
    row.append(
      button(WORDS.share(d.buddy.name), 'share', () => {
        asking = 'share';
        if (root) render(root);
      }),
    );
  if (e)
    row.append(
      button(WORDS.del, 'delete', () => {
        asking = 'del';
        if (root) render(root);
      }),
    );
  box.append(row);
  if (asking && e) {
    const c = el('div', 'confirm');
    const sure = asking === 'del' ? WORDS.delSure : WORDS.shareSure(d.buddy.name);
    c.append(el('p', '', sure));
    c.append(
      button(asking === 'del' ? WORDS.delYes : WORDS.shareYes, 'yes', () => {
        const what = asking;
        asking = null;
        if (what === 'del') {
          saver.reset();
          send?.del(id);
          open = null;
        } else {
          save(); // what's typed goes first
          send?.share?.(id);
        }
        if (root) render(root);
      }),
      button(asking === 'del' ? WORDS.keep : WORDS.notYet, 'no', () => {
        asking = null;
        if (root) render(root);
      }),
    );
    box.append(c);
  }
}

/** The writing pages, inside the journal panel (src/ui/inventory.ts calls it while you have a journal). */
function render(into: HTMLElement): void {
  root = into;
  const box = el('div', 'journal-writing');
  status = null;
  if (open) renderEditor(box);
  else renderList(box);
  into.querySelector('.journal-writing')?.remove();
  into.append(box);
}

/** Each frame while the game runs: autosave after a pause in typing. */
export function updJournal(dt: number): void {
  now += dt * 1000;
  if (saver.due(now)) save();
}

/** The journal panel closed: save what's typed, and the next open shows the list. */
function closed(): void {
  save();
  open = null;
  asking = null;
  root = null;
  status = null;
}

export function initJournal(): void {
  setWritingPage(render, closed);
}

/** For tests (never the draft's text: only its size). */
export function journalState(): {
  has: boolean;
  entries: number;
  open: string | null;
  dirty: boolean;
  saving: boolean;
  draftLength: number;
} {
  return {
    has: !!data,
    entries: data?.entries.length ?? 0,
    open,
    dirty: saver.dirty(),
    saving: saver.busy(),
    draftLength: draft.body.length,
  };
}
