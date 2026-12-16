// Memory that lasts, stored (living-npcs.md §14.2): episodes, what each NPC knows about each player, and bonds.
// Rules are in src/sim/memory.ts. The dialogue call reads context(); the after-conversation job writes the rest.
// Not yet wired into the town (P8 step 3, with the NPC registry). Care turns (§16.10) are never in `lines`, so they
// never reach an episode, a note, a fact or a memory.
import { rate, rateAll } from '../../src/sim/rating.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { hollowTime } from '../../src/sim/clock.ts';
import { PRIORITY } from '../../src/sim/config.ts';
import {
  clampBond,
  EpisodeOutput,
  MEMORY_LIMITS,
  whenAndWhere,
  whenSaid,
  type BondKind,
} from '../../src/sim/memory.ts';
import { EPISODE_SYSTEM } from '../../src/sim/prompts/episode.v1.ts';
import {
  makeNonce,
  recordsRule,
  renderRecords,
  type Source,
  type TextRecord,
} from '../../src/sim/records.ts';
import type { Rng } from '../../src/sim/rng.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { JobHandler } from './jobs.ts';

export interface Person {
  kind: BondKind;
  id: string;
  name: string;
}

export interface EpisodeIn {
  kind: 'talk' | 'npc_talk';
  startedAt: number;
  endedAt: number;
  place: string | null;
  people: readonly Person[];
  summary: string;
  topics: readonly string[];
  notable: number;
  taint: boolean;
  fallback?: boolean;
}

export interface EpisodeRow {
  id: string;
  ended_at: number;
  place: string | null;
  summary: string;
  notable: number;
  taint: number;
}

/** After a player–NPC conversation: which lines to write down. */
export interface SummariseJob {
  npc: Person;
  player: Person;
  from: number;
  to: number;
  place: string | null;
}

/** What moved a bond, for Azia's relationship panel (migration 14). Never sent to players (decision #161). */
export interface BondDetail {
  kind?: 'judge' | 'deal' | 'decay' | 'admin' | 'talk' | 'other';
  /** The player's line that was judged. */
  turnId?: string;
  scores?: Record<string, number>;
  flags?: readonly string[];
  /** The daily gain cap cut this change. */
  capped?: boolean;
}

