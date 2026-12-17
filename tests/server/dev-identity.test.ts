// §15: dev identities (?as=<name>, ?as=admin included) only where they can't be reached by strangers: a local address,
// or behind the staging password gate. A Worker deployed by mistake from the dev config gets no identities at all.
import { describe, expect, it } from 'vitest';
import type { Env } from '../../server/env.ts';
import { gate } from '../../server/gate.ts';
import { identify } from '../../server/identity.ts';

const env = (more: Partial<Env> = {}): Env => ({ DEV_IDENTITY: 'true', ...more }) as Env;
const at = (url: string) => new Request(url);

describe('dev identities', () => {
  it('work on localhost, 127.0.0.1 and [::1]', async () => {
    for (const host of ['http://localhost:8787', 'http://127.0.0.1:8788', 'http://[::1]:8787']) {
      const r = await identify(at(`${host}/admin/state?as=admin`), env());
      expect(r).toEqual({ ok: true, identity: { email: 'admin@dev.local', name: 'admin' } });
    }
  });

  it('are refused on a public address with no gate (a bare deploy of the dev config)', async () => {
    for (const url of [
      'https://lantern-hollow-dev.aziiia.workers.dev/admin/state?as=admin',
      'https://localhost.evil.example/ws?as=admin',
      'http://127.0.0.1.nip.io/ws?as=admin',
    ]) {
      const r = await identify(at(url), env());
      expect(r).toMatchObject({ ok: false, status: 403 });
    }
  });

  it('a bare request (no gate, not localhost) with ?as=admin gets 403', async () => {
    const r = await identify(at('https://lantern-hollow-dev.aziiia.workers.dev/admin/state?as=admin'), env());
    expect(r).toEqual({
      ok: false,
      status: 403,
      reason: 'dev identity is for local and gated previews only',
    });
  });

  it('work behind the staging gate only for a request that passed it (its cookie), not because the gate exists', async () => {
    const staging = 'https://lantern-hollow-staging.aziiia.workers.dev/ws?as=Kip';
    const e = env({ STAGING_PASSWORD: 'reed' });
    // The real cookie: what the gate sets after the password is typed.
    const typed = await gate(
      new Request('https://lantern-hollow-staging.aziiia.workers.dev/__gate', {
        method: 'POST',
        body: new URLSearchParams({ password: 'reed' }),
      }),
      e,
    );
    const cookie = (typed?.headers.get('Set-Cookie') ?? '').split(';')[0] ?? '';
    expect(cookie).toMatch(/^lh_gate=/);
    expect(await identify(new Request(staging, { headers: { Cookie: cookie } }), e)).toMatchObject({
      ok: true,
      identity: { name: 'Kip' },
    });
    expect(await identify(at(staging), e)).toMatchObject({ ok: false, status: 403 });
    expect(await identify(new Request(staging, { headers: { Cookie: 'lh_gate=forged' } }), e)).toMatchObject({
      ok: false,
      status: 403,
    });
  });

  it('a Host header cannot fake a local address (only the URL the platform gives counts)', async () => {
    const r = await identify(
      new Request('https://lantern-hollow-dev.aziiia.workers.dev/ws?as=admin', {
        headers: { Host: 'localhost' },
      }),
      env(),
    );
    expect(r).toMatchObject({ ok: false, status: 403 });
  });
});
