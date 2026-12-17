// Talking with the town's NPCs (npcs.md §5, CLAUDE.md §3): Space near one opens this box; Enter sends what you type;
// the NPC answers in its own words (npcSay). It closes on walking away, a click outside, Esc, or when the NPC ends
// it. While you type, the server is told you're still there (typing), so nobody leaves mid-sentence. Text only,
// never HTML (security.md §15). Caring replies (§16.10) are lines like any other: no panel, no change of tone.
import { MAX_SAY_CHARS } from '../../shared/protocol.ts';
import { G } from '../state.ts';
import { addBubble, dropBubbles } from './bubbles.ts';
import { npcHead, townsfolk } from '../npc/townsfolk.ts';
import { frameOn } from '../player/look.ts';
import { P } from '../player/player.ts';
import { setFlatten } from '../render/materials.ts';
import { canDeal, dealOpen, openDeal, type Suggestion } from './deal.ts';
import { unheard } from './ghost.ts';
import { bagNow } from './inventory.ts';
import { itemName, theItem } from './items.ts';
import FUNGI from '../../content/rules/fungi.json';

/** Items that are mushrooms (content/rules/fungi.json): the ones you can show Hank. */
const MUSHROOMS = new Set((FUNGI.species as { item: string }[]).map((f) => f.item));
/** Who you can ask "what is this?" (backend2's #306: only Hank names mushrooms). */
const NAMER = 'hank';

export interface TalkSender {
  talk(npcId: string, text: string): boolean;
  typing(npcId: string): void;
  /** Show Hank a mushroom you carry; false if it couldn't be sent. */
  ask?(itemId: string): boolean;
  /** You closed the box (Esc, a click outside, Space again): your part of the talk ends now (backend2's #487). */
  leave?(npcId: string): void;
}
let sender: TalkSender | null = null;
/** Set by src/player/online.ts while connected. */
export function setTalkSender(s: TalkSender | null): void {
  sender = s;
}
export const canTalkOnline = (): boolean => sender !== null;

let box: HTMLElement | null = null;
let title: HTMLElement;
let log: HTMLElement;
let input: HTMLInputElement;
let dots: HTMLElement;
let dealBtn: HTMLButtonElement;
let suggestBtn: HTMLButtonElement;
let askBtn: HTMLButtonElement;
let askList: HTMLElement;
/** A deal the NPC put forward in this talk: offered as a button, never opened by itself (the PM). */
let suggestion: Suggestion | null = null;
let withId: string | null = null;
/** The NPC whose talk box is open, if any. */
export const talkingWith = (): string | null => (box && !box.hidden ? withId : null);
let thinking: HTMLElement | null = null;
let byeTimer: ReturnType<typeof setTimeout> | undefined;
/** An NPC spoke first while the box was closed: its line waits for Space. */
const openers = new Map<string, string>();

// Group talk (multiplayer.md §12, backend2's #468): up to four settlers with one NPC. The others in it, by NPC (the
// server's last `talkGroup`, without you); "with Kip, Mo" under the name while the box is open.
const groups = new Map<string, { id: string; name: string }[]>();
let withLine: HTMLElement;
let myId = '';
/** Who you are on the server (to leave yourself out of the group). */
export function setTalkSelf(id: string): void {
  myId = id;
}
/** characters' words [DEFAULT, Azia to confirm]: plain, so the box doesn't get chatty. */
const GROUP_WORDS = {
  joins: (n: string) => `${n} joins you.`,
  leaves: (n: string) => `${n} leaves.`,
  with: (names: string[]) => `with ${names.join(', ')}`,
};

function el(): HTMLElement {
  if (box) return box;
  box = document.createElement('section');
  box.id = 'npcTalk';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  title = document.createElement('b');
  withLine = document.createElement('span');
  withLine.className = 'talk-with';
  withLine.hidden = true;
  log = document.createElement('div');
  log.className = 'talk-log';
  log.setAttribute('aria-live', 'polite');
  dots = document.createElement('p');
  dots.className = 'you-typing';
  dots.textContent = '…';
  dots.hidden = true;
  input = document.createElement('input');
  input.type = 'text';
  input.maxLength = MAX_SAY_CHARS;
  input.placeholder = 'Say something…';
  input.setAttribute('aria-label', 'Say something');
  input.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      send();
    } else if (e.code === 'Escape') closeNpcTalk(true);
  });
  input.addEventListener('input', () => {
    const typing = input.value.trim() !== '';
    dots.hidden = !typing;
    if (typing && withId) sender?.typing(withId);
  });
  dealBtn = document.createElement('button');
  dealBtn.type = 'button';
  dealBtn.className = 'deal-open';
  dealBtn.textContent = 'Make a deal';
  dealBtn.addEventListener('click', () => {
    const id = withId;
    const name = title.textContent ?? undefined;
    closeNpcTalk();
    if (id) openDeal(id, name);
  });
  suggestBtn = document.createElement('button');
  suggestBtn.type = 'button';
  suggestBtn.className = 'deal-suggest';
  suggestBtn.textContent = 'Look at the deal';
  suggestBtn.hidden = true;
  suggestBtn.addEventListener('click', () => {
    const id = withId;
    const s = suggestion;
    const name = title.textContent ?? undefined;
    closeNpcTalk();
    if (id && s) openDeal(id, name, s);
  });
  askBtn = document.createElement('button');
  askBtn.type = 'button';
  askBtn.className = 'ask-open';
  askBtn.textContent = 'Ask what this is';
  askBtn.hidden = true;
  askBtn.addEventListener('click', () => {
    askList.hidden = !askList.hidden;
    if (!askList.hidden) fillAsk();
  });
  askList = document.createElement('div');
  askList.className = 'ask-list';
  askList.hidden = true;
  box.append(title, withLine, dealBtn, suggestBtn, askBtn, askList, log, dots, input);
  document.body.append(box);
  return box;
}

