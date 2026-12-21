// What the voice rules need from a media server (plan A2). The real one is Cloudflare Realtime SFU
// (server/voice/cloudflare.ts); tests use a fake. Plain data in and out, no network here.
export type IceServer = { urls: string | string[]; username?: string; credential?: string };

export type PulledTrack = { speakerSession: string; trackName: string };
export type PullResult = {
  /** The SFU's offer for the browser to answer (then /renegotiate), if it made one. */
  offer?: string;
  /** One per requested track, in order: the receiving mid, or why not. */
  tracks: ({ mid: string } | { error: string })[];
  requiresImmediateRenegotiation: boolean;
};

export interface Sfu {
  newSession(): Promise<{ sessionId: string }>;
  /** Publish one local audio track from the browser's offer; returns the SFU's answer. */
  push(sessionId: string, offerSdp: string, mid: string, trackName: string): Promise<{ answer: string }>;
  pull(sessionId: string, tracks: readonly PulledTrack[]): Promise<PullResult>;
  renegotiate(sessionId: string, answerSdp: string): Promise<void>;
  /** Stop receiving (or publishing) these mids. */
  close(sessionId: string, mids: readonly string[]): Promise<void>;
  /** Short-lived STUN and relay credentials for a browser. */
  iceServers(): Promise<IceServer[]>;
}

export class SfuError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
