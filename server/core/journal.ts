// The journal store (arcs.md §6.1): one journal per player, from their writing buddy; drafts and shared pieces; the
// buddy's daily prompts. The text is the player's own: it is stored, sent back to them, exported and deleted, and
// nothing else. Drafts are never read by AI or code, never logged (Azia, 2026-12-16).
import type { ServerMessage } from '../../shared/messages.ts';
import { JOURNAL } from '../../src/sim/journal.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';
import type { JournalBank } from '../../shared/journal.ts';
import { pickPrompt } from '../../src/sim/journal.ts';

export type JournalView = Extract<ServerMessage, { type: 'journal' }>['journal'];
export type JournalRefusal = 'no_journal' | 'not_found' | 'too_many' | 'already_shared' | 'empty' | 'not_now';

export class JournalStore {
  constructor(private readonly d: { sql: Sql; clock: Clock; nameOf: (npcId: string) => string }) {}

  buddyOf(playerId: string): string | null {
    return (
      this.d.sql.one<{ buddy_npc: string }>('SELECT buddy_npc FROM journals WHERE player_id = ?', playerId)
        ?.buddy_npc ?? null
    );
  }

  /** The journal for its owner, or null if they have none yet. */
  view(playerId: string): JournalView | null {
    const { sql } = this.d;
    const buddy = this.buddyOf(playerId);
    if (!buddy) return null;
    const prompt = sql.one<{ id: string; npc_id: string; day_key: string; text: string; status: string }>(
      "SELECT id, npc_id, day_key, text, status FROM journal_prompts WHERE player_id = ? AND status = 'pending' ORDER BY day_key DESC LIMIT 1",
      playerId,
    );
    const entries = sql
      .all<{
        id: string;
        title: string;
        body: string;
        prompt_id: string | null;
        shared_at: number | null;
        response: string | null;
        created_at: number;
        updated_at: number;
      }>(
        'SELECT id, title, body, prompt_id, shared_at, response, created_at, updated_at FROM journal_entries WHERE player_id = ? ORDER BY created_at',
        playerId,
      )
      .map((e) => ({
        id: e.id,
        title: e.title,
        body: e.body,
        promptId: e.prompt_id,
        sharedAt: e.shared_at,
        response: e.response,
        createdAt: e.created_at,
        updatedAt: e.updated_at,
      }));
    return {
      buddy: { npcId: buddy, name: this.d.nameOf(buddy) },
      prompt: prompt
        ? { id: prompt.id, npcId: prompt.npc_id, dayKey: prompt.day_key, text: prompt.text }
        : null,
      entries,
    };
  }

  /**
   * Today's prompt from their buddy (J3), made the first time it's asked for on a New York day: yesterday's pending
   * prompt lapses, and a fresh one comes from the buddy's bank (pickPrompt). Nothing if they have no journal.
   */
  ensurePrompt(playerId: string, bank: JournalBank | undefined, dayKey: string, r: number): void {
    const { sql, clock } = this.d;
    const buddy = this.buddyOf(playerId);
    if (!buddy || !bank || bank.id !== buddy) return;
    if (sql.one('SELECT 1 AS x FROM journal_prompts WHERE player_id = ? AND day_key = ?', playerId, dayKey))
      return;
    const now = clock.now();
    const recent = sql
      .all<{ i: number | null }>(
        'SELECT bank_index AS i FROM journal_prompts WHERE player_id = ? AND npc_id = ? AND created_at >= ? ORDER BY created_at DESC',
        playerId,
        buddy,
        now - JOURNAL.noRepeatDays * 86_400_000,
      )
      .flatMap((x) => (x.i === null ? [] : [x.i]));
    const i = pickPrompt(bank.prompts.length, recent, r);
    sql.run(
      "UPDATE journal_prompts SET status = 'lapsed' WHERE player_id = ? AND status = 'pending'",
      playerId,
    );
    sql.run(
      'INSERT INTO journal_prompts (id, player_id, npc_id, day_key, bank_index, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      `jp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      playerId,
      buddy,
      dayKey,
      i,
      bank.prompts[i]?.text ?? '',
      now,
    );
  }

  /** Give the journal: this NPC becomes their writing buddy, for good. False if they already have one. */
  give(playerId: string, npcId: string): boolean {
    if (this.buddyOf(playerId)) return false;
    this.d.sql.run(
      'INSERT INTO journals (player_id, buddy_npc, given_at) VALUES (?, ?, ?)',
      playerId,
      npcId,
      this.d.clock.now(),
    );
    return true;
  }

