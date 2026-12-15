// The durable job queue (§20.6): all AI and slow work is a row. Leased, prioritised, retried with backoff
// and jitter, dead-lettered with a fallback. A job whose lease expires (crash mid-run) is picked up again.
import { SIM_CONFIG } from '../../src/sim/config.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Rng } from '../../src/sim/rng.ts';
import type { Sql } from '../sql.ts';

export interface JobRow {
  id: string;
  kind: string;
  payload: string;
  priority: number;
  attempts: number;
}

export interface JobHandler<P = unknown, R = unknown> {
  /** May await (AI calls). Must not write state. */
  run(payload: P, job: JobRow): Promise<R>;
  /** Writes the result. Runs inside the same transaction that marks the job done. Re-check assumptions here. */
  apply(result: R, payload: P): void;
  /** After the last failed attempt: the pre-written outcome (or nothing). Runs in a transaction. */
  fallback(payload: P, error: string): void;
}

export interface JobStats {
  ran: number;
  failed: number;
  dead: number;
}

export class JobQueue {
  private running = 0;
  readonly stats: JobStats = { ran: 0, failed: 0, dead: 0 };

  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
    private readonly rng: Rng,
    private readonly handlers: Record<string, JobHandler<never, never>>,
  ) {}

  /** Enqueue once per dedupe key (ticks can repeat; enqueueing must not). Returns false if it already existed. */
  enqueue(
    kind: string,
    payload: unknown,
    opts: { priority: number; dueAt?: number; dedupeKey?: string; costEstimate?: number },
  ): boolean {
    const now = this.clock.now();
    const before = this.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM jobs')?.n ?? 0;
    this.sql.run(
      `INSERT OR IGNORE INTO jobs (id, kind, dedupe_key, payload, priority, due_at, cost_estimate, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      `j_${now.toString(36)}_${this.rng.int(2 ** 30).toString(36)}`,
      kind,
      opts.dedupeKey ?? null,
      JSON.stringify(payload),
      opts.priority,
      opts.dueAt ?? now,
      opts.costEstimate ?? 0,
      now,
    );
    return (this.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM jobs')?.n ?? 0) > before;
  }

  /** Lease and run due jobs up to the concurrency limit. Resolves when the started jobs finish. */
  async runDue(): Promise<void> {
    const now = this.clock.now();
    const free = SIM_CONFIG.ai.concurrency - this.running;
    if (free <= 0) return;
    const leased = this.sql.tx(() => {
      const due = this.sql.all<JobRow>(
        `SELECT id, kind, payload, priority, attempts FROM jobs
         WHERE (status = 'pending' AND due_at <= ?) OR (status = 'running' AND lease_until < ?)
         ORDER BY priority DESC, due_at LIMIT ?`,
        now,
        now,
        free,
      );
      for (const j of due)
        this.sql.run(
          "UPDATE jobs SET status = 'running', lease_until = ?, attempts = attempts + 1 WHERE id = ?",
          now + SIM_CONFIG.jobs.leaseMs,
          j.id,
        );
      return due.map((j) => ({ ...j, attempts: j.attempts + 1 }));
    });
    await Promise.all(leased.map((j) => this.runOne(j)));
  }

  private async runOne(job: JobRow): Promise<void> {
    const h = this.handlers[job.kind] as JobHandler<unknown, unknown> | undefined;
    this.running++;
    try {
      if (!h) throw new Error(`no handler for ${job.kind}`);
      const payload: unknown = JSON.parse(job.payload);
      const result = await h.run(payload, job);
      this.sql.tx(() => {
        // Lease check after the await (§20.3): if another runner took over, our result is discarded.
        const cur = this.sql.one<{ status: string; attempts: number }>(
          'SELECT status, attempts FROM jobs WHERE id = ?',
          job.id,
        );
        if (cur?.status !== 'running' || cur.attempts !== job.attempts) return;
        h.apply(result, payload);
        this.sql.run("UPDATE jobs SET status = 'done', done_at = ? WHERE id = ?", this.clock.now(), job.id);
      });
      this.stats.ran++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      this.stats.failed++;
      this.sql.tx(() => {
        if (job.attempts >= SIM_CONFIG.jobs.maxAttempts) {
          this.stats.dead++;
          this.sql.run(
            "UPDATE jobs SET status = 'dead', last_error = ?, done_at = ? WHERE id = ?",
            msg,
            this.clock.now(),
            job.id,
          );
          try {
            h?.fallback(JSON.parse(job.payload), msg);
          } catch {
            /* the fallback itself failing must not wedge the queue */
          }
        } else {
          const backoff =
            SIM_CONFIG.jobs.backoffBaseMs * 2 ** (job.attempts - 1) * (0.75 + this.rng.next() * 0.5);
          this.sql.run(
            "UPDATE jobs SET status = 'pending', due_at = ?, last_error = ? WHERE id = ?",
            this.clock.now() + backoff,
            msg,
            job.id,
          );
        }
      });
    } finally {
      this.running--;
    }
  }

  depth(): { pending: number; running: number; dead: number; oldestDueAt: number | null } {
    const n = (s: string) =>
      this.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM jobs WHERE status = ?', s)?.n ?? 0;
    const oldest =
      this.sql.one<{ t: number | null }>("SELECT MIN(due_at) AS t FROM jobs WHERE status = 'pending'")?.t ??
      null;
    return { pending: n('pending'), running: n('running'), dead: n('dead'), oldestDueAt: oldest };
  }
}
