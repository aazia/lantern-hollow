// NPC–NPC talk on the server (living-npcs.md §14.6, LAUNCH-PLAN 7b). When the director picks a pair, an npcTalk job
// asks the AI for the whole talk in one call (src/sim/prompts/npcTalk.v2.ts), code checks it (src/sim/npcTalk.ts), and
// in one transaction: the lines go to the players close enough to overhear, both NPCs remember it (an episode, a
// private thought each), their bond moves, a gossip may pick up a rumour, and the talk is listed for The Forum.
// When the AI can't (budget, outage, a talk that fails the checks), the ambient bank plays instead, which changes
// nothing. v1: no settler content goes in, and a talk that names one is dropped.
import { heardLine, type Rating, rate, rateAll } from '../../src/sim/rating.ts';
import type { ContentLevel } from '../../src/sim/content-level.ts';
import { AMBIENT, DIRECTOR, NPC_TALK, PRIORITY } from '../../src/sim/config.ts';
import { pickAmbient } from '../../src/sim/ambient.ts';
import type { Npc } from '../../src/sim/cast.ts';
import { hollowTime, type Clock } from '../../src/sim/clock.ts';
import type { Pos, TalkPick } from '../../src/sim/director.ts';
import { checkTalk, mockTalk, NpcTalkOutput, type CheckedTalk } from '../../src/sim/npcTalk.ts';
import { npcTalkSystem } from '../../src/sim/prompts/npcTalk.v2.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from '../../src/sim/records.ts';
import { createRng } from '../../src/sim/rng.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { JobHandler } from './jobs.ts';
import type { MemoryStore } from './memory.ts';
import type { Mind } from './mind.ts';
import type { Outbox } from './net.ts';

export interface NpcTalkDeps {
  sql: Sql;
  clock: Clock;
  outbox: Outbox;
  /** Seeds the choice of exchange (its own stream per talk). */
  seed: string;
  log: (e: Record<string, unknown>) => void;
  /** A listener's content level: a young player never hears an adult-rated line (src/sim/rating.ts). Without it,
   *  everyone is treated as young (the safe direction). */
  levelOf?: (playerId: string) => ContentLevel;
  /** For AI talk (7b-2). Without them only the ambient bank plays. */
  ai?: {
    llm: Llm;
    memory: MemoryStore;
    cast: () => readonly Npc[];
    mind: (npcId: string) => Mind | undefined;
    /** Where the free NPCs and the online players are now. */
    where: () => { npcs: readonly Pos[]; players: readonly Pos[] };
    /** A real talk happened (never ambient chatter): broken deals one knows of may pass to the other (DealStore). */
    dealsHeard?: (a: string, b: string, now: number) => void;
    /** Every settler's name, online or not: a talk that names one is dropped. */
    playerNames: () => string[];
  };
}

export interface TalkJob extends TalkPick {
  at: number;
}

export interface Played {
  talkId: string;
  exchangeId: string;
  listeners: string[];
}

/** Players close enough to overhear a talk between NPCs at `a` and `b`; a confidence only up close. */
export function listeners(a: Pos, b: Pos, players: readonly Pos[], confidence = false): string[] {
  const r = confidence ? DIRECTOR.talk.confideM : DIRECTOR.talk.overhearM;
  return players
    .filter((p) => Math.hypot(p.x - a.x, p.z - a.z) <= r || Math.hypot(p.x - b.x, p.z - b.z) <= r)
    .map((p) => p.id);
}

export type TalkResult = { kind: 'ai'; talk: CheckedTalk } | { kind: 'ambient'; why: string };

const firstName = (n: Npc): string => n.name.split(' ')[0] ?? n.name;

export class NpcTalks {
  constructor(private readonly d: NpcTalkDeps) {}

  /** Unique even for two talks in the same millisecond (the nth talk at `now`). */
  private id(prefix: string, now: number): string {
    const n = this.d.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM npc_talks WHERE at = ?', now)?.n ?? 0;
    return `${prefix}_${now.toString(36)}_${n}`;
  }

  private send(
    talkId: string,
    pick: TalkPick,
    lines: readonly { by: string; text: string }[],
    who: readonly string[],
    ambient: boolean,
  ) {
    for (const playerId of who) {
      const level = this.d.levelOf?.(playerId) ?? 'young';
      lines.forEach((l, i) =>
        this.d.outbox.unsequenced(playerId, {
          type: 'npcLine',
          talkId,
          npcId: l.by,
          toNpcId: l.by === pick.a ? pick.b : pick.a,
          // Content levels: a young listener hears that something was said, never what (no adult line, ever).
          text: heardLine(level, l.text),
          i,
          n: lines.length,
          gapMs: AMBIENT.gapMs,
          ambient,
        }),
      );
    }
  }

