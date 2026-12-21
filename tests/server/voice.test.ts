// The voice routes at the Worker boundary (plan A2/A4): identity first, off by default, the microphone allowed for the
// page only, and Azia-only voice moderation.
import { exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

const call = (path: string, init: RequestInit = {}) =>
  exports.default.fetch(new Request(`http://localhost${path}`, init));
const post = (path: string, body: unknown) =>
  call(path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

describe('voice at the edge', () => {
  it('needs an identity, and is off here (no VOICE var, no secrets)', async () => {
    expect((await post('/voice/start', {})).status).toBe(400);
    const r = await post('/voice/start?as=kip', {});
    expect(r.status).toBe(404);
    expect(await r.json()).toMatchObject({ reason: 'voice is off' });
  });

  it('the page may use the microphone (and only the page); camera and location stay off', async () => {
    const r = await call('/net');
    expect(r.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(self), geolocation=()');
  });

  it('voice moderation is Azia only', async () => {
    expect((await post('/admin/voice/ban?as=kip', { playerId: 'x' })).status).toBe(403);
    expect((await post('/admin/voice/ban?as=admin', { playerId: 'nobody' })).status).toBe(404);
    expect((await post('/admin/voice/ban?as=admin', { hours: 2 })).status).toBe(400);
    expect((await call('/admin/voice/log?as=kip&player=x')).status).toBe(403);
  });
});
