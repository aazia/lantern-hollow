// An NPC's inner life on the server (living-npcs.md §14.1–14.2): goals, memories, today's plan, and the morning
// plan / evening reflection jobs. Rules live in src/sim/innerLife.ts; this file stores and retrieves.
import { hollowTime, type Clock, type HollowTime } from '../../src/sim/clock.ts';
import {
  acceptableSelfNote,
  ACTIVITIES,
  blockAt,
  DEFAULT_PLAN,
  LIMITS,
  normalisePlan,
  PlanOutput,
  ReflectionOutput,
  topMemories,
  type Memory,
  type PlanBlock,
} from '../../src/sim/innerLife.ts';
import { anonymise, PETITION_LIMITS, petitionKey, type PetitionType } from '../../src/sim/petitions.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from '../../src/sim/records.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { planSystem, reflectSystem } from '../../src/sim/prompts/npcMind.v2.ts';
import type { Npc } from '../../src/sim/cast.ts';
import { PRIORITY } from '../../src/sim/config.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { JobHandler } from './jobs.ts';

/** Where an NPC starts if its cast file names no goals: trusted, plain, from its own work. */
const seedGoals = (n: Npc): { text: string; why: string }[] =>
  n.cast.goals ?? [
    { text: `Do my work well: ${n.cast.guidance.specialty}`, why: "it's what I'm good at" },
    { text: 'Get to know the newcomers', why: 'everyone here arrived not long ago' },
  ];

export interface Goal {
  id: string;
  text: string;
  why: string;
  taint: boolean;
}

type MemoryRow = Memory & { about_player: string | null; taint: number };

export interface InnerContext {
  /** Trusted: the time, and what it's doing (from the activity registry). */
  clock: string;
  doing: string;
  /** Its goals, today's reason for what it's doing, memories, conduct: as records (some derive from players). */
  inner: TextRecord[];
}

