// The hand-painted cursor set (CLAUDE.md §3, assets §18.1b, approved by Azia): one image per state and size, with
// hotspots and system fallbacks from visuals' cursors.json. Sets the --cur-* variables style.css uses, for the
// size chosen in settings (normal / big / huge = 64 / 96 / 128 px). A system cursor always follows each image, so
// if an image can't load the browser's own shows: the cursor is never hidden.
import SET from '../../assets/src/ui/cursors/cursors.json';

export type CursorState = 'default' | 'hover' | 'talk' | 'grab' | 'busy';
export type CursorSizeName = 'normal' | 'big' | 'huge';
const STATES: CursorState[] = ['default', 'hover', 'talk', 'grab', 'busy'];

// Each URL spelled out so the bundler finds and ships every image (it can't follow a computed path).
const URLS: Record<string, string> = {
  'default-64': new URL('../../assets/src/ui/cursors/default-64.png', import.meta.url).href,
  'default-96': new URL('../../assets/src/ui/cursors/default-96.png', import.meta.url).href,
  'default-128': new URL('../../assets/src/ui/cursors/default-128.png', import.meta.url).href,
  'hover-64': new URL('../../assets/src/ui/cursors/hover-64.png', import.meta.url).href,
  'hover-96': new URL('../../assets/src/ui/cursors/hover-96.png', import.meta.url).href,
  'hover-128': new URL('../../assets/src/ui/cursors/hover-128.png', import.meta.url).href,
  'talk-64': new URL('../../assets/src/ui/cursors/talk-64.png', import.meta.url).href,
  'talk-96': new URL('../../assets/src/ui/cursors/talk-96.png', import.meta.url).href,
  'talk-128': new URL('../../assets/src/ui/cursors/talk-128.png', import.meta.url).href,
  'grab-64': new URL('../../assets/src/ui/cursors/grab-64.png', import.meta.url).href,
  'grab-96': new URL('../../assets/src/ui/cursors/grab-96.png', import.meta.url).href,
  'grab-128': new URL('../../assets/src/ui/cursors/grab-128.png', import.meta.url).href,
  'busy-64': new URL('../../assets/src/ui/cursors/busy-64.png', import.meta.url).href,
  'busy-96': new URL('../../assets/src/ui/cursors/busy-96.png', import.meta.url).href,
  'busy-128': new URL('../../assets/src/ui/cursors/busy-128.png', import.meta.url).href,
};

/** The CSS cursor value for a state at a size: image with hotspot, then the system fallback. */
export function cursorCss(state: CursorState, size: CursorSizeName): string {
  const px = SET.sizes[size];
  const s = SET.states[state];
  const hot = (s.hotspot as Record<string, number[]>)[String(px)] ?? [0, 0];
  const url = URLS[`${state}-${px}`];
  return url ? `url("${url}") ${hot[0] ?? 0} ${hot[1] ?? 0}, ${s.fallback}` : s.fallback;
}

/** Point every --cur-* variable at the images for this size. */
export function applyCursorSet(size: CursorSizeName): void {
  const root = document.documentElement.style;
  for (const st of STATES) root.setProperty(`--cur-${st}`, cursorCss(st, size));
}
