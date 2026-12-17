// Invite codes (accounts.md §17): Access lets anyone with an email in; the town only makes a new account with a valid,
// unused, unexpired code. Single use, labelled with who it's for, revocable. Only the code's hash is kept (the adapter
// hashes; the core never sees a code), and a code is never logged, alerted or stored in the clear.
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

/** Crockford base32: no I, L, O or U, so a code read aloud or copied by hand survives. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** 10 characters: 50 bits. With 5 tries an hour per email, guessing one is hopeless. */
export const INVITE_CHARS = 10;
export const INVITE_TRIES_PER_HOUR = 5;
export const INVITE_LABEL_MAX = 60;
export const INVITE_MAX_DAYS = 90;

/** A new code from random bytes (crypto, in the adapter), shown as XXXX-XXXX-XX. */
export function inviteCode(random: Uint8Array): string {
  if (random.length < INVITE_CHARS) throw new Error('not enough random bytes');
  const chars = [...random.slice(0, INVITE_CHARS)].map((b) => ALPHABET[b % 32]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}

/** What a player typed, as the canonical code (case, spaces and dashes ignored; O→0, I/L→1), or null. */
export function normaliseInvite(typed: string): string | null {
  const s = typed.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return s.length === INVITE_CHARS && [...s].every((c) => ALPHABET.includes(c)) ? s : null;
}

export type InviteRefusal = 'invite_needed' | 'invite_invalid' | 'invite_wait';

export interface InviteRow {
  id: string;
  label: string;
  createdAt: number;
  expiresAt: number | null;
  usedAt: number | null;
  usedBy: string | null;
  revokedAt: number | null;
}

export class Invites {
  /** Failed tries per email (memory only: a restart forgets, and 50 bits don't need more). */
  private readonly fails = new Map<string, number[]>();

  constructor(private readonly d: { sql: Sql; clock: Clock }) {}

  add(id: string, codeHash: string, label: string, expiresDays: number | null): void {
    const now = this.d.clock.now();
    this.d.sql.run(
      'INSERT INTO invites (id, code_hash, label, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
      id,
      codeHash,
      label.replace(/\s+/g, ' ').trim().slice(0, INVITE_LABEL_MAX),
      now,
      expiresDays === null ? null : now + Math.min(expiresDays, INVITE_MAX_DAYS) * 86_400_000,
    );
  }

  /** For Azia's admin view, newest first; "used by" is the settler's name (never an email). */
  list(): InviteRow[] {
    return this.d.sql
      .all<{
        id: string;
        label: string;
        created_at: number;
        expires_at: number | null;
        used_at: number | null;
        name: string | null;
        revoked_at: number | null;
      }>(
        `SELECT i.id, i.label, i.created_at, i.expires_at, i.used_at, p.name, i.revoked_at
         FROM invites i LEFT JOIN players p ON p.id = i.player_id ORDER BY i.created_at DESC`,
      )
      .map((r) => ({
        id: r.id,
        label: r.label,
        createdAt: r.created_at,
        expiresAt: r.expires_at,
        usedAt: r.used_at,
        usedBy: r.used_at === null ? null : (r.name ?? 'a drifter'),
        revokedAt: r.revoked_at,
      }));
  }

  /** Revoke an unused code. False when it's unknown, used or revoked already. */
  revoke(id: string): boolean {
    const had = this.d.sql.one(
      'SELECT 1 AS x FROM invites WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL',
      id,
    );
    if (had) this.d.sql.run('UPDATE invites SET revoked_at = ? WHERE id = ?', this.d.clock.now(), id);
    return !!had;
  }

  /**
   * Check a code for a new account (inside the transaction that makes it): the invite's id to mark used, or why not.
   * Too many wrong tries from one email in an hour: wait, without even checking.
   */
  check(email: string, codeHash: string | null): { id: string } | { refused: InviteRefusal } {
    const now = this.d.clock.now();
    const tries = (this.fails.get(email) ?? []).filter((t) => now - t < 3_600_000);
    this.fails.set(email, tries);
    if (tries.length >= INVITE_TRIES_PER_HOUR) return { refused: 'invite_wait' };
    if (codeHash === null) return { refused: 'invite_needed' };
    const row = this.d.sql.one<{ id: string }>(
      `SELECT id FROM invites WHERE code_hash = ? AND used_at IS NULL AND revoked_at IS NULL
       AND (expires_at IS NULL OR expires_at > ?)`,
      codeHash,
      now,
    );
    if (row) return row;
    tries.push(now);
    return { refused: 'invite_invalid' };
  }

  use(id: string, playerId: string): void {
    this.d.sql.run(
      'UPDATE invites SET used_at = ?, player_id = ? WHERE id = ?',
      this.d.clock.now(),
      playerId,
      id,
    );
  }
}
