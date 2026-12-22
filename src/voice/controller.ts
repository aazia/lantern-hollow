// Proximity voice, the client's side (voice, plan A3). One controller owns joining, push to talk, hearing the right
// people and how loud. It touches nothing of the browser itself: the microphone, the peer connections, the server
// calls and the speakers come in as `VoiceDeps`, so a test drives it with fakes and no media server (src/voice/browser.ts
// has the real ones). Nothing here records anything; audio only travels through the media server to people in earshot.
import { gainAt, panOf, planHearing } from './rules.ts';

export type IceServer = { urls: string | string[]; username?: string; credential?: string };
type Answer = { status: number; body: Record<string, unknown> };

/** A microphone: the track to send, and a way to let it go. */
export interface Mic {
  /** Muted unless pushed to talk. */
  setLive(on: boolean): void;
  stop(): void;
}
/** One side of a call to the media server. */
export interface Peer {
  /** Send the microphone; returns the offer and the media id of what is sent. */
  publishOffer(mic: Mic): Promise<{ sdp: string; mid: string }>;
  /** The media server's answer to our offer. */
  setAnswer(sdp: string): Promise<void>;
  /** The media server's offer (voices to receive): our answer. */
  answerOffer(sdp: string): Promise<string>;
  /** Swap the microphone (another device) without a new call. */
  replaceMic(mic: Mic): Promise<void>;
  /** A voice arrived on this media id. */
  onTrack(cb: (mid: string, stream: unknown) => void): void;
  close(): void;
}
/** The speakers: one voice each, with its own volume and side. */
export interface Out {
  add(id: string, stream: unknown): void;
  level(id: string, gain: number, pan: number): void;
  remove(id: string): void;
}
export interface VoiceDeps {
  /** POST /voice/<op>. A network failure throws. */
  call(op: 'start' | 'publish' | 'pull' | 'renegotiate' | 'leave', body: object): Promise<Answer>;
  openMic(deviceId: string | null): Promise<Mic>;
  peer(iceServers: IceServer[]): Peer;
  out: Out;
  /** WebSocket messages: you started or stopped talking; block or unblock someone. */
  sendTalk(talking: boolean): void;
  sendBlock(playerId: string, blocked: boolean): void;
}

export type VoiceState = 'off' | 'idle' | 'joining' | 'on';
export type JoinResult = { ok: true } | { ok: false; why: 'denied' | 'nomic' | 'refused' | 'failed'; reason?: string };

export class VoiceController {
  private avail = false;
  private st: VoiceState = 'idle';
  private me = '';
  private mic: Mic | null = null;
  private pub: Peer | null = null;
  private sub: Peer | null = null;
  /** speaker id → media id on our receiving side */
  private pulled = new Map<string, string>();
  private mids = new Map<string, string>();
  private hear: string[] = [];
  private blocked = new Map<string, string>();
  private muted = new Set<string>();
  private talkers = new Set<string>();
  private talking = false;
  private pttHeld = false;
  private deviceId: string | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private gen = 0;
  /** Told when anything the screen shows changes (the button, the markers, the menu). */
  onChange: () => void = () => {};

  constructor(private d: VoiceDeps) {}

  get state(): VoiceState {
    return this.avail ? this.st : 'off';
  }
  get available(): boolean {
    return this.avail;
  }
  get speaking(): ReadonlySet<string> {
    return this.talkers;
  }
  get iAmTalking(): boolean {
    return this.talking;
  }
  isBlocked = (id: string): boolean => this.blocked.has(id);
  isMuted = (id: string): boolean => this.muted.has(id);
  hearing = (): string[] => [...this.pulled.keys()];

  /** One at a time, in order (the server answers each call in order too). */
  private run<T>(f: () => Promise<T>): Promise<T> {
    const next = this.chain.then(f, f);
    this.chain = next.catch(() => undefined);
    return next;
  }

  /** The server's welcome: voice is here or not, and who you are. A reconnect while joined joins again. */
  onWelcome(on: boolean, me: string): void {
    const wasOn = this.st === 'on' || this.st === 'joining';
    this.avail = on;
    this.me = me;
    if (!on) return void this.teardown(false);
    // a reconnect: the old calls are gone with the old connection (the server dropped us); the microphone stays open
    if (wasOn && this.mic) void this.rejoin();
    this.onChange();
  }

  /** Join voice. Needs a click or key press (the browser's microphone question), so the caller is a button. */
  async join(deviceId: string | null = this.deviceId): Promise<JoinResult> {
    if (!this.avail || this.st === 'on' || this.st === 'joining') return { ok: true };
    this.st = 'joining';
    this.deviceId = deviceId;
    this.onChange();
    let mic: Mic;
    try {
      mic = await this.d.openMic(deviceId);
    } catch (e) {
      this.st = 'idle';
      this.onChange();
      return { ok: false, why: (e as { name?: string }).name === 'NotFoundError' ? 'nomic' : 'denied' };
    }
    this.mic = mic;
    return this.connect();
  }

  private async rejoin(): Promise<void> {
    this.closeCalls();
    this.st = 'joining';
    const r = await this.connect();
    if (!r.ok) this.teardown(false);
  }

