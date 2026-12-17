// "Export my data" through the Worker (backend.md §20.10): only for the identity asking, a JSON download, once an hour.
import { exports, env } from 'cloudflare:workers';
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import type { Town } from '../../server/town.ts';

const get = (path: string) => exports.default.fetch(new Request(`http://localhost${path}`));

describe('GET /me/export', () => {
  it('needs an identity, and an account', async () => {
    expect((await get('/me/export')).status).toBe(400);
    expect((await get('/me/export?as=nobody')).status).toBe(404);
  });

  it("is the asker's own data, as a download, at most once an hour", async () => {
    const stub = env.TOWN.get(env.TOWN.idFromName(env.WORLD_NAME));
    await runInDurableObject(stub, (_t: Town, state) => {
      state.storage.sql.exec(
        "INSERT INTO players (id, email, name, x, y, z, rot_y, created_at, last_seen) VALUES ('p_kip', 'kip@dev.local', 'Kip', 0, 0, 0, 0, 1, 1)",
      );
    });
    const r = await get('/me/export?as=Kip');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toMatch(/^attachment; filename="lantern-hollow-/);
    const doc = (await r.json()) as { email: string; tables: { players: { id: string }[] } };
    expect(doc.email).toBe('kip@dev.local');
    expect(doc.tables.players.map((p) => p.id)).toEqual(['p_kip']);
    expect((await get('/me/export?as=Kip')).status).toBe(429);
  });
});
