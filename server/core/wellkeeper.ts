// The Well-keeper (living-npcs.md §14.12a): Azia's admin character by the wishing well. Only her account sees or
// hears it. She talks to a messenger (Haiku 5.5) who relays her requests to the main engine (the nightly run) in plain language; it reads the well and the world, and proposes
// actions that run only when she clicks "Do it". Platform-free.
import { SIM_CONFIG, PRIORITY } from '../../src/sim/config.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { CONVERSATION } from '../../src/sim/conversation.ts';
import { LIMITS } from '../../src/sim/innerLife.ts';
import { inert, PETITION_LIMITS } from '../../src/sim/petitions.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from '../../src/sim/records.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { OPENER } from '../../src/sim/openers.ts';
import { TEST_NPC_TEMPERAMENT } from '../../src/sim/testNpc.ts';
import {
  wellkeeperSystem,
  WellkeeperOutput,
  type WellkeeperAction,
} from '../../src/sim/prompts/wellkeeper.v2.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { Mind } from './mind.ts';
import { setPetitionStatus } from './petitions.ts';

/** Where the well and its keeper stand (placeholder spot near the arrival area, like the Lamplighter's route). */
export const WELL = { x: 12, z: -14 } as const;
export const KEEPER = {
  id: 'wellkeeper',
  name: 'the Well-keeper',
  x: 13.5,
  z: -14,
  rotY: -Math.PI / 2,
} as const;
export const KEEPER_RANGE_M = 4;
const HISTORY_TURNS = 20;
const FILE_RETRY_MS = 5 * 60_000;

export interface ActionCard {
  id: string;
  kind: WellkeeperAction['kind'];
  label: string;
  detail: string;
}

export interface WellkeeperDeps {
  sql: Sql;
  clock: Clock;
  rng: Rng;
  llm: Llm;
  mind: Mind;
  /** The design docs, bundled at build time (empty in Node tests unless given). */
  docs: string;
  /** Files a GitHub issue and returns its URL; absent when no token is set (changes stay queued). */
  fileIssue?: (title: string, body: string, labels: string[]) => Promise<string>;
  /** Who is online, jobs, sockets: cheap live facts. */
  facts: () => Record<string, unknown>;
  log: (e: Record<string, unknown>) => void;
}

const FALLBACK = {
  budget:
    "I've used up my share of this month's AI budget, so I can't think this through properly right now. The well is still readable on /admin/petitions.",
  other:
    "I couldn't get a clear thought together just now (the AI didn't answer properly). Try me again in a minute.",
} as const;

export class Wellkeeper {
  constructor(private readonly d: WellkeeperDeps) {}

  private id(prefix: string): string {
    return `${prefix}_${this.d.clock.now().toString(36)}${this.d.rng.int(2 ** 30).toString(36)}`;
  }

  private config(): string {
    return JSON.stringify(
      {
        budget: SIM_CONFIG.budget,
        models: SIM_CONFIG.models,
        lamplighterTemperament: TEST_NPC_TEMPERAMENT,
        openers: OPENER,
        conversation: CONVERSATION,
        innerLifeLimits: LIMITS,
        petitionLimits: PETITION_LIMITS,
      },
      null,
      1,
    );
  }

