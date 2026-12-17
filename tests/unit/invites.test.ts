// Invite codes (accounts.md §17): a new account needs a valid, unused, unexpired, unrevoked code; one code makes one
// account; existing accounts never need one; wrong tries are limited per email; nothing is stored for a refusal; a
// deleted account's invite stays used and unlinked.
import { describe, expect, it } from 'vitest';
import { INVITE_TRIES_PER_HOUR, inviteCode, normaliseInvite } from '../../server/core/invites.ts';
import { inviteHash } from '../../server/invite-hash.ts';
import { makeTown, reply } from './harness.ts';

const town = (invites = true) =>
  makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }), invites });
const players = (t: ReturnType<typeof town>) =>
  t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM players')!.n;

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
    expect(t.core.connect('kip@test', 'Kip', true, null)).toEqual({ refused: 'invite_needed' });
    expect(t.core.connect('kip@test', 'Kip', true, 'h-wrong')).toEqual({ refused: 'invite_invalid' });
    expect(players(t)).toBe(0);
  });

  it('a valid code makes one account, once; the admin list shows who by settler name, never email', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', '  for   Kip ', null);
    const kip = t.core.connect('kip@test', 'Kip', true, 'h-a');
    expect('playerId' in kip).toBe(true);
    expect(t.core.connect('ada@test', 'Ada', true, 'h-a')).toEqual({ refused: 'invite_invalid' });
    const [row] = t.core.invites.list();
    expect(row).toMatchObject({ id: 'inv_a', label: 'for Kip', usedBy: 'Kip' });
    expect(JSON.stringify(t.core.invites.list())).not.toContain('kip@test');
    // Coming back never needs a code.
    expect('playerId' in t.core.connect('kip@test', 'Kip', true, null)).toBe(true);
  });

  it('adults first: no 18+ is refused before any code is looked at', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    expect(t.core.connect('kip@test', 'Kip', false, 'h-a')).toEqual({ refused: 'adults_only' });
    expect(t.core.invites.list()[0]!.usedAt).toBeNull();
  });

  it('expired or revoked codes are refused; a used one cannot be revoked', () => {
    const t = town();
    t.core.invites.add('inv_e', 'h-e', 'expires', 1);
    t.core.invites.add('inv_r', 'h-r', 'revoked', null);
    t.core.invites.add('inv_u', 'h-u', 'used', null);
    expect(t.core.invites.revoke('inv_r')).toBe(true);
    expect(t.core.invites.revoke('inv_r')).toBe(false);
    t.core.connect('u@test', 'U', true, 'h-u');
    expect(t.core.invites.revoke('inv_u')).toBe(false);
    t.clock.advance(86_400_000 + 1);
    expect(t.core.connect('e@test', 'E', true, 'h-e')).toEqual({ refused: 'invite_invalid' });
    expect(t.core.connect('r@test', 'R', true, 'h-r')).toEqual({ refused: 'invite_invalid' });
  });

  it('too many wrong tries from one email: wait an hour, even with a good code', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    for (let i = 0; i < INVITE_TRIES_PER_HOUR; i++)
      expect(t.core.connect('kip@test', 'Kip', true, `h-guess-${i}`)).toEqual({ refused: 'invite_invalid' });
    expect(t.core.connect('kip@test', 'Kip', true, 'h-a')).toEqual({ refused: 'invite_wait' });
    expect('playerId' in t.core.connect('ada@test', 'Ada', true, 'h-a')).toBe(true); // others aren't held up
    t.core.invites.add('inv_b', 'h-b', 'for Kip again', null);
    t.clock.advance(3_600_000 + 1);
    expect('playerId' in t.core.connect('kip@test', 'Kip', true, 'h-b')).toBe(true);
  });

  it('with invites off (dev, tests, the gated preview) no code is needed', () => {
    const t = town(false);
    expect('playerId' in t.core.connect('kip@test', 'Kip', true, null)).toBe(true);
  });

  it('deleting the account keeps the invite used, linked to no one', () => {
    const t = town();
    t.core.invites.add('inv_a', 'h-a', 'for Kip', null);
    const r = t.core.connect('kip@test', 'Kip', true, 'h-a');
    if (!('playerId' in r)) throw new Error('no account');
    expect(t.core.deleteMine(r.playerId, 'f'.repeat(64))?.leftovers).toEqual([]);
    expect(t.core.invites.list()[0]).toMatchObject({ usedBy: 'a drifter' });
    expect(t.core.connect('kip@test', 'Kip', true, 'h-a')).toEqual({ refused: 'invite_invalid' });
  });
});
