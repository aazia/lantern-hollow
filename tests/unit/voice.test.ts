// Proximity voice on the client (plan A3), against a fake media server: no network, no microphone, no WebRTC.
import { describe, expect, it } from 'vitest';
import { gainAt, panOf, planHearing, VOICE_FAR_M, VOICE_NEAR_M } from '../../src/voice/rules.ts';
import { VoiceController, type Mic, type Peer, type VoiceDeps } from '../../src/voice/controller.ts';

/** The server's side as far as the client can tell: sessions, who may be pulled, and the order of calls. */
function rig(opts: { allowed?: string[]; micFails?: string } = {}) {
  const calls: { op: string; body: Record<string, unknown> }[] = [];
  const allowed = new Set(opts.allowed ?? []);
  const sent: string[] = [];
  const out = new Map<string, { gain: number; pan: number }>();
  const peers: FakePeer[] = [];
  let mics = 0;
  let nextMid = 1;
  const stopped: Mic[] = [];
  const live: boolean[] = [];

  class FakePeer implements Peer {
    cb: (mid: string, stream: unknown) => void = () => {};
    closed = false;
    answered: string[] = [];
    mic: Mic | null = null;
    async publishOffer(mic: Mic) {
      this.mic = mic;
      return { sdp: 'offer-sdp-0123456789', mid: '0' };
    }
    async setAnswer() {}
    async answerOffer(sdp: string) {
      this.answered.push(sdp);
      // the media server's offer carries the tracks: they arrive as the offer is applied
      for (const mid of sdp.split(':').slice(1)) this.cb(mid, `stream-${mid}`);
      return 'answer-sdp-0123456789';
    }
    async replaceMic(mic: Mic) {
      this.mic = mic;
    }
    onTrack(cb: (mid: string, stream: unknown) => void) {
      this.cb = cb;
    }
    close() {
      this.closed = true;
    }
  }

  const deps: VoiceDeps = {
    async call(op, body) {
      calls.push({ op, body: body as Record<string, unknown> });
      if (op === 'start')
        return {
          status: 200,
          body: { pubSessionId: 'p', subSessionId: 's', iceServers: [{ urls: 'turn:x' }] },
        };
      if (op === 'publish') return { status: 200, body: { answer: 'answer-sdp-0123456789' } };
      if (op === 'pull') {
        const speakers = (body as { speakers: string[] }).speakers;
        if (speakers.some((s) => !allowed.has(s)))
          return { status: 403, body: { reason: 'not within earshot' } };
        const tracks = speakers.map((speaker) => ({ speaker, mid: String(nextMid++) }));
        return {
          status: 200,
          body: { offer: 'offer:' + tracks.map((t) => t.mid).join(':'), tracks, renegotiate: true },
        };
      }
      return { status: 200, body: {} };
    },
    async openMic() {
      if (opts.micFails) throw Object.assign(new Error('no'), { name: opts.micFails });
      mics++;
      const mic: Mic = {
        setLive: (on) => void live.push(on),
        stop: () => void stopped.push(mic),
      };
      return mic;
    },
    peer() {
      const p = new FakePeer();
      peers.push(p);
      return p;
    },
    out: {
      add: (id) => void out.set(id, { gain: 1, pan: 0 }),
      level: (id, gain, pan) => {
        if (out.has(id)) out.set(id, { gain, pan });
      },
      remove: (id) => void out.delete(id),
    },
    sendTalk: (t) => void sent.push(t ? 'talk' : 'stop'),
    sendBlock: (id, b) => void sent.push(`${b ? 'block' : 'unblock'} ${id}`),
  };
  const v = new VoiceController(deps);
  v.onWelcome(true, 'me');
  return { v, calls, sent, out, peers, stopped, live, allowed, mics: () => mics };
}
const ops = (r: { calls: { op: string }[] }) => r.calls.map((c) => c.op);

