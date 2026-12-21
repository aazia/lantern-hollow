// Admin endpoints (§13.3, §20.10): Azia only, checked server-side on every call. Actions go to the audit log.
import { z } from 'zod';
import { SIM_CONFIG } from '../src/sim/config.ts';
import { townAllowanceLeft } from '../src/sim/budget.ts';
import { setPetitionStatus } from './core/petitions.ts';
import { inviteHash } from './invite-hash.ts';
import { INVITE_CHARS, inviteCode } from './core/invites.ts';
import { allAlerts, markSeen, unseenAlerts } from './core/alerts.ts';
import { relationshipsView } from './core/relationships.ts';
import type { TownCore } from './core/town-core.ts';
import type { Identity } from './identity.ts';
import type { Llm } from './llm/llm.ts';

interface AdminCtx {
  core: TownCore;
  llm: Llm;
  sockets: number;
  /** Close a settler's open connections (a ban). */
  kick?: (playerId: string) => void;
}

/** Azia's decision on a report (specs/trials.md §2). The warning is her own words, shown from the Upper Years. */
const ReportDecision = z.discriminatedUnion('action', [
  z.object({ action: z.literal('dismiss') }),
  z.object({ action: z.literal('dismiss_bad_faith') }),
  z.object({ action: z.literal('warn'), text: z.string().trim().min(1).max(300) }),
  z.object({ action: z.literal('ban') }),
]);

