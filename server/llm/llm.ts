// The only way to the AI (§19.2 rule 5, §20.7): modes, budgets, ledger, circuit breaker, validation, fallbacks.
// Platform-free: runs in the Town DO and in the Node fast-forward runner.
import { SIM_CONFIG } from '../../src/sim/config.ts';
import {
  checkAdminBudget,
  checkBudget,
  estimateTokens,
  costUsd,
  crossedAlerts,
  estimateUsd,
  type Usage,
} from '../../src/sim/budget.ts';
import { hollowTime, type Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';
import {
  TransportError,
  type LlmMode,
  type Completion,
  type FixtureStore,
  type LlmRequest,
  type LlmResult,
  type Transport,
} from './types.ts';

export interface LlmDeps {
  sql: Sql;
  clock: Clock;
  mode: LlmMode;
  transport?: Transport;
  fixtures?: FixtureStore;
  /** Called with 0.5 / 0.8 when monthly spend crosses an alert line. */
  onAlert?: (fraction: number, monthUsd: number) => void;
  /** The hard daily cap refused a call (an ops alert; counted, not repeated). */
  onHardDay?: () => void;
  /** AI calls failed in a burst and the circuit opened. */
  onCircuitOpen?: (failures: number) => void;
  /** A hard cap on all spend per New York day, every job included (the staging preview). */
  hardDailyUsd?: number;
  log?: (event: Record<string, unknown>) => void;
}

export class Llm {
  private failures: number[] = [];
  /** Completions served from fixtures in `record-missing` mode: they cost nothing. */
  private readonly replayed = new WeakSet<Completion>();
  private openUntil = 0;

  constructor(private readonly d: LlmDeps) {
    if ((d.mode === 'live' || d.mode === 'record' || d.mode === 'record-missing') && !d.transport)
      throw new Error(`LLM_MODE=${d.mode} needs an API key`);
    if ((d.mode === 'replay' || d.mode === 'record' || d.mode === 'record-missing') && !d.fixtures)
      throw new Error(`LLM_MODE=${d.mode} needs a fixture store`);
  }

  /** live, record, replay or mock. Anything with effects outside the game (GitHub) runs only when live. */
  get mode(): LlmMode {
    return this.d.mode;
  }

  circuitOpen(): boolean {
    return this.d.clock.now() < this.openUntil;
  }

  async call<T>(req: LlmRequest<T>): Promise<LlmResult<T>> {
    const model = SIM_CONFIG.models[req.job];
    const maxTokens = SIM_CONFIG.ai.maxOutputTokens[req.job];
    if (this.circuitOpen()) return { ok: false, reason: 'circuit' };

    const estimate = estimateUsd(model, req.system.length + req.user.length, maxTokens);
    const spend = this.spend(req.playerId, req.npcId);
    const verdict =
      req.job === 'admin' || req.job === 'adminPrompt'
        ? checkAdminBudget(spend, estimate)
        : checkBudget(spend, estimate, req.priority);
    if (!verdict.ok) return { ok: false, reason: 'budget', budgetReason: verdict.reason };
    if (this.d.hardDailyUsd !== undefined && this.spentToday() + estimate > this.d.hardDailyUsd) {
      this.d.onHardDay?.();
      return { ok: false, reason: 'budget', budgetReason: 'hard_day' };
    }

    let user = req.user;
    for (let attempt = 0; attempt < 2; attempt++) {
      let c: Completion;
      try {
        const got = await this.complete(req, model, user, maxTokens);
        if (!got)
          return { ok: false, reason: 'missing_fixture', detail: 'no recorded response for this prompt' };
        c = got;
      } catch (e) {
        this.recordFailure();
        this.d.log?.({
          ev: 'llm_error',
          job: req.job,
          kind: e instanceof TransportError ? e.kind : 'unknown',
        });
        return { ok: false, reason: 'failed', detail: e instanceof Error ? e.message : 'error' };
      }
      this.failures = [];
      const cost =
        this.d.mode === 'mock' || this.d.mode === 'replay' || this.replayed.has(c)
          ? 0
          : costUsd(model, c.usage);
      this.writeLedger(req, model, c.usage, cost, c.stopReason !== 'refusal');
      const after = spend.month + cost;
      for (const f of crossedAlerts(spend.month, after)) this.d.onAlert?.(f, after);
      if (c.stopReason === 'refusal') return { ok: false, reason: 'refusal' };

      const parsed = parseJson(c.text, req.schema);
      if (parsed.ok) return { ok: true, value: parsed.value, costUsd: cost };
      // One repair retry with the error, then the caller's pre-written fallback (§19.4).
      user = `${req.user}\n\nYour previous reply could not be used (${parsed.error}). Reply again with JSON only.`;
    }
    return { ok: false, reason: 'invalid' };
  }

  private async complete<T>(
    req: LlmRequest<T>,
    model: string,
    user: string,
    maxTokens: number,
  ): Promise<Completion | undefined> {
    const { mode, transport, fixtures } = this.d;
    if (mode === 'mock') {
      // Mock costs nothing, but token estimates are recorded so fast-forward reports can estimate live spend.
      const text = JSON.stringify(req.mock());
      const usage = {
        input_tokens: estimateTokens(req.system.length + user.length),
        output_tokens: estimateTokens(text.length),
      };
      return { text, usage, stopReason: 'end_turn' };
    }
    const key = await fixtureKey(model, req.system, req.nonce ? user.replaceAll(req.nonce, '{NONCE}') : user);
    if (mode === 'replay') return fixtures?.get(key);
    if (mode === 'record-missing') {
      const had = await fixtures?.get(key);
      if (had) {
        this.replayed.add(had); // free: already recorded
        return had;
      }
    }
    if (!transport) throw new Error('no transport');
    const c = await transport.complete({
      model,
      system: req.system,
      user,
      maxTokens,
      timeoutMs: SIM_CONFIG.ai.timeoutMs[req.job],
      effort: SIM_CONFIG.ai.effort[req.job],
      schema: req.schema,
      // The Well-keeper's long system prompt (the design docs) stays cached through pauses in a session.
      ...((req.job === 'admin' || req.job === 'adminPrompt') && { cacheHour: true }),
      ...((req.job === 'admin' || req.job === 'adminPrompt') &&
        !model.startsWith('claude-haiku') && { refusalFallback: true }),
    });
    if (mode === 'record' || mode === 'record-missing') await fixtures?.put(key, c);
    return c;
  }

  private recordFailure(): void {
    const now = this.d.clock.now();
    const { failures, windowMs, coolDownMs } = SIM_CONFIG.ai.breaker;
    this.failures = [...this.failures.filter((t) => now - t < windowMs), now];
    if (this.failures.length >= failures) {
      this.openUntil = now + coolDownMs;
      this.failures = [];
      this.d.onCircuitOpen?.(failures);
      this.d.log?.({ ev: 'circuit_open', until: this.openUntil });
    }
  }

  /** Everything spent today (New York), every job included. */
  spentToday(): number {
    const day = hollowTime(this.d.clock.now()).dayKey;
    return (
      this.d.sql.one<{ s: number | null }>('SELECT SUM(cost_usd) AS s FROM ledger WHERE day_key = ?', day)
        ?.s ?? 0
    );
  }

  /** What the ledger says has been spent, for the budget check. */
  spend(playerId?: string, npcId?: string) {
    const now = this.d.clock.now();
    const t = hollowTime(now);
    const monthKey = t.dayKey.slice(0, 7);
    const sum = (q: string, ...b: (string | number)[]) =>
      this.d.sql.one<{ s: number | null }>(q, ...b)?.s ?? 0;
    return {
      month: sum('SELECT SUM(cost_usd) AS s FROM ledger WHERE month_key = ?', monthKey),
      today: sum(
        "SELECT SUM(cost_usd) AS s FROM ledger WHERE day_key = ? AND job NOT IN ('admin', 'adminPrompt')",
        t.dayKey,
      ),
      adminMonth: sum(
        "SELECT SUM(cost_usd) AS s FROM ledger WHERE month_key = ? AND job IN ('admin', 'adminPrompt')",
        monthKey,
      ),
      dayOfMonth: Number(t.dayKey.slice(8, 10)),
      ...(playerId && {
        playerLastHour: sum(
          'SELECT SUM(cost_usd) AS s FROM ledger WHERE player_id = ? AND at > ?',
          playerId,
          now - 3_600_000,
        ),
      }),
      ...(npcId && {
        npcToday: sum(
          'SELECT SUM(cost_usd) AS s FROM ledger WHERE npc_id = ? AND day_key = ?',
          npcId,
          t.dayKey,
        ),
      }),
    };
  }

  private writeLedger<T>(req: LlmRequest<T>, model: string, u: Usage, cost: number, ok: boolean): void {
    const now = this.d.clock.now();
    const t = hollowTime(now);
    this.d.sql.run(
      `INSERT INTO ledger (at, day_key, month_key, job, model, mode, npc_id, player_id, input_tokens, output_tokens, cache_read, cache_write, cost_usd, ok)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      now,
      t.dayKey,
      t.dayKey.slice(0, 7),
      req.job,
      model,
      this.d.mode,
      req.npcId ?? null,
      req.playerId ?? null,
      u.input_tokens,
      u.output_tokens,
      u.cache_read_input_tokens ?? 0,
      u.cache_creation_input_tokens ?? 0,
      cost,
      ok ? 1 : 0,
    );
  }
}

function parseJson<T>(
  text: string,
  schema: {
    safeParse(v: unknown): { success: true; data: T } | { success: false; error: { message: string } };
  },
) {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false as const, error: 'not JSON' };
  }
  const r = schema.safeParse(raw);
  return r.success
    ? { ok: true as const, value: r.data }
    : { ok: false as const, error: r.error.message.slice(0, 200) };
}

export async function fixtureKey(model: string, system: string, user: string): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ model, system, user }));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

/** Fixtures in the Town's own SQLite (used by wrangler dev in record/replay; exported via /admin/fixtures). */
export function sqlFixtures(sql: Sql, clock: Clock): FixtureStore {
  return {
    get: async (key) => {
      const row = sql.one<{ body: string }>('SELECT body FROM llm_fixtures WHERE key = ?', key);
      return row ? (JSON.parse(row.body) as Completion) : undefined;
    },
    put: async (key, value) =>
      sql.run(
        'INSERT OR REPLACE INTO llm_fixtures (key, body, at) VALUES (?, ?, ?)',
        key,
        JSON.stringify(value),
        clock.now(),
      ),
  };
}
