// "Delete my account" (backend.md §20.10, Azia 2026-12-16): the town keeps the shape of what they did, not who they
// were. Code only for launch (no AI paraphrase pass yet):
//   - deleted outright: the account and every life's settler, bag, camp, ghost and bedside state, their conversation
//     lines and chat, deals, what NPCs noted about them, relationships and trust, bug reports, care alerts, and
//     internal bookkeeping;
//   - kept, unlinked and anonymised: NPC memories, episodes, gossip and the Forum (their names become "a drifter"),
//     memorial trees (unnamed), reports made by or about them (moderation: linked only to a hash), AI cost (totals);
//   - kept by a salted hash of the email only: that the account was deleted (so a restore re-applies it) and whether it
//     was banned (so deleting can't dodge a ban);
//   - then every text column of every table is scanned for their names (every life), email and ids: any hit fails.
import { accountIds } from './account-data.ts';
import type { Sql, SqlValue } from '../sql.ts';

export const ANON = 'a drifter';

/** The scan found them still named somewhere: nothing was deleted (rolled back). */
export class DeleteIncomplete extends Error {
  constructor(readonly leftovers: string[]) {
    super(`account delete left them named in: ${leftovers.join(', ')}`);
  }
}

/** Rows tied to them that are deleted outright, by the column holding their id. */
const DELETE_BY: [table: string, column: string, where?: string][] = [
  ['survival_players', 'player_id'],
  ['camps', 'player_id'],
  ['ghosts', 'player_id'],
  ['bedside', 'player_id'],
  ['gifts', 'player_id'],
  ['notices', 'player_id'],
  ['forum_seen', 'player_id'],
  ['ambient_heard', 'player_id'],
  ['lines', 'player_id'],
  ['chat_log', 'player_id'],
  ['deals', 'player_id'],
  ['deal_notes', 'player_id'],
  ['deal_trust', 'player_id'],
  ['deal_heard', 'player_id'],
  ['npc_player_notes', 'player_id'],
  ['npc_player_facts', 'player_id'],
  ['npc_mind_heard', 'player_id'],
  ['bonds', 'other_id', "other_kind = 'player'"],
  ['bond_events', 'other_id', "other_kind = 'player'"],
  ['bug_reports', 'player_id'],
  ['journal_entries', 'player_id'],
  ['journal_prompts', 'player_id'],
  ['journals', 'player_id'],
  ['wellbeing_alerts', 'player_id'],
  ['report_pauses', 'player_id'],
  ['bans', 'player_id'],
  ['idempotency', 'player_id'],
  ['outbox', 'player_id'],
  ['chess_seats', 'player_id'],
  ['chess_away', 'player_id'],
  /** An NPC on its way to visit them (backend2's errands): the visit is simply over. */
  ['npc_errands', 'player_id'],
  /** Which town events they came to (backend2's events): the NPCs' memories of it stay, as with episodes. */
  ['town_event_seen', 'player_id'],
  ['npc_group', 'player_id'],
  ['lessons', 'player_id'],
  ['item_requests', 'player_id'],
  ['chat_reactions', 'player_id'],
  ['player_effects', 'player_id'],
  ['field_guide', 'player_id'],
  ['effect_events', 'player_id'],
  ['follow_ups', 'player_id'],
  ['tips', 'player_id'],
  ['voice_blocks', 'player_id'],
  ['voice_blocks', 'blocked_id'],
  ['voice_bans', 'player_id'],
  ['voice_log', 'player_id'],
  ['field_guide_facts', 'player_id'],
  ['episode_people', 'who'],
  ['together', 'a'],
  ['together', 'b'],
  ['players', 'id'],
];

/** Tables with player ids that are kept but unlinked (above), or hold only counts, not ids. */
export const DELETE_UNLINKED = [
  'memorials',
  'reports',
  'ledger',
  'npc_memories',
  'gossip',
  'npc_talks',
  'director_log',
  'invites',
];
/** Every table deleteAccount deletes rows from. */
export const DELETE_TABLES = (): string[] => [...new Set(DELETE_BY.map(([t]) => t))];

/** Tables never anonymised or scanned: SQLite's and the platform's own, and pure bookkeeping with no player text. */
const SKIP = /^(sqlite_|_cf_|__)/;

export interface DeleteReport {
  ids: number;
  names: number;
  deleted: Record<string, number>;
  anonymised: Record<string, number>;
  /** Anything left that still names them, as `table.column`: must be empty. */
  leftovers: string[];
}