describe('voice rules', () => {
  it('is loudest up close and silent at the far edge, getting quieter all the way', () => {
    expect(gainAt(0)).toBe(1);
    expect(gainAt(VOICE_NEAR_M)).toBe(1);
    expect(gainAt(VOICE_FAR_M)).toBe(0);
    expect(gainAt(40)).toBe(0);
    let last = 1;
    for (let d = VOICE_NEAR_M; d <= VOICE_FAR_M; d += 0.5) {
      const g = gainAt(d);
      expect(g).toBeLessThanOrEqual(last);
      last = g;
    }
    expect(gainAt(8)).toBeGreaterThan(0.1);
    expect(gainAt(8)).toBeLessThan(0.9);
  });
  it('puts a voice on the side it is on, as you face (yaw 0 faces −z; forward is (−sin, −cos))', () => {
    expect(panOf(5, 0, 0)).toBeGreaterThan(0.5); // to your right
    expect(panOf(-5, 0, 0)).toBeLessThan(-0.5);
    expect(Math.abs(panOf(0, -5, 0))).toBeLessThan(0.01); // dead ahead
    expect(panOf(0, 0.2, 0)).toBe(0); // on top of you
    // turn right (yaw −90°): what was to your right is now behind you, what was ahead is now to your left
    expect(Math.abs(panOf(5, 0, -Math.PI / 2))).toBeLessThan(0.01);
    expect(panOf(0, -5, -Math.PI / 2)).toBeLessThan(-0.5);
  });
  it('plans who to pull and drop, never yourself or someone blocked', () => {
    const plan = planHearing(['me', 'a', 'b', 'c'], new Set(['c', 'd']), new Set(['b']), 'me');
    expect(plan).toEqual({ pull: ['a'], drop: ['d'] });
  });
});

describe('joining voice', () => {
  it('asks for the microphone, then starts and publishes, in that order, and stays quiet until you push to talk', async () => {
    const r = rig();
    expect(r.v.state).toBe('idle');
    expect(await r.v.join(null)).toEqual({ ok: true });
    expect(ops(r)).toEqual(['start', 'publish']);
    expect(r.calls[1]?.body).toEqual({ sdp: 'offer-sdp-0123456789', mid: '0' });
    expect(r.v.state).toBe('on');
    expect(r.live).toEqual([]); // the microphone is closed until the key goes down
  });

  it('does nothing where voice is off, and says so', async () => {
    const r = rig();
    r.v.onWelcome(false, 'me');
    expect(r.v.state).toBe('off');
    await r.v.join(null);
    expect(r.calls).toEqual([]);
    expect(r.mics()).toBe(0);
  });

  it('a refused microphone is not a server call, and leaves you able to try again', async () => {
    const denied = rig({ micFails: 'NotAllowedError' });
    expect(await denied.v.join(null)).toEqual({ ok: false, why: 'denied' });
    expect(denied.calls).toEqual([]);
    expect(denied.v.state).toBe('idle');
    const none = rig({ micFails: 'NotFoundError' });
    expect(await none.v.join(null)).toEqual({ ok: false, why: 'nomic' });
  });

  it('a server that says no (banned, not now) lets the microphone go', async () => {
    const r = rig();
    const d = (r.v as unknown as { d: VoiceDeps }).d;
    (r.v as unknown as { d: VoiceDeps }).d = {
      ...d,
      call: async (op, body) =>
        op === 'start' ? { status: 403, body: { reason: 'voice is closed to you' } } : d.call(op, body),
    };
    expect(await r.v.join(null)).toEqual({ ok: false, why: 'refused', reason: 'voice is closed to you' });
    expect(r.v.state).toBe('idle');
    expect(r.stopped.length).toBe(1);
  });
});