function line(text: string, cls: string): HTMLElement {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = text;
  log.append(p);
  while (log.childElementCount > 40) log.firstElementChild?.remove();
  log.scrollTop = log.scrollHeight;
  return p;
}

/** The mushrooms in your bag, one each (by item id: slots shift). */
function mushroomsCarried(): string[] {
  return [
    ...new Set(
      bagNow()
        .items.map((s) => s.item)
        .filter((i) => MUSHROOMS.has(i)),
    ),
  ];
}
/** "Ask what this is" shows only with Hank, while you carry a mushroom. */
function refreshAsk(): void {
  if (!box) return;
  const can = withId === NAMER && !!sender?.ask && mushroomsCarried().length > 0;
  askBtn.hidden = !can;
  if (!can) askList.hidden = true;
  else if (!askList.hidden) fillAsk();
}
function fillAsk(): void {
  askList.replaceChildren(
    ...mushroomsCarried().map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = itemName(id);
      b.addEventListener('click', () => {
        if (!sender?.ask?.(id)) {
          line("You're not connected right now. Try again in a moment.", 'note');
          return;
        }
        askList.hidden = true;
        line(`You show ${title.textContent ?? 'them'} ${theItem(id)}.`, 'you');
        thinking?.remove();
        thinking = line('…', 'thinking');
      });
      return b;
    }),
  );
}
/** The server wouldn't take the "what is this?" (you no longer carry it): a plain line in the box. */
export function askRefused(reason: string | undefined): void {
  if (!box) return;
  thinking?.remove();
  thinking = null;
  line(
    reason ? reason.charAt(0).toUpperCase() + reason.slice(1) + '.' : "That didn't quite come through.",
    'note',
  );
}

/** The bag changed (inventory): the ask list follows it. */
export function talkBagChanged(): void {
  refreshAsk();
}

export function openNpcTalk(id: string, name: string): void {
  el();
  clearTimeout(byeTimer);
  if (withId !== id) {
    log.replaceChildren();
    dropSuggestion();
  }
  withId = id;
  showWith(id);
  title.textContent = name;
  dealBtn.hidden = !canDeal();
  refreshAsk();
  const waiting = openers.get(id);
  if (waiting) {
    line(`${name}: ${waiting}`, 'npc');
    openers.delete(id);
    dropBubbles(`opener:${id}`); // the line is in the box now: not twice on screen
  }
  (box as HTMLElement).hidden = false;
  G.ui = 'talk';
  // look at their face (a little below the top of the head)
  frameOn(() => {
    const face = npcHead(id);
    if (face) face.y -= 0.12;
    return face;
  });
  // the grass and flowers around you both bend down, so tiny people are never hidden in it
  setFlatten(() => {
    const t = townsfolk().find((x) => x.id === id);
    return t
      ? [
          { x: P.x, z: P.z },
          { x: t.obj.position.x, z: t.obj.position.z },
        ]
      : [{ x: P.x, z: P.z }];
  });
  input.focus();
}

function send(): void {
  const text = input.value.trim().slice(0, MAX_SAY_CHARS);
  input.value = '';
  dots.hidden = true;
  if (!text || !withId) return;
  if (!sender?.talk(withId, text)) {
    line("Not connected right now, so that wasn't said.", 'sys');
    return;
  }
  line(`You: ${text}`, 'you');
  thinking?.remove();
  thinking = line('…', 'thinking');
}

/** The NPC is thinking (the server's own words for it, e.g. "Hank scratches his head"). */
export function npcThinking(npcId: string, text: string): void {
  if (npcId !== withId || !box || box.hidden) return;
  if (thinking) thinking.textContent = text;
  else thinking = line(text, 'thinking');
}

/** The NPCs whose talk with you ran deep (npcSay `deep`, backend2's #462). Test builds only send it: never shown to the
 *  player (decision #161, relationship values stay off screen); read by the Hank slice through __h.talk(). */
const deepWith = new Set<string>();
export function ranDeep(npcId: string): void {
  deepWith.add(npcId);
}