const quote = (name: string): string => `"${name.replace(/"/g, '""')}"`;

function tablesOf(sql: Sql): string[] {
  return sql
    .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .map((t) => t.name)
    .filter((n) => !SKIP.test(n));
}

function textColumns(sql: Sql, table: string): string[] {
  // Column names from a row (the platform limits PRAGMA); a table with no rows has nothing to anonymise.
  const row = sql.one<Record<string, SqlValue>>(`SELECT * FROM ${quote(table)} LIMIT 1`);
  return row ? Object.keys(row) : [];
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Delete an account by email. `emailHash` is the salted hash the platform computed (it has the crypto). Returns the
 * report; `leftovers` non-empty means something still names them, and the caller alerts Azia. Runs in one transaction.
 */
export function deleteAccount(sql: Sql, email: string, emailHash: string, now: number): DeleteReport | null {
  const ids = accountIds(sql, email);
  if (!ids.length) return null;
  const tag = `deleted:${emailHash.slice(0, 8)}`;
  return sql.tx(() => {
    const names = [
      ...new Set(
        sql
          .all<{ name: string }>(
            `SELECT name FROM players WHERE id IN (${ids.map(() => '?').join(', ')})`,
            ...ids,
          )
          .map((r) => r.name.trim())
          .filter((n) => n.length >= 2),
      ),
    ];
    const banned = !!sql.one(
      `SELECT 1 AS x FROM bans WHERE player_id IN (${ids.map(() => '?').join(', ')})`,
      ...ids,
    );
    const present = new Set(tablesOf(sql));
    const marks = ids.map(() => '?').join(', ');
    const deleted: Record<string, number> = {};
    const count = (t: string, where: string, ...args: SqlValue[]) =>
      sql.one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${quote(t)} WHERE ${where}`, ...args)?.n ?? 0;

    // Unlinked but kept: memorial trees (unnamed), reports (moderation, by hash), AI cost (totals), NPC memories.
    if (present.has('memorials'))
      sql.run(`UPDATE memorials SET player_id = ?, name = '' WHERE player_id IN (${marks})`, tag, ...ids);
    // The invite that made the account stays used (a code is never reusable), linked to no one.
    if (present.has('invites')) {
      sql.run(`UPDATE invites SET player_id = ? WHERE player_id IN (${marks})`, tag, ...ids);
      sql.run('UPDATE invites SET reserved_for = NULL, reserved_until = NULL WHERE reserved_for = ?', email);
    }
    if (present.has('reports')) {
      sql.run(`UPDATE reports SET reporter = ? WHERE reporter IN (${marks})`, tag, ...ids);
      sql.run(`UPDATE reports SET reported = ? WHERE reported IN (${marks})`, tag, ...ids);
    }
    if (present.has('ledger'))
      sql.run(`UPDATE ledger SET player_id = NULL WHERE player_id IN (${marks})`, ...ids);
    if (present.has('npc_memories'))
      sql.run(`UPDATE npc_memories SET about_player = NULL WHERE about_player IN (${marks})`, ...ids);
    if (present.has('gossip')) sql.run(`UPDATE gossip SET about = ? WHERE about IN (${marks})`, tag, ...ids);
    if (present.has('audit_log')) sql.run('UPDATE audit_log SET actor = ? WHERE actor = ?', tag, email);
    if (present.has('ops_alerts'))
      sql.run(
        `UPDATE ops_alerts SET detail = json_set(detail, '$.player', ?) WHERE json_extract(detail, '$.player') IN (${marks})`,
        tag,
        ...ids,
      );

    for (const [table, column, where] of DELETE_BY) {
      if (!present.has(table)) continue;
      const cond = `${quote(column)} IN (${marks})${where ? ` AND ${where}` : ''}`;
      const n = count(table, cond, ...ids);
      if (n) {
        sql.run(`DELETE FROM ${quote(table)} WHERE ${cond}`, ...ids);
        deleted[table] = (deleted[table] ?? 0) + n;
      }
    }

    // Anonymise every remaining text that names them: their names become "a drifter" (whole words, any case); their
    // email and ids become the hash tag.
    const anonymised: Record<string, number> = {};
    const needles = [...names, email, ...ids];
    const idRe = new RegExp([email, ...ids].map(escapeRe).join('|'), 'gi');
    for (const table of tablesOf(sql)) {
      for (const column of textColumns(sql, table)) {
        const where = needles
          .map(() => `instr(lower(CAST(${quote(column)} AS TEXT)), lower(?)) > 0`)
          .join(' OR ');
        const rows = sql.all<{ rid: number; v: SqlValue }>(
          `SELECT rowid AS rid, ${quote(column)} AS v FROM ${quote(table)} WHERE ${where}`,
          ...needles,
        );
        for (const r of rows) {
          if (typeof r.v !== 'string') continue;
          const out = anonymiseAll(r.v, names).replace(idRe, tag);
          if (out !== r.v) {
            sql.run(`UPDATE ${quote(table)} SET ${quote(column)} = ? WHERE rowid = ?`, out, r.rid);
            anonymised[`${table}.${column}`] = (anonymised[`${table}.${column}`] ?? 0) + 1;
          }
        }
      }
    }

    sql.run(
      'INSERT INTO deleted_accounts (email_hash, at, banned) VALUES (?, ?, ?) ON CONFLICT (email_hash) DO UPDATE SET at = excluded.at, banned = MAX(banned, excluded.banned)',
      emailHash,
      now,
      banned ? 1 : 0,
    );
    const leftovers = scan(sql, names, email, ids);
    // Anything still naming them: undo everything (the transaction rolls back) and say so loudly.
    if (leftovers.length) throw new DeleteIncomplete(leftovers);
    return { ids: ids.length, names: names.length, deleted, anonymised, leftovers };
  });
}

/** Whole-word, any case, no length cap (anonymise() caps at the petition summary length). */
function anonymiseAll(text: string, names: readonly string[]): string {
  let out = text;
  for (const n of [...names].sort((a, b) => b.length - a.length))
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(n)}(?![\\p{L}\\p{N}])`, 'giu'), ANON);
  return out;
}

/** Every `table.column` whose text still holds one of their names (whole word), their email or an id. */
export function scan(sql: Sql, names: readonly string[], email: string, ids: readonly string[]): string[] {
  const hits: string[] = [];
  const word = names.map((n) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(n)}(?![\\p{L}\\p{N}])`, 'iu'));
  const needles = [...names, email, ...ids];
  for (const table of tablesOf(sql)) {
    for (const column of textColumns(sql, table)) {
      const where = needles
        .map(() => `instr(lower(CAST(${quote(column)} AS TEXT)), lower(?)) > 0`)
        .join(' OR ');
      const rows = sql.all<{ v: SqlValue }>(
        `SELECT ${quote(column)} AS v FROM ${quote(table)} WHERE ${where} LIMIT 50`,
        ...needles,
      );
      const bad = rows.some((r) => {
        const v = String(r.v ?? '').toLowerCase();
        return (
          v.includes(email.toLowerCase()) ||
          ids.some((id) => v.includes(id.toLowerCase())) ||
          word.some((re) => re.test(String(r.v ?? '')))
        );
      });
      if (bad) hits.push(`${table}.${column}`);
    }
  }
  return hits;
}

/** After a restore: every account deleted since that backup is deleted again (its hash is still on the list). */
export function reapplyDeletions(
  sql: Sql,
  hashes: ReadonlyMap<string, string>,
  deleted: readonly { email_hash: string; at: number; banned: number }[],
  now: number,
): number {
  for (const d of deleted)
    sql.run(
      'INSERT INTO deleted_accounts (email_hash, at, banned) VALUES (?, ?, ?) ON CONFLICT (email_hash) DO UPDATE SET banned = MAX(banned, excluded.banned)',
      d.email_hash,
      d.at,
      d.banned,
    );
  const gone = new Set(deleted.map((d) => d.email_hash));
  let n = 0;
  for (const [email, h] of hashes) if (gone.has(h) && deleteAccount(sql, email, h, now)) n++;
  return n;
}

/** Every account email in the world (living, and past lives'), for the platform to hash before reapplyDeletions. */
export function accountEmails(sql: Sql): string[] {
  return sql
    .all<{ e: string }>(
      "SELECT email AS e FROM players WHERE email NOT LIKE 'laid-to-rest:%' UNION SELECT archived_email AS e FROM players WHERE archived_email IS NOT NULL",
    )
    .map((r) => r.e);
}

/** Was this email's account deleted while banned? Then it stays banned. */
export const bannedByHash = (sql: Sql, emailHash: string): boolean =>
  !!sql.one('SELECT 1 AS x FROM deleted_accounts WHERE email_hash = ? AND banned = 1', emailHash);
