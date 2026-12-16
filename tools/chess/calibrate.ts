// Dev-only: how strong are the bot's three levels? (docs/design/chess.md; never shipped, never in CI)
// Plays the game's Easy / Medium / Hard (src/core/chess/engine.ts) against anchors and reports an Elo estimate with a
// rough 95% range. Stockfish's UCI_Elo only goes down to 1320, so:
//   - Hard is placed against Stockfish with UCI_LimitStrength at several UCI_Elo settings;
//   - Medium against Stockfish at Skill Level 0 with a tiny time, and against Hard;
//   - Easy against a random mover and against Medium.
// Run: npx tsx tools/chess/calibrate.ts [--games 20] [--sf /opt/homebrew/bin/stockfish] [--only hard|medium|easy]
// It is slow on purpose (Hard thinks ~2 s a move): run it in the background, at low priority.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Chess } from '../../src/core/chess/chess.js';
import { DIFFICULTY, botMove, type Difficulty } from '../../src/core/chess/engine.ts';

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? (process.argv[i + 1] ?? d) : d;
};
const GAMES = Number(arg('games', '20'));
const SF = arg('sf', '/opt/homebrew/bin/stockfish');
const ONLY = arg('only', '');
const MAX_PLIES = 300;

type Player = { name: string; move(fen: string): Promise<string | null>; close?(): void };

const ours = (d: Difficulty): Player => ({
  name: d,
  move: async (fen) => botMove(fen, DIFFICULTY[d], Math.random),
});
const randomMover: Player = {
  name: 'random',
  move: async (fen) => {
    const ms = new Chess(fen).moves({ verbose: true });
    const m = ms[Math.floor(Math.random() * ms.length)];
    return m ? m.from + m.to + (m.promotion ?? '') : null;
  },
};

/** Stockfish over UCI. `opts`: setoption pairs; `go`: e.g. "movetime 100". */
function stockfish(name: string, opts: Record<string, string>, go: string): Player {
  const p: ChildProcessWithoutNullStreams = spawn(SF, [], { stdio: 'pipe' });
  const lines = createInterface({ input: p.stdout });
  let waiter: ((l: string) => void) | null = null;
  lines.on('line', (l) => waiter?.(l));
  const until = (pred: (l: string) => boolean): Promise<string> =>
    new Promise((res) => {
      waiter = (l) => {
        if (pred(l)) {
          waiter = null;
          res(l);
        }
      };
    });
  const send = (s: string): void => void p.stdin.write(s + '\n');
  const ready = (async () => {
    send('uci');
    await until((l) => l === 'uciok');
    for (const [k, v] of Object.entries(opts)) send(`setoption name ${k} value ${v}`);
    send('isready');
    await until((l) => l === 'readyok');
  })();
  return {
    name,
    async move(fen) {
      await ready;
      send('ucinewgame');
      send(`position fen ${fen}`);
      send(`go ${go}`);
      const l = await until((x) => x.startsWith('bestmove'));
      const m = l.split(' ')[1];
      return !m || m === '(none)' ? null : m;
    },
    close: () => p.kill(),
  };
}

/** One game; 1 = white won, 0.5 draw, 0 black won. */
async function play(white: Player, black: Player): Promise<number> {
  const c = new Chess();
  for (let ply = 0; ply < MAX_PLIES && !c.isGameOver(); ply++) {
    const p = c.turn() === 'w' ? white : black;
    const uci = await p.move(c.fen());
    if (!uci) break;
    try {
      c.move(uci);
    } catch {
      return c.turn() === 'w' ? 0 : 1; // an illegal move loses (never expected)
    }
  }
  if (c.isCheckmate()) return c.turn() === 'w' ? 0 : 1;
  return 0.5;
}

/** A's score against B over n games, colours alternating, and the Elo difference with a rough 95% range. */
async function match(a: Player, b: Player, n: number): Promise<void> {
  let score = 0;
  for (let i = 0; i < n; i++) {
    const r = i % 2 === 0 ? await play(a, b) : 1 - (await play(b, a));
    score += r;
    process.stderr.write(`  ${a.name} v ${b.name}: game ${i + 1}/${n} → ${r}\n`);
  }
  const s = score / n;
  const elo = (x: number): number => -400 * Math.log10(1 / Math.min(0.99, Math.max(0.01, x)) - 1);
  const se = Math.sqrt((s * (1 - s)) / n);
  console.log(
    `${a.name.padEnd(8)} v ${b.name.padEnd(22)} ${score}/${n} (${(s * 100).toFixed(0)}%)  Elo diff ${elo(s).toFixed(0)}` +
      `  [${elo(s - 1.96 * se).toFixed(0)}, ${elo(s + 1.96 * se).toFixed(0)}]`,
  );
}

const sfElo = (e: number): Player =>
  stockfish(`stockfish Elo ${e}`, { UCI_LimitStrength: 'true', UCI_Elo: String(e) }, 'movetime 200');
const sfSkill0 = stockfish('stockfish skill 0, 10ms', { 'Skill Level': '0' }, 'movetime 10');

if (!ONLY || ONLY === 'hard') for (const e of [1320, 1500, 1700]) await match(ours('hard'), sfElo(e), GAMES);
if (!ONLY || ONLY === 'medium') {
  await match(ours('medium'), sfSkill0, GAMES);
  await match(ours('medium'), ours('hard'), GAMES);
}
if (!ONLY || ONLY === 'easy') {
  await match(ours('easy'), randomMover, GAMES);
  await match(ours('easy'), ours('medium'), GAMES);
}
process.exit(0);
