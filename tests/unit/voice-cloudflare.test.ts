// The Cloudflare adapter (plan A2) against a stand-in fetch: the right paths and bodies, the secret only in the
// Authorization header, and errors turned into refusals. No network.
import { describe, expect, it } from 'vitest';
import { cloudflareSfu } from '../../server/voice/cloudflare.ts';
import { SfuError } from '../../server/core/voice-sfu.ts';

const ENV = {
  CF_REALTIME_APP_ID: 'app1',
  CF_REALTIME_APP_SECRET: 'sekrit-app',
  CF_TURN_KEY_ID: 'key1',
  CF_TURN_KEY_TOKEN: 'sekrit-turn',
};

function stub(answers: Record<string, { status?: number; body: unknown }>) {
  const seen: { method: string; url: string; auth: string; body: unknown }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname;
    seen.push({
      method: init.method ?? 'GET',
      url: path,
      auth: (init.headers as Record<string, string>).authorization ?? '',
      body: init.body ? JSON.parse(init.body as string) : undefined,
    });
    const a = answers[`${init.method} ${path}`] ?? { status: 404, body: {} };
    return new Response(JSON.stringify(a.body), { status: a.status ?? 200 });
  }) as unknown as typeof fetch;
  return { fetcher, seen };
}

describe('the Cloudflare adapter', () => {
  it('is null unless all four secrets are set', () => {
    expect(cloudflareSfu({ ...ENV, CF_TURN_KEY_TOKEN: '' })).toBeNull();
    expect(cloudflareSfu({})).toBeNull();
  });

  it('session, publish, pull, answer, close: paths, bodies, and the secret only as a bearer', async () => {
    const { fetcher, seen } = stub({
      'POST /v1/apps/app1/sessions/new': { body: { sessionId: 'S1' } },
      'POST /v1/apps/app1/sessions/S1/tracks/new': {
        body: {
          sessionDescription: { type: 'answer', sdp: 'ANS' },
          tracks: [{ mid: '3', trackName: 'voice' }],
          requiresImmediateRenegotiation: false,
        },
      },
      'PUT /v1/apps/app1/sessions/S1/renegotiate': { body: {} },
      'PUT /v1/apps/app1/sessions/S1/tracks/close': { body: {} },
      'POST /v1/turn/keys/key1/credentials/generate-ice-servers': {
        status: 201,
        body: { iceServers: [{ urls: ['turn:t'], username: 'u', credential: 'c' }] },
      },
    });
    const sfu = cloudflareSfu(ENV, fetcher)!;
    expect(await sfu.newSession()).toEqual({ sessionId: 'S1' });
    expect(await sfu.push('S1', 'OFFER', '0', 'voice')).toEqual({ answer: 'ANS' });
    const pulled = await sfu.pull('S1', [{ speakerSession: 'S9', trackName: 'voice' }]);
    expect(pulled.tracks).toEqual([{ mid: '3' }]);
    await sfu.renegotiate('S1', 'MYANS');
    await sfu.close('S1', ['3']);
    expect((await sfu.iceServers())[0]).toMatchObject({ username: 'u' });
    const push = seen.find(
      (s) => (s.body as { tracks?: { location: string }[] })?.tracks?.[0]?.location === 'local',
    )!;
    expect(push.body).toMatchObject({
      sessionDescription: { type: 'offer', sdp: 'OFFER' },
      tracks: [{ mid: '0', trackName: 'voice' }],
    });
    expect(seen.find((s) => s.url.endsWith('/tracks/close'))!.body).toMatchObject({ force: true });
    expect(seen.filter((s) => s.url.includes('/apps/')).every((s) => s.auth === 'Bearer sekrit-app')).toBe(
      true,
    );
    expect(seen.filter((s) => s.url.includes('/turn/')).every((s) => s.auth === 'Bearer sekrit-turn')).toBe(
      true,
    );
    // the secret is never in a url or a body
    expect(JSON.stringify(seen.map((s) => [s.url, s.body]))).not.toContain('sekrit');
  });

  it('a refused track or an HTTP error is an SfuError', async () => {
    const { fetcher } = stub({
      'POST /v1/apps/app1/sessions/new': { status: 500, body: {} },
      'POST /v1/apps/app1/sessions/S1/tracks/new': {
        body: { sessionDescription: { type: 'answer', sdp: 'A' }, tracks: [{ errorCode: 'bad' }] },
      },
    });
    const sfu = cloudflareSfu(ENV, fetcher)!;
    await expect(sfu.newSession()).rejects.toBeInstanceOf(SfuError);
    await expect(sfu.push('S1', 'O', '0', 'voice')).rejects.toBeInstanceOf(SfuError);
  });
});
