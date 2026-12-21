// The map (M, CLAUDE.md §3): visuals' painted map of the hollow, whole from the start (no fog of war), with the named
// places (dots; each name shows when you hover its dot), you (where you are and which way you face), your tent (from
// `camps`), the town's NPCs and the other settlers online. Snapshots carry every NPC and online settler with no
// distance filter (backend2's contract test, #213), so the map is town-wide from what the game already has. Memorial
// trees (src/player/memorials.ts) show with the name of the life that ended.
// Solo or offline it shows only you and the places. The cursor stays visible; it closes on M, on Esc (outside
// fullscreen) or on a click outside it. Text only, never HTML (§15).
import MAP from '../../content/world/map.json';
import PLACES_FILE from '../../content/world/places.json';
import { PLACES } from '../../shared/places.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import { townsfolk } from '../npc/townsfolk.ts';
import { myCamp } from '../player/camps.ts';
import { settlersState } from '../player/others.ts';
import { memorials } from '../player/memorials.ts';
import { PATHS } from '../core/paths.ts';
import { lessonMarker } from './lesson.ts';
import augie from '../../content/cast/augie.json';
import bernardo from '../../content/cast/bernardo.json';

const ICONS = PLACES_FILE.icons;

/** Townsfolk who keep a tent (their routine's tent spot), shown once they're in the hollow (Augie arrives later). */
const NPC_TENTS = [bernardo, augie].flatMap((c) => {
  const s = c.spots.find((p) => /\btent\b/.test(p.name));
  return s ? [{ id: c.id, name: `${c.name.split(' ')[0]}'s tent`, x: s.x, z: s.z }] : [];
});

/** A bridge's state (visuals' #418: B2 is broken in v1 until Hank mends it). */
export type BridgeState = 'whole' | 'broken';
const bridgeStates = new Map<string, BridgeState>([['b2-planks', 'broken']]);
/** For the world (src/world/bridges.ts): a bridge broke or was mended. */
export function setMapBridge(id: string, state: BridgeState): void {
  bridgeStates.set(id, state);
  if (box && !box.hidden) draw();
}

/** The goblins' cave mouths (visuals' caves pass, src/world/village.ts): each a small mark, named on hover. */
let caves: { id: string; x: number; z: number }[] = [];
export function setMapCaves(list: readonly { id: string; x: number; z: number }[]): void {
  caves = list.map(({ id, x, z }) => ({ id, x, z }));
  if (box && !box.hidden) draw();
}
let box: HTMLElement | null = null;
let sheet: HTMLElement;
let marks: HTMLElement;
/** The world's things (bridges, caves), under people's marks. */
let things: HTMLElement;
let you: HTMLImageElement;

/** World x, z to a position on the map, in percent of its width and height (x right, z up the image). */
export function toMap(x: number, z: number): { left: number; top: number } {
  return {
    left: ((x - MAP.xMin) / (MAP.xMax - MAP.xMin)) * 100,
    top: ((MAP.zMax - z) / (MAP.zMax - MAP.zMin)) * 100,
  };
}

/** Clockwise rotation, in degrees, for an icon drawn pointing up the image, to point where you face. */
export function facingDeg(yaw: number): number {
  // forward in the world is (-sin yaw, -cos yaw); on the map x is right and z is up
  return (Math.atan2(-Math.sin(yaw), -Math.cos(yaw)) * 180) / Math.PI;
}

const place = (el: HTMLElement, x: number, z: number): void => {
  const p = toMap(x, z);
  el.style.left = `${p.left}%`;
  el.style.top = `${p.top}%`;
};

function el(): HTMLElement {
  if (box) return box;
  box = document.createElement('section');
  box.id = 'map';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Map of the hollow');
  sheet = document.createElement('div');
  sheet.className = 'map-sheet';
  const img = document.createElement('img');
  img.src = MAP.image;
  img.alt = 'A painted map of the hollow';
  img.draggable = false;
  img.className = 'map-image';
  const places = document.createElement('div');
  places.className = 'map-places';
  for (const p of PLACES) {
    const d = document.createElement('div');
    d.className = 'map-place' + (p.placeholder ? ' placeholder' : '');
    d.dataset.place = p.id;
    d.dataset.side = 'below';
    d.append(document.createElement('i'), label(p.name));
    place(d, p.x, p.z);
    places.append(d);
  }
  things = document.createElement('div');
  things.className = 'map-things';
  marks = document.createElement('div');
  marks.className = 'map-marks';
  you = document.createElement('img');
  you.className = 'map-you';
  you.src = ICONS.you;
  you.alt = 'You';
  you.title = 'You';
  sheet.append(img, places, things, marks, you);
  box.append(sheet);
  document.body.append(box);
  return box;
}

function label(text: string): HTMLElement {
  const n = document.createElement('span');
  n.className = 'lbl';
  n.textContent = text;
  return n;
}

function mark(
  kind: 'npc' | 'player' | 'tent' | 'memorial' | 'npc-tent' | 'bridge' | 'bridge broken' | 'cave',
  name: string,
  x: number,
  z: number,
  title = name,
): HTMLElement {
  const m = document.createElement('div');
  m.className = `map-mark ${kind}`;
  // places and things name themselves on hover; people (and your tent) are always named
  if (HOVER_ONLY.has(kind)) m.classList.add('hover-name');
  m.title = title;
  // a memorial tree has no painted icon yet (visuals'): a small drawn mark until it does
  const src = (ICONS as Record<string, string | undefined>)[kind === 'npc-tent' ? 'tent' : kind];
  const i = src
    ? Object.assign(document.createElement('img'), { src, alt: '' })
    : document.createElement('i');
  m.append(i, label(name));
  place(m, x, z);
  return m;
}

