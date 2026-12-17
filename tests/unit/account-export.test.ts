// "Export my data" (backend.md §20.10): everything tied to the account, every life; nothing of anyone else's; and every
// table holding player ids is either exported or excluded on purpose.
import { describe, expect, it } from 'vitest';
import {
  EXPORT_EXCLUDED,
  EXPORT_TABLES,
  PLAYER_ID_COLUMNS,
  accountIds,
  exportAccount,
} from '../../server/core/account-data.ts';
import { makeTown, reply } from './harness.ts';

async function lived() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening, you.', intent: false }) });
  const kip = t.join('Kip');
  const wren = t.join('Wren', 2);
  await t.talk(kip, 'Hello Hank, the lamps look tired tonight.');
  await t.talk(wren, 'Wren here, a secret of mine: I hate rain.');
  t.core.chat(kip, { type: 'chat', v: 1, msgId: 'chat-kip-1', seqAck: 0, text: 'evening all' });
  t.core.chat(wren, { type: 'chat', v: 1, msgId: 'chat-wren-1', seqAck: 0, text: 'wren says hi' });
  return { t, kip, wren };
}

describe('account export', () => {
  it("holds their account, conversations and chat, and nothing of another player's", async () => {
    const { t, kip } = await lived();
    const email = t.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', kip)?.email ?? '';
    const doc = exportAccount(t.sql, email, t.clock.now());
    expect(doc).not.toBeNull();
    const tables = doc?.tables ?? {};
    expect(tables['players']?.map((p) => p['id'])).toEqual([kip]);
    expect(JSON.stringify(tables['lines'])).toContain('the lamps look tired');
    expect(JSON.stringify(tables['chat_log'])).toContain('evening all');
    const all = JSON.stringify(doc);
    expect(all).not.toContain('I hate rain');
    expect(all).not.toContain('wren says hi');
    expect(all.toLowerCase()).not.toContain('wren@test');
  });

  it('an unknown account has nothing to export', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }) });
    expect(exportAccount(t.sql, 'nobody@test', t.clock.now())).toBeNull();
  });

  it('past lives are part of the account (archived_email)', async () => {
    const { t, kip } = await lived();
    const email = t.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', kip)?.email ?? '';
    t.sql.run("UPDATE players SET archived_email = email, email = 'laid-to-rest:' || id WHERE id = ?", kip);
    t.sql.run(
      "INSERT INTO players (id, email, name, x, y, z, rot_y, created_at, last_seen) VALUES ('p_next', ?, 'Kip Again', 0, 0, 0, 0, ?, ?)",
      email,
      t.clock.now(),
      t.clock.now(),
    );
    expect(accountIds(t.sql, email)).toEqual([kip, 'p_next']);
    expect(exportAccount(t.sql, email, t.clock.now())?.tables['players']).toHaveLength(2);
  });

  it('a report they made keeps their words, not the chat snapshot of other players', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }) });
    const kip = t.join('Kip');
    t.sql.run(
      "INSERT INTO reports (id, at, reporter, reported, reason, snapshot, wellbeing, status) VALUES ('r_1', 1, ?, 'p_other', 'rude to me', '[\"someone else said this\"]', 0, 'open')",
      kip,
    );
    const email = t.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', kip)?.email ?? '';
    const rows = exportAccount(t.sql, email, 0)?.tables['reports'];
    expect(rows).toEqual([{ id: 'r_1', at: 1, reason: 'rude to me', status: 'open', decided_at: null }]);
  });

  it('every table that holds player ids is exported or excluded on purpose (a new migration must choose)', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }) });
    const missing: string[] = [];
    for (const { name } of t.sql.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    )) {
      const cols = t.sql
        .all<{ name: string }>(`SELECT name FROM pragma_table_info('${name}')`)
        .map((c) => c.name);
      if (
        cols.some((c) => PLAYER_ID_COLUMNS.test(c)) &&
        !(name in EXPORT_TABLES) &&
        !(name in EXPORT_EXCLUDED)
      )
        missing.push(name);
    }
    expect(missing).toEqual([]);
  });
});
