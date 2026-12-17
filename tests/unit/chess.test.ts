// The one shared chess game on the two linked boards (docs/design/chess.md), server authority (server/core/chess.ts):
// matching, the one-game lock, checked moves, the NPC's moves from the seated player only, claims, leaving, the
// disconnect grace, the NPC's walk and the bedside taking it away.
import { describe, expect, it } from 'vitest';
import type { ChessOp } from '../../shared/chess.ts';
import type { ServerMessage } from '../../shared/messages.ts';
import { CHESS_BOARDS, standPose } from '../../src/sim/chess-boards.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { makeTown, reply } from './harness.ts';

type Chess = Extract<ServerMessage, { type: 'chess' }>;
const HW = CHESS_BOARDS.boards.heartwood;
// the Bone Garden is played from behind your end of the court, not its centre: tests stand 1 m from black's spot
const BONE = { ...CHESS_BOARDS.boards.bone, x: standPose('bone', 'b').x - 1, z: standPose('bone', 'b').z };
const C = SIM_CONFIG.chess;

/** A town; with `sql` and `start`, the same town after a restart (a new TownCore over the same database). */
function town(again?: { sql?: ReturnType<typeof makeTown>['sql']; start?: number; chess?: boolean }) {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }), ...again });
  let n = 0;
  const act = (
    playerId: string,
    action: ChessOp,
    msgId = `c-${++n}-${Math.random().toString(36).slice(2, 8)}`,
  ) => {
    const before = t.sent.length;
    t.core.chess(playerId, { type: 'chess', v: 1, msgId, seqAck: 0, action });
    const err = t.sent
      .slice(before)
      .find((s) => s.to === playerId && s.m.type === 'error' && s.m.code === 'chess_refused');
    return err && err.m.type === 'error' ? err.m.reason : 'ok';
  };
  /** The latest public view (sent to everyone). */
  const shown = (): Chess | undefined =>
    t.sent.filter((s) => s.to === null && s.m.type === 'chess').at(-1)?.m as Chess | undefined;
  const ticks = (ms: number) => {
    for (let left = ms; left > 0; left -= SIM_CONFIG.tickMs) {
      t.clock.advance(SIM_CONFIG.tickMs);
      t.core.tick();
    }
  };
  return { ...t, act, shown, ticks };
}

/** Two players at the two boards, playing: Kip waited at the Heartwood board, Wren answered at the Bone Garden. */
function pvp() {
  const t = town();
  const kip = t.joinAt('Kip', { x: HW.x + 1, z: HW.z });
  const wren = t.joinAt('Wren', { x: BONE.x + 1, z: BONE.z });
  expect(t.act(kip, { op: 'sit', board: 'heartwood' })).toBe('ok');
  expect(t.act(kip, { op: 'wait' })).toBe('ok');
  expect(t.act(wren, { op: 'sit', board: 'bone' })).toBe('ok');
  const g = t.shown()!.game!;
  const white = g.white.kind === 'player' ? g.white.id : '';
  const black = white === kip ? wren : kip;
  return { t, kip, wren, white, black };
}

describe('chess: matching and the lock', () => {
  it('waiting: one announcement to everyone; the next to sit plays them, each from their own board, mirrored', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: HW.x + 1, z: HW.z });
    const wren = t.joinAt('Wren', { x: BONE.x + 1, z: BONE.z });
    expect(t.act(kip, { op: 'sit', board: 'heartwood' })).toBe('ok');
    expect(t.act(kip, { op: 'wait' })).toBe('ok');
    const toasts = t.sent.filter((s) => s.m.type === 'chessWaiting');
    expect(toasts).toEqual([{ to: null, m: expect.objectContaining({ board: 'heartwood', name: 'Kip' }) }]);
    // Wait, stop, wait again: no second announcement within the cap.
    t.act(kip, { op: 'stopWaiting' });
    t.act(kip, { op: 'wait' });
    expect(t.sent.filter((s) => s.m.type === 'chessWaiting')).toHaveLength(1);
    expect(t.shown()!.waiting).toEqual({ board: 'heartwood', name: 'Kip' });

    expect(t.act(wren, { op: 'sit', board: 'bone' })).toBe('ok');
    const g = t.shown()!.game!;
    expect(g.status).toBe('playing');
    const seats = [g.white, g.black].map((s) => (s.kind === 'player' ? [s.id, s.board] : []));
    expect(seats).toEqual(
      expect.arrayContaining([
        [kip, 'heartwood'],
        [wren, 'bone'],
      ]),
    );
    expect(t.shown()!.waiting).toBeNull();
  });

  it('one game at a time: a third player sitting watches; choosing is refused', () => {
    const { t } = pvp();
    const pip = t.joinAt('Pip', { x: HW.x - 1, z: HW.z });
    expect(t.act(pip, { op: 'sit', board: 'heartwood' })).toBe('ok');
    expect(t.act(pip, { op: 'choose', vs: 'npc', level: 'easy' })).toBe('not_seated');
    expect(t.shown()!.game!.status).toBe('playing');
  });

  it('too far from the board to sit', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: HW.x + HW.reach + 3, z: HW.z });
    expect(t.act(kip, { op: 'sit', board: 'heartwood' })).toBe('too_far');
  });
});