  /** Save a draft: a new entry (no id) or an edit of one of theirs. A shared piece can't be edited. */
  save(
    playerId: string,
    entry: { entryId?: string | undefined; title: string; body: string; promptId?: string | undefined },
  ): { entryId: string; updatedAt: number } | { error: JournalRefusal } {
    const { sql, clock } = this.d;
    if (!this.buddyOf(playerId)) return { error: 'no_journal' };
    const now = clock.now();
    if (entry.entryId) {
      const mine = sql.one<{ shared_at: number | null }>(
        'SELECT shared_at FROM journal_entries WHERE id = ? AND player_id = ?',
        entry.entryId,
        playerId,
      );
      if (!mine || mine.shared_at !== null) return { error: 'not_found' };
      sql.run(
        'UPDATE journal_entries SET title = ?, body = ?, updated_at = ? WHERE id = ? AND player_id = ?',
        entry.title,
        entry.body,
        now,
        entry.entryId,
        playerId,
      );
      return { entryId: entry.entryId, updatedAt: now };
    }
    const n =
      sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM journal_entries WHERE player_id = ?', playerId)?.n ??
      0;
    if (n >= JOURNAL.entriesMax) return { error: 'too_many' };
    const promptId =
      entry.promptId &&
      sql.one('SELECT 1 AS x FROM journal_prompts WHERE id = ? AND player_id = ?', entry.promptId, playerId)
        ? entry.promptId
        : null;
    const id = `je_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    sql.run(
      'INSERT INTO journal_entries (id, player_id, title, body, prompt_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      playerId,
      entry.title,
      entry.body,
      promptId,
      now,
      now,
    );
    return { entryId: id, updatedAt: now };
  }

  /**
   * Share one page with the buddy (J4): from now on it is final. The prompt it answers, if any, is answered. The only
   * moment a page leaves its owner's hands: nothing reads a draft (arcs.md §6.1).
   */
  share(
    playerId: string,
    entryId: string,
  ): { sharedAt: number; npcId: string; title: string; body: string } | { error: JournalRefusal } {
    const { sql, clock } = this.d;
    const npcId = this.buddyOf(playerId);
    if (!npcId) return { error: 'no_journal' };
    const e = sql.one<{ title: string; body: string; shared_at: number | null; prompt_id: string | null }>(
      'SELECT title, body, shared_at, prompt_id FROM journal_entries WHERE id = ? AND player_id = ?',
      entryId,
      playerId,
    );
    if (!e) return { error: 'not_found' };
    if (e.shared_at !== null) return { error: 'already_shared' };
    if (!e.body.trim()) return { error: 'empty' };
    const now = clock.now();
    sql.run('UPDATE journal_entries SET shared_at = ? WHERE id = ?', now, entryId);
    if (e.prompt_id)
      sql.run(
        "UPDATE journal_prompts SET status = 'answered' WHERE id = ? AND player_id = ? AND status = 'pending'",
        e.prompt_id,
        playerId,
      );
    return { sharedAt: now, npcId, title: e.title, body: e.body };
  }

  /** A shared page, for the buddy's response (never a draft). */
  sharedPage(
    entryId: string,
  ): { playerId: string; title: string; body: string; response: string | null } | null {
    const e = this.d.sql.one<{ player_id: string; title: string; body: string; response: string | null }>(
      'SELECT player_id, title, body, response FROM journal_entries WHERE id = ? AND shared_at IS NOT NULL',
      entryId,
    );
    return e ? { playerId: e.player_id, title: e.title, body: e.body, response: e.response } : null;
  }

  /** The buddy's words under a shared page (once). */
  respond(entryId: string, text: string): boolean {
    const had = !!this.d.sql.one(
      'SELECT 1 AS x FROM journal_entries WHERE id = ? AND shared_at IS NOT NULL AND response IS NULL',
      entryId,
    );
    if (had) this.d.sql.run('UPDATE journal_entries SET response = ? WHERE id = ?', text, entryId);
    return had;
  }

  /** Shared pages still waiting for the buddy, shared since `since` (the daily sweep, and the buddy's sitWithIt). */
  waiting(since: number, playerId?: string): { id: string; playerId: string; sharedAt: number }[] {
    return this.d.sql
      .all<{ id: string; player_id: string; shared_at: number }>(
        `SELECT id, player_id, shared_at FROM journal_entries WHERE shared_at IS NOT NULL AND response IS NULL
         AND shared_at >= ?${playerId ? ' AND player_id = ?' : ''} ORDER BY shared_at`,
        since,
        ...(playerId ? [playerId] : []),
      )
      .map((r) => ({ id: r.id, playerId: r.player_id, sharedAt: r.shared_at }));
  }

  /** Delete one of their entries (drafts and shared pieces alike: it's their journal). */
  remove(playerId: string, entryId: string): boolean {
    const had = !!this.d.sql.one(
      'SELECT 1 AS x FROM journal_entries WHERE id = ? AND player_id = ?',
      entryId,
      playerId,
    );
    if (had) this.d.sql.run('DELETE FROM journal_entries WHERE id = ? AND player_id = ?', entryId, playerId);
    return had;
  }
}
