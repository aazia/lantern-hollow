// A player's data rights (backend.md §20.10): "export my data". Everything tied to their account, every life of it, as
// one JSON document. Never other players' data, and never what was reported ABOUT them. Every table that holds player
// ids is either here or in EXPORT_EXCLUDED with a reason; tests/unit/account-export.test.ts fails on a new one that is
// in neither, so a new migration can't silently leave the export.
import type { Sql, SqlValue } from '../sql.ts';

/** How each exported table's rows belong to the person: a column holding one of their player ids. */
export const EXPORT_TABLES: Record<string, { column: string; where?: string; columns?: string }> = {
  players: { column: 'id' },
  survival_players: { column: 'player_id' },
  camps: { column: 'player_id' },
  ghosts: { column: 'player_id' },
  bedside: { column: 'player_id' },
  memorials: { column: 'player_id' },
  gifts: { column: 'player_id' },
  notices: { column: 'player_id' },
  forum_seen: { column: 'player_id' },
  ambient_heard: { column: 'player_id' },
  /** Their conversations with NPCs, line by line (both sides). */
  lines: { column: 'player_id' },
  /** Their own public chat lines (kept 7 days). */
  chat_log: { column: 'player_id' },
  deals: { column: 'player_id' },
  deal_notes: { column: 'player_id' },
  deal_trust: { column: 'player_id' },
  deal_heard: { column: 'player_id' },
  /** What each NPC has noted about them, and remembers of them. */
  npc_player_notes: { column: 'player_id' },
  npc_player_facts: { column: 'player_id' },
  npc_memories: { column: 'about_player' },
  bonds: { column: 'other_id', where: "other_kind = 'player'" },
  bond_events: { column: 'other_id', where: "other_kind = 'player'" },
  /** The AI cost of their conversations. */
  ledger: { column: 'player_id' },
  /** Reports they made (never reports about them): their own words and the outcome, not the chat snapshot (other
   *  players' lines) or who it was about. */
  reports: { column: 'reporter', columns: 'id, at, reason, status, decided_at' },
  bug_reports: { column: 'player_id' },
  /** The town events they came to, evening by evening. */
  town_event_seen: { column: 'player_id' },
  npc_group: { column: 'player_id' },
  lessons: { column: 'player_id' },
  item_requests: { column: 'player_id' },
  chat_reactions: { column: 'player_id' },
  player_effects: { column: 'player_id' },
  field_guide: { column: 'player_id' },
  effect_events: { column: 'player_id' },
  follow_ups: { column: 'player_id' },
  tips: { column: 'player_id' },
  voice_blocks: { column: 'player_id' },
  voice_log: { column: 'player_id' },
  field_guide_facts: { column: 'player_id' },
  /** The journal (arcs.md §6.1): who gave it, every entry (drafts and shared pieces, with the buddy's responses), the
   *  buddy's prompts. Theirs, so all of it. */
  journals: { column: 'player_id' },
  journal_entries: { column: 'player_id' },
  journal_prompts: { column: 'player_id' },
};

/** Tables with player ids that are left out, and why. */
export const EXPORT_EXCLUDED: Record<string, string> = {
  bans: 'moderation record about them, Azia only',
  voice_bans: 'moderation record about them, Azia only',
  invites: "Azia's own record of the code she gave them (her label is her note)",
  report_pauses: 'moderation record about them, Azia only',
  wellbeing_alerts:
    "care alerts for Azia (§16.10); kept out of a file that others might see on the player's device",
  idempotency: 'internal: retry bookkeeping',
  outbox: 'internal: messages waiting to be delivered',
  chess_seats: 'transient: who sits at a board right now',
  chess_away: 'transient: a seat kept for a minute',
  npc_errands: 'transient: an NPC on its way to visit them',
  npc_mind_heard: "internal: which of an NPC's thoughts they've heard",
  npc_talks: 'conversations between NPCs; `heard_by` only marks who overheard',
  director_log: "the director's pacing log; lists who was nearby",
  episode_people: 'exported through episodes',
};

/** Columns that hold a player id somewhere; the guard test checks every table with one. */
export const PLAYER_ID_COLUMNS =
  /^(player_id|about_player|reporter|heard_by|other_id|near_players|who|player)$/;

/** Every player id of this account: the living one and every past life (archived_email). */
export function accountIds(sql: Sql, email: string): string[] {
  return sql
    .all<{ id: string }>(
      'SELECT id FROM players WHERE email = ? OR archived_email = ? ORDER BY created_at',
      email,
      email,
    )
    .map((r) => r.id);
}

const quote = (name: string): string => `"${name.replace(/"/g, '""')}"`;

/** The export document, or null if there's no such account. */
export function exportAccount(
  sql: Sql,
  email: string,
  now: number,
): {
  format: string;
  exportedAt: string;
  email: string;
  tables: Record<string, Record<string, SqlValue>[]>;
} | null {
  const ids = accountIds(sql, email);
  if (!ids.length) return null;
  const marks = ids.map(() => '?').join(', ');
  const present = new Set(
    sql.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").map((t) => t.name),
  );
  const tables: Record<string, Record<string, SqlValue>[]> = {};
  for (const [table, how] of Object.entries(EXPORT_TABLES)) {
    if (!present.has(table)) continue;
    tables[table] = sql.all<Record<string, SqlValue>>(
      `SELECT ${how.columns ?? '*'} FROM ${quote(table)} WHERE ${quote(how.column)} IN (${marks})${how.where ? ` AND ${how.where}` : ''}`,
      ...ids,
    );
  }
  // The episodes they took part in (each NPC's summary of a conversation with them).
  if (present.has('episodes') && present.has('episode_people'))
    tables['episodes'] = sql.all<Record<string, SqlValue>>(
      `SELECT * FROM episodes WHERE id IN (SELECT episode_id FROM episode_people WHERE who IN (${marks}))`,
      ...ids,
    );
  return {
    format: 'lantern-hollow-account-export/1',
    exportedAt: new Date(now).toISOString(),
    email,
    tables,
  };
}
