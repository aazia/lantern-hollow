// Chess at the two linked boards (docs/design/chess.md): what the game does with the server's `chess` state. The
// server is the referee (backend1's PR B); this file shows the board to the players and anyone watching, asks the
// worker for the NPC's move when it's the NPC's turn and you're the one playing it, and offers A → "Play chess" or
// "Watch the game" by a board. Shapes follow the agreement with backend1 (swapped for shared/messages.ts types when
// PR B lands).
import { Chess } from '../../core/chess/chess.js';
import type { ChessGame, ChessOp } from '../../../shared/chess.ts';
import type { ServerMessage } from '../../../shared/messages.ts';
import { CHESS_BOARDS, boardAt, standPose, type BoardId } from '../../sim/chess-boards.ts';
import { serverNow, townsfolk } from '../../npc/townsfolk.ts';
import { P } from '../../player/player.ts';
import { G } from '../../state.ts';
import { note } from '../notes.ts';
import { boardOpen, hideBoard, showBoard } from './board.ts';
import { think } from './think.ts';

export type { ChessOp };
type Who = ChessGame['white'];
export type ChessMsg = Pick<Extract<ServerMessage, { type: 'chess' }>, 'game' | 'waiting' | 'seated'>;

/**
 * Chess is hidden in the world until Astra's boards arrive and Azia places them (Azia, via the PM): no "Play chess" on
 * A, no announcements. `?chess` turns it on for dev and tests.
 */
const CHESS_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('chess');

let send: ((op: ChessOp) => string) | null = null;
/** Your player id (known only after the server's welcome). */
let myIdNow: () => string = () => '';
let state: ChessMsg = { game: null, waiting: null };
/** Watching from beside a board (no seat; client-only, the PM). */
let watching: BoardId | null = null;
/** The ply we last asked the worker about, so one NPC move is sent once. */
let thoughtFor = -1;
/** Set by src/player/online.ts while connected. */
export function setChessSender(s: ((op: ChessOp) => string) | null, myId: () => string = () => ''): void {
  send = s;
  myIdNow = myId;
}

const whoName = (w: Who): string =>
  w.kind === 'player'
    ? w.id === myIdNow()
      ? 'You'
      : w.name
    : (townsfolk().find((t) => t.id === w.id)?.name ?? w.id.replace(/^./, (c) => c.toUpperCase()));
const isMe = (w: Who | null | undefined): boolean => w?.kind === 'player' && w.id === myIdNow();
/** Your colour in the game, if you're playing it. */
function myColour(g: ChessGame): 'w' | 'b' | null {
  return isMe(g.white) ? 'w' : isMe(g.black) ? 'b' : null;
}
/** The board you're sitting at in this game, if you play in it. */
function mySeat(g: ChessGame | null): BoardId | null {
  if (!g) return null;
  return isMe(g.white) ? g.white.board : isMe(g.black) ? g.black.board : null;
}
const boardName = (b: BoardId): string => CHESS_BOARDS.boards[b].name;

/** How a game ended, in words (backend1's reasons). */
const HOW: Record<string, string> = {
  mate: 'checkmate',
  stalemate: 'stalemate',
  repetition: 'draw by repetition',
  fifty: 'draw by the fifty-move rule',
  material: 'draw, not enough pieces to mate',
  resign: 'resigned',
  left: 'left the board',
  timeout: 'ran out of time',
  gone: "didn't come back",
  npc_left: 'was called away',
};

function statusLine(g: ChessGame): string {
  const c = new Chess(g.fen);
  if (g.status !== 'playing') {
    const how = g.reason ? (HOW[g.reason] ?? '') : '';
    if (g.status === 'abandoned') return `The game's off${how ? `: ${how}` : ''}.`;
    if (g.result === 'draw') return how.startsWith('draw') ? `${how[0]?.toUpperCase()}${how.slice(1)}.` : `A draw${how ? `: ${how}` : ''}.`;
    const winner = g.result === 'white' ? g.white : g.black;
    return `${whoName(winner)} ${isMe(winner) ? 'win' : 'wins'}${how ? `: ${how}` : ''}.`;
  }
  if (g.comingNpc) {
    const n = townsfolk().find((t) => t.id === g.comingNpc)?.name ?? 'They';
    return `${n} is coming over…`;
  }
  const turn = c.turn() === 'w' ? g.white : g.black;
  const check = c.inCheck() ? 'Check! ' : '';
  return isMe(turn) ? `${check}Your move.` : `${check}${whoName(turn)} to move…`;
}

