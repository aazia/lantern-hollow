// Cursor magic without a fake cursor (CLAUDE.md §3, the hybrid): the real cursor stays, and this light layer follows
// it: a faint sparkle trail, a glow pulse over things you can click, a burst of spores on click, and a soft bob when
// idle. Purely decorative: a canvas that never takes clicks, off with "reduced motion" (the OS setting or ours).

import { CONFIG } from '../config.ts';

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  warm: boolean;
}

const MAX_MOTES = 160;
let cv: HTMLCanvasElement | null = null;
let cx: CanvasRenderingContext2D | null = null;
const motes: Mote[] = [];
let mx = -1,
  my = -1,
  lastMove = 0,
  hovering = false,
  dirty = false,
  last = 0,
  scale = 1,
  enabled = false;
let osReduced: MediaQueryList | null = null;
let userOff = false;

function add(x: number, y: number, speed: number, warm: boolean, r: number, life: number): void {
  if (motes.length >= MAX_MOTES) motes.shift();
  const a = Math.random() * Math.PI * 2,
    s = speed * (0.4 + Math.random() * 0.6);
  motes.push({
    x,
    y,
    vx: Math.cos(a) * s,
    vy: Math.sin(a) * s - speed * 0.3,
    life: life,
    max: life,
    r,
    warm,
  });
}

function frame(now: number): void {
  if (!enabled || !cv || !cx) return;
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  const w = cv.width,
    h = cv.height,
    k = devicePixelRatio || 1;
  const idle = mx >= 0 && now - lastMove > CONFIG.cursor.idleMs;
  if (!motes.length && !hovering && !idle) {
    if (dirty) cx.clearRect(0, 0, w, h);
    dirty = false;
    return;
  }
  cx.clearRect(0, 0, w, h);
  dirty = true;
  cx.globalCompositeOperation = 'lighter';
  for (let i = motes.length - 1; i >= 0; i--) {
    const m = motes[i];
    if (!m) continue;
    m.life -= dt;
    if (m.life <= 0) {
      motes.splice(i, 1);
      continue;
    }
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.vy += 18 * dt; // spores drift down a little
    const a = m.life / m.max;
    dot(m.x * k, m.y * k, m.r * k * scale * (0.6 + 0.4 * a), a * 0.8, m.warm);
  }
  // glow pulse over something clickable; a soft bob when the mouse rests
  if (hovering) dot(mx * k, my * k, 22 * k * scale * (1 + 0.12 * Math.sin(now / 160)), 0.22, true);
  else if (idle) dot(mx * k, (my + 14 + Math.sin(now / 420) * 4) * k, 9 * k * scale, 0.28, false);
  cx.globalCompositeOperation = 'source-over';
}

function dot(x: number, y: number, r: number, a: number, warm: boolean): void {
  if (!cx) return;
  const g = cx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, warm ? `rgba(255,214,150,${a})` : `rgba(170,240,255,${a})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = g;
  cx.beginPath();
  cx.arc(x, y, r, 0, Math.PI * 2);
  cx.fill();
}

function resize(): void {
  if (!cv) return;
  const k = devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * k);
  cv.height = Math.round(innerHeight * k);
}

const interactive = (t: EventTarget | null): boolean =>
  t instanceof Element && t.closest('button:not(:disabled), a, input, [role=menuitem]') !== null;

/** On when neither the OS nor the player asked for reduced motion. */
function apply(): void {
  const want = !userOff && !(osReduced?.matches ?? false);
  if (want === enabled) return;
  enabled = want;
  if (!cv) return;
  cv.hidden = !want;
  motes.length = 0;
  if (want) {
    last = performance.now();
    requestAnimationFrame(frame);
  } else cx?.clearRect(0, 0, cv.width, cv.height);
}

/** The player's own "reduced motion" setting (src/ui/settings.ts). */
export function setCursorFx(on: boolean): void {
  userOff = !on;
  apply();
}
/** Bigger cursors get bigger sparkles. */
export function setCursorFxScale(s: number): void {
  scale = s;
}
/** For tests: is it running, and how many motes are alive. */
export function cursorFxState(): { enabled: boolean; motes: number } {
  return { enabled, motes: motes.length };
}

export function initCursorFx(): void {
  cv = document.createElement('canvas');
  cv.id = 'cursorFx';
  cv.setAttribute('aria-hidden', 'true');
  cx = cv.getContext('2d');
  document.body.append(cv);
  resize();
  addEventListener('resize', resize);
  osReduced = matchMedia('(prefers-reduced-motion: reduce)');
  osReduced.addEventListener('change', apply);
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch') return;
      const d = mx < 0 ? 0 : Math.hypot(e.clientX - mx, e.clientY - my);
      mx = e.clientX;
      my = e.clientY;
      lastMove = performance.now();
      hovering = interactive(e.target);
      if (enabled && Math.random() < Math.min(1, d / 14) * CONFIG.cursor.trail)
        add(mx, my, 14, Math.random() < 0.6, 3, 0.7);
    },
    { passive: true },
  );
  addEventListener(
    'pointerdown',
    (e) => {
      if (!enabled || e.pointerType === 'touch') return;
      for (let i = 0; i < CONFIG.cursor.burst; i++) add(e.clientX, e.clientY, 90, i % 3 !== 0, 3.5, 0.6);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    mx = my = -1;
    hovering = false;
  });
  apply();
}
