// "Delete my account" (backend.md §20.10): the town keeps the shape of what they did, not who they were. Code-only
// anonymisation for launch (Azia, 2026-12-16).
import { describe, expect, it } from 'vitest';
import { PLAYER_ID_COLUMNS } from '../../server/core/account-data.ts';
import {
  ANON,
  DELETE_TABLES,
  DELETE_UNLINKED,
  bannedByHash,
  deleteAccount,
  reapplyDeletions,
  scan,
} from '../../server/core/account-delete.ts';
import { KNIFE_VISIT, SIM_CONFIG } from '../../src/sim/config.ts';
import { makeTown, reply } from './harness.ts';

const HASH = 'f'.repeat(64);

async function lived() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening, Kip Moss.', intent: false }) });
  const kip = t.join('Kip Moss');
  const wren = t.join('Wren', 2);
  await t.talk(kip, 'Hello Hank, I am Kip Moss and the lamps look tired.');
  await t.talk(wren, 'Wren here. Kip Moss owes me a beetle.');
  t.core.chat(kip, { type: 'chat', v: 1, msgId: 'chat-kip-1', seqAck: 0, text: 'evening all' });
  const email = t.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', kip)?.email ?? '';
  // A memory, a memorial, a report about them, a ban, gossip: things that stay, unlinked.
  t.sql.run(
    "INSERT INTO npc_memories (id, npc_id, kind, text, importance, about_player, taint, at, tags) VALUES ('m1', 'hank', 'note', 'Kip Moss argued the river dreams.', 5, ?, 0, 1, '[]')",
    kip,
  );
  t.sql.run(
    "INSERT INTO memorials (id, player_id, name, x, z, died_at) VALUES ('t1', ?, 'Kip Moss', 1, 2, 3)",
    kip,
  );
  t.sql.run(
    "INSERT INTO reports (id, at, reporter, reported, reason, snapshot, wellbeing, status) VALUES ('r1', 1, ?, ?, 'Kip Moss was rude', '[]', 0, 'open')",
    wren,
    kip,
  );
  t.sql.run("INSERT INTO bans (player_id, at, by) VALUES (?, 1, 'azia')", kip);
  t.sql.run(
    "INSERT INTO lines (id, npc_id, player_id, source, speaker_id, speaker_name, kind, taint, flagged, text, at) VALUES ('l-w', 'hank', ?, 'player', ?, 'Wren', 'say', 0, 0, 'Kip Moss owes me a beetle.', 1)",
    wren,
    wren,
  );
  return { t, kip, wren, email };
}

describe('account delete', () => {
  it('deletes their own things, keeps the shape of what they did, and leaves them named nowhere', async () => {
    const { t, kip, wren, email } = await lived();
    const r = deleteAccount(t.sql, email, HASH, t.clock.now());
    expect(r?.leftovers).toEqual([]);
    expect(t.sql.one('SELECT 1 AS x FROM players WHERE id = ?', kip)).toBeUndefined();
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM lines WHERE player_id = ?', kip)?.n).toBe(0);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log WHERE player_id = ?', kip)?.n).toBe(
      0,
    );
    // Kept, unlinked, anonymised.
    expect(t.sql.one('SELECT text, about_player FROM npc_memories WHERE id = ?', 'm1')).toEqual({
      text: `${ANON} argued the river dreams.`,
      about_player: null,
    });
    expect(t.sql.one<{ name: string }>("SELECT name FROM memorials WHERE id = 't1'")?.name).toBe('');
    const rep = t.sql.one<{ reported: string; reason: string }>(
      "SELECT reported, reason FROM reports WHERE id = 'r1'",
    );
    expect(rep).toEqual({ reported: 'deleted:ffffffff', reason: `${ANON} was rude` });
    // Someone else's words that named them are anonymised; their own data is untouched.
    expect(JSON.stringify(t.sql.all('SELECT text FROM lines WHERE player_id = ?', wren))).toContain(
      `${ANON} owes me`,
    );
    expect(t.sql.one('SELECT 1 AS x FROM players WHERE id = ?', wren)).toBeDefined();
    // The ban survives by the hash; nothing else of them does.
    expect(bannedByHash(t.sql, HASH)).toBe(true);
    expect(scan(t.sql, ['Kip Moss'], email, [kip])).toEqual([]);
  });

  it('a restore brings nobody back: deletions since the backup are applied again', async () => {
    const { t, email } = await lived();
    const n = reapplyDeletions(t.sql, new Map([[email, HASH]]), [{ email_hash: HASH, at: 1, banned: 1 }], 2);
    expect(n).toBe(1);
    expect(t.sql.one('SELECT 1 AS x FROM players WHERE email = ?', email)).toBeUndefined();
    expect(bannedByHash(t.sql, HASH)).toBe(true);
  });

  it('the scan finds a name that is still there (whole words only)', async () => {
    const { t, kip, email } = await lived();
    expect(scan(t.sql, ['Kip Moss'], email, [kip]).length).toBeGreaterThan(0);
    expect(scan(t.sql, ['Hank'], 'nobody@test', ['p_none'])).toContain('npc_state.name');
    expect(scan(t.sql, ['amp'], 'nobody@test', ['p_none'])).not.toContain('lines.text'); // "lamps" isn't "amp"
  });

  it('every table that holds player ids is handled by delete (deleted or unlinked on purpose)', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }) });
    const handled = new Set([...DELETE_TABLES(), ...DELETE_UNLINKED]);
    const missing: string[] = [];
    for (const { name } of t.sql.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    )) {
      const cols = t.sql
        .all<{ name: string }>(`SELECT name FROM pragma_table_info('${name}')`)
        .map((c) => c.name);
      if (cols.some((c) => PLAYER_ID_COLUMNS.test(c)) && !handled.has(name)) missing.push(name);
    }
    expect(missing).toEqual([]);
  });

  it('an NPC on its way to visit them walks home instead of freezing (#397)', async () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Here. Take it.', intent: false }) });
    const n = t.core.npcPose('hank');
    const kip = t.joinAt('Kip', { x: n.x + (n.x > 0 ? -30 : 30), z: n.z });
    // Welcomed already, with a claim a little way off: the knife visit's turn (as in knife-visit.test.ts).
    t.sql.run("INSERT OR REPLACE INTO meta (key, value) VALUES (?, '0')", `welcomed:${kip}`);
    t.core.camps.claim(kip, { x: n.x + (n.x > 0 ? -30 : 30), z: n.z + 6, shape: 'dome', colour: '#c06040' });
    for (let left = KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs; left > 0; left -= SIM_CONFIG.tickMs) {
      t.clock.advance(SIM_CONFIG.tickMs);
      t.core.tick();
      await new Promise((r) => setTimeout(r, 0));
    }
    expect(t.core.errands.get('hank')).toEqual(
      expect.objectContaining({ kind: 'visit', leg: 'out', playerId: kip }),
    );
    t.core.leave(kip);
    expect(t.core.deleteMine(kip, HASH)?.leftovers).toEqual([]);
    expect(t.core.errands.all().some((e) => e.playerId === kip)).toBe(false);
    expect(t.core.errands.get('hank')?.leg ?? 'home').toBe('home');
  });
});
