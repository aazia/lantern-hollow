// Admin endpoints (§13.3, §20.10): Azia only, checked server-side on every call. Actions go to the audit log.
import { SIM_CONFIG } from '../src/sim/config.ts';
import { townAllowanceLeft } from '../src/sim/budget.ts';
import type { TownCore } from './core/town-core.ts';
import type { Identity } from './identity.ts';
import type { Llm } from './llm/llm.ts';

interface AdminCtx {
  core: TownCore;
  llm: Llm;
  sockets: number;
}

export async function handleAdmin(req: Request, url: URL, who: Identity, c: AdminCtx): Promise<Response> {
  const { sql, clock } = c.core;
  if (req.method === 'GET' && url.pathname === '/admin/state') {
    const spend = c.llm.spend();
    return json({
      now: clock.now(),
      sockets: c.sockets,
      players: c.core.snapshot().players.length,
      tick: c.core.tickNo(clock.now()),
      jobs: c.core.jobs.depth(),
      ai: { circuitOpen: c.llm.circuitOpen(), models: SIM_CONFIG.models },
      spend: { ...spend, townLeftToday: townAllowanceLeft(spend), monthBudget: SIM_CONFIG.budget.monthUsd },
      callsByJob: sql.all(
        'SELECT job, mode, COUNT(*) AS calls, SUM(cost_usd) AS usd FROM ledger GROUP BY job, mode',
      ),
      notes: sql.all('SELECT day_key, text, fallback FROM notes ORDER BY day_key DESC LIMIT 7'),
      mind: (() => {
        const now = c.core.mind.current();
        return {
          doing: { ...now.block, still: now.still, busy: now.busy },
          goals: c.core.mind.goals(),
          plan: c.core.mind.plan(now.t.dayKey),
          memories: sql.all(
            'SELECT kind, text, importance, about_player, at FROM npc_memories ORDER BY at DESC LIMIT 15',
          ),
        };
      })(),
    });
  }
  if (req.method === 'GET' && url.pathname === '/admin/fixtures') {
    return json(sql.all('SELECT key, body FROM llm_fixtures ORDER BY key'));
  }
  if (req.method === 'POST' && url.pathname === '/admin/fixtures') {
    const rows = (await req.json()) as { key: string; body: string }[];
    sql.tx(() => {
      for (const r of rows)
        sql.run(
          'INSERT OR REPLACE INTO llm_fixtures (key, body, at) VALUES (?, ?, ?)',
          r.key,
          r.body,
          clock.now(),
        );
      sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        clock.now(),
        who.email,
        'import_fixtures',
        String(rows.length),
      );
    });
    return json({ imported: rows.length });
  }
  return new Response('not found', { status: 404 });
}

const json = (v: unknown): Response =>
  new Response(JSON.stringify(v, null, 2), { headers: { 'content-type': 'application/json' } });
