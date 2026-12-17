// The chess board seen from above (docs/design/chess.md): the board fills a panel; click a piece of yours, then a
// square (legal squares are marked), or pick the promotion. A spectator sees the same board, read-only. The server is
// the referee: a click only proposes a move (`onMove`), and the board shows whatever position the server sends.
// Pieces are placeholder glyphs in each board's colours until Astra's models (Heartwood: sapwood and heartwood; Bone
// Garden: lichen and moss). Text only, never HTML (security.md §15).
import { Chess, type Square } from '../../core/chess/chess.js';
import type { BoardId } from '../../sim/chess-boards.ts';
import { G } from '../../state.ts';
export interface BoardView {
  board: BoardId;
  fen: string;
  /** Your colour, or null when you're watching. */
  me: 'w' | 'b' | null;
  /** The last move (UCI), highlighted on both squares. */
  last: string | null;
  /** The two sides, as names ("You", "Hank Walden", "Wren"). */
  white: string;
  black: string;
  /** A line under the board: whose turn, check, the result. */
  status: string;
  /** The other player has let 5 minutes pass on their move: you may claim the game. */
  canClaim?: boolean;
}
export interface BoardHandlers {
  move(uci: string): void;
  resign(): void;
  claim(): void;
  close(): void;
}

const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const NAME: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const FILES = 'abcdefgh';

let panel: HTMLElement | null = null;
let grid: HTMLElement;
let head: HTMLElement;
let foot: HTMLElement;
let promo: HTMLElement;
let resignBtn: HTMLButtonElement;
let claimBtn: HTMLButtonElement;
let view: BoardView | null = null;
let on: BoardHandlers | null = null;
let picked: Square | null = null;
/** How you look at the board: in the world (3D, from your side), straight down on it, or this flat panel. */
export type BoardMode = 'world' | 'above' | 'flat';
const VIEW_KEY = 'lh_chess_view';
function savedMode(): BoardMode | null {
  try {
    const m = localStorage.getItem(VIEW_KEY);
    return m === 'world' || m === 'above' || m === 'flat' ? m : null;
  } catch {
    return null;
  }
}
let mode: BoardMode = savedMode() ?? 'flat';
let has3d = false;
let modeRow: HTMLElement;
/** scene.ts: the 3D boards are in (so the 3D views can be offered); the first time, they become the default. */
export function setBoard3d(ok: boolean): void {
  if (ok && !has3d) mode = savedMode() ?? 'world'; // your last choice, else at the board
  has3d = ok;
  if (panel && !panel.hidden) render();
}
export const boardMode = (): BoardMode => (has3d ? mode : 'flat');

function el(): HTMLElement {
  if (panel) return panel;
  panel = document.createElement('section');
  panel.id = 'chessBoard';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chess board');
  head = document.createElement('div');
  head.className = 'chess-head';
  grid = document.createElement('div');
  grid.className = 'chess-grid';
  grid.setAttribute('role', 'grid');
  promo = document.createElement('div');
  promo.className = 'chess-promo';
  promo.hidden = true;
  foot = document.createElement('div');
  foot.className = 'chess-foot';
  resignBtn = document.createElement('button');
  resignBtn.type = 'button';
  resignBtn.className = 'resign';
  resignBtn.textContent = 'Resign';
  resignBtn.addEventListener('click', () => on?.resign());
  claimBtn = document.createElement('button');
  claimBtn.type = 'button';
  claimBtn.className = 'claim';
  claimBtn.textContent = 'Claim the game';
  claimBtn.hidden = true;
  claimBtn.addEventListener('click', () => on?.claim());
  const leave = document.createElement('button');
  leave.type = 'button';
  leave.className = 'leave';
  leave.textContent = 'Leave the board';
  leave.addEventListener('click', () => on?.close());
  const row = document.createElement('div');
  row.className = 'chess-buttons';
  row.append(claimBtn, resignBtn, leave);
  modeRow = document.createElement('div');
  modeRow.className = 'chess-modes';
  modeRow.hidden = true;
  panel.append(head, modeRow, grid, promo, foot, row);
  document.body.append(panel);
  return panel;
}

const myTurn = (c: Chess): boolean => !!view?.me && c.turn() === view.me && !c.isGameOver();

