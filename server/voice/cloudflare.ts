// Cloudflare Realtime SFU over its HTTPS API (plan A2, https://developers.cloudflare.com/realtime/sfu/). The app secret
// and the TURN key live only here, in the Worker's environment: the browser never sees them, it asks our server, which
// asks Cloudflare. Pricing checked 21 Dec 2026: $0.05 per GB of egress after 1,000 GB a month free (SFU and TURN share
// it; TURN is free alongside the SFU; traffic into Cloudflare is free).
import { SfuError, type IceServer, type PullResult, type Sfu } from '../core/voice-sfu.ts';

const BASE = 'https://rtc.live.cloudflare.com/v1';

export type CloudflareVoiceEnv = {
  CF_REALTIME_APP_ID?: string;
  CF_REALTIME_APP_SECRET?: string;
  CF_TURN_KEY_ID?: string;
  CF_TURN_KEY_TOKEN?: string;
};

/** The adapter, or null when the secrets aren't all there (voice stays off, and says so). */
export function cloudflareSfu(env: CloudflareVoiceEnv, fetcher: typeof fetch = fetch): Sfu | null {
  const {
    CF_REALTIME_APP_ID: app,
    CF_REALTIME_APP_SECRET: secret,
    CF_TURN_KEY_ID: key,
    CF_TURN_KEY_TOKEN: token,
  } = env;
  if (!app || !secret || !key || !token) return null;

  async function call<T>(method: string, path: string, bearer: string, body?: unknown): Promise<T> {
    const res = await fetcher(`${BASE}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    if (!res.ok) throw new SfuError(`sfu ${res.status}`, res.status === 406 ? 409 : 502);
    return (text ? JSON.parse(text) : {}) as T;
  }
  const sfu = <T>(method: string, path: string, body?: unknown) =>
    call<T>(method, `/apps/${app}${path}`, secret as string, body);

  type Track = { mid?: string; trackName?: string; errorCode?: string; errorDescription?: string };
  type TracksResponse = {
    sessionDescription?: { type: string; sdp: string };
    tracks?: Track[];
    requiresImmediateRenegotiation?: boolean;
    errorCode?: string;
  };

  return {
    async newSession() {
      const r = await sfu<{ sessionId: string }>('POST', '/sessions/new');
      return { sessionId: r.sessionId };
    },
    async push(sessionId, offerSdp, mid, trackName) {
      const r = await sfu<TracksResponse>('POST', `/sessions/${sessionId}/tracks/new`, {
        sessionDescription: { type: 'offer', sdp: offerSdp },
        tracks: [{ location: 'local', mid, trackName }],
      });
      const bad = r.tracks?.find((t) => t.errorCode);
      if (r.errorCode || bad || !r.sessionDescription) throw new SfuError('sfu refused the track', 502);
      return { answer: r.sessionDescription.sdp };
    },
    async pull(sessionId, tracks): Promise<PullResult> {
      const r = await sfu<TracksResponse>('POST', `/sessions/${sessionId}/tracks/new`, {
        tracks: tracks.map((t) => ({
          location: 'remote',
          sessionId: t.speakerSession,
          trackName: t.trackName,
        })),
      });
      return {
        ...(r.sessionDescription && { offer: r.sessionDescription.sdp }),
        tracks: (r.tracks ?? []).map((t) =>
          t.errorCode || !t.mid ? { error: t.errorDescription ?? t.errorCode ?? 'no track' } : { mid: t.mid },
        ),
        requiresImmediateRenegotiation: r.requiresImmediateRenegotiation === true,
      };
    },
    async renegotiate(sessionId, answerSdp) {
      await sfu('PUT', `/sessions/${sessionId}/renegotiate`, {
        sessionDescription: { type: 'answer', sdp: answerSdp },
      });
    },
    async close(sessionId, mids) {
      if (!mids.length) return;
      await sfu('PUT', `/sessions/${sessionId}/tracks/close`, {
        tracks: mids.map((mid) => ({ mid })),
        force: true,
      });
    },
    async iceServers(): Promise<IceServer[]> {
      const r = await call<{ iceServers: IceServer[] }>(
        'POST',
        `/turn/keys/${key}/credentials/generate-ice-servers`,
        token as string,
        { ttl: 3600 },
      );
      return r.iceServers;
    },
  };
}
