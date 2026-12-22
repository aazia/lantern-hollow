// Proximity voice in the browser (plan A3): the real microphone, WebRTC calls, server calls and speakers behind the
// controller's `VoiceDeps` (./controller.ts). Audio goes only to the media server, relay-only through TURN, and is never
// recorded here. Desktop only: a coarse pointer (a phone or tablet) or a browser without WebRTC gets no voice.
import type { IceServer, Mic, Out, Peer, VoiceDeps } from './controller.ts';

type BrowserMic = Mic & { track: MediaStreamTrack };

/** Whether this browser and device can do voice at all (desktop, a microphone API, WebRTC and Web Audio). */
export function voiceSupported(): boolean {
  if (matchMedia('(pointer:coarse)').matches) return false;
  return (
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof RTCPeerConnection !== 'undefined' &&
    typeof AudioContext !== 'undefined'
  );
}

/** The microphones this computer has (names show once the browser has let the page use one). */
export async function listMics(): Promise<{ id: string; label: string }[]> {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all
    .filter((d) => d.kind === 'audioinput' && d.deviceId)
    .map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
}

async function openMic(deviceId: string | null): Promise<Mic> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(deviceId && { deviceId: { exact: deviceId } }),
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  const track = stream.getAudioTracks()[0];
  if (!track) throw Object.assign(new Error('no microphone'), { name: 'NotFoundError' });
  track.enabled = false; // closed until the key goes down
  const mic: BrowserMic = {
    track,
    setLive: (on) => void (track.enabled = on),
    stop: () => stream.getTracks().forEach((t) => t.stop()),
  };
  return mic;
}

function peer(iceServers: IceServer[]): Peer {
  const pc = new RTCPeerConnection({ iceServers, iceTransportPolicy: 'relay', bundlePolicy: 'max-bundle' });
  let sender: RTCRtpSender | null = null;
  return {
    async publishOffer(mic) {
      const tr = pc.addTransceiver((mic as BrowserMic).track, { direction: 'sendonly' });
      sender = tr.sender;
      await pc.setLocalDescription(await pc.createOffer());
      return { sdp: pc.localDescription?.sdp ?? '', mid: tr.mid ?? '0' };
    },
    setAnswer: (sdp) => pc.setRemoteDescription({ type: 'answer', sdp }),
    async answerOffer(sdp) {
      await pc.setRemoteDescription({ type: 'offer', sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      return pc.localDescription?.sdp ?? '';
    },
    async replaceMic(mic) {
      await sender?.replaceTrack((mic as BrowserMic).track);
    },
    onTrack(cb) {
      pc.ontrack = (e) => cb(e.transceiver.mid ?? '', e.streams[0] ?? new MediaStream([e.track]));
    },
    close: () => pc.close(),
  };
}

/** The speakers: each voice gets a gain and a stereo pan, and plays whether or not the game's own sound is on. */
function makeOut(): Out {
  let ctx: AudioContext | null = null;
  const voices = new Map<string, { src: MediaStreamAudioSourceNode; gain: GainNode; pan: StereoPannerNode; el: HTMLAudioElement }>();
  return {
    add(id, stream) {
      ctx ??= new AudioContext();
      void ctx.resume();
      this.remove(id);
      const s = stream as MediaStream;
      // Chrome only runs a remote stream that something is playing: a muted audio element does it, the graph is heard
      const el = new Audio();
      el.srcObject = s;
      el.muted = true;
      void el.play().catch(() => undefined);
      const src = ctx.createMediaStreamSource(s);
      const gain = ctx.createGain();
      gain.gain.value = 0; // silent until the first level (a voice never starts at full volume across the map)
      const pan = ctx.createStereoPanner();
      src.connect(gain).connect(pan).connect(ctx.destination);
      voices.set(id, { src, gain, pan, el });
    },
    level(id, g, p) {
      const v = voices.get(id);
      if (!v || !ctx) return;
      v.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.06);
      v.pan.pan.setTargetAtTime(p, ctx.currentTime, 0.06);
    },
    remove(id) {
      const v = voices.get(id);
      if (!v) return;
      v.src.disconnect();
      v.gain.disconnect();
      v.pan.disconnect();
      v.el.srcObject = null;
      voices.delete(id);
    },
  };
}

/** The real deps. `urlOf(op)`: where `/voice/<op>` lives (a local test account adds its `as=` to the query). */
export function browserDeps(
  urlOf: (op: string) => string,
  sendTalk: (talking: boolean) => void,
  sendBlock: (playerId: string, blocked: boolean) => void,
): VoiceDeps {
  return {
    async call(op, body) {
      const r = await fetch(urlOf(op), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        keepalive: op === 'leave',
        body: JSON.stringify(body),
      });
      const parsed = (await r.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: r.status, body: parsed };
    },
    openMic,
    peer,
    out: makeOut(),
    sendTalk,
    sendBlock,
  };
}