  private connect(): Promise<JoinResult> {
    const gen = ++this.gen;
    return this.run(async (): Promise<JoinResult> => {
      const mic = this.mic;
      if (!mic || gen !== this.gen) return { ok: false, why: 'failed' };
      const fail = (why: 'refused' | 'failed', reason?: string): JoinResult => {
        this.teardown(true);
        return { ok: false, why, ...(reason && { reason }) };
      };
      try {
        const s = await this.d.call('start', {});
        if (s.status !== 200) return fail('refused', String(s.body.reason ?? ''));
        const ice = (s.body.iceServers as IceServer[]) ?? [];
        const pub = this.d.peer(ice);
        const sub = this.d.peer(ice);
        this.pub = pub;
        this.sub = sub;
        sub.onTrack((mid, stream) => {
          const id = this.mids.get(mid);
          if (id && this.pulled.get(id) === mid) this.d.out.add(id, stream);
        });
        const offer = await pub.publishOffer(mic);
        const p = await this.d.call('publish', { sdp: offer.sdp, mid: offer.mid });
        if (p.status !== 200) return fail('refused', String(p.body.reason ?? ''));
        await pub.setAnswer(String(p.body.answer));
        if (gen !== this.gen) return { ok: false, why: 'failed' };
        this.st = 'on';
        this.onChange();
        if (this.pttHeld) this.setTalking(true);
        // whoever the server already said is in earshot
        void this.syncHearing();
        return { ok: true };
      } catch {
        return fail('failed');
      }
    });
  }

  /** Leave voice: the microphone is let go, the calls closed, the others told. */
  async leave(): Promise<void> {
    const was = this.st !== 'idle';
    this.teardown(true);
    if (was) await this.d.call('leave', {}).catch(() => undefined);
  }

  private closeCalls(): void {
    this.pub?.close();
    this.sub?.close();
    this.pub = this.sub = null;
    for (const id of this.pulled.keys()) this.d.out.remove(id);
    this.pulled.clear();
    this.mids.clear();
  }

  private teardown(stopMic: boolean): void {
    this.gen++;
    this.closeCalls();
    if (this.talking) this.setTalking(false);
    this.talkers.clear();
    if (stopMic) {
      this.mic?.stop();
      this.mic = null;
    }
    this.st = 'idle';
    this.onChange();
  }

  /** The server's `voice { hear }`: who is in earshot now. */
  onVoice(hear: readonly string[]): void {
    this.hear = [...hear];
    void this.syncHearing();
  }

  private syncHearing(): Promise<void> {
    return this.run(async () => {
      if (this.st !== 'on' || !this.sub) return;
      const plan = planHearing(this.hear, new Set(this.pulled.keys()), new Set(this.blocked.keys()), this.me);
      for (const id of plan.drop) {
        this.pulled.delete(id);
        this.d.out.remove(id);
        if (this.talkers.delete(id)) this.onChange();
      }
      if (!plan.pull.length) return;
      const sub = this.sub;
      try {
        const r = await this.d.call('pull', { speakers: plan.pull });
        // not (yet) in earshot as far as the server is concerned, or not publishing yet: asked again at the next update
        if (r.status !== 200) return;
        const tracks = (r.body.tracks as { speaker: string; mid: string }[]) ?? [];
        for (const t of tracks) {
          this.pulled.set(t.speaker, t.mid);
          this.mids.set(t.mid, t.speaker);
        }
        const offer = r.body.offer;
        if (typeof offer === 'string' && sub === this.sub) {
          const answer = await sub.answerOffer(offer);
          await this.d.call('renegotiate', { which: 'sub', sdp: answer });
        }
      } catch {
        /* a failed pull is tried again at the next `voice` message */
      }
      this.onChange();
    });
  }

  /** Someone you hear started or stopped talking. */
  onTalking(id: string, talking: boolean): void {
    if (talking ? this.talkers.has(id) : !this.talkers.delete(id)) return;
    if (talking) this.talkers.add(id);
    this.onChange();
  }

  /** The server's list of whose voice you have blocked. */
  onBlocks(list: readonly { playerId: string; name: string }[]): void {
    this.blocked = new Map(list.map((b) => [b.playerId, b.name]));
    void this.syncHearing();
    this.onChange();
  }

  block(id: string, blocked: boolean): void {
    this.d.sendBlock(id, blocked);
  }
  /** Just for you, for now: their voice goes quiet here, the server still sends it. */
  mute(id: string, on: boolean): void {
    if (on) this.muted.add(id);
    else this.muted.delete(id);
    if (on) this.d.out.level(id, 0, 0);
    this.onChange();
  }

  /** Push to talk: the key went down or up. Only counts once you have joined. */
  ptt(down: boolean): void {
    this.pttHeld = down;
    this.setTalking(down && this.st === 'on');
  }

  private setTalking(on: boolean): void {
    if (on === this.talking) return;
    this.talking = on;
    this.mic?.setLive(on);
    this.d.sendTalk(on);
    this.onChange();
  }

  /** Another microphone: swapped under the call without a new one. */
  async useDevice(deviceId: string | null): Promise<JoinResult> {
    this.deviceId = deviceId;
    if (this.st !== 'on' || !this.pub) return { ok: true };
    try {
      const mic = await this.d.openMic(deviceId);
      await this.pub.replaceMic(mic);
      this.mic?.stop();
      this.mic = mic;
      mic.setLive(this.talking);
      return { ok: true };
    } catch (e) {
      return { ok: false, why: (e as { name?: string }).name === 'NotFoundError' ? 'nomic' : 'denied' };
    }
  }

  /** Each few frames: how loud and on which side everyone you hear is. */
  update(me: { x: number; z: number; yaw: number }, at: (id: string) => { x: number; z: number } | null): void {
    for (const id of this.pulled.keys()) {
      const p = at(id);
      if (!p) {
        this.d.out.level(id, 0, 0);
        continue;
      }
      const dx = p.x - me.x;
      const dz = p.z - me.z;
      this.d.out.level(id, this.muted.has(id) ? 0 : gainAt(Math.hypot(dx, dz)), panOf(dx, dz, me.yaw));
    }
  }
}
