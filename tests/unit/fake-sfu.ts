// A media server that only keeps books (plan A tests): sessions, published tracks, what each session receives.
import { SfuError, type PulledTrack, type PullResult, type Sfu } from '../../server/core/voice-sfu.ts';

export class FakeSfu implements Sfu {
  sessions = new Set<string>();
  /** session -> published track names. */
  published = new Map<string, string[]>();
  /** receiving session -> mid -> "speakerSession/trackName". */
  received = new Map<string, Map<string, string>>();
  calls: string[] = [];
  down = false;
  private n = 0;

  private check(): void {
    if (this.down) throw new SfuError('down', 502);
  }
  async newSession() {
    this.check();
    const sessionId = `s${++this.n}`;
    this.sessions.add(sessionId);
    return { sessionId };
  }
  async push(sessionId: string, _offer: string, _mid: string, trackName: string) {
    this.check();
    this.calls.push(`push ${sessionId} ${trackName}`);
    this.published.set(sessionId, [...(this.published.get(sessionId) ?? []), trackName]);
    return { answer: 'answer-sdp-0123456789' };
  }
  async pull(sessionId: string, tracks: readonly PulledTrack[]): Promise<PullResult> {
    this.check();
    const rx = this.received.get(sessionId) ?? new Map<string, string>();
    this.received.set(sessionId, rx);
    const out = tracks.map((t) => {
      if (!this.published.get(t.speakerSession)?.includes(t.trackName)) return { error: 'no such track' };
      const mid = String(rx.size);
      rx.set(mid, `${t.speakerSession}/${t.trackName}`);
      return { mid };
    });
    this.calls.push(`pull ${sessionId} ${tracks.length}`);
    return { offer: 'offer-sdp-0123456789', tracks: out, requiresImmediateRenegotiation: false };
  }
  async renegotiate(sessionId: string) {
    this.check();
    this.calls.push(`renegotiate ${sessionId}`);
  }
  async close(sessionId: string, mids: readonly string[]) {
    this.check();
    this.calls.push(`close ${sessionId} ${mids.join(',')}`);
    for (const m of mids) this.received.get(sessionId)?.delete(m);
  }
  async iceServers() {
    this.check();
    return [
      { urls: ['stun:stun.example:3478'] },
      { urls: ['turn:turn.example:3478'], username: 'u', credential: 'c' },
    ];
  }
}
