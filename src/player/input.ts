// Keyboard, mouse and touch input.
// (Split from the single-file client in P2; behaviour unchanged.)
import { toggleSound } from '../audio/audio.ts';
import { canvas } from '../render/renderer.ts';
import { joy, knob, touch } from '../ui/dom.ts';
import { setHud } from '../ui/hud.ts';
import { clamp } from '../world/terrain.ts';
import { dive, surface } from './dive.ts';
import { inWater, keys } from './player.ts';
import { G } from '../state.ts';

let joyId: number | null, jo: { x: number; y: number; } | null, jv: { x: number; y: number; } | { x: number; y: number; } | { x: number; y: number; }, lookId: number | null, lpt: { x: number; y: number; } | { x: number; y: number; } | null, tEnd;
export function tryLock() {
  if (touch) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
export function initInput1() {
  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyM') toggleSound();
    if (G.started && e.code === 'ArrowDown' && !e.repeat && G.mode === 'land' && inWater() && G.diveCool <= 0)
      dive();
    if (G.started && e.code === 'KeyE' && G.mode === 'uw') surface();
    if (G.started && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
  });
  addEventListener('keyup', (e) => (keys[e.code] = false));
  addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });
  document.addEventListener('pointerlockchange', () => {
    G.locked = document.pointerLockElement === canvas;
    setHud();
  });
  canvas.addEventListener('mousedown', () => {
    G.drag = true;
    if (G.started && !G.locked) tryLock();
  });
  addEventListener('mouseup', () => (G.drag = false));
  addEventListener('mousemove', (e) => {
    if (!G.started || !(G.locked || G.drag)) return;
    G.yaw -= e.movementX * 0.0022;
    G.pitch = clamp(G.pitch - e.movementY * 0.0022, -1.35, 1.35);
  });
  joyId = null;
  jo = null;
  jv = { x: 0, y: 0 };
  lookId = null;
  lpt = null;
  canvas.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && joyId === null) {
          joyId = t.identifier;
          jo = { x: t.clientX, y: t.clientY };
          joy.style.display = 'block';
          joy.style.left = jo.x + 'px';
          joy.style.top = jo.y + 'px';
        } else if (lookId === null) {
          lookId = t.identifier;
          lpt = { x: t.clientX, y: t.clientY };
        }
      }
    },
    { passive: false },
  );
  canvas.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          let dx = t.clientX - jo.x,
            dy = t.clientY - jo.y;
          const l = Math.hypot(dx, dy);
          if (l > 46) {
            dx *= 46 / l;
            dy *= 46 / l;
          }
          jv = { x: dx / 46, y: dy / 46 };
          knob.style.transform = `translate(${dx}px,${dy}px)`;
        } else if (t.identifier === lookId) {
          G.yaw -= (t.clientX - lpt.x) * 0.005;
          G.pitch = clamp(G.pitch - (t.clientY - lpt.y) * 0.005, -1.35, 1.35);
          lpt = { x: t.clientX, y: t.clientY };
        }
      }
    },
    { passive: false },
  );
  tEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null;
        jv = { x: 0, y: 0 };
        joy.style.display = 'none';
        knob.style.transform = '';
      }
      if (t.identifier === lookId) lookId = null;
    }
  };
  canvas.addEventListener('touchend', tEnd);
  canvas.addEventListener('touchcancel', tEnd);
}
export { jv };