/** An NPC said something to you. */
export function npcSaid(
  npcId: string,
  name: string,
  text: string,
  replyTo: string,
  x: number,
  z: number,
): void {
  const open = !!box && !box.hidden && withId === npcId;
  if (!open && replyTo.startsWith('opener:')) {
    openers.set(npcId, text);
    addBubble(`${name} · Space to answer`, text, x, z, () => npcHead(npcId), '', `opener:${npcId}`);
    return;
  }
  if (!open) return;
  thinking?.remove();
  thinking = null;
  line(`${name}: ${text}`, 'npc');
  if (replyTo.startsWith('bye:')) {
    input.disabled = true;
    byeTimer = setTimeout(closeNpcTalk, 4000);
  }
}

function showWith(npcId: string): void {
  const others = groups.get(npcId) ?? [];
  withLine.textContent = others.length ? GROUP_WORDS.with(others.map((m) => m.name)) : '';
  withLine.hidden = others.length === 0;
}

/** Who is in this NPC's talk now (every join and leave; [] when it's one-to-one again or over). */
export function onTalkGroup(npcId: string, members: readonly { id: string; name: string }[]): void {
  const before = groups.get(npcId) ?? [];
  const now = members.filter((m) => m.id !== myId);
  if (now.length) groups.set(npcId, now);
  else groups.delete(npcId);
  if (!box || box.hidden || withId !== npcId) return;
  // only while you're in it: a list without you (you left, or never joined) says nothing here
  const inIt = members.some((m) => m.id === myId) || (members.length === 0 && before.length > 0);
  if (inIt) {
    for (const m of now)
      if (!before.some((b) => b.id === m.id)) line(GROUP_WORDS.joins(m.name), 'group-note');
    for (const b of before)
      if (!now.some((m) => m.id === b.id)) line(GROUP_WORDS.leaves(b.name), 'group-note');
  }
  showWith(npcId);
}

/** A line in your group talk you didn't just speak in: another settler's, or the NPC's to someone (or to everyone,
 *  which today is the goodbye that ends the talk). Untrusted text: textContent only. */
export function onTalkHeard(m: {
  npcId: string;
  kind: 'player' | 'npc';
  speakerName: string;
  toPlayerId?: string | undefined;
  text: string;
}): void {
  if (!box || box.hidden || withId !== m.npcId) return;
  line(`${m.speakerName}: ${m.text}`, m.kind === 'npc' ? 'npc' : 'other');
  if (m.kind === 'npc' && !m.toPlayerId) {
    input.disabled = true;
    clearTimeout(byeTimer);
    byeTimer = setTimeout(closeNpcTalk, 4000);
  }
}

/** The NPC put a deal forward (backend2's #264): a button in this talk box, only while it's open with that NPC. */
export function dealSuggested(npcId: string, s: Suggestion): void {
  if (!box || box.hidden || withId !== npcId || dealOpen() || !canDeal()) return;
  suggestion = s;
  suggestBtn.hidden = false;
}
function dropSuggestion(): void {
  suggestion = null;
  if (box) suggestBtn.hidden = true;
}

/** A talk the server turned down, in plain words. */
export function talkError(code: string, name: string): void {
  if (!box || box.hidden) return;
  thinking?.remove();
  thinking = null;
  const say: Record<string, string> = {
    too_far: `${name} is too far away. Walk closer.`,
    // full (four) or a private talk: never says which (characters' words, §16.10)
    npc_busy: `${name} is busy with someone just now. Try again a little later.`,
    rate_limited: 'Slow down a little: one thing at a time.',
    ghost: unheard(name), // most people can't see or hear a ghost (survival.md §16.6)
  };
  line(say[code] ?? `(${code.replace(/_/g, ' ')})`, 'sys');
}

export function npcTalkOpen(): boolean {
  return !!box && !box.hidden;
}
export function npcTalkContains(n: Node): boolean {
  return !!box?.contains(n);
}

/** Close the box; `leave` when you closed it yourself (Esc, a click outside, Space again), so the NPC (and anyone
 *  talking with you) knows straight away. Walking away, a goodbye or opening the deal card don't say it: the server
 *  sees the first two itself, and a deal goes on with the same conversation. */
export function closeNpcTalk(leave = false): void {
  if (!box || box.hidden) return;
  if (leave && withId) sender?.leave?.(withId);
  clearTimeout(byeTimer);
  box.hidden = true;
  frameOn(null);
  setFlatten(null);
  input.disabled = false;
  input.blur();
  thinking?.remove();
  thinking = null;
  dropSuggestion();
  if (G.ui === 'talk') G.ui = 'none';
}

/** For tests. */
export function talkState(): {
  open: boolean;
  with: string | null;
  lines: string[];
  suggested: string | null;
  /** The others in your talk now (group talk), by name. */
  group: string[];
  /** NPCs whose opener waits for you (a bubble over them: Space to answer). */
  waiting: string[];
  /** NPCs whose talk with you ran deep (test builds only). */
  deep: string[];
} {
  return {
    waiting: [...openers.keys()],
    group: withId ? (groups.get(withId) ?? []).map((m) => m.name) : [],
    deep: [...deepWith],
    open: npcTalkOpen(),
    with: withId,
    suggested: suggestion?.line ?? null,
    lines: box ? [...log.children].map((p) => p.textContent ?? '') : [],
  };
}