const HOVER_ONLY = new Set(['memorial', 'npc-tent', 'bridge', 'bridge broken', 'cave']);
const SIDES = ['below', 'above', 'right', 'left'] as const;
type Rect = { l: number; t: number; r: number; b: number };
const hits = (a: Rect, b: Rect): boolean => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const rect = (r: DOMRect): Rect => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });

/** People's names (and your tent's) go on the first side of their mark (below, above, right, left) that overlaps
 * nothing placed so far, or hide. Places show their names only on hover (Azia), so here they are only dots. */
function layoutLabels(): void {
  if (!box || box.hidden) return;
  const items = [...marks.querySelectorAll<HTMLElement>('.map-mark')];
  const taken: Rect[] = [
    rect(you.getBoundingClientRect()),
    ...[...box.querySelectorAll<HTMLElement>('.map-place > i')].map((d) => rect(d.getBoundingClientRect())),
  ];
  for (const it of items) taken.push(rect((it.firstElementChild as HTMLElement).getBoundingClientRect()));
  for (const it of items) {
    const lbl = it.querySelector<HTMLElement>('.lbl');
    if (!lbl || it.classList.contains('hover-name')) continue;
    lbl.hidden = false;
    let ok = false;
    for (const side of SIDES) {
      it.dataset.side = side;
      const b = rect(lbl.getBoundingClientRect());
      if (!taken.some((t) => hits(t, b))) {
        taken.push(b);
        ok = true;
        break;
      }
    }
    if (!ok) lbl.hidden = true;
  }
}

function lessonTarget(): { x: number; z: number } | null {
  const m = lessonMarker();
  if (!m) return null;
  if (m.npc) {
    const t = townsfolk().find((n) => n.id === m.npc);
    return t ? { x: t.obj.position.x, z: t.obj.position.z } : null;
  }
  if (m.place === 'home') {
    const c = myCamp();
    return c?.tent ?? c?.claim ?? null;
  }
  return PLACES.find((p) => p.id === m.place) ?? null;
}

/** Redraw everyone's marks (they're few: six NPCs, at most fifty settlers). */
function draw(): void {
  const list: HTMLElement[] = [];
  // your own tent only (CLAUDE.md §3 "you and your tent"): standing, or claimed and going up at dawn
  const mine = myCamp();
  const tent = mine?.tent ?? mine?.claim;
  if (tent) list.push(mark('tent', 'Your tent', tent.x, tent.z));
  // memorial trees (survival.md §16.6): the name of the life that ended, for good
  for (const t of memorials()) list.push(mark('memorial', `${t.name}'s tree`, t.x, t.z));
  // the bridges are painted on the sheet; their names on hover, and a broken one marked as broken
  const world: HTMLElement[] = [];
  for (const b of PATHS.bridges) {
    const broken = bridgeStates.get(b.id) === 'broken';
    const name = broken ? `${b.name} (broken)` : b.name;
    world.push(mark(broken ? 'bridge broken' : 'bridge', name, (b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2));
  }
  for (const c of caves) world.push(mark('cave', 'A goblin cave', c.x, c.z));
  things.replaceChildren(...world);
  // townsfolk's tents, once they're here
  const here = new Set(townsfolk().map((t) => t.id));
  for (const t of NPC_TENTS) if (here.has(t.id)) list.push(mark('npc-tent', t.name, t.x, t.z));
  for (const t of townsfolk()) list.push(mark('npc', t.name, t.obj.position.x, t.obj.position.z));
  for (const s of settlersState()) list.push(mark('player', s.name, s.x, s.z));
  // what the lesson points at gets a ring that pulses
  const target = lessonTarget();
  if (target) {
    const ring = document.createElement('i');
    ring.className = 'map-target';
    place(ring, target.x, target.z);
    list.unshift(ring);
  }
  marks.replaceChildren(...list);
  place(you, P.x, P.z);
  you.style.transform = `translate(-50%, -50%) rotate(${facingDeg(G.yaw)}deg)`;
  layoutLabels();
}

export function toggleMap(): void {
  if (G.ui === 'map') return closeMap();
  if (G.ui !== 'none') return;
  el().hidden = false;
  G.ui = 'map';
  draw();
}

/** Close the map; with a click target, only if the click was outside the painted sheet. */
export function closeMap(clicked: Node | null = null): void {
  if (G.ui !== 'map' || !box || (clicked && sheet.contains(clicked))) return;
  box.hidden = true;
  G.ui = 'none';
}

let since = 0;
/** While open: keep the marks current, a few times a second. */
export function updMap(dt: number): void {
  if (G.ui !== 'map') return;
  since += dt;
  if (since < 0.25) return;
  since = 0;
  draw();
}

/** For tests. */
export function mapState(): {
  open: boolean;
  places: string[];
  marks: { kind: string; name: string }[];
  things: { kind: string; name: string }[];
  you: { left: string; top: string; transform: string } | null;
} {
  return {
    open: !!box && !box.hidden,
    places: box
      ? [...box.querySelectorAll<HTMLElement>('.map-place')].map(
          (p) => p.querySelector('.lbl')?.textContent ?? '',
        )
      : [],
    marks: box
      ? [...marks.children].map((m) => ({
          kind: (m as HTMLElement).className.replace('map-mark ', '').replace(' hover-name', ''),
          name: (m as HTMLElement).title,
        }))
      : [],
    things: box
      ? [...things.children].map((m) => ({
          kind: (m as HTMLElement).className.replace('map-mark ', '').replace(' hover-name', ''),
          name: (m as HTMLElement).title,
        }))
      : [],
    you: box ? { left: you.style.left, top: you.style.top, transform: you.style.transform } : null,
  };
}