  private listTalk(
    id: string,
    pick: TalkPick,
    now: number,
    episodeId: string | null,
    ambient: boolean,
    heardBy: number,
    notable: number,
    rating: Rating,
  ) {
    this.d.sql.run(
      'INSERT INTO npc_talks (id, a, b, reason, at, episode_id, ambient, confidence, heard_by, notable, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      pick.a,
      pick.b,
      pick.reason,
      now,
      episodeId,
      ambient ? 1 : 0,
      pick.reason === 'confidence' ? 1 : 0,
      heardBy,
      notable,
      rating,
    );
  }

  /**
   * Play a pre-written exchange for this pick to whoever can hear it. Nobody near: nothing is played (an ambient
   * exchange exists only to be overheard). Changes nothing but who has heard what.
   */
  playAmbient(pick: TalkPick, a: Pos, b: Pos, players: readonly Pos[]): Played | null {
    const now = this.d.clock.now();
    const window = AMBIENT.noRepeatDays * 86_400_000;
    this.d.sql.run('DELETE FROM ambient_heard WHERE at < ?', now - window);
    const who = listeners(a, b, players);
    if (who.length === 0) return null;
    const heard = new Map(
      this.d.sql
        .all<{ exchange_id: string; at: number }>(
          `SELECT exchange_id, MAX(at) AS at FROM ambient_heard WHERE player_id IN (${who.map(() => '?').join(', ')}) GROUP BY exchange_id`,
          ...who,
        )
        .map((r) => [r.exchange_id, r.at]),
    );
    const t = hollowTime(now);
    const rng = createRng(`${this.d.seed}:ambient:${now}`);
    const ex = pickAmbient(pick.a, pick.b, t.hour + t.minute / 60, heard, now, rng);
    if (!ex) {
      this.d.log({ ev: 'npc_talk_skipped', a: pick.a, b: pick.b, why: 'no fresh ambient exchange' });
      return null;
    }
    const talkId = this.id('amb', now);
    this.send(talkId, pick, ex.lines, who, true);
    for (const playerId of who)
      this.d.sql.run(
        'INSERT INTO ambient_heard (player_id, exchange_id, at) VALUES (?, ?, ?) ON CONFLICT (player_id, exchange_id) DO UPDATE SET at = excluded.at',
        playerId,
        ex.id,
        now,
      );
    this.listTalk(talkId, pick, now, null, true, who.length, 0, rateAll(...ex.lines.map((l) => l.text)));
    this.d.log({ ev: 'npc_talk_ambient', a: pick.a, b: pick.b, exchange: ex.id, listeners: who.length });
    return { talkId, exchangeId: ex.id, listeners: who };
  }

  /** The npcTalk job's priority: near players it's something they'll hear. */
  static priority(pick: TalkPick): number {
    return pick.nearPlayers ? PRIORITY.npcNearPlayers : PRIORITY.background;
  }

  /** What each NPC brings: their last untainted talks together and their own recent untainted thoughts (§15). */
  private records(a: Npc, b: Npc): TextRecord[] {
    const ai = this.d.ai;
    if (!ai) return [];
    const together = ai.memory
      .episodesTogether(
        { kind: 'npc', id: a.id, name: a.name },
        { kind: 'npc', id: b.id, name: b.name },
        NPC_TALK.episodesTogether * 3,
      )
      .filter((e) => e.taint === 0)
      .slice(0, NPC_TALK.episodesTogether)
      .reverse()
      .map((e): TextRecord => ({
        id: e.id,
        source: 'system',
        speakerId: 'town',
        speakerName: 'last time',
        kind: 'reflection',
        taint: false,
        flagged: false,
        text: e.summary,
      }));
    const thoughts = (n: Npc) =>
      this.d.sql
        .all<{ id: string; text: string }>(
          "SELECT id, text FROM npc_memories WHERE npc_id = ? AND taint = 0 AND about_player IS NULL AND kind IN ('thought', 'reflection') ORDER BY at DESC LIMIT ?",
          n.id,
          NPC_TALK.thoughtsEach,
        )
        .reverse()
        .map((m): TextRecord => ({
          id: m.id,
          source: 'npc',
          speakerId: n.id,
          speakerName: n.name,
          kind: 'reflection',
          taint: false,
          flagged: false,
          text: m.text,
        }));
    return [...together, ...thoughts(a), ...thoughts(b)];
  }