describe('push to talk', () => {
  it('opens the microphone and tells the server only while the key is down, and only once joined', async () => {
    const r = rig();
    r.v.ptt(true); // not joined: nothing
    r.v.ptt(false);
    expect(r.sent).toEqual([]);
    await r.v.join(null);
    r.v.ptt(true);
    r.v.ptt(true); // a held key repeats: still one message
    expect(r.live).toEqual([true]);
    expect(r.sent).toEqual(['talk']);
    expect(r.v.iAmTalking).toBe(true);
    r.v.ptt(false);
    expect(r.live).toEqual([true, false]);
    expect(r.sent).toEqual(['talk', 'stop']);
  });

  it('holding the key while the call is still being made starts talking as soon as it is up', async () => {
    const r = rig();
    const joining = r.v.join(null);
    r.v.ptt(true);
    await joining;
    expect(r.sent).toEqual(['talk']);
  });

  it('leaving while talking stops the talk and lets the microphone go', async () => {
    const r = rig();
    await r.v.join(null);
    r.v.ptt(true);
    await r.v.leave();
    expect(r.sent).toEqual(['talk', 'stop']);
    expect(r.stopped.length).toBe(1);
    expect(ops(r)).toEqual(['start', 'publish', 'leave']);
    expect(r.v.state).toBe('idle');
  });
});

describe('hearing people', () => {
  it('pulls whoever the server says is in earshot, answers the media server, and plays them', async () => {
    const r = rig({ allowed: ['a', 'b'] });
    await r.v.join(null);
    r.v.onVoice(['a', 'b']);
    await Promise.resolve();
    await new Promise((x) => setTimeout(x, 0));
    expect(ops(r)).toEqual(['start', 'publish', 'pull', 'renegotiate']);
    expect(r.calls[2]?.body).toEqual({ speakers: ['a', 'b'] });
    expect(r.calls[3]?.body).toEqual({ which: 'sub', sdp: 'answer-sdp-0123456789' });
    expect([...r.out.keys()].sort()).toEqual(['a', 'b']);
    expect(r.v.hearing().sort()).toEqual(['a', 'b']);
  });

  it('pulls only the new ones, and lets go of those who walk out of earshot', async () => {
    const r = rig({ allowed: ['a', 'b', 'c'] });
    await r.v.join(null);
    r.v.onVoice(['a', 'b']);
    await new Promise((x) => setTimeout(x, 0));
    r.v.onVoice(['b', 'c']);
    await new Promise((x) => setTimeout(x, 0));
    const pulls = r.calls.filter((c) => c.op === 'pull').map((c) => c.body.speakers);
    expect(pulls).toEqual([['a', 'b'], ['c']]);
    expect([...r.out.keys()].sort()).toEqual(['b', 'c']);
  });

  it('never pulls yourself or someone you blocked, and drops them when you block them', async () => {
    const r = rig({ allowed: ['a', 'b', 'me'] });
    await r.v.join(null);
    r.v.onBlocks([{ playerId: 'b', name: 'Bea' }]);
    r.v.onVoice(['me', 'a', 'b']);
    await new Promise((x) => setTimeout(x, 0));
    expect(r.calls.find((c) => c.op === 'pull')?.body).toEqual({ speakers: ['a'] });
    r.v.onBlocks([
      { playerId: 'a', name: 'Ann' },
      { playerId: 'b', name: 'Bea' },
    ]);
    await new Promise((x) => setTimeout(x, 0));
    expect([...r.out.keys()]).toEqual([]);
    expect(r.v.isBlocked('a')).toBe(true);
  });

  it('a pull the server refuses is asked again at the next update, and breaks nothing', async () => {
    const r = rig();
    await r.v.join(null);
    r.v.onVoice(['a']);
    await new Promise((x) => setTimeout(x, 0));
    expect(r.out.size).toBe(0);
    r.allowed.add('a');
    r.v.onVoice(['a']);
    await new Promise((x) => setTimeout(x, 0));
    expect([...r.out.keys()]).toEqual(['a']);
  });

  it('hears nothing before joining', async () => {
    const r = rig({ allowed: ['a'] });
    r.v.onVoice(['a']);
    await new Promise((x) => setTimeout(x, 0));
    expect(r.calls).toEqual([]);
  });

  it('shows who is speaking, and forgets them when they leave earshot', async () => {
    const r = rig({ allowed: ['a'] });
    await r.v.join(null);
    r.v.onVoice(['a']);
    await new Promise((x) => setTimeout(x, 0));
    let changes = 0;
    r.v.onChange = () => changes++;
    r.v.onTalking('a', true);
    r.v.onTalking('a', true); // the same again changes nothing
    expect([...r.v.speaking]).toEqual(['a']);
    expect(changes).toBe(1);
    r.v.onVoice([]);
    await new Promise((x) => setTimeout(x, 0));
    expect([...r.v.speaking]).toEqual([]);
  });
});