const MODES: [BoardMode, string][] = [
  ['world', 'At the board'],
  ['above', 'From above'],
  ['flat', 'Flat board'],
];
function renderModes(): void {
  modeRow.hidden = !has3d;
  modeRow.replaceChildren(
    ...MODES.map(([m, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.mode = m;
      b.textContent = label;
      b.setAttribute('aria-pressed', String(mode === m));
      b.addEventListener('click', () => {
        mode = m;
        try {
          localStorage.setItem(VIEW_KEY, m);
        } catch {
          /* private mode: forgotten next time */
        }
        render();
      });
      return b;
    }),
  );
}

/** Square → the moves it ends (several for a promotion), for the piece you've picked. */
function targetsOf(c: Chess): Map<string, string[]> {
  const targets = new Map<string, string[]>();
  if (picked && myTurn(c))
    for (const m of c.moves({ verbose: true, square: picked }))
      targets.set(m.to, [...(targets.get(m.to) ?? []), m.from + m.to + (m.promotion ?? '')]);
  return targets;
}

function render(): void {
  if (!view) return;
  renderModes();
  (panel as HTMLElement).classList.toggle('compact', boardMode() !== 'flat');
  const c = new Chess(view.fen);
  const flip = view.me === 'b';
  const targets = targetsOf(c); // square → UCIs (several for a promotion)
  const lastSq = view.last ? [view.last.slice(0, 2), view.last.slice(2, 4)] : [];
  const cells: HTMLElement[] = [];
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const file = flip ? 7 - f : f,
        rank = flip ? r + 1 : 8 - r;
      const sq = `${FILES[file] ?? 'a'}${rank}`;
      const p = c.get(sq);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sq ${(file + rank) % 2 === 0 ? 'dark' : 'light'}`;
      b.dataset.sq = sq;
      if (lastSq.includes(sq)) b.classList.add('last');
      if (sq === picked) b.classList.add('picked');
      if (targets.has(sq)) b.classList.add(p ? 'take' : 'to');
      if (p?.type === 'k' && p.color === c.turn() && c.inCheck()) b.classList.add('check');
      b.setAttribute('aria-label', p ? `${sq}, ${p.color === 'w' ? 'light' : 'dark'} ${NAME[p.type]}` : sq);
      if (p) {
        const g = document.createElement('span');
        g.className = `pc ${p.color}`;
        g.textContent = GLYPH[p.type] ?? '';
        b.append(g);
      }
      b.addEventListener('click', () => clicked(sq, targets));
      cells.push(b);
    }
  grid.replaceChildren(...cells);
  head.textContent = `${view.white} (light) · ${view.black} (dark)`;
  foot.textContent = view.status;
  resignBtn.hidden = !view.me || c.isGameOver();
  claimBtn.hidden = !view.canClaim;
  (panel as HTMLElement).dataset.board = view.board;
}

function clicked(sq: Square, targets: Map<string, string[]>): void {
  if (!view) return;
  const c = new Chess(view.fen);
  const ucis = targets.get(sq);
  if (picked && ucis) {
    if (ucis.length > 1) return choosePromotion(ucis);
    picked = null;
    render();
    on?.move(ucis[0] as string);
    return;
  }
  const p = c.get(sq);
  picked = p && myTurn(c) && p.color === c.turn() && sq !== picked ? sq : null;
  promo.hidden = true;
  render();
}

function choosePromotion(ucis: string[]): void {
  promo.replaceChildren(
    ...['q', 'r', 'b', 'n'].map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${GLYPH[t] ?? ''} ${NAME[t] ?? ''}`;
      b.dataset.piece = t;
      b.addEventListener('click', () => {
        const uci = ucis.find((u) => u.endsWith(t));
        promo.hidden = true;
        picked = null;
        render();
        if (uci) on?.move(uci);
      });
      return b;
    }),
  );
  promo.hidden = false;
}

/** A square clicked in the 3D board: the same as clicking it here. */
export function clickSquare(sq: string): void {
  if (!view || !/^[a-h][1-8]$/.test(sq)) return;
  clicked(sq as Square, targetsOf(new Chess(view.fen)));
}

/** What the 3D board marks: the board, its position, the piece you've picked, where it can go, the last move. */
export function boardPick(): { board: BoardId; me: 'w' | 'b' | null; picked: string | null; targets: string[]; last: string | null } | null {
  if (!view || !boardOpen()) return null;
  return { board: view.board, me: view.me, picked, targets: [...targetsOf(new Chess(view.fen)).keys()], last: view.last };
}

/** Show the board (or update it: the server's position wins; a half-made choice is dropped if the position moved). */
export function showBoard(v: BoardView, h: BoardHandlers): void {
  el();
  if (view?.fen !== v.fen) {
    picked = null;
    promo.hidden = true;
  }
  view = v;
  on = h;
  render();
  (panel as HTMLElement).hidden = false;
  G.ui = 'chess';
}

export function hideBoard(): void {
  if (panel) panel.hidden = true;
  view = null;
  picked = null;
  if (G.ui === 'chess') G.ui = 'none';
}

export const boardOpen = (): boolean => !!panel && !panel.hidden;

/** For tests. */
export function boardState(): {
  open: boolean;
  picked: string | null;
  targets: string[];
  status: string | null;
  mode: BoardMode;
} {
  return {
    open: boardOpen(),
    picked,
    targets: panel ? [...grid.querySelectorAll<HTMLElement>('.to, .take')].map((b) => b.dataset.sq ?? '') : [],
    status: boardOpen() ? foot.textContent : null,
    mode: boardMode(),
  };
}
