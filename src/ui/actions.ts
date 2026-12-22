// A = what can be done here (CLAUDE.md §3). Actions are data: each says when it applies and what it does, and the
// menu lists the ones that apply where you stand. Pick with the mouse or 1–9; A again, Esc (outside fullscreen) or a
// click outside closes it. Later prompts add entries (pitch tent P6, plant, scavenge, trap, harvest, cook); once the
// server is in, `run` sends an intent through src/net/ and the server decides (§19.2), it never changes state itself.
import { arrivalPressedA } from './arrival.ts';
import { nearestWild, speciesName } from '../npc/wild.ts';
import HARVESTS from '../../content/rules/harvests.json' with { type: 'json' };
import { nearestFungus } from '../player/fungi.ts';
import { chessAction } from './chess/play.ts';
import { askDive, askSurface } from '../player/move.ts';
import { P, inWater } from '../player/player.ts';
import { G } from '../state.ts';
import { ITEMS, freshness, theItem, withThe } from './items.ts';
import { bagNow } from './inventory.ts';
import { canReadForum, openForum } from './forum.ts';
import { canDeal, dealPartner, openDeal } from './deal.ts';
import { isOff } from './features.ts';
import { openRequests, sendOffer, sendTogether } from './lesson.ts';
import { npcName } from './deal.ts';
import { townsfolk } from '../npc/townsfolk.ts';
import { isGhost } from './ghost.ts';
import { canPitch, canSleep, sleep, startPitch, underStars } from './pitch.ts';
import { act, canAct } from './survival.ts';
import COOKING from '../../content/rules/cooking.json' with { type: 'json' };
import { cookable, type Cooking } from '../sim/cooking.ts';
import { PLACES } from '../../shared/places.ts';

/**
 * The food the A menu offers to eat (survival.md §16.2, "A → Eat"): what's going stale first, then fresh food,
 * biggest meal first. Rotten food isn't offered here (it stays in the bag, where you can still choose it).
 */
/** How near a creature must be for A to offer Hunt: a little inside the server's own reach (2.5 m, server/core/
 *  wildlife.ts HUNT_REACH_M), measured where its motion has it now (src/npc/wild.ts nearestWild), so the steps it takes
 *  while the act travels don't take it out of reach. */
const HUNT_REACH = 2.2;
/** The species the server lets you hunt: those with a hunt entry in content/rules/harvests.json (the rest it refuses). */
const HUNTABLE = new Set(HARVESTS.hunt.map((h) => h.species));
/** The nearest creature you could hunt now: you carry the knife, it's within reach, and it's one that can be hunted. */
export function huntable(): { id: string; species: string } | null {
  if (!bagNow().items.some((s) => s.item === 'knife')) return null;
  return nearestWild(P.x, P.z, HUNT_REACH, (s) => HUNTABLE.has(s));
}

const RECIPES = COOKING.recipes as Cooking;
/** The town's cooking fire, within 3 m (the server checks too). */
const FIRES = PLACES.filter((p) => p.kind === 'fire');
const byFire = (x: number, z: number): boolean => FIRES.some((f) => Math.hypot(f.x - x, f.z - z) <= 3);
/** The first thing in your bag that cooks (raw meat, fish), when you're at the fire. */
/** How near you must be to hand something over, or sit down together (the server checks too). */
const HAND_OVER_M = 3;
const near = (id: string): boolean => {
  const t = townsfolk().find((n) => n.id === id);
  return !!t && Math.hypot(P.x - t.obj.position.x, P.z - t.obj.position.z) <= HAND_OVER_M;
};
/** What an NPC near you has asked for, when you carry it. */
export function offerTo(): { npcId: string; item: string } | null {
  const have = new Map(bagNow().items.map((s) => [s.item, s.qty]));
  for (const r of openRequests().open) if (near(r.npcId) && (have.get(r.item) ?? 0) >= r.qty) return r;
  return null;
}
/** Whom "Take mushrooms together" is open with, if they're near. */
export const togetherWith = (): string | null => openRequests().together.find(near) ?? null;
export function toCook(now = Date.now()): { slot: number; name: string } | null {
  if (!byFire(P.x, P.z)) return null;
  const c = cookable(RECIPES, ITEMS, bagNow().items, now)[0];
  return c ? { slot: c.slot, name: theItem(c.item) } : null;
}

