// The journal (arcs.md §6.1), storage and messages (J1): given once by an NPC who becomes the writing buddy; drafts
// saved, edited and deleted by their owner only; a shared piece is final; sent whole, only ever to its owner; in the
// export, gone with the account.
import { describe, expect, it } from 'vitest';
import { ClientMessage, type ServerMessage } from '../../shared/messages.ts';
import { LONG_MESSAGE_TYPES, MAX_LONG_MESSAGE_BYTES, MAX_MESSAGE_BYTES } from '../../shared/protocol.ts';
import { exportAccount } from '../../server/core/account-data.ts';
import { deleteAccount } from '../../server/core/account-delete.ts';
import { JOURNAL } from '../../src/sim/journal.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const town = () =>
  makeTown({ journal: true, busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });

function setup() {
  const t = town();
  const kip = t.join('Kip');
  const wren = t.join('Wren', 2);
  let n = 0;
  const save = (who: string, body: string, entryId?: string, title = '') => {
    const msgId = `j-${n++}`;
    t.core.journalSave(who, {
      type: 'journalSave',
      v: 1,
      msgId,
      seqAck: 0,
      title,
      body,
      ...(entryId && { entryId }),
    });
    return t.sent.find((s) => s.to === who && 'replyTo' in s.m && s.m.replyTo === msgId)?.m;
  };
  const del = (who: string, entryId: string) => {
    const msgId = `d-${n++}`;
    t.core.journalDelete(who, { type: 'journalDelete', v: 1, msgId, seqAck: 0, entryId });
    return t.sent.find((s) => s.to === who && 'replyTo' in s.m && s.m.replyTo === msgId)?.m;
  };
  const journal = (who: string) =>
    (t.sent.filter((s) => s.m.type === 'journal' && s.to === who).at(-1)?.m as Of<'journal'> | undefined)
      ?.journal;
  return { ...t, kip, wren, save, del, journal };
}