/** After this long on their move, a player you're playing may be claimed against (backend1: 5 minutes). */
const CLAIM_AFTER_MS = 5 * 60_000;
function canClaim(g: ChessGame): boolean {
  const col = myColour(g);
  if (!col || g.status !== 'playing') return false;
  const them = col === 'w' ? g.black : g.white;
  return them.kind === 'player' && new Chess(g.fen).turn() !== col && serverNow() - g.turnSince >= CLAIM_AFTER_MS;
}
let claimShown = false;

function show(g: ChessGame, board: BoardId): void {
  claimShown = canClaim(g);
  showBoard(
    {
      board,
      fen: g.fen,
      me: g.status === 'playing' ? myColour(g) : null,
      last: g.last,
      white: whoName(g.white),
      black: whoName(g.black),
      status: statusLine(g),
      canClaim: claimShown,
    },
    {
      move: (uci) => send?.({ op: 'move', uci, ply: g.moves.length, game: g.id }),
      resign: () => send?.({ op: 'resign', game: g.id }),
      claim: () => send?.({ op: 'claim', game: g.id }),
      close: () => leave(),
    },
  );
}

/** The game you walked away from: its ending ("… wins: left the board") doesn't open the board again. */
let leftGame: string | null = null;
function leave(): void {
  const g = state.game;
  if (g) leftGame = g.id;
  if (g && mySeat(g)) send?.({ op: 'stand' }); // the server ends a game you walk away from (resign) or frees the seat
  watching = null;
  hideBoard();
}

/** The NPC's turn in a game you're playing against it: your browser thinks for it (the PM), the server checks it. */
function maybeThink(g: ChessGame): void {
  if (g.status !== 'playing' || g.comingNpc || !g.level) return;
  const col = myColour(g);
  if (!col) return;
  const c = new Chess(g.fen);
  const npcSide = col === 'w' ? g.black : g.white;
  if (npcSide.kind !== 'npc' || c.turn() === col || thoughtFor === g.moves.length) return;
  thoughtFor = g.moves.length;
  const ply = g.moves.length;
  void think(g.fen, g.level).then((uci) => {
    // only if nothing moved meanwhile
    if (uci && state.game?.id === g.id && state.game.moves.length === ply) send?.({ op: 'npcMove', uci, ply, game: g.id });
  });
}

/** The server's chess state (on join and on every change). */
export function onChess(m: ChessMsg): void {
  const was = state.game;
  state = m;
  const g = m.game;
  if (!m.seated && choice && !choice.hidden) closeChoice();
  if (!g) {
    if (boardOpen()) hideBoard();
    watching = null;
    return;
  }
  if (was?.id !== g.id) thoughtFor = -1;
  const seat = mySeat(g);
  if (seat && g.id !== leftGame) show(g, seat);
  else if (watching && boardOpen()) show(g, watching);
  maybeThink(g);
}

/** Someone started waiting to play: everyone else online hears it once. */
export function onChessWaiting(m: { board: BoardId; name: string }): void {
  if (!CHESS_ON) return;
  if (state.seated) return; // you're the one waiting (or choosing)
  note(`${m.name} is waiting to play chess at ${boardName(m.board)}.`, true);
}

/** The nearest NPC to a board (to name in "Play …"). */
function nearestNpc(board: BoardId): { id: string; name: string; near: boolean } | null {
  const b = CHESS_BOARDS.boards[board];
  let best: { id: string; name: string; d: number } | null = null;
  for (const t of townsfolk()) {
    const d = Math.hypot(t.obj.position.x - b.x, t.obj.position.z - b.z);
    if (!best || d < best.d) best = { id: t.id, name: t.name, d };
  }
  return best ? { id: best.id, name: best.name, near: best.d <= CHESS_BOARDS.npcNear } : null;
}

/** The position on the boards (null: no game; the 3D boards then show the start). */
export const chessFen = (): string | null => state.game?.fen ?? null;
/** The last move played (UCI), for the 3D boards to show it travelling. */
export const chessLast = (): string | null => state.game?.last ?? null;
/** Is chess on (?chess)? */
export const chessOn = (): boolean => CHESS_ON;