export function bestFood(now = Date.now()): { slot: number; name: string } | null {
  const rank = { stale: 0, fresh: 1, rotten: 9 } as const;
  let best: { slot: number; name: string; r: number; meal: number } | null = null;
  bagNow().items.forEach((s, slot) => {
    const def = ITEMS.get(s.item);
    if (def?.kind !== 'food' || !def.food) return;
    const r = rank[freshness(def, s, now)];
    const meal = def.food.hunger ?? 0;
    if (r === 9 || (best && (r > best.r || (r === best.r && meal <= best.meal)))) return;
    best = { slot, name: theItem(s.item), r, meal };
  });
  const b = best as { slot: number; name: string } | null;
  return b ? { slot: b.slot, name: b.name } : null;
}

/** What an action can see about where the player is. (Local for now; swapped for the shared/ type when it lands.) */
export interface ActionContext {
  mode: 'land' | 'uw';
  inWater: boolean;
  /** A dive or surface fade is playing. */
  busy: boolean;
  x: number;
  z: number;
}

export interface Action {
  id: string;
  label: string;
  /** One short line under the label: what will happen. */
  hint: string;
  when(ctx: ActionContext): boolean;
  run(ctx: ActionContext): void;
}

export const ACTIONS: Action[] = [
  {
    id: 'reach',
    label: 'Reach for it',
    hint: 'Try to touch the world again',
    when: (c) => c.mode === 'land' && !c.busy && canAct() && isGhost(),
    run: () => act({ type: 'reach' }),
  },
  {
    id: 'dive',
    label: 'Dive here',
    hint: 'Go under, to the reef below the river',
    when: (c) => c.mode === 'land' && c.inWater && !c.busy,
    run: () => askDive('menu'),
  },
  {
    id: 'surface',
    label: 'Surface',
    hint: 'Swim back up to the hollow',
    when: (c) => c.mode === 'uw' && !c.busy,
    run: () => askSurface(),
  },
  {
    id: 'forum',
    label: 'Read the Forum',
    hint: "The town's notice board: news, rumours, weather",
    when: (c) => c.mode === 'land' && !c.busy && canReadForum(),
    run: () => openForum(),
  },
  {
    id: 'pitch',
    label: 'Pitch your tent here',
    hint: 'Choose a spot for your camp',
    when: (c) => c.mode === 'land' && !c.busy && canPitch(),
    run: () => void startPitch(),
  },
  {
    id: 'sleep',
    // the frog's farewell says exactly this (content/cast/onboarding/v1.json); the hint says which kind of rest it is
    label: 'Save and Quit',
    get hint() {
      return underStars()
        ? 'Sleep under the stars and leave the hollow for now'
        : 'Sleep in your tent and leave the hollow for now';
    },
    when: (c) => c.mode === 'land' && !c.busy && canSleep(),
    run: () => sleep(),
  },
  {
    id: 'hunt',
    get label() {
      const w = huntable();
      return `Hunt the ${w ? speciesName(w.species) : 'creature'}`;
    },
    hint: 'With your knife',
    when: (c) => c.mode === 'land' && !c.busy && !isOff('hunting') && canAct() && huntable() !== null,
    run: () => {
      const w = huntable();
      if (w) act({ type: 'hunt', creatureId: w.id });
    },
  },
  {
    id: 'offer',
    get label() {
      const o = offerTo();
      return o ? `Offer ${theItem(o.item)} to ${npcName(o.npcId)}` : 'Offer';
    },
    hint: 'They asked for it',
    when: (c) => c.mode === 'land' && !c.busy && offerTo() !== null,
    run: () => {
      const o = offerTo();
      if (o) sendOffer(o.npcId, o.item);
    },
  },
  {
    id: 'together',
    get label() {
      const id = togetherWith();
      return `Take mushrooms together${id ? ` with ${npcName(id)}` : ''}`;
    },
    hint: 'Sit down and share them',
    when: (c) => c.mode === 'land' && !c.busy && togetherWith() !== null,
    run: () => {
      const id = togetherWith();
      if (id) sendTogether(id);
    },
  },
  {
    id: 'chess',
    get label() {
      return chessAction()?.label ?? 'Play chess';
    },
    hint: 'At the board',
    when: (c) => c.mode === 'land' && !c.busy && !isGhost() && chessAction() !== null,
    run: () => chessAction()?.run(),
  },
  {
    id: 'pick',
    get label() {
      const f = nearestFungus(P.x, P.z);
      return `Pick ${f ? withThe(f.label) : 'it'}`;
    },
    get hint() {
      const h = nearestFungus(P.x, P.z)?.hunch;
      return h === 'safe'
        ? 'You ate one of these once and were fine'
        : h === 'unsafe'
          ? 'The last one of these made you ill'
          : 'A mushroom growing here';
    },
    when: (c) => c.mode === 'land' && !c.busy && canAct() && nearestFungus(c.x, c.z) !== null,
    run: (c) => {
      const f = nearestFungus(c.x, c.z);
      if (f) act({ type: 'pick', spotId: f.id });
    },
  },
  {
    id: 'cook',
    get label() {
      return `Cook ${toCook()?.name ?? 'something'}`;
    },
    hint: 'Over the fire',
    when: (c) => c.mode === 'land' && !c.busy && !isOff('cooking') && canAct() && toCook() !== null,
    run: () => {
      const f = toCook();
      if (f) act({ type: 'cook', slot: f.slot });
    },
  },
  {
    id: 'eat',
    get label() {
      return `Eat ${bestFood()?.name ?? 'something'}`;
    },
    hint: 'From your bag',
    when: (c) => c.mode === 'land' && !c.busy && !isOff('cooking') && canAct() && bestFood() !== null,
    run: () => {
      const f = bestFood();
      if (f) act({ type: 'eat', slot: f.slot });
    },
  },
  {
    id: 'deal',
    get label() {
      return `Make a deal with ${dealPartner()?.name ?? 'them'}`;
    },
    hint: 'Trade, borrow, or promise something',
    when: (c) => c.mode === 'land' && !c.busy && canDeal() && dealPartner() !== null,
    run: () => {
      const p = dealPartner();
      if (p) openDeal(p.id, p.name);
    },
  },
];

