// The Durable Object boundary: identity, admin, migrations, alarms. Game rules are tested in tests/unit.
import { env, exports } from 'cloudflare:workers';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../../server/migrations/index.ts';
import { signIdentity } from '../../server/identity.ts';

const town = () => env.TOWN.get(env.TOWN.idFromName(env.WORLD_NAME));
const get = (path: string, headers: HeadersInit = {}) =>
  exports.default.fetch(new Request(`http://localhost${path}`, { headers }));

describe('worker and identity', () => {
  it('serves the dev page without identity, with security headers', async () => {
    const r = await get('/net');
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Security-Policy')).toContain("script-src 'self'");
  });

  it('requires an identity for the socket and admin', async () => {
    expect((await get('/ws')).status).toBe(400);
    expect((await get('/admin/state')).status).toBe(400);
  });

  it('admin is Azia only', async () => {
    expect((await get('/admin/state?as=kip')).status).toBe(403);
    const r = await get('/admin/state?as=admin');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ spend: { monthBudget: 100 } });
  });

  it("an NPC's relationships page is Azia only; unknown NPCs are 404", async () => {
    expect((await get('/admin/npc/hank?as=kip')).status).toBe(403);
    const r = await get('/admin/npc/hank?as=admin');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ id: 'hank', bonds: [], judgements: [], episodes: [] });
    expect((await get('/admin/npc/nobody?as=admin')).status).toBe(404);
  });

  it('the relationship panel (real values, decision #161) is Azia only', async () => {
    expect((await get('/admin/relationships?as=kip')).status).toBe(403);
    const r = await get('/admin/relationships?as=admin');
    expect(r.status).toBe(200);
    const body = (await r.json()) as { npcs: { npcId: string; players: unknown[] }[] };
    expect(body.npcs.find((n) => n.npcId === 'hank')).toMatchObject({ players: [] });
  });

  it('tests never reach GitHub: mock mode, and no token even if .dev.vars has one', async () => {
    const r = await get('/admin/state?as=admin');
    expect(await r.json()).toMatchObject({ ai: { mode: 'mock' }, filesToGithub: false });
    expect(env.GITHUB_ISSUES_TOKEN ?? '').toBe('');
  });

  it('the DO rejects requests that did not come through the Worker (forged identity)', async () => {
    const forged = new Request('http://localhost/admin/state', {
      headers: { 'X-LH-Identity': 'e30.forged' },
    });
    expect((await town().fetch(forged)).status).toBe(403);
    const wrongKey = await signIdentity(
      new Request('http://localhost/admin/state'),
      { email: 'admin@dev.local', name: 'a' },
      'other-secret',
      Date.now(),
    );
    expect((await town().fetch(wrongKey)).status).toBe(403);
    const stale = await signIdentity(
      new Request('http://localhost/admin/state'),
      { email: 'admin@dev.local', name: 'a' },
      'test-secret-not-real',
      Date.now() - 60_000,
    );
    expect((await town().fetch(stale)).status).toBe(403);
  });

  it('the watchdog (engineering.md §19.10): a stale world raises tick_stalled and gets its alarm back', async () => {
    const stub = town();
    await runInDurableObject(stub, async (_t, state) => {
      state.storage.sql.exec(
        "INSERT OR REPLACE INTO meta (key, value) VALUES ('last_tick_at', ?)",
        String(Date.now() - 10 * 60_000),
      );
      await state.storage.deleteAlarm();
    });
    const req = await signIdentity(
      new Request('https://town.internal/internal/watchdog'),
      { email: 'watchdog@internal', name: 'watchdog' },
      'test-secret-not-real',
      Date.now(),
    );
    const r = await stub.fetch(req);
    expect(await r.json()).toMatchObject({ stale: true });
    expect(await runInDurableObject(stub, (_i, state) => state.storage.getAlarm())).not.toBeNull();
    const alerts = (await (await get('/admin/ops-alerts?as=admin')).json()) as { kind: string }[];
    expect(alerts.map((a) => a.kind)).toContain('tick_stalled');
    expect((await get('/admin/ops-alerts?as=kip')).status).toBe(403);
    // From outside, /internal/ never reaches the town: the Worker serves it as a (missing) static file.
    expect(await (await get('/internal/watchdog?as=admin')).text()).not.toContain('stale');
  });

  it('invite codes (accounts.md §17): Azia only; a code is in its own response and nowhere else', async () => {
    const post = (path: string, body: unknown) =>
      exports.default.fetch(
        new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body) }),
      );
    expect((await post('/admin/invites?as=kip', { label: 'x' })).status).toBe(403);
    expect((await post('/admin/invites?as=admin', {})).status).toBe(400);
    const made = (await (
      await post('/admin/invites?as=admin', { label: 'for Ada', expiresDays: 14 })
    ).json()) as {
      id: string;
      code: string;
    };
    expect(made.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{2}$/);
    const listed = await (await get('/admin/invites?as=admin')).text();
    expect(listed).toContain('for Ada');
    expect(listed).not.toContain(made.code);
    expect(listed).not.toContain(made.code.replace(/-/g, ''));
    const audit = await runInDurableObject(town(), (_t, state) =>
      JSON.stringify(state.storage.sql.exec('SELECT * FROM audit_log').toArray()),
    );
    expect(audit).toContain(made.id);
    expect(audit).not.toContain(made.code.replace(/-/g, '').slice(0, 6));
    // Typed before a new account connects: in the body, never the URL.
    const typed = (code: string) => post('/me/invite?as=Newbie', { code });
    const wrong = await typed('AAAA-AAAA-AA');
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toEqual({ refused: 'invite_invalid' });
    const right = await typed(made.code.toLowerCase());
    expect(right.status).toBe(200);
    expect(right.headers.get('cache-control')).toBe('no-store');
    const del = (path: string) =>
      exports.default.fetch(new Request(`http://localhost${path}`, { method: 'DELETE' }));
    expect((await del(`/admin/invites/${made.id}?as=admin`)).status).toBe(200);
    expect((await del(`/admin/invites/${made.id}?as=admin`)).status).toBe(404);
    expect((await typed(made.code)).status).toBe(400); // revoked: no longer accepted
  });

  it('a WebSocket upgrade works end to end', async () => {
    const r = await get('/ws?as=Kip', { Upgrade: 'websocket' });
    expect(r.status).toBe(101);
    const ws = r.webSocket!;
    ws.accept();
    const got = new Promise<{ type: string }>((res) =>
      ws.addEventListener('message', (e: MessageEvent) => res(JSON.parse(String(e.data)))),
    );
    ws.send(JSON.stringify({ type: 'hello', v: 1, msgId: 'hello-0001', seqAck: 0, name: 'Kip' }));
    expect((await got).type).toBe('welcome');
    ws.close();
  });

  it('only the admin socket is told about the Well-keeper (§14.12a)', async () => {
    const types = async (who: string) => {
      const r = await get(`/ws?as=${who}`, { Upgrade: 'websocket' });
      const ws = r.webSocket!;
      ws.accept();
      const seen: string[] = [];
      ws.addEventListener('message', (e: MessageEvent) =>
        seen.push((JSON.parse(String(e.data)) as { type: string }).type),
      );
      ws.send(JSON.stringify({ type: 'hello', v: 1, msgId: `hello-${who}-01`, seqAck: 0, name: who }));
      await new Promise((res) => setTimeout(res, 150));
      ws.close();
      return seen;
    };
    expect(await types('admin')).toContain('adminWelcome');
    expect(await types('Wren')).not.toContain('adminWelcome');
  });
});

describe('durable object', () => {
  it('migrations ran on start', async () => {
    const v = await runInDurableObject(
      town(),
      (_i, state) =>
        state.storage.sql.exec("SELECT value FROM meta WHERE key = 'schema_version'").one().value,
    );
    expect(v).toBe(String(SCHEMA_VERSION));
  });

  it('the alarm ticks and always reschedules itself', async () => {
    const stub = town();
    await runInDurableObject(stub, () => {}); // construct
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    const next = await runInDurableObject(stub, (_i, state) => state.storage.getAlarm());
    expect(next).toBeGreaterThan(Date.now());
  });
});
