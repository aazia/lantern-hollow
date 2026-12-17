// §15: dev identities (?as=<name>, ?as=admin included) only where they can't be reached by strangers: a local address,
// or behind the staging password gate. A Worker deployed by mistake from the dev config gets no identities at all.
import { describe, expect, it } from 'vitest';
import type { Env } from '../../server/env.ts';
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

  it('work behind the staging password gate', async () => {
    const r = await identify(
      at('https://lantern-hollow-staging.aziiia.workers.dev/ws?as=Kip'),
      env({ STAGING_PASSWORD: 'set' }),
    );
    expect(r).toMatchObject({ ok: true, identity: { name: 'Kip' } });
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
