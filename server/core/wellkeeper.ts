// The Well-keeper (living-npcs.md §14.12a): Azia's admin character by the wishing well. Only her account sees or
// hears it. She plans changes with it (Haiku); when she's ready, Opus writes a rigorous Claude Code prompt; she
// approves it; only then is it filed on GitHub, where a cloud run builds it as a pull request. Every step is a card
// she clicks. Platform-free.
import { DOC_LOOKUP, SIM_CONFIG, PRIORITY } from '../../src/sim/config.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { CONVERSATION } from '../../src/sim/conversation.ts';
import { LIMITS } from '../../src/sim/innerLife.ts';
import { inert, PETITION_LIMITS } from '../../src/sim/petitions.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from '../../src/sim/records.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { OPENER } from '../../src/sim/openers.ts';
import { CAST } from '../../src/sim/cast.ts';
import {
  wellkeeperSystem,
  WellkeeperOutput,
  type WellkeeperAction as ModelAction,
} from '../../src/sim/prompts/wellkeeper.v5.ts';
import {
  changePromptSystem,
  ChangePromptFirst,
  ChangePromptOutput,
} from '../../src/sim/prompts/changePrompt.v2.ts';
import { lookup, parseLibrary, renderIndex, type DocLibrary, type Lookup } from './doc-sections.ts';
import type { Github } from '../github.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { Mind } from './mind.ts';
import { setPetitionStatus } from './petitions.ts';

/** Where the well and its keeper stand (placeholder spot near the arrival area). */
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
/** How much of the planning conversation Opus gets, verbatim. */
const PROMPT_CHAT_TURNS = 40;

/** What a card does: the model's proposals, plus approving a written prompt (made by the server, never a model). */
type WellkeeperAction =
  | ModelAction
  | { kind: 'approve_prompt'; changeId: string; title: string; prompt: string; openQuestions: string[] };

export interface ActionCard {
  id: string;
  kind: WellkeeperAction['kind'];
  label: string;
  detail: string;
}

/** Where an approved change is, read from its issue's labels. */
export type Stage = 'approved' | 'in-progress' | 'needs-azia' | 'pr-open' | 'closed';

export interface WellkeeperDeps {
  sql: Sql;
  clock: Clock;
  rng: Rng;
  llm: Llm;
  /** Every cast NPC's inner life (the registry). */
  minds: () => readonly Mind[];
  /** The design docs, bundled at build time (empty in Node tests unless given). */
  docs: string;
  /** GitHub (Issues only); absent when no token is set, and approved prompts wait until it is. */
  github?: Github;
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

/** A section id as the index writes them, e.g. `survival#16.4` (mock mode reads one named in Azia's text). */
const SECTION_ID = /\b[a-z][a-z0-9/-]*#[a-z0-9][\w.-]*(?:\/\d+)?/g;

export class Wellkeeper {
  /** The design docs as sections, and the index the keeper carries (task 13). */
  private readonly lib: DocLibrary;
  private readonly index: string;
  /** Sections read in this planning session (newest last), handed to the prompt writer. In memory only. */
  private readIds: string[] = [];

  constructor(private readonly d: WellkeeperDeps) {
    this.lib = parseLibrary(d.docs);
    this.index = renderIndex(this.lib);
  }

  /** The sections asked for, logged; remembered for the prompt writer. */
  private look(ids: readonly string[], max: number, who: string): Lookup {
    const lk = lookup(this.lib, ids, max);
    this.readIds = [...this.readIds.filter((i) => !lk.read.includes(i)), ...lk.read].slice(-30);
    this.d.log({ ev: 'doc_lookup', who, read: lk.read, unknown: lk.unknown, dropped: lk.dropped });
    return lk;
  }

  private static sectionsTurn(lk: Lookup, heading: string): string {
    return lk.text
      ? `## ${heading}\n${lk.text}`
      : `## ${heading}\n(None of those ids are in the index${lk.unknown.length ? `: ${lk.unknown.join(', ')}` : ''}. Answer from what you have, and say if something isn't there.)`;
  }