describe('chess: moves', () => {
  it('only legal moves, in turn, at the ply you saw; a retried msgId plays nothing twice', () => {
    const { t, white, black } = pvp();
    expect(t.act(black, { op: 'move', uci: 'e7e5', ply: 0 })).toBe('not_your_turn');
    expect(t.act(white, { op: 'move', uci: 'e2e5', ply: 0 })).toBe('illegal');
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 1 })).toBe('stale');
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 0 }, 'same-id')).toBe('ok');
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 0 }, 'same-id')).toBe('ok'); // ignored, not refused
    expect(t.shown()!.game!.moves).toEqual(['e2e4']);
    expect(t.act(black, { op: 'npcMove', uci: 'e7e5', ply: 1 })).toBe('not_your_turn'); // no NPC in this game
  });

  it('an op naming another game (one that ended while you were away) is never applied to this one', () => {
    const { t, white } = pvp();
    const id = t.shown()!.game!.id;
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 0, game: 'cg_older' })).toBe('stale');
    expect(t.act(white, { op: 'resign', game: 'cg_older' })).toBe('stale');
    expect(t.shown()!.game).toMatchObject({ status: 'playing', moves: [] });
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 0, game: id })).toBe('ok');
  });

  it("fool's mate ends it: black wins by mate, and the result stays on the boards a while", () => {
    const { t, white, black } = pvp();
    const line: [string, string][] = [
      [white, 'f2f3'],
      [black, 'e7e5'],
      [white, 'g2g4'],
      [black, 'd8h4'],
    ];
    line.forEach(([who, uci], ply) => expect(t.act(who, { op: 'move', uci, ply })).toBe('ok'));
    expect(t.shown()!.game).toMatchObject({ status: 'won', result: 'black', reason: 'mate' });
    t.ticks(C.lingerMs + SIM_CONFIG.tickMs);
    expect(t.core.chessTable.view(null).game).toBeNull();
  });

  it('claim: only after the opponent has sat on their turn past the limit', () => {
    const { t, white, black } = pvp();
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 0 })).toBe('ok');
    expect(t.act(black, { op: 'claim' })).toBe('not_your_turn');
    expect(t.act(white, { op: 'claim' })).toBe('too_early');
    t.clock.advance(C.claimMs);
    expect(t.act(white, { op: 'claim' })).toBe('ok');
    expect(t.shown()!.game).toMatchObject({ status: 'won', result: 'white', reason: 'timeout' });
  });

  it('leaving the board before any move: the game is off', () => {
    const { t, black } = pvp();
    expect(t.act(black, { op: 'stand' })).toBe('ok');
    expect(t.shown()!.game).toMatchObject({ status: 'abandoned', reason: 'left' });
  });

  it('leaving the board after a move: the other side wins ("left", not "resign")', () => {
    const { t, white } = pvp();
    t.act(white, { op: 'move', uci: 'd2d4', ply: 0 });
    expect(t.act(white, { op: 'stand' })).toBe('ok');
    expect(t.shown()!.game).toMatchObject({ status: 'won', result: 'black', reason: 'left' });
  });

  it('resigning: the other side wins', () => {
    const { t, black } = pvp();
    expect(t.act(black, { op: 'resign' })).toBe('ok');
    expect(t.shown()!.game).toMatchObject({ status: 'won', result: 'white', reason: 'resign' });
  });

  it('a disconnect holds the game for the grace period; back in time it goes on, else it is abandoned', () => {
    const a = pvp();
    a.t.core.leave(a.black);
    a.t.ticks(C.graceMs - 2 * SIM_CONFIG.tickMs);
    a.t.core.hello(a.black, 'Wren', { x: BONE.x + 1, y: 0, z: BONE.z, rotY: 0 }, 0, true);
    a.t.ticks(C.graceMs);
    expect(a.t.core.chessTable.view(null).game?.status).toBe('playing');
    const b = pvp();
    b.t.core.leave(b.black);
    b.t.ticks(C.graceMs + SIM_CONFIG.tickMs);
    expect(b.t.shown()!.game).toMatchObject({ status: 'abandoned', reason: 'gone' });
  });
});