/** A voice admin call: who, and for how long a ban lasts (hours; missing = for good). */
const VoiceAdmin = z.object({
  playerId: z.string().min(1).max(64),
  hours: z
    .number()
    .int()
    .min(1)
    .max(24 * 365)
    .optional(),
});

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
      ai: { circuitOpen: c.llm.circuitOpen(), models: SIM_CONFIG.models, mode: c.llm.mode },
      // live + token only (server/github.ts githubFor); tests and e2e must always see false
      filesToGithub: c.core.keeper.filesToGithub(),
      // §16.10: players who said they are going to kill themselves, not yet seen by Azia
      alertsUnseen: unseenAlerts(sql).length,
      spend: { ...spend, townLeftToday: townAllowanceLeft(spend), monthBudget: SIM_CONFIG.budget.monthUsd },
      callsByJob: sql.all(
        'SELECT job, mode, COUNT(*) AS calls, SUM(cost_usd) AS usd FROM ledger GROUP BY job, mode',
      ),
      npcs: [...c.core.residents.values()].map(({ npc, mind }) => {
        const now = mind.current();
        return {
          id: npc.id,
          name: npc.name,
          doing: { ...now.block, still: now.still, busy: now.busy },
          goals: mind.goals(),
          plan: mind.plan(now.t.dayKey),
          memories: sql.all(
            'SELECT kind, text, importance, about_player, at FROM npc_memories WHERE npc_id = ? ORDER BY at DESC LIMIT 15',
            npc.id,
          ),
        };
      }),
    });
  }
  // One NPC's relationships (P8 step 3b): friendship with each player, the last judgements (scores, flags, reason,
  // delta) and the conversations it remembers. Azia's debug view; never shown to players.
  const npcPage = /^\/admin\/npc\/([a-z0-9_-]{1,32})$/.exec(url.pathname);
  if (req.method === 'GET' && npcPage?.[1]) {
    const id = npcPage[1];
    if (!c.core.residents.has(id)) return new Response('unknown npc', { status: 404 });
    return json({
      id,
      bonds: sql.all(
        `SELECT b.other_kind, b.other_id, p.name, b.value, b.updated_at FROM bonds b
         LEFT JOIN players p ON b.other_kind = 'player' AND p.id = b.other_id
         WHERE b.npc_id = ? ORDER BY b.value DESC`,
        id,
      ),
      judgements: sql.all(
        'SELECT other_kind, other_id, delta, value, reason, at FROM bond_events WHERE npc_id = ? ORDER BY at DESC, rowid DESC LIMIT 10',
        id,
      ),
      episodes: sql.all(
        `SELECT e.id, e.ended_at, e.place, e.summary, e.notable, e.fallback FROM episodes e
         JOIN episode_people x ON x.episode_id = e.id AND x.kind = 'npc' AND x.who = ?
         ORDER BY e.ended_at DESC LIMIT 10`,
        id,
      ),
    });
  }
  // Every player × NPC's real friendship and its recent changes with reasons (decision #161). Never sent to players.
  if (req.method === 'GET' && url.pathname === '/admin/relationships') {
    return json(
      relationshipsView(
        sql,
        [...c.core.residents.values()].map((r) => r.npc),
        clock.now(),
      ),
    );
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
  if (req.method === 'GET' && url.pathname === '/admin/alerts') {
    return json(allAlerts(sql));
  }
  // Ops alerts (engineering.md §19.10): numbers and ids only. Kept apart from wellbeing alerts, whose shape the
  // admin view already reads.
  if (req.method === 'GET' && url.pathname === '/admin/ops-alerts') return json(c.core.ops.all());
  const om = /^\/admin\/ops-alerts\/(oa_[a-z0-9]+)\/seen$/.exec(url.pathname);
  if (req.method === 'POST' && om)
    return c.core.ops.seen(om[1] as string, who.email)
      ? json({ ok: true })
      : new Response('not found', { status: 404 });
  // Invite codes (accounts.md §17). A new code is in this one response and nowhere else: never logged or audited.
  if (req.method === 'GET' && url.pathname === '/admin/invites') return json(c.core.invites.list());
  if (req.method === 'POST' && url.pathname === '/admin/invites') {
    const body = (await req.json().catch(() => null)) as { label?: unknown; expiresDays?: unknown } | null;
    const label = typeof body?.label === 'string' ? body.label.trim() : '';
    if (!label) return new Response('a label is needed (who is it for?)', { status: 400 });
    const days =
      typeof body?.expiresDays === 'number' && body.expiresDays > 0 ? Math.ceil(body.expiresDays) : null;
    const code = inviteCode(crypto.getRandomValues(new Uint8Array(INVITE_CHARS)));
    const id = `inv_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    c.core.invites.add(id, (await inviteHash(code)) as string, label, days);
    sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      clock.now(),
      who.email,
      'invite_create',
      id,
    );
    return json({ id, code });
  }
  const im = /^\/admin\/invites\/(inv_[a-z0-9]+)$/.exec(url.pathname);
  if (req.method === 'DELETE' && im) {
    if (!c.core.invites.revoke(im[1] as string)) return new Response('not found', { status: 404 });
    sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      clock.now(),
      who.email,
      'invite_revoke',
      im[1] as string,
    );
    return json({ ok: true });
  }
  const am = /^\/admin\/alerts\/(wa_[a-z0-9]+)\/seen$/.exec(url.pathname);
  if (req.method === 'POST' && am) {
    return markSeen(sql, clock, am[1] as string, who.email)
      ? json({ ok: true })
      : new Response('not found', { status: 404 });
  }
  // Deaths (survival.md §16.6): who, when, why and where; names only here (§15).
  if (req.method === 'GET' && url.pathname === '/admin/deaths')
    return json(
      c.core.ghosts.all().map((g) => ({
        id: g.id,
        player: { id: g.player_id, name: g.name ?? 'someone' },
        diedAt: g.died_at,
        cause: g.cause,
        at: { x: g.x, z: g.z },
        state: g.ended ?? 'ghost',
        endedAt: g.ended_at,
        embodiment: g.attempts,
      })),
    );
  // Reports to the wishing well: names only here, for Azia (§15); wellbeing parts hidden (§16.10).
  if (req.method === 'GET' && url.pathname === '/admin/reports') return json(c.core.reports.list());
  const rm = /^\/admin\/reports\/(r_[a-z0-9_]+)$/.exec(url.pathname);
  if (req.method === 'POST' && rm) {
    const body = ReportDecision.safeParse(await req.json().catch(() => null));
    if (!body.success) return new Response('bad request', { status: 400 });
    const r = c.core.reports.decide(rm[1] as string, body.data, who.email);
    if ('error' in r) return new Response(r.error, { status: r.error === 'no such report' ? 404 : 409 });
    if (r.ban) c.kick?.(r.ban);
    return json({ ok: true });
  }
  // Voice (plan A4): a voice ban closes voice only, never text; the timeline is who joined, talked and who was in
  // earshot, never audio. By player id, from the report you are looking at.
  const vb = /^\/admin\/voice\/(ban|unban|log)$/.exec(url.pathname);
  if (vb) {
    const q = VoiceAdmin.safeParse(
      req.method === 'GET'
        ? { playerId: url.searchParams.get('player') }
        : await req.json().catch(() => null),
    );
    if (!q.success) return new Response('bad request', { status: 400 });
    const target = q.data.playerId;
    if (!sql.one('SELECT 1 AS x FROM players WHERE id = ?', target))
      return new Response('no such player', { status: 404 });
    if (vb[1] === 'log' && req.method === 'GET')
      return json(c.core.voice.timeline([target], clock.now() - 14 * 86_400_000));
    if (req.method === 'POST' && vb[1] === 'ban') {
      c.core.voice.ban(target, who.email, q.data.hours);
      sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        clock.now(),
        who.email,
        'voice_ban',
        target,
      );
      return json({ ok: true });
    }
    if (req.method === 'POST' && vb[1] === 'unban') {
      c.core.voice.unban(target);
      sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        clock.now(),
        who.email,
        'voice_unban',
        target,
      );
      return json({ ok: true });
    }
    return new Response('method not allowed', { status: 405 });
  }
  // Bug reports from players (⚙ → Report a bug): the words, what the game knew, and the GitHub issue.
  if (req.method === 'GET' && url.pathname === '/admin/bugs') return json(c.core.bugs.recent());
  if (req.method === 'GET' && url.pathname === '/admin/petitions') {
    return json(
      sql.all(
        `SELECT p.id, p.npc_id, p.type, p.summary, p.count, p.status, p.issue_url, p.created_at, p.updated_at,
                COALESCE(n.name, 'a settler') AS npc_name
           FROM petitions p LEFT JOIN npc_state n ON n.id = p.npc_id ORDER BY p.status = 'new' DESC, p.updated_at DESC`,
      ),
    );
  }
  if (req.method === 'GET' && url.pathname === '/admin/changes') {
    return json(
      sql.all(
        'SELECT id, title, body, petition_ids, status, issue_url, created_at FROM change_requests ORDER BY created_at',
      ),
    );
  }
  const cm = /^\/admin\/changes\/(cr_[a-z0-9]+)$/.exec(url.pathname);
  if (req.method === 'POST' && cm) {
    const body = ChangeFiled.safeParse(await req.json().catch(() => null));
    if (!body.success) return new Response('bad request', { status: 400 });
    const id = cm[1] as string;
    const ok = sql.tx(() => {
      const row = sql.one<{ petition_ids: string }>(
        'SELECT petition_ids FROM change_requests WHERE id = ?',
        id,
      );
      if (!row) return false;
      if ('drop' in body.data) {
        sql.run(
          "UPDATE change_requests SET status = 'dropped' WHERE id = ? AND status IN ('queued', 'draft', 'unplanned')",
          id,
        );
        // Its review card (if any) goes too, so the Well-keeper's panel doesn't offer a dropped draft.
        for (const r of sql.all<{ id: string; payload: string }>(
          "SELECT id, payload FROM admin_actions WHERE status = 'proposed' AND kind = 'approve_prompt'",
        ))
          if ((JSON.parse(r.payload) as { changeId?: string }).changeId === id)
            sql.run("UPDATE admin_actions SET status = 'declined', result = 'Dropped.' WHERE id = ?", r.id);
        sql.run(
          'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
          clock.now(),
          who.email,
          'change_dropped',
          id,
        );
        return true;
      }
      const issueUrl = body.data.issueUrl;
      sql.run(
        "UPDATE change_requests SET status = 'filed', issue_url = ?, issue_number = ?, filed_at = ? WHERE id = ?",
        issueUrl,
        Number(/\/issues\/(\d+)$/.exec(issueUrl)?.[1]),
        clock.now(),
        id,
      );
      for (const p of JSON.parse(row.petition_ids) as string[])
        setPetitionStatus(sql, clock, who.email, p, 'accepted', issueUrl);
      return true;
    });
    return ok ? json({ ok: true }) : new Response('not found', { status: 404 });
  }
  const m = /^\/admin\/petitions\/(pt_[a-z0-9]+)$/.exec(url.pathname);
  if (req.method === 'POST' && m) {
    const body = PetitionUpdate.safeParse(await req.json().catch(() => null));
    if (!body.success) return new Response('bad request', { status: 400 });
    const id = m[1] as string;
    const found = sql.tx(() =>
      setPetitionStatus(sql, clock, who.email, id, body.data.status, body.data.issueUrl),
    );
    return found ? json({ ok: true }) : new Response('not found', { status: 404 });
  }
  return new Response('not found', { status: 404 });
}

const issueUrl = z.string().regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/);
const ChangeFiled = z.union([z.object({ issueUrl }), z.object({ drop: z.literal(true) })]);

const PetitionUpdate = z.object({
  status: z.enum(['new', 'filed', 'accepted', 'later', 'no', 'answered']),
  issueUrl: z
    .string()
    .regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/)
    .optional(),
});

const json = (v: unknown): Response =>
  new Response(JSON.stringify(v, null, 2), { headers: { 'content-type': 'application/json' } });