/** The board you're standing by, if any (for A). */
export const chessBoardHere = (): BoardId | null => (CHESS_ON && send ? boardAt(P.x, P.z) : null);
/** What A offers by a board: play when no game is on, else watch (or nothing if it's yours). */
export function chessAction(): { label: string; run(): void } | null {
  const b = chessBoardHere();
  if (!b) return null;
  const g = state.game;
  if (g && g.status === 'playing') {
    if (mySeat(g)) return null;
    return {
      label: 'Watch the game',
      run: () => {
        watching = b;
        show(g, b);
      },
    };
  }
  const w = state.waiting;
  if (w)
    return {
      label: `Play ${w.name}`,
      run: () => void send?.({ op: 'sit', board: b }),
    };
  return { label: 'Play chess', run: () => openChoice(b) };
}

let choice: HTMLElement | null = null;
/** Play the nearest NPC at a difficulty, or wait for another player. */
function openChoice(b: BoardId): void {
  choice ??= Object.assign(document.createElement('section'), { id: 'chessChoice' });
  if (!choice.isConnected) document.body.append(choice);
  const n = nearestNpc(b);
  const h = document.createElement('h2');
  h.textContent = `Chess at ${boardName(b)}`;
  const rows: HTMLElement[] = [h];
  if (n) {
    const p = document.createElement('p');
    p.textContent = n.near ? `Play ${n.name}:` : `Play ${n.name} (they'll come over):`;
    const row = document.createElement('div');
    row.className = 'levels';
    for (const [lv, label] of [
      ['easy', 'Easy'],
      ['medium', 'Medium'],
      ['hard', 'Hard'],
    ] as const) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.dataset.level = lv;
      btn.addEventListener('click', () => {
        closeChoice();
        send?.({ op: 'sit', board: b });
        send?.({ op: 'choose', vs: 'npc', level: lv });
      });
      row.append(btn);
    }
    rows.push(p, row);
  }
  const wait = document.createElement('button');
  wait.type = 'button';
  wait.className = 'wait';
  wait.textContent = 'Wait for another player';
  wait.addEventListener('click', () => {
    closeChoice();
    send?.({ op: 'sit', board: b });
    send?.({ op: 'wait' });
    note('You sit and wait. Everyone in the hollow will hear someone is waiting to play.');
  });
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'cancel';
  cancel.textContent = 'Not now';
  cancel.addEventListener('click', closeChoice);
  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.append(wait, cancel);
  rows.push(foot);
  choice.replaceChildren(...rows);
  choice.hidden = false;
  G.ui = 'chess';
}
/** Esc at the board or the choice (src/player/input.ts). */
export function closeChess(): void {
  if (choice && !choice.hidden) closeChoice();
  else leave();
}
function closeChoice(): void {
  if (choice) choice.hidden = true;
  if (G.ui === 'chess' && !boardOpen()) G.ui = 'none';
}

/** The server said no (`chess_refused`): one plain line. */
const REFUSED: Record<string, string> = {
  busy: "Someone's already at that board.",
  too_far: 'Walk up to the board first.',
  not_your_turn: "It isn't your move.",
  illegal: "That move isn't allowed.",
  not_seated: "You're not sitting at the board.",
  stale: 'The board had moved on. Look again.',
  no_game: "There's no game on.",
  not_waiting: "You weren't waiting.",
  too_early: 'Give them a little longer.',
};
export function onChessRefused(reason: string): void {
  note(REFUSED[reason] ?? "That didn't work.");
  if (state.game && boardOpen()) onChess(state); // redraw the server's position
}

/** Each frame: a watcher who walks away stops watching. */
export function updChess(): void {
  const g = state.game;
  const seat = mySeat(g);
  if (g && seat && boardOpen() && canClaim(g) !== claimShown) show(g, seat);
  if (!watching || !boardOpen()) return;
  const b = CHESS_BOARDS.boards[watching];
  const out = (side: 'w' | 'b'): boolean => {
    const p = standPose(watching as BoardId, side);
    return Math.hypot(P.x - p.x, P.z - p.z) > b.reach + 4;
  };
  if (Math.hypot(P.x - b.x, P.z - b.z) > (b.court ?? 0) + 4 && out('w') && out('b')) {
    watching = null;
    hideBoard();
  }
}

/** For tests. */
export function chessState(): {
  game: string | null;
  plies: number;
  reason: string | null;
  watching: BoardId | null;
  choice: boolean;
} {
  return {
    game: state.game?.status ?? null,
    plies: state.game?.moves.length ?? 0,
    reason: state.game?.reason ?? null,
    watching,
    choice: !!choice && !choice.hidden,
  };
}