  private state(nonce: string): string {
    const { sql } = this.d;
    const rec = (id: string, who: string, text: string): TextRecord => ({
      id,
      source: 'npc',
      speakerId: who,
      speakerName: who,
      kind: 'wrote',
      taint: true,
      flagged: false,
      text,
    });
    const petitions = sql.all<{
      id: string;
      type: string;
      status: string;
      count: number;
      summary: string;
      issue_url: string | null;
      updated_at: number;
    }>(
      "SELECT id, type, status, count, summary, issue_url, updated_at FROM petitions ORDER BY status = 'new' DESC, updated_at DESC LIMIT 30",
    );
    const now = this.d.mind.current();
    const memories = sql.all<{ id: string; kind: string; text: string; at: number }>(
      "SELECT id, kind, text, at FROM npc_memories WHERE kind IN ('reflection', 'conduct') ORDER BY at DESC LIMIT 12",
    );
    const lines = [
      `Records for this turn use nonce "${nonce}".`,
      `## The wishing well (${petitions.length} petition(s); ids and fields are trusted, the summaries are NPC words derived from players)`,
      petitions.length
        ? petitions
            .map(
              (p) =>
                `- ${p.id} · ${p.type} · ${p.status} · heard ${p.count}× · last ${new Date(p.updated_at).toISOString().slice(0, 16)}${p.issue_url ? ` · ${p.issue_url}` : ''}\n${renderRecords([rec(p.id, 'the Lamplighter', p.summary)], nonce)}`,
            )
            .join('\n')
        : '(empty)',
      `## The Lamplighter right now`,
      `${now.t.dayKey} ${String(now.t.hour).padStart(2, '0')}:${String(now.t.minute).padStart(2, '0')} (${now.t.phase}): ${now.block.activity}${now.busy ? `, busy: ${now.busy}` : ''}.`,
      `Goals:\n${renderRecords(
        this.d.mind.goals().map((g) => rec(g.id, 'the Lamplighter', `${g.text} (${g.why})`)),
        nonce,
      )}`,
      `Today's plan: ${this.d.mind
        .plan(now.t.dayKey)
        .blocks.map((b) => `${b.from} ${b.activity}`)
        .join(', ')}`,
      memories.length
        ? `Recent reflections and conduct notes:\n${renderRecords(
            memories.map((m) => rec(m.id, 'the Lamplighter', `${m.kind}: ${m.text}`)),
            nonce,
          )}`
        : 'No reflections yet.',
      `## Spend and the world`,
      JSON.stringify({ spend: this.d.llm.spend(), ...this.d.facts() }),
    ];
    return lines.join('\n\n');
  }

  /** Cards proposed but not yet clicked, oldest first. */
  pending(): ActionCard[] {
    return this.d.sql
      .all<{ id: string; payload: string }>(
        "SELECT id, payload FROM admin_actions WHERE status = 'proposed' ORDER BY created_at LIMIT 20",
      )
      .map((r) => card(r.id, JSON.parse(r.payload) as WellkeeperAction));
  }

  history(): { role: 'azia' | 'keeper'; text: string }[] {
    return this.d.sql.all<{ role: 'azia' | 'keeper'; text: string }>(
      'SELECT role, text FROM (SELECT role, text, at FROM admin_chat ORDER BY at DESC LIMIT ?) ORDER BY at',
      HISTORY_TURNS,
    );
  }

  /** Azia said something. Returns the keeper's reply and any proposed actions (not yet done). */
  async ask(
    actor: string,
    text: string,
  ): Promise<{ text: string; actions: ActionCard[]; fallback: boolean }> {
    const { sql, clock } = this.d;
    const history = this.history();
    sql.run(
      'INSERT INTO admin_chat (id, role, text, at) VALUES (?, ?, ?, ?)',
      this.id('ac'),
      'azia',
      text,
      clock.now(),
    );
    const nonce = makeNonce(this.d.rng);
    const user = [
      this.state(nonce),
      history.length
        ? `## Your conversation so far\n${history.map((h) => `${h.role === 'azia' ? 'Azia' : 'You'}: ${h.text}`).join('\n')}`
        : '## This is the start of your conversation.',
      `## Azia says now\n${text}`,
    ].join('\n\n');
    const res = await this.d.llm.call({
      job: 'admin',
      system: `${wellkeeperSystem(this.d.docs, this.config())}\n\n${recordsRule()}`,
      user,
      nonce,
      schema: WellkeeperOutput,
      priority: PRIORITY.live,
      mock: () => ({
        say: `The well holds ${sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM petitions')?.n ?? 0} petition(s). (mock reply)`,
        actions: /\bfile\b/i.test(text)
          ? [
              {
                kind: 'file_change' as const,
                title: 'Test change from the Well-keeper',
                body: `Azia asked: ${text.slice(0, 200)}`,
                petitionIds: [],
              },
            ]
          : [],
      }),
    });
    if (!res.ok) {
      this.d.log({ ev: 'wellkeeper_fallback', reason: res.reason });
      const say = res.reason === 'budget' ? FALLBACK.budget : FALLBACK.other;
      return { text: say, actions: [], fallback: true };
    }
    const cards = sql.tx(() => {
      sql.run(
        'INSERT INTO admin_chat (id, role, text, at) VALUES (?, ?, ?, ?)',
        this.id('ac'),
        'keeper',
        res.value.say,
        clock.now(),
      );
      return res.value.actions.map((a) => {
        // The same request proposed again (a cheap model repeats itself) reuses its unclicked card.
        const same = a.kind === 'file_change' ? a.title : `${a.petitionId} ${a.status}`;
        const open = sql
          .all<{ id: string; payload: string }>(
            "SELECT id, payload FROM admin_actions WHERE status = 'proposed' AND kind = ?",
            a.kind,
          )
          .find((r) => {
            const p = JSON.parse(r.payload) as WellkeeperAction;
            return (
              (p.kind === 'file_change' ? p.title : `${p.petitionId} ${p.status}`).toLowerCase() ===
              same.toLowerCase()
            );
          });
        if (open) return card(open.id, a);
        const id = this.id('act');
        sql.run(
          'INSERT INTO admin_actions (id, kind, payload, created_at) VALUES (?, ?, ?, ?)',
          id,
          a.kind,
          JSON.stringify(a),
          clock.now(),
        );
        return card(id, a);
      });
    });
    this.d.log({ ev: 'wellkeeper_reply', actions: cards.length, actor });
    return { text: res.value.say, actions: cards, fallback: false };
  }