  private id(prefix: string): string {
    return `${prefix}_${this.d.clock.now().toString(36)}${this.d.rng.int(2 ** 30).toString(36)}`;
  }

  private config(): string {
    return JSON.stringify(
      {
        budget: SIM_CONFIG.budget,
        models: SIM_CONFIG.models,
        temperaments: Object.fromEntries(CAST.map((n) => [n.id, n.cast.temperament])),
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
      npc_id: string;
      type: string;
      status: string;
      count: number;
      summary: string;
      issue_url: string | null;
      updated_at: number;
    }>(
      "SELECT id, npc_id, type, status, count, summary, issue_url, updated_at FROM petitions ORDER BY status = 'new' DESC, updated_at DESC LIMIT 30",
    );
    const minds = this.d.minds();
    const nameOf = (id: string): string => minds.find((m) => m.npc.id === id)?.npc.name ?? id;
    const lines = [
      `Records for this turn use nonce "${nonce}".`,
      `## The wishing well (${petitions.length} petition(s); ids and fields are trusted, the summaries are NPC words derived from players)`,
      petitions.length
        ? petitions
            .map(
              (p) =>
                `- ${p.id} · ${p.type} · ${p.status} · heard ${p.count}× · last ${new Date(p.updated_at).toISOString().slice(0, 16)}${p.issue_url ? ` · ${p.issue_url}` : ''}\n${renderRecords([rec(p.id, nameOf(p.npc_id), p.summary)], nonce)}`,
            )
            .join('\n')
        : '(empty)',
      ...minds.map((mind) => {
        const who = mind.npc.name;
        const now = mind.current();
        const memories = sql.all<{ id: string; kind: string; text: string }>(
          "SELECT id, kind, text FROM npc_memories WHERE npc_id = ? AND kind IN ('reflection', 'conduct') ORDER BY at DESC LIMIT 8",
          mind.npc.id,
        );
        return [
          `## ${who} right now`,
          `${now.t.dayKey} ${String(now.t.hour).padStart(2, '0')}:${String(now.t.minute).padStart(2, '0')} (${now.t.phase}): ${now.block.activity}${now.busy ? `, busy: ${now.busy}` : ''}.`,
          `Goals:\n${renderRecords(
            mind.goals().map((g) => rec(g.id, who, `${g.text} (${g.why})`)),
            nonce,
          )}`,
          `Today's plan: ${mind
            .plan(now.t.dayKey)
            .blocks.map((b) => `${b.from} ${b.activity}`)
            .join(', ')}`,
          memories.length
            ? `Recent reflections and conduct notes:\n${renderRecords(
                memories.map((m) => rec(m.id, who, `${m.kind}: ${m.text}`)),
                nonce,
              )}`
            : 'No reflections yet.',
        ].join('\n\n');
      }),
      `## Azia's requests (ids are trusted; drafts are prompts written for her to review)`,
      this.requests(),
      `## Spend and the world`,
      JSON.stringify({ spend: this.d.llm.spend(), ...this.d.facts() }),
    ];
    return lines.join('\n\n');
  }

  private requests(): string {
    const rows = this.d.sql.all<{
      id: string;
      title: string;
      status: string;
      stage: string | null;
      issue_url: string | null;
      pr_url: string | null;
      body: string;
    }>(
      "SELECT id, title, status, stage, issue_url, pr_url, body FROM change_requests WHERE status NOT IN ('dropped', 'replaced') ORDER BY created_at DESC LIMIT 12",
    );
    if (!rows.length) return '(none yet)';
    return rows
      .map((r) => {
        const where =
          r.status === 'unplanned'
            ? 'from before planning existed: not built; plan it with her if she wants it'
            : r.status === 'draft'
              ? 'prompt written, waiting for her review'
              : r.status === 'queued' || r.status === 'filing'
                ? 'approved, waiting to reach GitHub'
                : `approved and filed (${r.issue_url ?? ''}): ${STAGE_WORDS[(r.stage ?? 'approved') as Stage]}${r.pr_url ? ` ${r.pr_url}` : ''}`;
        const draft = r.status === 'draft' ? `\n  The draft prompt:\n${r.body.slice(0, 3000)}` : '';
        return `- ${r.id} · "${r.title}" · ${where}${draft}`;
      })
      .join('\n');
  }

  /** Cards proposed but not yet clicked, oldest first. */
  pending(): ActionCard[] {
    return this.d.sql
      .all<{ id: string; payload: string }>(
        "SELECT id, payload FROM admin_actions WHERE status = 'proposed' ORDER BY created_at LIMIT 20",
      )
      .map((r) => card(r.id, JSON.parse(r.payload) as WellkeeperAction));
  }

  history(limit = HISTORY_TURNS): { role: 'azia' | 'keeper'; text: string }[] {
    return this.d.sql.all<{ role: 'azia' | 'keeper'; text: string }>(
      'SELECT role, text FROM (SELECT role, text, at FROM admin_chat ORDER BY at DESC LIMIT ?) ORDER BY at',
      limit,
    );
  }

  private say(role: 'azia' | 'keeper', text: string): void {
    this.d.sql.run(
      'INSERT INTO admin_chat (id, role, text, at) VALUES (?, ?, ?, ?)',
      this.id('ac'),
      role,
      text,
      this.d.clock.now(),
    );
  }

  /** Store a proposed card, or return the open one for the same thing (a cheap model repeats itself). */
  private propose(a: WellkeeperAction): ActionCard {
    const { sql, clock } = this.d;
    const key = (x: WellkeeperAction) =>
      (x.kind === 'set_petition_status'
        ? `${x.petitionId} ${x.status}`
        : x.kind === 'write_prompt'
          ? x.title
          : x.changeId
      ).toLowerCase();
    const open = sql
      .all<{ id: string; payload: string }>(
        "SELECT id, payload FROM admin_actions WHERE status = 'proposed' AND kind = ?",
        a.kind,
      )
      .find((r) => key(JSON.parse(r.payload) as WellkeeperAction) === key(a));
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
  }

  /** Azia said something. Returns the keeper's reply and any proposed actions (not yet done). */
  async ask(
    actor: string,
    text: string,
  ): Promise<{ text: string; actions: ActionCard[]; fallback: boolean }> {
    const { sql } = this.d;
    const history = this.history();
    this.say('azia', text);
    const nonce = makeNonce(this.d.rng);
    const user = [
      this.state(nonce),
      history.length
        ? `## Your conversation so far\n${history.map((h) => `${h.role === 'azia' ? 'Azia' : 'You'}: ${h.text}`).join('\n')}`
        : '## This is the start of your conversation.',
      `## Azia says now\n${text}`,
    ].join('\n\n');
    const system = `${wellkeeperSystem(this.lib.claudeMd, this.index, this.config())}\n\n${recordsRule()}`;
    const named = [...text.matchAll(SECTION_ID)].map((m) => m[0]).filter((id) => this.lib.byId.has(id));
    const plan = (u: string, mayRead: boolean) =>
      this.d.llm.call({
        job: 'admin',
        system,
        user: u,
        nonce,
        schema: WellkeeperOutput,
        priority: PRIORITY.live,
        mock: () =>
          mayRead && named.length
            ? { say: '', actions: [], read: named }
            : {
                read: [],
                say: `The well holds ${sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM petitions')?.n ?? 0} petition(s). (mock reply)`,
                actions: /\bprompt\b|write it/i.test(text)
                  ? [
                      {
                        kind: 'write_prompt' as const,
                        title: 'Test change from the Well-keeper',
                        summary: `Azia asked: ${text.slice(0, 200)}`,
                        replaces: null,
                        petitionIds: [],
                      },
                    ]
                  : [],
              },
      });
    let res = await plan(user, true);
    if (res.ok && res.value.read.length) {
      const lk = this.look(res.value.read, DOC_LOOKUP.maxSections, 'keeper');
      res = await plan(`${user}\n\n${Wellkeeper.sectionsTurn(lk, 'Sections you asked for')}`, false);
    }
    if (res.ok && !res.value.say.trim()) res = { ok: false, reason: 'invalid' } as const;

    if (!res.ok) {
      this.d.log({ ev: 'wellkeeper_fallback', reason: res.reason });
      return {
        text: res.reason === 'budget' ? FALLBACK.budget : FALLBACK.other,
        actions: [],
        fallback: true,
      };
    }
    const cards = sql.tx(() => {
      this.say('keeper', res.value.say);
      return res.value.actions.map((a) => this.propose(a));
    });
    this.d.log({ ev: 'wellkeeper_reply', actions: cards.length, actor });
    return { text: res.value.say, actions: cards, fallback: false };
  }

  /** Azia clicked a card. Runs at most once per card. May hand back new cards (a written prompt to review). */
  async confirm(
    actor: string,
    actionId: string,
    accept: boolean,
  ): Promise<{ ok: boolean; text: string; actions: ActionCard[] }> {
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
    if ('done' in claimed) return { ...claimed.done, actions: [] };
    if (!accept) {
      const text =
        claimed.action.kind === 'approve_prompt'
          ? "Kept as a draft. Tell me what to change, and I'll have the prompt rewritten."
          : 'Left as it is.';
      sql.run('UPDATE admin_actions SET result = ?, done_at = ? WHERE id = ?', text, clock.now(), actionId);
      return { ok: true, text, actions: [] };
    }
    let out: { ok: boolean; text: string; actions: ActionCard[] };
    try {
      out = await this.run(actor, claimed.action);
    } catch (e) {
      out = {
        ok: false,
        text: `That didn't work: ${e instanceof Error ? e.message : 'error'}.`,
        actions: [],
      };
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

  private async run(
    actor: string,
    a: WellkeeperAction,
  ): Promise<{ ok: boolean; text: string; actions: ActionCard[] }> {
    const { sql, clock } = this.d;
    if (a.kind === 'set_petition_status') {
      const ok = sql.tx(() => setPetitionStatus(sql, clock, actor, a.petitionId, a.status));
      const text = ok ? `Marked ${a.petitionId} as ${a.status}.` : `There's no petition ${a.petitionId}.`;
      return { ok, text, actions: [] };
    }
    if (a.kind === 'write_prompt') return this.writePrompt(a);
    return this.approve(actor, a);
  }

  /** Opus writes the Claude Code prompt from her planning; it comes back as a card for her to review. */
  private async writePrompt(
    a: Extract<WellkeeperAction, { kind: 'write_prompt' }>,
  ): Promise<{ ok: boolean; text: string; actions: ActionCard[] }> {
    const { sql, clock } = this.d;
    const before = a.replaces
      ? sql.one<{ title: string; body: string; status: string }>(
          'SELECT title, body, status FROM change_requests WHERE id = ?',
          a.replaces,
        )
      : undefined;
    const chat = this.history(PROMPT_CHAT_TURNS);
    const pre = lookup(
      this.lib,
      this.readIds.slice(-DOC_LOOKUP.writerMaxSections),
      DOC_LOOKUP.writerMaxSections,
    );
    const user = [
      `## What she wants (the Well-keeper's summary, from the conversation below)\n**${a.title}**\n\n${a.summary}`,
      before?.status === 'draft'
        ? `## The previous draft prompt, which she wanted changed (the conversation says how)\n${before.body}`
        : before
          ? `## Her earlier request this replaces\n${before.title}\n${before.body}`
          : '',
      `## The planning conversation, verbatim (Azia and the Well-keeper)\n${chat
        .map((h) => `${h.role === 'azia' ? 'Azia' : 'Well-keeper'}: ${h.text}`)
        .join('\n\n')}`,
      // What the keeper looked up while planning (logged when it read them).
      pre.text && `## Sections the Well-keeper read while planning\n${pre.text}`,
    ]
      .filter(Boolean)
      .join('\n\n');
    const system = changePromptSystem(this.lib.claudeMd, this.index, this.config());
    const mock = () => ({
      title: a.title,
      prompt: `## Goal\n${a.summary}\n\n## What changes\n(mock prompt)\n\n## Acceptance criteria\n- [ ] it works`,
      openQuestions: [],
    });
    const first = await this.d.llm.call({
      job: 'adminPrompt',
      system,
      user,
      schema: ChangePromptFirst,
      priority: PRIORITY.live,
      mock,
    });
    // One lookup round: if it asked to read first, it gets the sections and must write the prompt.
    const res =
      first.ok && 'read' in first.value
        ? await this.d.llm.call({
            job: 'adminPrompt',
            system,
            user: `${user}\n\n${Wellkeeper.sectionsTurn(
              this.look(first.value.read, DOC_LOOKUP.writerMaxSections, 'writer'),
              'Sections you asked for',
            )}`,
            schema: ChangePromptOutput,
            priority: PRIORITY.live,
            mock,
          })
        : first.ok
          ? { ...first, value: first.value as ChangePromptOutput }
          : first;
    if (!res.ok) {
      this.d.log({ ev: 'prompt_write_failed', reason: res.reason });
      const why =
        res.reason === 'budget'
          ? "the Well-keeper's AI budget for this month is used up"
          : "the AI didn't answer properly";
      return {
        ok: false,
        text: `I couldn't get the prompt written (${why}). Try again in a minute.`,
        actions: [],
      };
    }
    const id = this.id('cr');
    const title = inert(res.value.title).slice(0, 100);
    const prompt = res.value.prompt.trim();
    const sha = await sha256(prompt);
    const known = a.petitionIds.filter((p) => sql.one('SELECT 1 AS x FROM petitions WHERE id = ?', p));
    const approval: WellkeeperAction = {
      kind: 'approve_prompt',
      changeId: id,
      title,
      prompt,
      openQuestions: res.value.openQuestions,
    };
    const next = sql.tx(() => {
      sql.run(
        `INSERT INTO change_requests (id, title, body, summary, petition_ids, status, prompt_sha, created_at)
         VALUES (?, ?, ?, ?, ?, 'draft', ?, ?)`,
        id,
        title,
        prompt,
        a.summary,
        JSON.stringify(known),
        sha,
        clock.now(),
      );
      if (a.replaces) {
        sql.run(
          "UPDATE change_requests SET status = 'replaced' WHERE id = ? AND status IN ('draft', 'unplanned')",
          a.replaces,
        );
        for (const r of sql.all<{ id: string; payload: string }>(
          "SELECT id, payload FROM admin_actions WHERE status = 'proposed' AND kind = 'approve_prompt'",
        ))
          if ((JSON.parse(r.payload) as { changeId: string }).changeId === a.replaces)
            sql.run(
              "UPDATE admin_actions SET status = 'declined', result = 'Replaced by a new draft.' WHERE id = ?",
              r.id,
            );
      }
      this.say('keeper', `(I had the prompt for "${title}" written. It's in the card for you to review.)`);
      return this.propose(approval);
    });
    this.d.log({ ev: 'prompt_written', id, cost: res.costUsd });
    return { ok: true, text: `The prompt for "${title}" is ready for your review.`, actions: [next] };
  }

  /** She approved the prompt: it goes to GitHub (now, or by itself once GitHub answers) to be built. */
  private async approve(
    actor: string,
    a: Extract<WellkeeperAction, { kind: 'approve_prompt' }>,
  ): Promise<{ ok: boolean; text: string; actions: ActionCard[] }> {
    const { sql, clock } = this.d;
    const row = sql.one<{ status: string; prompt_sha: string; body: string; summary: string | null }>(
      'SELECT status, prompt_sha, body, summary FROM change_requests WHERE id = ?',
      a.changeId,
    );
    if (row?.status !== 'draft')
      return { ok: false, text: 'That draft was replaced or already approved.', actions: [] };
    if ((await sha256(row.body)) !== row.prompt_sha)
      return { ok: false, text: 'That draft changed after it was written; not approving it.', actions: [] };
    const questions = a.openQuestions.length
      ? `\n\n## Open questions she approved without answering\nIf any still matters for the build, stop: comment the question on this issue and label it \`needs-azia\`.\n${a.openQuestions.map((q) => `- ${q}`).join('\n')}`
      : '';
    const issueBody = [
      `Approved by Azia at the Well-keeper. Build exactly the prompt between the markers; its sha256 must match.`,
      '',
      '<!-- lh-prompt:start -->',
      row.body,
      '<!-- lh-prompt:end -->',
      questions,
      '',
      `Prompt sha256: \`${row.prompt_sha}\``,
      '',
      `_Change request \`${a.changeId}\`. Built as a pull request; nothing is merged or deployed automatically._`,
    ].join('\n');
    sql.tx(() => {
      sql.run(
        "UPDATE change_requests SET status = 'queued', body = ?, stage = 'approved', approved_by = ? WHERE id = ?",
        issueBody,
        actor,
        a.changeId,
      );
      sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        clock.now(),
        actor,
        'prompt_approved',
        `${a.changeId} ${row.prompt_sha}`,
      );
    });
    await this.fileQueued('azia');
    const now = sql.one<{ status: string; issue_url: string | null }>(
      'SELECT status, issue_url FROM change_requests WHERE id = ?',
      a.changeId,
    );
    const text =
      now?.status === 'filed'
        ? `Approved and filed: ${now.issue_url}. The build starts within minutes; I'll tell you when the pull request is up.`
        : !this.githubIfLive()
          ? this.d.llm.mode === 'live'
            ? 'Approved. It will be filed automatically once the game has its GitHub token (server/README.md).'
            : `Approved. Not filed: this game runs in ${this.d.llm.mode} mode, and only a live game files to GitHub.`
          : "Approved. GitHub didn't answer just now; it will be filed automatically in a few minutes.";
    return { ok: true, text, actions: [] };
  }

  /** GitHub is used only by a live game with a token (server/github.ts githubFor); this checks again here. */
  /** True when approved prompts really go to GitHub (shown on /admin/state). */
  filesToGithub(): boolean {
    return !!this.githubIfLive();
  }

  private githubIfLive(): Github | undefined {
    return this.d.llm.mode === 'live' ? this.d.github : undefined;
  }

  private lastFileAttempt = 0;
  private lastProgressCheck = 0;

  /** Check soon (Azia just arrived). */
  checkSoon(): void {
    this.lastProgressCheck = 0;
  }

  /**
   * File every approved prompt on GitHub. Runs after each approval and from the alarm (at most every 5 minutes), so
   * nothing needs a manual step. Each row is claimed ('filing') before the call, so two runs can't file it twice.
   */
  async fileQueued(actor = 'wellkeeper', fromAlarm = false): Promise<void> {
    const github = this.githubIfLive();
    if (!github) return;
    const { sql, clock } = this.d;
    const now = clock.now();
    if (fromAlarm && now - this.lastFileAttempt < FILE_RETRY_MS) return;
    this.lastFileAttempt = now;
    // A claim older than the retry interval belongs to a run that died (the object was evicted mid-call).
    sql.run(
      "UPDATE change_requests SET status = 'queued' WHERE status = 'filing' AND filed_at < ?",
      now - FILE_RETRY_MS,
    );
    // Only changes Azia approved with a click (approve() records who) are filed.
    const queued = sql.all<{
      id: string;
      title: string;
      body: string;
      petition_ids: string;
      prompt_sha: string | null;
    }>(
      "SELECT id, title, body, petition_ids, prompt_sha FROM change_requests WHERE status = 'queued' AND approved_by IS NOT NULL ORDER BY created_at LIMIT 5",
    );
    for (const c of queued) {
      if (!c.prompt_sha) continue;
      // The same prompt is never filed twice: it points at the issue it already has.
      const known = sql.one<{ issue_url: string; issue_number: number }>(
        'SELECT issue_url, issue_number FROM filed_prompts WHERE prompt_sha = ?',
        c.prompt_sha,
      );
      if (known) {
        sql.run(
          "UPDATE change_requests SET status = 'filed', issue_url = ?, issue_number = ?, filed_at = ? WHERE id = ?",
          known.issue_url,
          known.issue_number,
          now,
          c.id,
        );
        this.d.log({ ev: 'change_already_filed', id: c.id });
        continue;
      }
      sql.run("UPDATE change_requests SET status = 'filing', filed_at = ? WHERE id = ?", now, c.id);
      try {
        const issue = await github.createIssue(c.title, c.body, ['azia-change', 'approved']);
        sql.tx(() => {
          sql.run(
            'INSERT OR IGNORE INTO filed_prompts (prompt_sha, issue_url, issue_number, at) VALUES (?, ?, ?, ?)',
            c.prompt_sha,
            issue.url,
            issue.number,
            clock.now(),
          );
          sql.run(
            "UPDATE change_requests SET status = 'filed', issue_url = ?, issue_number = ?, filed_at = ? WHERE id = ?",
            issue.url,
            issue.number,
            clock.now(),
            c.id,
          );
          for (const p of JSON.parse(c.petition_ids) as string[])
            setPetitionStatus(sql, clock, actor, p, 'accepted', issue.url);
        });
        this.d.log({ ev: 'change_filed', id: c.id });
      } catch (e) {
        sql.run("UPDATE change_requests SET status = 'queued' WHERE id = ?", c.id);
        this.d.log({ ev: 'change_file_failed', id: c.id, error: e instanceof Error ? e.message : 'error' });
        return; // GitHub is unhappy: try the rest next time
      }
    }
  }

  /**
   * While Azia is online (at most every 5 minutes): read the labels of her filed changes and say what moved, e.g.
   * the pull request is up. Returns the updates to tell her.
   */
  async checkProgress(): Promise<string[]> {
    const github = this.githubIfLive();
    if (!github) return [];
    const { sql, clock } = this.d;
    const now = clock.now();
    if (now - this.lastProgressCheck < FILE_RETRY_MS) return [];
    this.lastProgressCheck = now;
    const rows = sql.all<{
      id: string;
      title: string;
      issue_number: number;
      stage: string | null;
      pr_url: string | null;
    }>(
      "SELECT id, title, issue_number, stage, pr_url FROM change_requests WHERE status = 'filed' AND issue_number IS NOT NULL AND COALESCE(stage, '') != 'closed' ORDER BY filed_at LIMIT 8",
    );
    const updates: string[] = [];
    for (const r of rows) {
      try {
        const issue = await github.issue(r.issue_number);
        const stage: Stage =
          issue.state === 'closed'
            ? 'closed'
            : issue.labels.includes('pr-open')
              ? 'pr-open'
              : issue.labels.includes('needs-azia')
                ? 'needs-azia'
                : issue.labels.includes('in-progress')
                  ? 'in-progress'
                  : 'approved';
        let pr = r.pr_url;
        if (stage === 'pr-open' && !pr) {
          const found = (await github.comments(r.issue_number))
            .flatMap((c) => c.match(/https:\/\/github\.com\/aazia\/lantern-hollow\/pull\/\d+/g) ?? [])
            .at(-1);
          pr = found ?? null;
        }
        if (stage === r.stage && pr === r.pr_url) continue;
        sql.run('UPDATE change_requests SET stage = ?, pr_url = ? WHERE id = ?', stage, pr, r.id);
        updates.push(`"${r.title}": ${STAGE_WORDS[stage]}${pr ? ` ${pr}` : ''}`);
      } catch (e) {
        this.d.log({
          ev: 'progress_check_failed',
          id: r.id,
          error: e instanceof Error ? e.message : 'error',
        });
        break;
      }
    }
    return updates;
  }
}

const STAGE_WORDS: Record<Stage, string> = {
  approved: 'waiting for the build to start',
  'in-progress': 'being built now',
  'needs-azia': 'the build has a question for you on the issue',
  'pr-open': 'pull request ready for your review:',
  closed: 'closed',
};

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function card(id: string, a: WellkeeperAction): ActionCard {
  if (a.kind === 'set_petition_status')
    return { id, kind: a.kind, label: `Mark ${a.petitionId} as ${a.status}`, detail: a.why };
  if (a.kind === 'write_prompt')
    return { id, kind: a.kind, label: `Write the prompt: ${a.title}`, detail: a.summary };
  const qs = a.openQuestions.length
    ? `\n\nOpen questions:\n${a.openQuestions.map((q) => `- ${q}`).join('\n')}`
    : '';
  return { id, kind: a.kind, label: `Review the prompt: ${a.title}`, detail: `${a.prompt}${qs}` };
}
