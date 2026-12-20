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
  'default-32': new URL('../../assets/src/ui/cursors/default-32.png', import.meta.url).href,
  'default-64': new URL('../../assets/src/ui/cursors/default-64.png', import.meta.url).href,
  'default-96': new URL('../../assets/src/ui/cursors/default-96.png', import.meta.url).href,
  'default-128': new URL('../../assets/src/ui/cursors/default-128.png', import.meta.url).href,
  'hover-32': new URL('../../assets/src/ui/cursors/hover-32.png', import.meta.url).href,
  'hover-64': new URL('../../assets/src/ui/cursors/hover-64.png', import.meta.url).href,
  'hover-96': new URL('../../assets/src/ui/cursors/hover-96.png', import.meta.url).href,
  'hover-128': new URL('../../assets/src/ui/cursors/hover-128.png', import.meta.url).href,
  'talk-32': new URL('../../assets/src/ui/cursors/talk-32.png', import.meta.url).href,
  'talk-64': new URL('../../assets/src/ui/cursors/talk-64.png', import.meta.url).href,
  'talk-96': new URL('../../assets/src/ui/cursors/talk-96.png', import.meta.url).href,
  'talk-128': new URL('../../assets/src/ui/cursors/talk-128.png', import.meta.url).href,
  'grab-32': new URL('../../assets/src/ui/cursors/grab-32.png', import.meta.url).href,
  'grab-64': new URL('../../assets/src/ui/cursors/grab-64.png', import.meta.url).href,
  'grab-96': new URL('../../assets/src/ui/cursors/grab-96.png', import.meta.url).href,
  'grab-128': new URL('../../assets/src/ui/cursors/grab-128.png', import.meta.url).href,
  'busy-32': new URL('../../assets/src/ui/cursors/busy-32.png', import.meta.url).href,
  'busy-64': new URL('../../assets/src/ui/cursors/busy-64.png', import.meta.url).href,
  'busy-96': new URL('../../assets/src/ui/cursors/busy-96.png', import.meta.url).href,
  'busy-128': new URL('../../assets/src/ui/cursors/busy-128.png', import.meta.url).href,
};

/** The CSS cursor value for a state at a size (or at 32 px, the edge size): image with hotspot, then the system
 *  fallback. */
export function cursorCss(state: CursorState, size: CursorSizeName | 'edge'): string {
  const px = size === 'edge' ? EDGE_PX : SET.sizes[size];
  const s = SET.states[state];
  const hot = (s.hotspot as Record<string, number[]>)[String(px)] ?? [0, 0];
  const url = URLS[`${state}-${px}`];
  return url ? `url("${url}") ${hot[0] ?? 0} ${hot[1] ?? 0}, ${s.fallback}` : s.fallback;
}

// Chromium shows a cursor image bigger than 32 px only while the whole image fits inside the page; otherwise it
// falls back to the system cursor (blink EventHandler::SelectCursor, kMaximumCursorSizeWithoutFallback = 32). Ours
// are 64–128 px, so near the right and bottom edges (the ⚙ and fullscreen buttons, the bag, the keybar) the painted
// cursor turned into a plain arrow, on and off (Azia's playtest, 17 Dec). Near an edge the set switches to its painted
// 32 px images, which Chromium always shows, and back once the big one fits again.
const EDGE_PX = 32;
let chosen: CursorSizeName = 'normal';
let atEdge = false;

function setVars(size: CursorSizeName | 'edge'): void {
  const root = document.documentElement.style;
  for (const st of STATES) root.setProperty(`--cur-${st}`, cursorCss(st, size));
}

/** Point every --cur-* variable at the images for this size. */
export function applyCursorSet(size: CursorSizeName): void {
  chosen = size;
  setVars(atEdge ? 'edge' : size);
}

/** Whether the chosen cursor's image, drawn at (x, y), would stick out of the page for any state (each has its own
 *  hotspot: the largest decides the left and top edges, the smallest the right and bottom). */
export function overEdge(x: number, y: number, size: CursorSizeName = chosen): boolean {
  const px = SET.sizes[size];
  const w = window.visualViewport?.width ?? window.innerWidth;
  const h = window.visualViewport?.height ?? window.innerHeight;
  const hots = STATES.map((st) => (SET.states[st].hotspot as Record<string, number[]>)[String(px)] ?? [0, 0]);
  const xs = hots.map((p) => p[0] ?? 0),
    ys = hots.map((p) => p[1] ?? 0);
  // a pixel of margin either way: the browser rounds
  return (
    x - Math.max(...xs) < 1 ||
    y - Math.max(...ys) < 1 ||
    x - Math.min(...xs) + px > w - 1 ||
    y - Math.min(...ys) + px > h - 1
  );
}

/** Follow the pointer: the small painted set near an edge, the chosen one elsewhere. Once, at start. */
export function watchCursorEdges(): void {
  window.addEventListener(
    'pointermove',
    (e) => {
      const edge = overEdge(e.clientX, e.clientY);
      if (edge === atEdge) return;
      atEdge = edge;
      setVars(edge ? 'edge' : chosen);
    },
    { passive: true, capture: true },
  );
}

/** For tests. */
export const cursorEdgeState = () => ({ atEdge, chosen });