describe('journal storage (J1)', () => {
  it('no journal yet: saving is refused and nothing is sent', () => {
    const t = setup();
    expect(t.save(t.kip, 'a first line')).toEqual(
      expect.objectContaining({ code: 'journal_refused', reason: 'no_journal' }),
    );
    expect(t.journal(t.kip)).toBeUndefined();
  });

  it('given once; the buddy is that NPC for good', () => {
    const t = setup();
    expect(t.core.journal.give(t.kip, 'hank')).toBe(true);
    expect(t.core.journal.give(t.kip, 'simone')).toBe(false);
    t.core.sendJournal(t.kip);
    expect(t.journal(t.kip)).toEqual({
      buddy: { npcId: 'hank', name: 'Hank Walden' },
      prompt: expect.objectContaining({ npcId: 'hank' }), // today's (J3)
      entries: [],
    });
  });

  it('save, edit, delete: their own entries only, sent whole to them alone', () => {
    const t = setup();
    t.core.journal.give(t.kip, 'hank');
    t.core.journal.give(t.wren, 'hank');
    const saved = t.save(t.kip, 'the river was loud tonight', undefined, 'River') as Of<'journalSaved'>;
    expect(saved).toEqual(
      expect.objectContaining({ type: 'journalSaved', entryId: expect.stringMatching(/^je_/) }),
    );
    expect(t.journal(t.kip)?.entries).toEqual([
      expect.objectContaining({
        id: saved.entryId,
        title: 'River',
        body: 'the river was loud tonight',
        sharedAt: null,
      }),
    ]);
    expect(t.save(t.kip, 'the river was quiet tonight', saved.entryId)).toEqual(
      expect.objectContaining({ entryId: saved.entryId }),
    );
    expect(t.journal(t.kip)?.entries.map((e) => e.body)).toEqual(['the river was quiet tonight']);
    // Someone else's entry: not found, unchanged, and never sent to them.
    expect(t.save(t.wren, 'mine now', saved.entryId)).toEqual(
      expect.objectContaining({ reason: 'not_found' }),
    );
    expect(t.del(t.wren, saved.entryId)).toEqual(expect.objectContaining({ reason: 'not_found' }));
    expect(t.journal(t.wren)?.entries ?? []).toEqual([]);
    expect(t.sent.filter((s) => s.m.type === 'journal').every((s) => s.to !== null)).toBe(true);
    // A shared piece is final.
    t.sql.run('UPDATE journal_entries SET shared_at = 1 WHERE id = ?', saved.entryId);
    expect(t.save(t.kip, 'rewrite', saved.entryId)).toEqual(expect.objectContaining({ reason: 'not_found' }));
    expect(t.del(t.kip, saved.entryId)).toBeUndefined(); // deleted: a fresh journal, no error
    expect(t.journal(t.kip)?.entries).toEqual([]);
  });

  it('a cap on how many entries a journal keeps', () => {
    const t = setup();
    t.core.journal.give(t.kip, 'hank');
    for (let i = 0; i < JOURNAL.entriesMax; i++)
      t.sql.run(
        "INSERT INTO journal_entries (id, player_id, title, body, created_at, updated_at) VALUES (?, ?, '', 'x', 1, 1)",
        `je_${i}`,
        t.kip,
      );
    expect(t.save(t.kip, 'one more')).toEqual(expect.objectContaining({ reason: 'too_many' }));
  });

  it('in the export; gone with the account', () => {
    const t = setup();
    t.core.journal.give(t.kip, 'hank');
    t.save(t.kip, 'Kip Moss wrote this and nobody read it');
    const email = t.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', t.kip)?.email ?? '';
    const out = exportAccount(t.sql, email, t.clock.now()) as { tables: Record<string, unknown[]> };
    expect(out.tables.journal_entries).toHaveLength(1);
    expect(out.tables.journals).toHaveLength(1);
    expect(deleteAccount(t.sql, email, 'a'.repeat(64), t.clock.now())?.leftovers).toEqual([]);
    expect(t.sql.all('SELECT 1 FROM journal_entries')).toEqual([]);
    expect(t.sql.all('SELECT 1 FROM journals')).toEqual([]);
  });
});

describe('a whole draft fits on the wire', () => {
  it('only journalSave may pass the small cap; a full draft of three-byte characters still fits', () => {
    expect(LONG_MESSAGE_TYPES).toEqual(['journalSave']);
    const m = {
      type: 'journalSave',
      v: 1,
      msgId: 'journal-1',
      seqAck: 0,
      title: 't',
      body: '€'.repeat(JOURNAL.bodyMax),
    };
    expect(ClientMessage.safeParse(m).success).toBe(true);
    const bytes = new TextEncoder().encode(JSON.stringify(m)).length;
    expect(bytes).toBeGreaterThan(MAX_MESSAGE_BYTES);
    expect(bytes).toBeLessThan(MAX_LONG_MESSAGE_BYTES);
    expect(ClientMessage.safeParse({ ...m, body: 'x'.repeat(JOURNAL.bodyMax + 1) }).success).toBe(false);
  });
});

describe('the journal is off for now (Azia, 2026-12-17)', () => {
  it('by default: nothing is sent, no prompt is made, and saves are refused', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Mm.', intent: false }) });
    const kip = t.join('Kip');
    t.core.journal.give(kip, 'hank'); // even with old data, nothing shows
    t.core.sendJournal(kip);
    expect(t.sent.some((s) => s.m.type === 'journal')).toBe(false);
    expect(t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM journal_prompts')?.n).toBe(0);
    t.core.journalSave(kip, { type: 'journalSave', v: 1, msgId: 'off', seqAck: 0, title: 't', body: 'b' });
    expect(t.sent.find((s) => s.m.type === 'error' && s.m.replyTo === 'off')?.m).toMatchObject({
      code: 'journal_refused',
      reason: 'no_journal',
    });
  });
});