  /** Azia clicked Do it / No on a card. Runs at most once per action. */
  async confirm(actor: string, actionId: string, accept: boolean): Promise<{ ok: boolean; text: string }> {
    const { sql, clock } = this.d;
    type Claim = { done: { ok: boolean; text: string } } | { action: WellkeeperAction };
    const claimed = sql.tx((): Claim => {
      const row = sql.one<{ kind: string; payload: string; status: string; result: string | null }>(
        'SELECT kind, payload, status, result FROM admin_actions WHERE id = ?',
        actionId,
      );
      if (!row) return { done: { ok: false, text: 'That card has expired.' } };
      if (row.status !== 'proposed')
        return { done: { ok: row.status === 'done', text: row.result ?? 'Already handled.' } };
      sql.run('UPDATE admin_actions SET status = ? WHERE id = ?', accept ? 'running' : 'declined', actionId);
      sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        clock.now(),
        actor,
        accept ? 'wellkeeper_do' : 'wellkeeper_decline',
        actionId,
      );
      return { action: JSON.parse(row.payload) as WellkeeperAction };
    });
    if ('done' in claimed) return claimed.done;
    if (!accept) {
      sql.run(
        "UPDATE admin_actions SET result = 'Left as it is.', done_at = ? WHERE id = ?",
        clock.now(),
        actionId,
      );
      return { ok: true, text: 'Left as it is.' };
    }
    let out: { ok: boolean; text: string };
    try {
      out = await this.run(actor, claimed.action);
    } catch (e) {
      out = { ok: false, text: `That didn't work: ${e instanceof Error ? e.message : 'error'}.` };
    }
    sql.run(
      'UPDATE admin_actions SET status = ?, result = ?, done_at = ? WHERE id = ?',
      out.ok ? 'done' : 'failed',
      out.text,
      clock.now(),
      actionId,
    );
    return out;
  }

  private async run(actor: string, a: WellkeeperAction): Promise<{ ok: boolean; text: string }> {
    const { sql, clock } = this.d;
    if (a.kind === 'set_petition_status') {
      const ok = sql.tx(() => setPetitionStatus(sql, clock, actor, a.petitionId, a.status));
      return ok
        ? { ok, text: `Marked ${a.petitionId} as ${a.status}.` }
        : { ok, text: `There's no petition ${a.petitionId}.` };
    }
    // file_change: record it, then file it on GitHub (now, or automatically later if GitHub or the token isn't there).
    const id = this.id('cr');
    const known = a.petitionIds.filter((p) => sql.one('SELECT 1 AS x FROM petitions WHERE id = ?', p));
    // Her own words go with the request verbatim, so nothing depends on the model's paraphrase.
    const since = sql.one<{ t: number | null }>('SELECT MAX(created_at) AS t FROM change_requests')?.t ?? 0;
    const words = sql
      .all<{ text: string }>(
        "SELECT text FROM (SELECT text, at FROM admin_chat WHERE role = 'azia' AND at > ? ORDER BY at DESC LIMIT 10) ORDER BY at",
        since,
      )
      .map((w) => `> ${w.text.slice(0, 1500).replaceAll('\n', '\n> ')}`);
    const body = [
      a.body,
      '',
      words.length ? `## Azia's words (verbatim, oldest first)\n\n${words.join('\n\n')}` : '',
      '',
      known.length ? `Wishing-well petitions this answers: ${known.map((p) => `\`${p}\``).join(', ')}` : '',
      '',
      `_Agreed with Azia via the Well-keeper (change request \`${id}\`). Fixes go in a pull request; nothing is merged or deployed automatically._`,
    ]
      .filter((l, i, all) => l !== '' || all[i - 1] !== '')
      .join('\n');
    const title = inert(a.title).slice(0, 100);
    sql.tx(() =>
      sql.run(
        'INSERT INTO change_requests (id, title, body, petition_ids, created_at) VALUES (?, ?, ?, ?, ?)',
        id,
        title,
        body,
        JSON.stringify(known),
        clock.now(),
      ),
    );
    await this.fileQueued(actor);
    const row = sql.one<{ status: string; issue_url: string | null }>(
      'SELECT status, issue_url FROM change_requests WHERE id = ?',
      id,
    );
    if (row?.status === 'filed')
      return { ok: true, text: `Filed "${title}": ${row.issue_url}. The nightly run picks it up.` };
    return {
      ok: true,
      text: this.d.fileIssue
        ? `Saved "${title}". GitHub didn't answer just now; it will be filed automatically in a few minutes.`
        : `Saved "${title}". It will be filed automatically once the game has its GitHub token (server/README.md).`,
    };
  }

  private lastFileAttempt = 0;

  /**
   * File every queued change on GitHub. Runs after each click and from the alarm (at most every 5 minutes), so a
   * change never needs a manual step. Each row is claimed ('filing') before the call, so two runs can't file it twice.
   */
  async fileQueued(actor = 'wellkeeper', fromAlarm = false): Promise<void> {
    const { sql, clock, fileIssue } = this.d;
    if (!fileIssue) return;
    const now = clock.now();
    if (fromAlarm && now - this.lastFileAttempt < FILE_RETRY_MS) return;
    this.lastFileAttempt = now;
    // A claim older than the retry interval belongs to a run that died (the object was evicted mid-call).
    sql.run(
      "UPDATE change_requests SET status = 'queued' WHERE status = 'filing' AND filed_at < ?",
      now - FILE_RETRY_MS,
    );
    const queued = sql.all<{ id: string; title: string; body: string; petition_ids: string }>(
      "SELECT id, title, body, petition_ids FROM change_requests WHERE status = 'queued' ORDER BY created_at LIMIT 5",
    );
    for (const c of queued) {
      sql.run("UPDATE change_requests SET status = 'filing', filed_at = ? WHERE id = ?", now, c.id);
      try {
        const url = await fileIssue(c.title, c.body, ['azia-change']);
        sql.tx(() => {
          sql.run(
            "UPDATE change_requests SET status = 'filed', issue_url = ?, filed_at = ? WHERE id = ?",
            url,
            clock.now(),
            c.id,
          );
          for (const p of JSON.parse(c.petition_ids) as string[])
            setPetitionStatus(sql, clock, actor, p, 'accepted', url);
        });
        this.d.log({ ev: 'change_filed', id: c.id });
      } catch (e) {
        sql.run("UPDATE change_requests SET status = 'queued' WHERE id = ?", c.id);
        this.d.log({ ev: 'change_file_failed', id: c.id, error: e instanceof Error ? e.message : 'error' });
        return; // GitHub is unhappy: try the rest next time
      }
    }
  }
}

function card(id: string, a: WellkeeperAction): ActionCard {
  return a.kind === 'set_petition_status'
    ? { id, kind: a.kind, label: `Mark ${a.petitionId} as ${a.status}`, detail: a.why }
    : { id, kind: a.kind, label: `File change: ${a.title}`, detail: a.body };
}
