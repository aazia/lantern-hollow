// The wellbeing alert banner (survival.md §16.10): a player said they are going to kill themselves. Only Azia's
// sockets receive these (the server decides; the client never does), so if this shows, she is the one looking.
// It stays until she marks each alert Seen: Esc, clicks outside and other panels never close it, and "−" only
// shrinks it to a pill. Nothing about an alert is stored, logged or printed on the client; text only, never HTML.
import { chime, soundOn } from '../audio/audio.ts';
import type { WellbeingAlert } from '../../shared/messages.ts';

let box: HTMLElement | null = null;
let list: HTMLElement;
let pill: HTMLButtonElement;
let collapsed = false;
let seenUrl: (id: string) => string = (id) => `/admin/alerts/${encodeURIComponent(id)}/seen`;
const baseTitle = document.title;

function el(): HTMLElement {
  if (box) return box;
  box = document.createElement('section');
  box.id = 'alerts';
  box.hidden = true;
  box.setAttribute('role', 'alert');
  box.setAttribute('aria-label', 'Wellbeing alerts');
  const head = document.createElement('header');
  const title = document.createElement('b');
  title.textContent = 'A player said they are going to kill themselves';
  const min = document.createElement('button');
  min.type = 'button';
  min.className = 'min';
  min.textContent = '−';
  min.title = 'Make small (it stays until you mark it seen)';
  min.setAttribute('aria-label', min.title);
  min.addEventListener('click', () => setCollapsed(true));
  head.append(title, min);
  list = document.createElement('div');
  list.className = 'alert-list';
  box.append(head, list);
  pill = document.createElement('button');
  pill.id = 'alertPill';
  pill.type = 'button';
  pill.hidden = true;
  pill.addEventListener('click', () => setCollapsed(false));
  document.body.append(box, pill);
  return box;
}

function setCollapsed(c: boolean): void {
  collapsed = c;
  refresh();
}

/** Show or hide the banner and the pill, and mark the tab title, from how many alerts are waiting. */
function refresh(): void {
  const n = list?.childElementCount ?? 0;
  if (!box) return;
  box.hidden = n === 0 || collapsed;
  pill.hidden = n === 0 || !collapsed;
  pill.textContent = `${n} alert${n === 1 ? '' : 's'}`;
  document.title = n ? '(!) ' + baseTitle : baseTitle;
}

function card(a: WellbeingAlert): HTMLElement {
  const c = document.createElement('article');
  c.className = 'alert-card';
  c.dataset.alert = a.id;
  const who = document.createElement('p');
  who.className = 'who';
  who.textContent = `${a.playerName}, ${new Date(a.at).toLocaleString()}, talking to ${a.npcId}`;
  c.append(who);
  if (a.source === 'keyword') {
    const k = document.createElement('p');
    k.className = 'keyword';
    k.textContent = 'AI unavailable: keyword match only, may be a false alarm.';
    c.append(k);
  }
  if (a.context.length) {
    const ctx = document.createElement('ol');
    ctx.className = 'ctx';
    for (const l of a.context) {
      const li = document.createElement('li');
      li.textContent = `${l.speaker}: ${l.text}`;
      ctx.append(li);
    }
    c.append(ctx);
  }
  const said = document.createElement('blockquote');
  said.textContent = a.text;
  const err = document.createElement('p');
  err.className = 'err';
  err.hidden = true;
  const seen = document.createElement('button');
  seen.type = 'button';
  seen.className = 'seen';
  seen.textContent = 'Seen';
  seen.addEventListener('click', async () => {
    seen.disabled = true;
    err.hidden = true;
    let ok = false;
    try {
      ok = (await fetch(seenUrl(a.id), { method: 'POST' })).ok;
    } catch {}
    if (ok) {
      c.remove();
      refresh();
    } else {
      seen.disabled = false;
      err.textContent = "Couldn't mark it seen. Try again.";
      err.hidden = false;
    }
  });
  c.append(said, err, seen);
  return c;
}

/** One alert (a live `adminAlert`, or one of the welcome's): newest goes on top; a repeat id is ignored. */
export function addAlert(a: WellbeingAlert, ring = true): void {
  el();
  if (list.querySelector(`[data-alert="${CSS.escape(a.id)}"]`)) return;
  list.prepend(card(a));
  collapsed = false; // a new one always opens the banner
  refresh();
  if (ring && soundOn) chime(660, 0.08, 0);
}

/** The unseen alerts from `adminWelcome` (newest first): replaces what's shown, so a reconnect never doubles them. */
export function setAlerts(all: readonly WellbeingAlert[]): void {
  el();
  list.replaceChildren();
  for (const a of [...all].reverse()) addAlert(a, false);
  if (all.length && soundOn) chime(660, 0.08, 0);
  refresh();
}

/** Where Seen posts (online.ts adds the dev identity). */
export function setSeenUrl(f: (id: string) => string): void {
  seenUrl = f;
}