describe('how it sounds', () => {
  it('is quieter and leans to the side with distance and direction, and a muted voice is silent', async () => {
    const r = rig({ allowed: ['near', 'far'] });
    await r.v.join(null);
    r.v.onVoice(['near', 'far']);
    await new Promise((x) => setTimeout(x, 0));
    const where: Record<string, { x: number; z: number }> = { near: { x: 2, z: 0 }, far: { x: -10, z: 0 } };
    r.v.update({ x: 0, z: 0, yaw: 0 }, (id) => where[id] ?? null);
    const near = r.out.get('near');
    const far = r.out.get('far');
    expect(near?.gain).toBe(1);
    expect(near?.pan).toBeGreaterThan(0);
    expect(far?.gain).toBeLessThan(0.6);
    expect(far?.pan).toBeLessThan(0);
    r.v.mute('near', true);
    r.v.update({ x: 0, z: 0, yaw: 0 }, (id) => where[id] ?? null);
    expect(r.out.get('near')?.gain).toBe(0);
    r.v.mute('near', false);
    r.v.update({ x: 0, z: 0, yaw: 0 }, (id) => where[id] ?? null);
    expect(r.out.get('near')?.gain).toBe(1);
    // someone not drawn (out of sight) is silent
    r.v.update({ x: 0, z: 0, yaw: 0 }, () => null);
    expect(r.out.get('near')?.gain).toBe(0);
  });

  it("blocking is the server's: it is sent, and nothing local pretends it happened", () => {
    const r = rig();
    r.v.block('x', true);
    r.v.block('x', false);
    expect(r.sent).toEqual(['block x', 'unblock x']);
    expect(r.v.isBlocked('x')).toBe(false); // until the server's list says so
  });
});

describe('connection and devices', () => {
  it('a reconnect while joined starts the call again, keeping the open microphone', async () => {
    const r = rig();
    await r.v.join(null);
    r.v.onWelcome(true, 'me');
    await new Promise((x) => setTimeout(x, 0));
    expect(ops(r)).toEqual(['start', 'publish', 'start', 'publish']);
    expect(r.mics()).toBe(1);
    expect(r.peers.slice(0, 2).every((p) => p.closed)).toBe(true);
    expect(r.v.state).toBe('on');
  });

  it('voice switched off by the server while joined lets everything go, without a leave call', async () => {
    const r = rig();
    await r.v.join(null);
    r.v.onWelcome(false, 'me');
    expect(r.v.state).toBe('off');
    expect(ops(r)).toEqual(['start', 'publish']);
  });

  it('another microphone replaces the old one under the same call and keeps the push to talk state', async () => {
    const r = rig();
    await r.v.join(null);
    r.v.ptt(true);
    expect(await r.v.useDevice('usb-1')).toEqual({ ok: true });
    expect(r.mics()).toBe(2);
    expect(r.stopped.length).toBe(1);
    expect(r.live).toEqual([true, true]); // the new one is open too, as the key is still down
    expect(ops(r)).toEqual(['start', 'publish']); // no new call
  });
});