export function context(): ActionContext {
  return { mode: G.mode, inWater: G.mode === 'land' && inWater(), busy: G.fading, x: P.x, z: P.z };
}

/** The actions that apply in this context, in registry order. */
export function available(ctx: ActionContext, list: readonly Action[] = ACTIONS): Action[] {
  // a ghost's hand passes through everything: the only thing to do is practise reaching (survival.md §16.6)
  if (isGhost()) return list.filter((a) => a.id === 'reach' && a.when(ctx));
  return list.filter((a) => a.when(ctx));
}

let box: HTMLElement | null = null;
let shown = '';
let current: Action[] = [];

function el(): HTMLElement {
  if (box) return box;
  box = document.createElement('div');
  box.id = 'actions';
  box.hidden = true;
  box.setAttribute('role', 'menu');
  document.body.append(box);
  return box;
}

function render(): void {
  const b = el();
  const ctx = context();
  current = available(ctx);
  shown = current.map((a) => a.id + a.label).join();
  const title = document.createElement('b');
  title.textContent = 'Here';
  b.replaceChildren(title);
  if (!current.length) {
    const none = document.createElement('p');
    none.textContent = 'Nothing to do here… yet.';
    b.append(none);
    return;
  }
  current.forEach((a, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'menuitem');
    btn.dataset.action = a.id;
    const key = document.createElement('kbd');
    key.textContent = String(i + 1);
    const label = document.createElement('span');
    label.textContent = a.label;
    const hint = document.createElement('small');
    hint.textContent = a.hint;
    btn.append(key, label, hint);
    btn.addEventListener('click', () => pick(i));
    b.append(btn);
  });
}

export function toggleActions(): void {
  if (G.ui === 'actions') return closeActions();
  if (G.ui !== 'none') return;
  arrivalPressedA();
  render();
  el().hidden = false;
  G.ui = 'actions';
}

/** Run the n-th listed action (0-based) and close the menu. */
export function pick(n: number): void {
  if (G.ui !== 'actions') return;
  const a = current[n];
  if (!a) return;
  const ctx = context();
  closeActions();
  if (a.when(ctx)) a.run(ctx);
}

/** Close the menu; with a click target, only if the click was outside it. */
export function closeActions(clicked: Node | null = null): void {
  if (G.ui !== 'actions' || (clicked && box?.contains(clicked))) return;
  if (box) box.hidden = true;
  G.ui = 'none';
}

/** Each frame: if what you can do here changed (you walked out of the river...), the open menu follows. */
export function updActions(): void {
  if (G.ui !== 'actions') return;
  const ids = available(context())
    .map((a) => a.id + a.label)
    .join();
  if (ids !== shown) render();
}
