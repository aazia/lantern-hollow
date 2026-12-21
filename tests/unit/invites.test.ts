// Invite codes (accounts.md §17): typed before connecting (POST /me/invite, a body, never a URL), held for that email
// for a few minutes, then used by the account the socket makes. One code, one account; existing accounts never need
// one; wrong tries are limited per email; nothing is stored for a refusal; a deleted account's invite stays used.
import { describe, expect, it } from 'vitest';
import {
  INVITE_HOLD_MS,
  INVITE_TRIES_PER_HOUR,
  inviteCode,
  normaliseInvite,
} from '../../server/core/invites.ts';
import { inviteHash } from '../../server/invite-hash.ts';
import { makeTown, reply } from './harness.ts';

const town = (invites = true) =>
  makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }), invites });
type Town = ReturnType<typeof town>;
const players = (t: Town) => t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM players')!.n;
/** Type a code, then connect: the two steps a new account takes. */
const join = (t: Town, email: string, hash: string | null, adult = true) => {
  const c = t.core.invites.claim(email, hash);
  return 'refused' in c ? c : t.core.connect(email, email.split('@')[0] as string, adult);
};
const made = (r: ReturnType<typeof join>) => 'playerId' in r;

describe('codes', () => {
  it('ten Crockford characters as XXXX-XXXX-XX; typing is forgiving', async () => {
    const code = inviteCode(new Uint8Array([0, 1, 2, 31, 32, 63, 100, 200, 255, 7]));
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$/);
    expect(normaliseInvite(code.toLowerCase().replace(/-/g, ' '))).toBe(code.replace(/-/g, ''));
    expect(normaliseInvite('O1IL-abcd-ef')).toBe('0111ABCDEF');
    expect(normaliseInvite('too-short')).toBeNull();
    expect(normaliseInvite('UUUU-UUUU-UU')).toBeNull(); // U is not in the alphabet
    expect(await inviteHash('abcd-efgh-jk')).toBe(await inviteHash('ABCDEFGHJK'));
    expect(await inviteHash('nonsense')).toBeNull();
    expect(await inviteHash(null)).toBeNull();
  });
});

describe('a new account needs an invite', () => {
  it('none, or a wrong one: refused, and nothing is stored', () => {
    const t = town();
    expect(t.core.connect('kip@test', 'kip', true)).toEqual({ refused: 'invite_needed' });
    expect(join(t, 'kip@test', null)).toEqual({ refused: 'invite_invalid' });
    expect(join(t, 'kip@test', 'h-wrong')).toEqual({ refused: 'invite_invalid' });
    expect(players(t)).toBe(0);
  });

  it('a valid code makes one account, once; the admin list shows who by settler name, never email', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', '  for   Kip ', null);
    expect(made(join(t, 'kip@test', 'h-a'))).toBe(true);
    expect(join(t, 'ada@test', 'h-a')).toEqual({ refused: 'invite_invalid' });
    const [row] = t.core.invites.list();
    expect(row).toMatchObject({ id: 'inv_a', label: 'for Kip', usedBy: 'kip' });
    expect(JSON.stringify(t.core.invites.list())).not.toContain('kip@test');
    expect(t.sql.one<{ r: string | null }>('SELECT reserved_for AS r FROM invites')!.r).toBeNull();
    // Coming back never needs a code, and typing one then holds nothing.
    expect(made(t.core.connect('kip@test', 'kip', true))).toBe(true);
    expect(t.core.invites.claim('kip@test', 'h-anything')).toEqual({ ok: true });
  });

  it('a held code is only for the email that typed it, and only for a while', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    expect(t.core.invites.claim('kip@test', 'h-a')).toEqual({ ok: true });
    expect(t.core.invites.claim('ada@test', 'h-a')).toEqual({ refused: 'invite_invalid' });
    expect(t.core.connect('ada@test', 'ada', true)).toEqual({ refused: 'invite_needed' });
    t.clock.advance(INVITE_HOLD_MS + 1);
    expect(t.core.connect('kip@test', 'kip', true)).toEqual({ refused: 'invite_needed' });
    expect(made(join(t, 'ada@test', 'h-a'))).toBe(true); // the hold lapsed: anyone with the code
  });

  it('adults first: no 18+ makes nothing and leaves the code unused', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    expect(join(t, 'kip@test', 'h-a', false)).toEqual({ refused: 'adults_only' });
    expect(t.core.invites.list()[0]!.usedAt).toBeNull();
    expect(players(t)).toBe(0);
  });

  it('expired or revoked codes are refused; a used one cannot be revoked', () => {
    const t = town();
    t.core.invites.add('inv_e', 'h-e', 'expires', 1);
    t.core.invites.add('inv_r', 'h-r', 'revoked', null);
    t.core.invites.add('inv_u', 'h-u', 'used', null);
    expect(t.core.invites.revoke('inv_r')).toBe(true);
    expect(t.core.invites.revoke('inv_r')).toBe(false);
    join(t, 'u@test', 'h-u');
    expect(t.core.invites.revoke('inv_u')).toBe(false);
    t.clock.advance(86_400_000 + 1);
    expect(join(t, 'e@test', 'h-e')).toEqual({ refused: 'invite_invalid' });
    expect(join(t, 'r@test', 'h-r')).toEqual({ refused: 'invite_invalid' });
  });

  it('too many wrong tries from one email: wait (and when), even with a good code', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    const first = t.clock.now();
    for (let i = 0; i < INVITE_TRIES_PER_HOUR; i++) {
      expect(join(t, 'kip@test', `h-guess-${i}`)).toEqual({ refused: 'invite_invalid' });
      t.clock.advance(1_000);
    }
    expect(join(t, 'kip@test', 'h-a')).toEqual({ refused: 'invite_wait', retryAt: first + 3_600_000 });
    expect(made(join(t, 'ada@test', 'h-a'))).toBe(true); // others aren't held up
    t.core.invites.add('inv_b', 'h-b', 'for Kip again', null);
    t.clock.advance(3_600_000);
    expect(made(join(t, 'kip@test', 'h-b'))).toBe(true);
  });

  it('with invites off (dev, tests, the gated preview) no code is needed', () => {
    const t = town(false);
    expect(made(t.core.connect('kip@test', 'kip', true))).toBe(true);
  });

  it('deleting the account keeps the invite used, linked to no one', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    const r = join(t, 'kip@test', 'h-a');
    if (!('playerId' in r)) throw new Error('no account');
    expect(t.core.deleteMine(r.playerId, 'f'.repeat(64))?.leftovers).toEqual([]);
    expect(t.core.invites.list()[0]).toMatchObject({ usedBy: 'a drifter' });
    expect(join(t, 'kip@test', 'h-a')).toEqual({ refused: 'invite_invalid' });
  });
});
