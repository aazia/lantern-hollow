// Runs on DO start, inside blockConcurrencyWhile, before any request is served (§20.2).
import type { Sql } from '../sql.ts';
import m0001 from './0001_init.ts';
import m0002 from './0002_conversation.ts';
import m0003 from './0003_inner_life.ts';
import m0004 from './0004_petitions.ts';
import m0005 from './0005_wellkeeper.ts';
import m0006 from './0006_prompts.ts';
import m0007 from './0007_filing_guard.ts';
import m0008 from './0008_memory.ts';
import m0009 from './0009_wellbeing_alerts.ts';
import m0010 from './0010_director.ts';
import m0011 from './0011_ambient_heard.ts';
import m0012 from './0012_npc_talks.ts';
import m0013 from './0013_forum.ts';
import m0014 from './0014_bond_log.ts';
import m0015 from './0015_survival.ts';
import m0016 from './0016_camps.ts';
import m0017 from './0017_population.ts';
import m0018 from './0018_reports.ts';
import m0019 from './0019_bedside.ts';
import m0020 from './0020_deals.ts';
import m0021 from './0021_ghost.ts';
import m0022 from './0022_nudges_mind.ts';
import m0023 from './0023_deal_gossip.ts';
import m0024 from './0024_final_death.ts';
import m0025 from './0025_content_level.ts';
import m0026 from './0026_lives.ts';
import m0027 from './0027_npc_errands.ts';
import m0028 from './0028_chess.ts';
import m0029 from './0029_errand_visits.ts';
import m0030 from './0030_bug_reports.ts';
import m0031 from './0031_deleted_accounts.ts';
import m0032 from './0032_town_events.ts';
import m0033 from './0033_journal.ts';
import m0034 from './0034_ops_alerts.ts';
import m0035 from './0035_invites.ts';
import m0036 from './0036_npc_group.ts';
import m0037 from './0037_chat_reactions.ts';
import m0038 from './0038_lessons.ts';
import m0039 from './0039_player_effects.ts';
import m0040 from './0040_field_guide.ts';
import m0041 from './0041_witness.ts';
import m0042 from './0042_tips.ts';
import m0043 from './0043_voice.ts';

export const MIGRATIONS = [
  m0001,
  m0002,
  m0003,
  m0004,
  m0005,
  m0006,
  m0007,
  m0008,
  m0009,
  m0010,
  m0011,
  m0012,
  m0013,
  m0014,
  m0015,
  m0016,
  m0017,
  m0018,
  m0019,
  m0020,
  m0021,
  m0022,
  m0023,
  m0024,
  m0025,
  m0026,
  m0027,
  m0028,
  m0029,
  m0030,
  m0031,
  m0032,
  m0033,
  m0034,
  m0035,
  m0036,
  m0037,
  m0038,
  m0039,
  m0040,
  m0041,
  m0042,
  m0043,
] as const;
export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]?.id ?? 0;

export function migrate(sql: Sql): { from: number; to: number } {
  sql.script('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const row = sql.one<{ value: string }>("SELECT value FROM meta WHERE key = 'schema_version'");
  const from = row ? Number(row.value) : 0;
  for (const m of MIGRATIONS) {
    if (m.id <= from) continue;
    sql.tx(() => {
      sql.script(m.sql);
      sql.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', ?)", String(m.id));
    });
  }
  return { from, to: SCHEMA_VERSION };
}

export const getMeta = (sql: Sql, key: string): string | undefined =>
  sql.one<{ value: string }>('SELECT value FROM meta WHERE key = ?', key)?.value;
export const setMeta = (sql: Sql, key: string, value: string): void =>
  sql.run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value);