  handler(): JobHandler<TalkJob, TalkResult> {
    return {
      run: async (job) => {
        const ai = this.d.ai;
        if (!ai) return { kind: 'ambient', why: 'no AI talk' };
        const cast = ai.cast();
        const a = cast.find((n) => n.id === job.a);
        const b = cast.find((n) => n.id === job.b);
        if (!a || !b) return { kind: 'ambient', why: 'not in the cast' };
        const nonce = makeNonce(createRng(`${this.d.seed}:nonce:${job.at}`));
        const recs = this.records(a, b);
        const t = hollowTime(this.d.clock.now());
        const user = [
          `Records for this turn use nonce "${nonce}".`,
          `It is ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')} (${t.phase}), ${t.dayKey}.`,
          `How they feel about each other now (-100 to 100): ${firstName(a)} about ${firstName(b)} ${ai.memory.bond(a.id, { kind: 'npc', id: b.id })}; ${firstName(b)} about ${firstName(a)} ${ai.memory.bond(b.id, { kind: 'npc', id: a.id })}.`,
          recs.length
            ? `What they bring to it (past talks and their own thoughts):\n${renderRecords(recs, nonce)}`
            : 'They have not talked before.',
          'Write the conversation, in JSON.',
        ].join('\n\n');
        const res = await ai.llm.call({
          job: 'npcTalk',
          system: `${npcTalkSystem(a, b, job.reason, cast)}\n\n${recordsRule()}`,
          user,
          nonce,
          schema: NpcTalkOutput,
          priority: NpcTalks.priority(job),
          npcId: a.id,
          mock: () => mockTalk(a, b, job.reason),
        });
        if (!res.ok) return { kind: 'ambient', why: res.reason };
        const checked = checkTalk(res.value, a, b, ai.playerNames());
        if (!checked.ok) {
          this.d.log({ ev: 'npc_talk_rejected', a: a.id, b: b.id, why: checked.why });
          return { kind: 'ambient', why: checked.why };
        }
        const cut = checked.talk.trims;
        if (cut.trimmed || cut.dropped) this.d.log({ ev: 'npc_talk_trimmed', a: a.id, b: b.id, ...cut });
        return { kind: 'ai', talk: checked.talk };
      },
      apply: (r, job) => (r.kind === 'ai' ? this.applyTalk(job, r.talk) : this.ambientNow(job)),
      fallback: (job) => this.ambientNow(job),
    };
  }

  private positions(pick: TalkPick) {
    const w = this.d.ai?.where() ?? { npcs: [], players: [] };
    return {
      a: w.npcs.find((n) => n.id === pick.a),
      b: w.npcs.find((n) => n.id === pick.b),
      players: w.players,
    };
  }

  private ambientNow(pick: TalkPick): void {
    const p = this.positions(pick);
    if (p.a && p.b) this.playAmbient(pick, p.a, p.b, p.players);
  }

  /** Inside the job's transaction: say it, remember it, let it change them. */
  private applyTalk(pick: TalkJob, talk: CheckedTalk): void {
    const ai = this.d.ai;
    const a = ai?.cast().find((n) => n.id === pick.a);
    const b = ai?.cast().find((n) => n.id === pick.b);
    if (!ai || !a || !b) return;
    const now = this.d.clock.now();
    const talkId = this.id('talk', now);
    const episodeId = ai.memory.recordEpisode({
      kind: 'npc_talk',
      startedAt: pick.at,
      endedAt: now,
      place: null,
      people: [
        { kind: 'npc', id: a.id, name: a.name },
        { kind: 'npc', id: b.id, name: b.name },
      ],
      summary: talk.summary,
      topics: talk.topics,
      notable: talk.notable,
      taint: false,
    });
    const why = `talk (${pick.reason}): ${talk.summary}`;
    if (talk.bond.aToB) ai.memory.nudgeBond(a.id, { kind: 'npc', id: b.id }, talk.bond.aToB, why, episodeId);
    if (talk.bond.bToA) ai.memory.nudgeBond(b.id, { kind: 'npc', id: a.id }, talk.bond.bToA, why, episodeId);
    ai.dealsHeard?.(a.id, b.id, now);
    const importance = 3 + talk.notable;
    if (talk.thoughts.a)
      ai.mind(a.id)?.remember(
        'thought',
        `Talking with ${firstName(b)}: ${talk.thoughts.a}`,
        importance,
        null,
        false,
      );
    if (talk.thoughts.b)
      ai.mind(b.id)?.remember(
        'thought',
        `Talking with ${firstName(a)}: ${talk.thoughts.b}`,
        importance,
        null,
        false,
      );
    const gossip = [a, b].find((n) => n.cast.gossip.disposition === 'gossip');
    if (talk.rumour && gossip)
      this.d.sql.run(
        'INSERT INTO gossip (id, by_npc, about, text, talk_id, taint, at, rating) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
        this.id('gos', now),
        gossip.id,
        JSON.stringify([a.id, b.id]),
        talk.rumour,
        talkId,
        now,
        rate(talk.rumour),
      );
    const p = this.positions(pick);
    const who = p.a && p.b ? listeners(p.a, p.b, p.players, pick.reason === 'confidence') : [];
    this.send(talkId, pick, talk.lines, who, false);
    this.listTalk(
      talkId,
      pick,
      now,
      episodeId,
      false,
      who.length,
      talk.notable,
      rateAll(talk.summary, ...talk.lines.map((l) => l.text)),
    );
    this.d.log({
      ev: 'npc_talk',
      a: a.id,
      b: b.id,
      reason: pick.reason,
      notable: talk.notable,
      listeners: who.length,
    });
  }
}