describe('chess: against an NPC', () => {
  /** Kip sits and chooses an NPC; returns once it's seated at a board. */
  function vsNpc() {
    const t = town();
    const kip = t.joinAt('Kip', { x: HW.x + 1, z: HW.z });
    expect(t.act(kip, { op: 'sit', board: 'heartwood' })).toBe('ok');
    expect(t.act(kip, { op: 'choose', vs: 'npc', level: 'easy' })).toBe('ok');
    const g = t.shown()!.game!;
    expect(g).toMatchObject({ status: 'playing', level: 'easy', white: { kind: 'player', id: kip } });
    expect(g.black.kind).toBe('npc');
    expect(g.comingNpc).toBe(g.black.id);
    const npc = g.black.id;
    for (let i = 0; i < 100 && t.core.errandOf(npc)?.state !== 'seated'; i++) t.ticks(SIM_CONFIG.tickMs);
    t.ticks(SIM_CONFIG.tickMs);
    expect(t.shown()!.game!.comingNpc).toBeUndefined();
    return { t, kip, npc };
  }

  it('the NPC walks over and sits; its moves come only from the seated player, on its turn', () => {
    const { t, kip, npc } = vsNpc();
    const pip = t.joinAt('Pip', { x: HW.x - 1, z: HW.z });
    expect(t.act(kip, { op: 'npcMove', uci: 'e7e5', ply: 0 })).toBe('not_your_turn');
    expect(t.act(kip, { op: 'move', uci: 'e2e4', ply: 0 })).toBe('ok');
    expect(t.act(pip, { op: 'npcMove', uci: 'e7e5', ply: 1 })).toBe('not_seated');
    t.clock.advance(SIM_CONFIG.chess.claimMs);
    expect(t.act(kip, { op: 'claim' })).toBe('not_your_turn'); // never against an NPC
    expect(t.act(kip, { op: 'npcMove', uci: 'e7e5', ply: 1 })).toBe('ok');
    expect(t.shown()!.game!.moves).toEqual(['e2e4', 'e7e5']);
    expect(t.core.errandOf(npc)?.state).toBe('seated');
  });

  it('a busy NPC answers with a banked line, never the AI; when the game ends it walks home', async () => {
    const { t, kip, npc } = vsNpc();
    const pip = t.joinAt('Pip', { x: HW.x - 1, z: HW.z });
    const calls = t.calls.length;
    const before = t.sent.length;
    await t.core.talk(pip, {
      type: 'talk',
      v: 1,
      msgId: 'hi-1',
      seqAck: 0,
      npcId: npc,
      text: 'Fancy a chat?',
    });
    expect(t.calls.length).toBe(calls);
    const said = t.sent.slice(before).find((s) => s.m.type === 'npcSay')?.m;
    expect(said).toMatchObject({ npcId: npc, fallback: true, replyTo: 'hi-1' });
    expect(t.act(kip, { op: 'resign' })).toBe('ok');
    expect(t.core.errandOf(npc)?.state).not.toBe('seated');
  });

  it('the bedside takes the NPC away: the game ends as "npc_left"', () => {
    const { t, npc } = vsNpc();
    t.core.releaseNpc(npc); // what the bedside does when it picks this NPC
    t.ticks(SIM_CONFIG.tickMs);
    expect(t.shown()!.game).toMatchObject({ status: 'abandoned', reason: 'npc_left' });
  });

  it('an idle game with an NPC is abandoned', () => {
    const { t } = vsNpc();
    t.ticks(C.npcIdleMs + SIM_CONFIG.tickMs);
    expect(t.shown()!.game).toMatchObject({ status: 'abandoned', reason: 'timeout' });
  });
});

