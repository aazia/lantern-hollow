// The corner of the screen (Astra's HUD): the hollow's clock (real New York time, a sun by day and a moon by night) and
// the round minimap under it, north up, centred on you, with the town's NPCs, other settlers, your tent and whatever the
// lesson points at. Clicking it (or M) opens the whole map. Text only, never HTML (§15).
import MAP from '../../content/world/map.json';
import { PLACES } from '../../shared/places.ts';
import { townHour, townsfolk } from '../npc/townsfolk.ts';
import { myCamp } from '../player/camps.ts';
import { settlersState } from '../player/others.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import { clockText, isDay } from './clockFace.ts';
import { lessonMarker } from './lesson.ts';
import { facingDeg, toMap, toggleMap } from './map.ts';

/** How many metres the minimap shows from its centre to its edge. */
const RADIUS_M = 42;

interface Parts {
  clock: HTMLElement;
  icon: HTMLElement;
  timeEl: HTMLElement;
  ampmEl: HTMLElement;
  mini: HTMLButtonElement;
  world: HTMLElement;
  dots: HTMLElement;
  arrow: HTMLElement;
}
let parts: Parts | null = null;

function build(): Parts {
  const clock = document.createElement('div');
  clock.id = 'clock';
  const icon = document.createElement('i');
  icon.className = 'clock-icon';
  const timeEl = document.createElement('b');
  const ampmEl = document.createElement('small');
  clock.append(icon, timeEl, ampmEl);

  const mini = document.createElement('button');
  mini.id = 'minimap';
  mini.type = 'button';
  mini.setAttribute('aria-label', 'Open the map');
  mini.title = 'Map (M)';
  const clip = document.createElement('div');
  clip.className = 'mm-clip';
  const world = document.createElement('div');
  world.className = 'mm-world';
  const img = document.createElement('img');
  img.src = MAP.image;
  img.alt = '';
  img.draggable = false;
  const dots = document.createElement('div');
  dots.className = 'mm-dots';
  world.append(img, dots);
  const arrow = document.createElement('i');
  arrow.className = 'mm-you';
  clip.append(world, arrow);
  const n = document.createElement('span');
  n.className = 'mm-badge mm-n';
  n.textContent = 'N';
  const m = document.createElement('span');
  m.className = 'mm-badge mm-m';
  m.textContent = 'M';
  mini.append(clip, n, m);
  mini.addEventListener('click', () => {
    toggleMap();
    mini.blur();
  });
  document.body.append(clock, mini);
  return { clock, icon, timeEl, ampmEl, mini, world, dots, arrow };
}

function dot(kind: string, x: number, z: number, label: string, extra = ''): HTMLElement {
  // what the lesson points at stays on the rim when it is further than the minimap reaches
  if (extra.includes('target')) {
    const dx = x - P.x,
      dz = z - P.z,
      far = Math.hypot(dx, dz);
    if (far > RADIUS_M * 0.85) {
      x = P.x + (dx / far) * RADIUS_M * 0.85;
      z = P.z + (dz / far) * RADIUS_M * 0.85;
    }
  }
  const d = document.createElement('i');
  d.className = `mm-dot ${kind}${extra}`;
  const p = toMap(x, z);
  d.style.left = `${p.left}%`;
  d.style.top = `${p.top}%`;
  d.title = label;
  if (kind === 'npc') d.textContent = label.charAt(0);
  return d;
}

let since = 1;
/** Each frame: a few times a second, the time and the minimap. */
export function updClock(dt: number): void {
  if (!G.started) {
    if (parts) parts.clock.hidden = parts.mini.hidden = true;
    return;
  }
  parts ??= build();
  const { clock, icon, timeEl, ampmEl, mini, world, dots, arrow } = parts;
  clock.hidden = mini.hidden = false;
  since += dt;
  if (since < 0.25) return;
  since = 0;
  const { time, ampm } = clockText();
  timeEl.textContent = time;
  ampmEl.textContent = ampm;
  const day = isDay(townHour());
  icon.className = `clock-icon ${day ? 'sun' : 'moon'}`;
  clock.dataset.part = day ? 'day' : 'night';

  // the world sheet, scaled so RADIUS_M reaches the edge, slid so you are in the middle
  const w = (mini.clientWidth / (2 * RADIUS_M)) * (MAP.xMax - MAP.xMin);
  const h = (w * (MAP.zMax - MAP.zMin)) / (MAP.xMax - MAP.xMin);
  world.style.width = `${w}px`;
  world.style.height = `${h}px`;
  const me = toMap(P.x, P.z);
  world.style.transform = `translate(${-me.left}%, ${-me.top}%)`;
  arrow.style.transform = `translate(-50%, -50%) rotate(${facingDeg(G.yaw)}deg)`;

  const mark = lessonMarker();
  const list: HTMLElement[] = [];
  const tent = myCamp();
  const home = tent?.tent ?? tent?.claim;
  if (home) list.push(dot('tent', home.x, home.z, 'Your tent', mark?.place === 'home' ? ' target' : ''));
  for (const p of PLACES)
    if (p.kind === 'fire') list.push(dot('fire', p.x, p.z, p.name, mark?.place === p.id ? ' target' : ''));
  for (const p of PLACES)
    if (mark?.place === p.id && p.kind !== 'fire') list.push(dot('place', p.x, p.z, p.name, ' target'));
  for (const t of townsfolk())
    list.push(dot('npc', t.obj.position.x, t.obj.position.z, t.name, mark?.npc === t.id ? ' target' : ''));
  for (const s of settlersState()) list.push(dot('player', s.x, s.z, s.name));
  dots.replaceChildren(...list);
}

/** For tests. */
export function clockState(): {
  shown: boolean;
  time: string;
  part: string | null;
  dots: string[];
  targets: string[];
} {
  return {
    shown: !!parts && !parts.clock.hidden,
    time: parts ? `${parts.timeEl.textContent} ${parts.ampmEl.textContent}` : '',
    part: parts?.clock.dataset.part ?? null,
    dots: parts ? [...parts.dots.children].map((d) => (d as HTMLElement).title) : [],
    targets: parts ? [...parts.dots.querySelectorAll<HTMLElement>('.target')].map((d) => d.title) : [],
  };
}