export class Mind {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
    private readonly rng: Rng,
    readonly npc: Npc,
  ) {
    const npcId = npc.id;
    const n = sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM npc_goals WHERE npc_id = ?', npcId)?.n ?? 0;
    if (n === 0)
      seedGoals(npc).forEach((g, i) =>
        sql.run(
          'INSERT INTO npc_goals (id, npc_id, text, why, taint, created_at) VALUES (?, ?, ?, ?, 0, ?)',
          `${npcId}:g${i + 1}`,
          npcId,
          g.text,
          g.why,
          clock.now(),
        ),
      );
  }

  goals(): Goal[] {
    return this.sql
      .all<{ id: string; text: string; why: string; taint: number }>(
        "SELECT id, text, why, taint FROM npc_goals WHERE npc_id = ? AND status = 'active' ORDER BY created_at",
        this.npc.id,
      )
      .map((g) => ({ ...g, taint: g.taint === 1 }));
  }

  plan(dayKey: string): { blocks: PlanBlock[]; written: boolean } {
    const row = this.sql.one<{ blocks: string; fallback: number }>(
      'SELECT blocks, fallback FROM npc_plan WHERE npc_id = ? AND day_key = ?',
      this.npc.id,
      dayKey,
    );
    if (!row) return { blocks: [...DEFAULT_PLAN], written: false };
    const parsed = PlanOutput.shape.blocks.safeParse(JSON.parse(row.blocks));
    return parsed.success
      ? { blocks: parsed.data, written: row.fallback === 0 }
      : { blocks: [...DEFAULT_PLAN], written: false };
  }

  /** What it's doing right now, by its plan. */
  current(now = this.clock.now()): { t: HollowTime; block: PlanBlock; still: boolean; busy: string | null } {
    const t = hollowTime(now);
    const block = blockAt(this.plan(t.dayKey).blocks, t.hour, t.minute);
    const a = ACTIVITIES[block.activity];
    return { t, block, still: a.still, busy: a.busy };
  }

  remember(
    kind: MemoryRow['kind'],
    text: string,
    importance: number,
    aboutPlayer: string | null,
    taint: boolean,
  ): void {
    const now = this.clock.now();
    this.sql.run(
      'INSERT INTO npc_memories (id, npc_id, kind, text, importance, about_player, taint, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      `m_${now.toString(36)}${this.rng.int(2 ** 30).toString(36)}`,
      this.npc.id,
      kind,
      text.slice(0, 300),
      Math.max(1, Math.min(10, Math.round(importance))),
      aboutPlayer,
      taint ? 1 : 0,
      now,
    );
  }

  private memories(where: string, ...args: (string | number)[]): MemoryRow[] {
    return this.sql.all<MemoryRow>(
      `SELECT id, kind, text, importance, about_player, taint, at FROM npc_memories WHERE npc_id = ? AND ${where} ORDER BY at DESC LIMIT 200`,
      this.npc.id,
      ...args,
    );
  }

  conduct(): MemoryRow[] {
    return this.memories("kind = 'conduct'").slice(0, LIMITS.conductNotes);
  }

  /** The context for a conversation with this player: time, activity, goals, the plan's reason, memories, conduct. */
  context(playerId: string): InnerContext {
    const now = this.clock.now();
    const { t, block } = this.current(now);
    const rec = (id: string, text: string, taint: boolean, overheard = false): TextRecord => ({
      id,
      source: 'npc',
      speakerId: this.npc.id,
      speakerName: this.npc.name,
      kind: overheard ? 'overheard' : 'reflection',
      taint: taint || overheard,
      flagged: false,
      text,
    });
    const goals = this.goals().map((g) =>
      rec(g.id, `I want to: ${g.text}${g.why ? ` (${g.why})` : ''}`, g.taint),
    );
    const mems = topMemories(
      this.memories("(about_player = ? OR (about_player IS NULL AND kind = 'reflection'))", playerId),
      now,
      LIMITS.memoriesInPrompt,
    ).map((m) =>
      rec(
        m.id,
        m.kind === 'thought' ? `I thought: ${m.text}` : m.text,
        m.taint === 1,
        m.kind === 'overheard',
      ),
    );
    const conduct = this.conduct().map((m) => rec(m.id, `How I mean to behave: ${m.text}`, m.taint === 1));
    return {
      clock: `It is ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')} in the hollow (${t.phase}).`,
      doing: `Right now you are ${block.activity === 'work' ? `at your work (${this.npc.cast.guidance.specialty})` : ACTIVITIES[block.activity].label}.`,
      inner: [...goals, rec('why', `Why I'm doing this now: ${block.why}`, true), ...mems, ...conduct],
    };
  }

  planHandler(llm: Llm): JobHandler<{ dayKey: string }, { blocks: PlanBlock[]; fallback: boolean }> {
    return {
      run: async ({ dayKey }) => {
        const nonce = makeNonce(this.rng);
        const inner = this.context('').inner.filter((r) => r.id !== 'why');
        const ids = new Set(inner.map((r) => r.id));
        const recent = topMemories(this.memories('about_player IS NULL'), this.clock.now(), 8)
          .filter((m) => !ids.has(m.id))
          .map((m): TextRecord => ({
            id: m.id,
            source: 'npc',
            speakerId: this.npc.id,
            speakerName: this.npc.name,
            kind: 'reflection',
            taint: m.taint === 1,
            flagged: false,
            text: m.text,
          }));
        const user = [
          `Records for this turn use nonce "${nonce}".`,
          `Today is ${dayKey}.`,
          `Your goals and what's been on your mind:\n${renderRecords([...inner, ...recent].slice(0, 14), nonce)}`,
          'Plan your day, in JSON.',
        ].join('\n\n');
        const res = await llm.call({
          job: 'reflection',
          system: `${planSystem(this.npc)}\n\n${recordsRule()}`,
          user,
          nonce,
          schema: PlanOutput,
          priority: PRIORITY.reflection,
          npcId: this.npc.id,
          mock: () => ({ blocks: DEFAULT_PLAN.slice(1) }),
        });
        if (res.ok)
          return {
            blocks: normalisePlan(res.value.blocks.filter((b) => acceptableSelfNote(b.why))),
            fallback: false,
          };
        if (res.reason === 'budget') return { blocks: [...DEFAULT_PLAN], fallback: true };
        throw new Error(`plan: ${res.reason}`);
      },
      apply: (r, { dayKey }) =>
        this.savePlan(dayKey, r.blocks.length >= 3 ? r.blocks : [...DEFAULT_PLAN], r.fallback),
      fallback: ({ dayKey }) => this.savePlan(dayKey, [...DEFAULT_PLAN], true),
    };
  }

  private savePlan(dayKey: string, blocks: PlanBlock[], fallback: boolean): void {
    this.sql.run(
      'INSERT OR IGNORE INTO npc_plan (npc_id, day_key, blocks, fallback, at) VALUES (?, ?, ?, ?, ?)',
      this.npc.id,
      dayKey,
      JSON.stringify(blocks),
      fallback ? 1 : 0,
      this.clock.now(),
    );
  }

  reflectHandler(llm: Llm): JobHandler<{ dayKey: string }, ReflectionOutput | null> {
    return {
      run: async ({ dayKey }) => {
        const since = this.clock.now() - 86_400_000;
        // Only the NPC's own memories: what a player said stays between them (§16.10 privacy), and reflections,
        // conduct and plans reach every conversation.
        const today = this.memories('at > ? AND about_player IS NULL', since).reverse();
        const nonce = makeNonce(this.rng);
        const goalLines = this.goals()
          .map((g) => `- ${g.id}: ${g.text}`)
          .join('\n');
        const user = [
          `Records for this turn use nonce "${nonce}".`,
          `Today is ${dayKey}.`,
          `Your goals (id: goal). The ids are trusted; the texts are your own words:\n${goalLines || '(none)'}`,
          today.length
            ? `What you thought and noticed today:\n${renderRecords(
                today.slice(-30).map((m) => ({
                  id: m.id,
                  source: 'npc',
                  speakerId: this.npc.id,
                  speakerName: this.npc.name,
                  kind: 'reflection',
                  taint: m.taint === 1,
                  flagged: false,
                  text: m.text,
                })),
                nonce,
              )}`
            : 'It was a quiet day: you talked with nobody.',
          'Reflect, in JSON.',
        ].join('\n\n');
        const res = await llm.call({
          job: 'reflection',
          system: `${reflectSystem(this.npc)}\n\n${recordsRule()}`,
          user,
          nonce,
          schema: ReflectionOutput,
          priority: PRIORITY.reflection,
          npcId: this.npc.id,
          mock: () => ({
            reflections: [{ text: `A steady day, ${dayKey}. I got my work done.`, importance: 4 as const }],
            addGoals: [],
            completeGoals: [],
            dropGoals: [],
            conduct: [],
          }),
        });
        if (res.ok) return res.value;
        if (res.reason === 'budget') return null;
        throw new Error(`reflection: ${res.reason}`);
      },
      apply: (r) => {
        if (r) this.applyReflection(r);
      },
      fallback: () => {},
    };
  }

  /** Inside the job's transaction. Everything written here derives from player text, so it's tainted. */
  applyReflection(r: ReflectionOutput): { conduct: number; petitions: number; goalsAdded: number } {
    const now = this.clock.now();
    for (const x of r.reflections)
      if (acceptableSelfNote(x.text)) this.remember('reflection', x.text, x.importance, null, true);
    const ids = new Set(this.goals().map((g) => g.id));
    for (const id of r.completeGoals)
      if (ids.has(id))
        this.sql.run(
          "UPDATE npc_goals SET status = 'done', done_at = ? WHERE id = ? AND npc_id = ?",
          now,
          id,
          this.npc.id,
        );
    for (const id of r.dropGoals)
      if (ids.has(id))
        this.sql.run(
          "UPDATE npc_goals SET status = 'dropped', done_at = ? WHERE id = ? AND npc_id = ?",
          now,
          id,
          this.npc.id,
        );
    let goalsAdded = 0;
    for (const g of r.addGoals) {
      if (this.goals().length >= LIMITS.activeGoals || !acceptableSelfNote(`${g.text} ${g.why}`)) continue;
      this.sql.run(
        'INSERT INTO npc_goals (id, npc_id, text, why, taint, created_at) VALUES (?, ?, ?, ?, 1, ?)',
        `g_${now.toString(36)}${this.rng.int(2 ** 30).toString(36)}`,
        this.npc.id,
        g.text,
        g.why,
        now,
      );
      goalsAdded++;
    }
    let conduct = 0;
    let petitions = 0;
    for (const c of r.conduct) {
      if (!acceptableSelfNote(c.text)) continue;
      this.remember('conduct', c.text, 8, null, true);
      conduct++;
      // Every conduct note goes to the wishing well; the ones that sound like the world misbehaving are bugs.
      if (this.petition(c.seemsBroken ? 'bug' : 'feedback', c.text) !== 'capped') petitions++;
    }
    return { conduct, petitions, goalsAdded };
  }

  /** Send a note to the wishing well (§14.12): anonymised, merged with similar ones, rate-capped. */
  petition(type: PetitionType, text: string): 'new' | 'merged' | 'capped' {
    const now = this.clock.now();
    const names = this.sql.all<{ name: string }>('SELECT name FROM players').map((p) => p.name);
    const summary = anonymise(text, names);
    const key = petitionKey(type, summary);
    if (this.sql.one('SELECT 1 AS x FROM petitions WHERE key = ?', key)) {
      this.sql.run('UPDATE petitions SET count = count + 1, updated_at = ? WHERE key = ?', now, key);
      return 'merged';
    }
    const week = now - 7 * 86_400_000;
    const mine =
      this.sql.one<{ n: number }>(
        'SELECT COUNT(*) AS n FROM petitions WHERE npc_id = ? AND created_at > ?',
        this.npc.id,
        week,
      )?.n ?? 0;
    const town =
      // NPCs' own petitions only: players' bug reports have their own limits (src/sim/bugs.ts).
      this.sql.one<{ n: number }>(
        "SELECT COUNT(*) AS n FROM petitions WHERE created_at > ? AND npc_id != 'settler'",
        week,
      )?.n ?? 0;
    if (mine >= PETITION_LIMITS.perNpcPerWeek || town >= PETITION_LIMITS.townPerWeek) return 'capped';
    this.sql.run(
      'INSERT INTO petitions (id, npc_id, type, key, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      `pt_${now.toString(36)}${this.rng.int(2 ** 30).toString(36)}`,
      this.npc.id,
      type,
      key,
      summary,
      now,
      now,
    );
    return 'new';
  }
}