export class MemoryStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
    private readonly rng: Rng,
  ) {}

  private id(prefix: string): string {
    return `${prefix}_${this.clock.now().toString(36)}${this.rng.int(2 ** 30).toString(36)}`;
  }

  recordEpisode(e: EpisodeIn): string {
    const id = this.id('ep');
    this.sql.run(
      'INSERT INTO episodes (id, kind, started_at, ended_at, day_key, place, summary, topics, notable, taint, fallback, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      e.kind,
      e.startedAt,
      e.endedAt,
      hollowTime(e.endedAt).dayKey,
      e.place,
      e.summary,
      JSON.stringify(e.topics),
      e.notable,
      e.taint ? 1 : 0,
      e.fallback ? 1 : 0,
      rateAll(e.summary, ...e.topics),
    );
    for (const p of e.people)
      this.sql.run(
        'INSERT OR IGNORE INTO episode_people (episode_id, kind, who, name) VALUES (?, ?, ?, ?)',
        id,
        p.kind,
        p.id,
        p.name,
      );
    return id;
  }

  /** The last episodes both took part in, newest first. */
  episodesTogether(a: Person, b: Person, limit: number = MEMORY_LIMITS.episodesInPrompt): EpisodeRow[] {
    return this.sql.all<EpisodeRow>(
      `SELECT e.id, e.ended_at, e.place, e.summary, e.notable, e.taint FROM episodes e
       JOIN episode_people x ON x.episode_id = e.id AND x.kind = ? AND x.who = ?
       JOIN episode_people y ON y.episode_id = e.id AND y.kind = ? AND y.who = ?
       ORDER BY e.ended_at DESC, e.rowid DESC LIMIT ?`,
      a.kind,
      a.id,
      b.kind,
      b.id,
      limit,
    );
  }

  /** Notable episodes since a time, for the Chronicle and gossip (P10). Oldest first. */
  notableSince(since: number, minNotable = 2): EpisodeRow[] {
    return this.sql.all<EpisodeRow>(
      'SELECT id, ended_at, place, summary, notable, taint FROM episodes WHERE ended_at > ? AND notable >= ? ORDER BY ended_at, rowid',
      since,
      minNotable,
    );
  }

  notes(npcId: string, playerId: string): { notes: string; taint: boolean } | null {
    const r = this.sql.one<{ notes: string; taint: number }>(
      'SELECT notes, taint FROM npc_player_notes WHERE npc_id = ? AND player_id = ?',
      npcId,
      playerId,
    );
    return r ? { notes: r.notes, taint: r.taint === 1 } : null;
  }

  facts(npcId: string, playerId: string, limit: number = MEMORY_LIMITS.factsInPrompt) {
    return this.sql.all<{ id: string; text: string; importance: number; said_at: number; taint: number }>(
      'SELECT id, text, importance, said_at, taint FROM npc_player_facts WHERE npc_id = ? AND player_id = ? ORDER BY importance DESC, said_at DESC LIMIT ?',
      npcId,
      playerId,
      limit,
    );
  }

  private writeNotes(npcId: string, playerId: string, notes: string): void {
    this.sql.run(
      `INSERT INTO npc_player_notes (npc_id, player_id, notes, updated_at, taint, rating) VALUES (?, ?, ?, ?, 1, ?)
       ON CONFLICT (npc_id, player_id) DO UPDATE SET notes = excluded.notes, updated_at = excluded.updated_at, taint = 1,
         rating = excluded.rating`,
      npcId,
      playerId,
      notes.slice(0, MEMORY_LIMITS.notesChars),
      this.clock.now(),
      rate(notes.slice(0, MEMORY_LIMITS.notesChars)),
    );
  }

  private addFact(
    npcId: string,
    playerId: string,
    text: string,
    importance: number,
    episodeId: string,
  ): void {
    this.sql.run(
      'INSERT INTO npc_player_facts (id, npc_id, player_id, text, importance, said_at, episode_id, taint, rating) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)',
      this.id('f'),
      npcId,
      playerId,
      text,
      importance,
      this.clock.now(),
      episodeId,
      rate(text),
    );
    // Keep the most important; ties keep the newest.
    this.sql.run(
      `DELETE FROM npc_player_facts WHERE npc_id = ? AND player_id = ? AND id NOT IN (
         SELECT id FROM npc_player_facts WHERE npc_id = ? AND player_id = ? ORDER BY importance DESC, said_at DESC, rowid DESC LIMIT ?)`,
      npcId,
      playerId,
      npcId,
      playerId,
      MEMORY_LIMITS.factsPerPlayer,
    );
  }

  private remember(
    npcId: string,
    m: { text: string; importance: number; tags: readonly string[] },
    about: string,
    episodeId: string,
  ): void {
    this.sql.run(
      'INSERT INTO npc_memories (id, npc_id, kind, text, importance, about_player, taint, at, tags, episode_id, rating) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)',
      this.id('m'),
      npcId,
      'thought',
      m.text.slice(0, 300),
      m.importance,
      about,
      this.clock.now(),
      JSON.stringify(m.tags),
      episodeId,
      rateAll(m.text.slice(0, 300), ...m.tags),
    );
  }

  bond(npcId: string, other: Pick<Person, 'kind' | 'id'>): number {
    return (
      this.sql.one<{ value: number }>(
        'SELECT value FROM bonds WHERE npc_id = ? AND other_kind = ? AND other_id = ?',
        npcId,
        other.kind,
        other.id,
      )?.value ?? 0
    );
  }

  /** Move a bond, with a reason (the Chronicle and the debug view read the events). Returns the new value. */
  /** The closest this pair has ever been, and when the NPC last lost warmth through a judged turn (cooled states). */
  bondHistory(
    npcId: string,
    other: Pick<Person, 'kind' | 'id'>,
  ): { highest: number; lastLossAt: number | null } {
    const r = this.sql.one<{ hi: number | null; loss: number | null }>(
      `SELECT MAX(value) AS hi, MAX(CASE WHEN delta < 0 AND kind = 'judge' THEN at END) AS loss
       FROM bond_events WHERE npc_id = ? AND other_kind = ? AND other_id = ?`,
      npcId,
      other.kind,
      other.id,
    );
    return { highest: Math.max(r?.hi ?? 0, this.bond(npcId, other)), lastLossAt: r?.loss ?? null };
  }

  nudgeBond(
    npcId: string,
    other: Pick<Person, 'kind' | 'id'>,
    delta: number,
    reason: string,
    episodeId: string | null,
    detail: BondDetail = {},
  ): number {
    const now = this.clock.now();
    const before = this.bond(npcId, other);
    const value = clampBond(other.kind, before + delta);
    this.sql.run(
      `INSERT INTO bonds (npc_id, other_kind, other_id, value, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (npc_id, other_kind, other_id) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      npcId,
      other.kind,
      other.id,
      value,
      now,
    );
    this.sql.run(
      `INSERT INTO bond_events (id, npc_id, other_kind, other_id, delta, value, reason, episode_id, at, kind, turn_id, scores, flags, capped)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      this.id('be'),
      npcId,
      other.kind,
      other.id,
      value - before,
      value,
      reason.slice(0, 300),
      episodeId,
      now,
      detail.kind ?? (other.kind === 'npc' ? 'talk' : 'other'),
      detail.turnId ?? null,
      detail.scores ? JSON.stringify(detail.scores) : null,
      detail.flags ? JSON.stringify(detail.flags) : null,
      detail.capped ? 1 : 0,
    );
    return value;
  }

  bondEvents(npcId: string, other: Pick<Person, 'kind' | 'id'>, limit = 10) {
    return this.sql.all<{ delta: number; value: number; reason: string; at: number }>(
      'SELECT delta, value, reason, at FROM bond_events WHERE npc_id = ? AND other_kind = ? AND other_id = ? ORDER BY at DESC, rowid DESC LIMIT ?',
      npcId,
      other.kind,
      other.id,
      limit,
    );
  }

  /**
   * What the NPC knows about this player, for the dialogue call: notes, remembered facts with when they were said,
   * and the last conversations with when and where. All derived from player text, so all tainted records (§15).
   */
  context(npc: Person, player: Person): TextRecord[] {
    const now = this.clock.now();
    const rec = (id: string, text: string, taint: boolean): TextRecord => ({
      id,
      source: 'npc' as Source,
      speakerId: npc.id,
      speakerName: npc.name,
      kind: 'reflection',
      taint,
      flagged: false,
      text,
    });
    const out: TextRecord[] = [];
    const n = this.notes(npc.id, player.id);
    if (n) out.push(rec('notes', `What I know about ${player.name}: ${n.notes}`, n.taint));
    for (const f of this.facts(npc.id, player.id))
      out.push(rec(f.id, `${player.name} told me ${whenSaid(f.said_at, now)}: ${f.text}`, f.taint === 1));
    for (const e of this.episodesTogether(npc, player).reverse())
      out.push(
        rec(e.id, `When we talked ${whenAndWhere(e.ended_at, now, e.place)}: ${e.summary}`, e.taint === 1),
      );
    return out;
  }

  /** The after-conversation job: one Haiku call writes the episode, the notes, new facts and memories. */
  summariseHandler(llm: Llm): JobHandler<SummariseJob, EpisodeOutput | null> {
    return {
      run: async (j) => {
        const lines = this.sql.all<{
          id: string;
          source: string;
          speaker_id: string;
          speaker_name: string;
          taint: number;
          flagged: number;
          text: string;
        }>(
          'SELECT id, source, speaker_id, speaker_name, taint, flagged, text FROM lines WHERE npc_id = ? AND player_id = ? AND at >= ? AND at <= ? ORDER BY at, rowid',
          j.npc.id,
          j.player.id,
          j.from,
          j.to,
        );
        if (!lines.length) return null;
        const nonce = makeNonce(this.rng);
        const old = this.notes(j.npc.id, j.player.id);
        const records: TextRecord[] = lines.map((l) => ({
          id: l.id,
          source: l.source as Source,
          speakerId: l.speaker_id,
          speakerName: l.speaker_name,
          kind: 'said',
          taint: l.taint === 1,
          flagged: l.flagged === 1,
          text: l.text,
        }));
        const user = [
          `Records for this turn use nonce "${nonce}".`,
          `The NPC: ${j.npc.name}. The player: ${j.player.name}.${j.place ? ` They talked ${j.place}.` : ''}`,
          old
            ? `${j.npc.name}'s notes on ${j.player.name} before this conversation:\n${renderRecords(
                [
                  {
                    id: 'notes',
                    source: 'npc',
                    speakerId: j.npc.id,
                    speakerName: j.npc.name,
                    kind: 'reflection',
                    taint: old.taint,
                    flagged: false,
                    text: old.notes,
                  },
                ],
                nonce,
              )}`
            : `${j.npc.name} had no notes on ${j.player.name}: this was their first conversation.`,
          `The conversation:\n${renderRecords(records, nonce)}`,
          'Write it down, in JSON.',
        ].join('\n\n');
        const res = await llm.call({
          job: 'background',
          system: `${EPISODE_SYSTEM}\n\n${recordsRule()}`,
          user,
          nonce,
          schema: EpisodeOutput,
          priority: PRIORITY.background,
          npcId: j.npc.id,
          playerId: j.player.id,
          mock: () => ({
            summary: `${j.player.name} and ${j.npc.name} talked (${lines.length} lines).`,
            topics: [],
            notable: 0 as const,
            notes: old?.notes ?? `${j.player.name} is a settler ${j.npc.name} has talked with.`,
            facts: [],
            memories: [],
          }),
        });
        if (res.ok) return res.value;
        if (res.reason === 'budget') return null;
        throw new Error(`episode: ${res.reason}`);
      },
      apply: (out, j) => {
        if (!out) return this.fallbackEpisode(j);
        const ep = this.recordEpisode({
          kind: 'talk',
          startedAt: j.from,
          endedAt: j.to,
          place: j.place,
          people: [j.npc, j.player],
          summary: out.summary,
          topics: out.topics,
          notable: out.notable,
          taint: true,
        });
        this.writeNotes(j.npc.id, j.player.id, out.notes);
        for (const f of out.facts) this.addFact(j.npc.id, j.player.id, f.text, f.importance, ep);
        for (const m of out.memories) this.remember(j.npc.id, m, j.player.id, ep);
      },
      fallback: (j) => this.fallbackEpisode(j),
    };
  }

  /** No model: still record that they talked, so continuity has a date and place even without a summary. */
  private fallbackEpisode(j: SummariseJob): void {
    const said = this.sql.one<{ n: number }>(
      'SELECT COUNT(*) AS n FROM lines WHERE npc_id = ? AND player_id = ? AND at >= ? AND at <= ?',
      j.npc.id,
      j.player.id,
      j.from,
      j.to,
    );
    if (!said?.n) return;
    this.recordEpisode({
      kind: 'talk',
      startedAt: j.from,
      endedAt: j.to,
      place: j.place,
      people: [j.npc, j.player],
      summary: `${j.player.name} and ${j.npc.name} talked.`,
      topics: [],
      notable: 0,
      taint: false,
      fallback: true,
    });
  }
}