describe('chess: restarts and the walk', () => {
  it('a restart mid-game loses nothing: the board, the turn and both players come back; play goes on', () => {
    const { t, white, black } = pvp();
    expect(t.act(white, { op: 'move', uci: 'e2e4', ply: 0 })).toBe('ok');
    const t2 = town({ sql: t.sql, start: t.clock.now() + 5_000 }); // the Durable Object starts again
    for (const [id, name, at] of [
      [white, 'W', HW],
      [black, 'B', BONE],
    ] as const)
      t2.core.hello(id, name, { x: at.x + 1, y: 0, z: at.z, rotY: 0 }, 0, true);
    const mine = t2.sent.filter((s) => s.to === black && s.m.type === 'chess').at(-1)?.m as Chess;
    expect(mine.game).toMatchObject({ status: 'playing', moves: ['e2e4'] });
    expect(t2.act(black, { op: 'move', uci: 'e7e5', ply: 1 })).toBe('ok');
    expect(t2.shown()!.game!.moves).toEqual(['e2e4', 'e7e5']);
  });

  it('a restart while an NPC sits at the board: it is still there, and the game goes on', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: HW.x + 1, z: HW.z });
    t.act(kip, { op: 'sit', board: 'heartwood' });
    t.act(kip, { op: 'choose', vs: 'npc', level: 'medium' });
    const npc = t.shown()!.game!.black.id;
    for (let i = 0; i < 100 && t.core.errandOf(npc)?.state !== 'seated'; i++) t.ticks(SIM_CONFIG.tickMs);
    const t2 = town({ sql: t.sql, start: t.clock.now() + 5_000 });
    t2.core.hello(kip, 'Kip', { x: HW.x + 1, y: 0, z: HW.z, rotY: 0 }, 0, true);
    t2.ticks(SIM_CONFIG.tickMs);
    expect(t2.core.errandOf(npc)?.state).toBe('seated');
    expect(t2.core.chessTable.view(null).game).toMatchObject({ status: 'playing' });
    expect(t2.act(kip, { op: 'move', uci: 'd2d4', ply: 0 })).toBe('ok');
  });

  it('an NPC that has not arrived in three minutes: the game is called off ("npc_left") and it walks home', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: HW.x + 1, z: HW.z });
    t.act(kip, { op: 'sit', board: 'heartwood' });
    t.act(kip, { op: 'choose', vs: 'npc', level: 'easy' });
    const npc = t.shown()!.game!.black.id;
    // A walk that can't make it in time (as a path stuck round the trees would): sent to a seat far down the hollow.
    t.core.sendNpc(npc, { x: HW.x, z: HW.z - 1000 }, HW);
    t.ticks(C.arriveMs - 2 * SIM_CONFIG.tickMs);
    expect(t.core.chessTable.view(null).game).toMatchObject({ status: 'playing', comingNpc: npc });
    t.ticks(3 * SIM_CONFIG.tickMs);
    expect(t.shown()!.game).toMatchObject({ status: 'abandoned', reason: 'npc_left' });
    expect(t.core.errandOf(npc)?.state).toBe('home');
  });
});

describe('chess switched off (staging and production until the boards are placed)', () => {
  it('every action is refused, nothing is sent on join, and no NPC is called over', () => {
    const t = town({ chess: false });
    const kip = t.joinAt('Kip', { x: HW.x + 1, z: HW.z });
    expect(t.sent.some((s) => s.m.type === 'chess')).toBe(false);
    expect(t.act(kip, { op: 'sit', board: 'heartwood' })).toBe('busy');
    expect(t.act(kip, { op: 'choose', vs: 'npc', level: 'easy' })).toBe('busy');
    expect(t.act(kip, { op: 'wait' })).toBe('busy');
    expect(t.sent.some((s) => s.m.type === 'chessWaiting' || s.m.type === 'chess')).toBe(false);
    expect(t.core.chessTable.view(null)).toMatchObject({ game: null, waiting: null });
  });
});
