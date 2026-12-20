// What survival looks like on screen (survival.md §16.3–16.5): the stomach in words (never a number), the edges of
// the screen blurring as hunger bites, short notes for what happened (you ate, found, were given), and the bag's
// Eat and Drop. The server decides everything; the client asks (`act`) and shows the answer. Text only (§15).
import type { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import { isOff } from './features.ts';
import { hungerCue, setNeeds, stomachNow, type Stomach } from '../player/body.ts';
import { itemName, knowsItem, theItem } from './items.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
import { note, notesShown } from './notes.ts';
import { speciesName } from '../npc/wild.ts';
import { townsfolk } from '../npc/townsfolk.ts';

type Act = Extract<ClientMessage, { type: 'act' }>['action'];
let send: ((a: Act) => string) | null = null;
/** Set by src/player/online.ts once connected; null solo, so the bag offers no Eat or Drop. */
export function setActSender(f: ((a: Act) => string) | null): void {
  send = f;
}
export const canAct = (): boolean => send !== null;
export function act(a: Act): void {
  send?.(a);
}

const WORDS: Record<Stomach, string> = {
  fed: '',
  peckish: 'Peckish',
  hungry: 'Hungry',
  starving: 'Starving: eat soon',
};
let chip: HTMLElement, edge: HTMLElement;

export function initSurvival(): void {
  chip = document.createElement('div');
  chip.id = 'stomach';
  chip.hidden = true;
  chip.setAttribute('role', 'status');
  edge = document.createElement('div');
  edge.id = 'hungerEdge';
  edge.setAttribute('aria-hidden', 'true');
  document.body.append(edge, chip);
}

const lowerName = (id: string): string => (knowsItem(id) ? itemName(id).toLowerCase() : itemName(id));
// Item names are singular, plural or mass nouns ("Glowcap", "Duskberries", "Stew"), so no articles: a plain list.
const list = (items: { item: string; qty: number }[]): string =>
  items.map((s) => (s.qty > 1 ? `${lowerName(s.item)} (${s.qty})` : lowerName(s.item))).join(', ');
function away(ms: number): string {
  const h = ms / 3600_000;
  return h >= 36 ? `${Math.round(h / 24)} days` : h >= 1.5 ? `${Math.round(h)} hours` : 'a while';
}

export function onNeeds(m: Extract<ServerMessage, { type: 'needs' }>): void {
  setNeeds(m.hunger, m.stomach);
  chip.textContent = WORDS[m.stomach];
  chip.hidden = m.stomach === 'fed' || isOff('hunger');
  chip.dataset.stomach = m.stomach;
  edge.style.setProperty('--cue', isOff('hunger') ? '0' : hungerCue().toFixed(3));
}

export function onSurvival(m: Extract<ServerMessage, { type: 'survival' }>): void {
  if (m.awayMs && m.awayMs > 3600_000) {
    const s = stomachNow();
    note(
      s === 'starving' || s === 'hungry'
        ? `You were away ${away(m.awayMs)}. You're ${s}: eat soon.`
        : `You were away ${away(m.awayMs)}.`,
    );
  }
  for (const e of m.events) {
    const ev = e as Record<string, unknown> & { kind: string };
    if (ev.kind === 'ate')
      note(`You eat ${theItem(String(ev.item))}.${ev.ill ? ' It sits badly in your stomach.' : ''}`);
    else if (ev.kind === 'found') note(`Found: ${list(ev.items as { item: string; qty: number }[])}.`);
    else if (ev.kind === 'full')
      note(`No room in your bag: ${list(ev.items as { item: string; qty: number }[])}.`);
    else if (ev.kind === 'gift') {
      const who = townsfolk().find((t) => t.id === m.from)?.name ?? 'Someone';
      note(`${who} gives you ${theItem(String(ev.item))}.`, true);
    } else if (ev.kind === 'failed') note(`${cap(theItem(String(ev.item)))} didn't take.`);
    else if (ev.kind === 'bare') note('You took the last one.');
    else if (ev.kind === 'stung') note(`It stings! ${cap(theItem(String(ev.item)))} bit your bare hands.`);
    else if (ev.kind === 'cooked') {
      // characters' words: "You cook {the raw item} over the fire: {cooked item}, hot and fresh."
      const n = Number(ev.qty) || 1;
      const made = itemName(String(ev.item)).toLowerCase();
      note(
        `You cook ${theItem(String(ev.from))} over the fire: ${n > 1 ? `${n} ${made}s` : made}, hot and fresh.`,
      );
    } else if (ev.kind === 'hunted') note(`You caught the ${speciesName(String(ev.species))}.`);
    else if (ev.kind === 'xp' && ev.levelUp) note(`Your hands are surer at ${String(ev.skill)} now.`);
    // other xp and plot have their own UI later (skills are never shown as numbers)
  }
}

/** characters' words for a cook the server turned down; anything else reads as the server sent it. */
const COOK_REFUSED: Record<string, string> = {
  rotten: "That's gone rotten. Fire won't save it.",
  'cannot cook that': "That won't cook.",
};
export function onActRefused(reason: string | undefined): void {
  const cook = reason ? COOK_REFUSED[reason] : undefined;
  if (cook) return note(cook);
  note(reason ? reason.charAt(0).toUpperCase() + reason.slice(1) + '.' : "You can't do that here.");
}

/** For tests. */
export function survivalState(): { stomach: string; chip: string | null; cue: number; notes: string[] } {
  return {
    stomach: stomachNow(),
    chip: chip.hidden ? null : chip.textContent,
    cue: Number(edge.style.getPropertyValue('--cue') || 0),
    notes: notesShown(),
  };
}
