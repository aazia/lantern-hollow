// Fullscreen (CLAUDE.md §3): F or the corner button toggles it. The choice is remembered, but browsers only allow
// fullscreen from a click or key press, so a remembered "on" is applied at the next one (the intro's start button).
// Esc leaves fullscreen (the browser's job); panels also close on a click outside, which works in fullscreen.
// The cursor stays visible in fullscreen like everywhere else.

const KEY = 'lh_fullscreen';
let btn: HTMLButtonElement;

const isOn = (): boolean => document.fullscreenElement !== null;

function remember(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {}
}
function remembered(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function enter(): void {
  const p = document.documentElement.requestFullscreen?.();
  p?.catch(() => {}); // refused (no user gesture, or not allowed in this frame): stay windowed
}

export function toggleFullscreen(): void {
  if (isOn()) {
    remember(false);
    void document.exitFullscreen().catch(() => {});
  } else {
    remember(true);
    enter();
  }
}

/** Called from a click or key press (the intro's start button): re-enter fullscreen if it was on last time. */
export function restoreFullscreen(): void {
  if (remembered() && !isOn()) enter();
}

function label(): void {
  const on = isOn();
  btn.textContent = on ? '⤡' : '⤢';
  btn.title = on ? 'Leave fullscreen (F)' : 'Fullscreen (F)';
  btn.setAttribute('aria-label', btn.title);
  btn.setAttribute('aria-pressed', String(on));
}

export function initFullscreen(): void {
  btn = document.createElement('button');
  btn.id = 'fsBtn';
  btn.type = 'button';
  btn.addEventListener('click', toggleFullscreen);
  document.body.append(btn);
  label();
  document.addEventListener('fullscreenchange', () => {
    // leaving with Esc (or the browser's own control) while the page is open is a choice too
    if (!isOn() && document.visibilityState === 'visible') remember(false);
    label();
  });
  if (!document.fullscreenEnabled) btn.hidden = true;
}
