// Procedural sound: ambience and creature sounds, the sound toggle.
// (Split from the single-file client in P2; behaviour unchanged.)
import { eyePos } from '../player/view.ts';
import { snd } from '../ui/dom.ts';
import { clamp, pick } from '../world/terrain.ts';
import { G } from '../state.ts';

/** The audio graph, once sound has been switched on (until then every sound is skipped). */
interface Graph {
  ctx: AudioContext;
  master: GainNode;
  uwOut: GainNode;
  nbuf: AudioBuffer;
}
function graph(): Graph | null {
  return actx && master && uwOut && nbuf ? { ctx: actx, master, uwOut, nbuf } : null;
}
let actx: AudioContext | null,
  master: GainNode | null,
  uwOut: GainNode | null,
  filt: BiquadFilterNode | null,
  waterG: GainNode | null,
  humG: GainNode | null,
  nbuf: AudioBuffer | null,
  soundOn: boolean;
function initAudio(): void {
  if (actx) return;
  let ctx: AudioContext;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  actx = ctx;
  const fl = (filt = ctx.createBiquadFilter());
  fl.type = 'lowpass';
  fl.frequency.value = 18000;
  fl.connect(ctx.destination);
  const m = (master = ctx.createGain());
  m.gain.value = 0;
  m.connect(fl);
  const uo = (uwOut = ctx.createGain());
  uo.gain.value = 0;
  uo.connect(ctx.destination);
  const len = ctx.sampleRate * 4,
    buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let l = 0;
    for (let i = 0; i < len; i++) {
      l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = l * 3.5;
    }
  }
  const nb = (nbuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate));
  {
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.5;
  const lfo = ctx.createOscillator(),
    lg = ctx.createGain();
  lfo.frequency.value = 0.3;
  lg.gain.value = 350;
  lfo.connect(lg).connect(bp.frequency);
  lfo.start();
  const wG = (waterG = ctx.createGain());
  wG.gain.value = 0.3;
  src.connect(bp).connect(wG).connect(m);
  const lp2 = ctx.createBiquadFilter();
  lp2.type = 'lowpass';
  lp2.frequency.value = 250;
  const wg = ctx.createGain();
  wg.gain.value = 0.45;
  src.connect(lp2).connect(wg).connect(m);
  src.start();
  [110, 164.8, 220.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.detune.value = (i - 1) * 7;
    const g = ctx.createGain();
    g.gain.value = 0.01;
    o.connect(g).connect(m);
    o.start();
  });
  const hG = (humG = ctx.createGain());
  hG.gain.value = 0;
  hG.connect(m);
  [196, 293.7, 392].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.detune.value = i * 4;
    const g = ctx.createGain();
    g.gain.value = 0.3 / (i + 1);
    const tl = ctx.createOscillator(),
      tg = ctx.createGain();
    tl.frequency.value = 0.2 + i * 0.13;
    tg.gain.value = 0.15;
    tl.connect(tg).connect(g.gain);
    tl.start();
    o.connect(g).connect(hG);
    o.start();
  });
  setInterval(() => {
    if (!soundOn) return;
    if (G.mode === 'uw') {
      if (Math.random() < 0.35) blip();
    } else {
      if (Math.random() < 0.6) chirp();
      if (Math.random() < 0.05) chime(pick([523, 587, 659, 784, 880, 1047]), 0.05);
    }
  }, 380);
}
function pan(node: AudioNode, v: number): AudioNode {
  if (actx && actx.createStereoPanner) {
    const p = actx.createStereoPanner();
    p.pan.value = clamp(v, -1, 1);
    node.connect(p);
    return p;
  }
  return node;
}
export function panOf(p: { x: number; z: number }): number {
  const at = eyePos(),
    dx = p.x - at.x,
    dz = p.z - at.z,
    l = Math.hypot(dx, dz) || 1;
  return (dx * Math.cos(G.yaw) - dz * Math.sin(G.yaw)) / l;
}
function chirp(): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime,
    o = au.ctx.createOscillator(),
    g = au.ctx.createGain();
  o.frequency.value = 3800 + Math.random() * 1000;
  g.gain.value = 0;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const s = t + i * 0.06;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(0.018, s + 0.01);
    g.gain.linearRampToValueAtTime(0, s + 0.04);
  }
  o.connect(g);
  pan(g, Math.random() * 2 - 1).connect(au.master);
  o.start(t);
  o.stop(t + n * 0.06 + 0.1);
}
export function chime(f: number, v: number, p = Math.random() * 2 - 1): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime;
  [1, 2.76, 5.4].forEach((k, i) => {
    const o = au.ctx.createOscillator(),
      g = au.ctx.createGain();
    o.frequency.value = f * k;
    g.gain.setValueAtTime(v / (i + 1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5 / (i + 1));
    o.connect(g);
    pan(g, p).connect(au.master);
    o.start(t);
    o.stop(t + 2.6);
  });
}
export function pluck(f: number, v: number, p: number): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime,
    o = au.ctx.createOscillator(),
    g = au.ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(g);
  pan(g, p).connect(au.master);
  o.start(t);
  o.stop(t + 1);
}
export function noise(dur: number, f: number, q: number, v: number, p = 0, out?: AudioNode | null): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime,
    s = au.ctx.createBufferSource();
  s.buffer = au.nbuf;
  const b = au.ctx.createBiquadFilter();
  b.type = 'bandpass';
  b.frequency.value = f;
  b.Q.value = q;
  const g = au.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g);
  pan(g, p).connect(out || au.master);
  s.start(t, Math.random() * 2);
  s.stop(t + dur + 0.1);
}
export function croak(p: number, v: number): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime;
  for (let i = 0; i < 2; i++) {
    const o = au.ctx.createOscillator(),
      g = au.ctx.createGain(),
      lp = au.ctx.createBiquadFilter();
    o.type = 'square';
    const s = t + i * 0.18;
    o.frequency.setValueAtTime(140, s);
    o.frequency.linearRampToValueAtTime(90, s + 0.12);
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(v, s + 0.02);
    g.gain.linearRampToValueAtTime(0, s + 0.13);
    o.connect(lp).connect(g);
    pan(g, p).connect(au.master);
    o.start(s);
    o.stop(s + 0.15);
  }
}
export function tock(p: number, v: number): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime,
    o = au.ctx.createOscillator(),
    g = au.ctx.createGain();
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.06);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g);
  pan(g, p).connect(au.master);
  o.start(t);
  o.stop(t + 0.12);
}
export function clicks(p: number, v: number): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime,
    n = 6 + ((Math.random() * 10) | 0);
  for (let i = 0; i < n; i++) {
    const o = au.ctx.createOscillator(),
      g = au.ctx.createGain(),
      s = t + i * 0.035;
    o.frequency.value = 2500 + Math.random() * 2500;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(v, s + 0.003);
    g.gain.linearRampToValueAtTime(0, s + 0.012);
    o.connect(g);
    pan(g, p).connect(au.uwOut);
    o.start(s);
    o.stop(s + 0.02);
  }
}
function blip(): void {
  const au = graph();
  if (!au) return;
  const t = au.ctx.currentTime,
    o = au.ctx.createOscillator(),
    g = au.ctx.createGain();
  o.frequency.setValueAtTime(250 + Math.random() * 300, t);
  o.frequency.exponentialRampToValueAtTime(900 + Math.random() * 600, t + 0.12);
  g.gain.setValueAtTime(0.02, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  o.connect(g);
  pan(g, Math.random() * 2 - 1).connect(au.uwOut);
  o.start(t);
  o.stop(t + 0.2);
}
export function setAudioUW(on: boolean): void {
  if (!actx || !filt) return;
  filt.frequency.setTargetAtTime(on ? 600 : 18000, actx.currentTime, 0.25);
}
let muffle = 1;
/** A mushroom effect that quietens the world's sound (`mute`): 1 is normal, less is quieter. */
export function setMuffle(f: number): void {
  muffle = f;
  if (!actx || !master || !uwOut || !soundOn) return;
  master.gain.setTargetAtTime(0.6 * f, actx.currentTime, 0.3);
  uwOut.gain.setTargetAtTime(0.6 * f, actx.currentTime, 0.3);
}
export function toggleSound(): void {
  if (!actx) initAudio();
  if (!actx || !master || !uwOut) return;
  soundOn = !soundOn;
  if (soundOn && actx.resume) actx.resume();
  master.gain.setTargetAtTime(soundOn ? 0.6 * muffle : 0, actx.currentTime, 0.4);
  uwOut.gain.setTargetAtTime(soundOn ? 0.6 * muffle : 0, actx.currentTime, 0.4);
  snd.textContent = soundOn ? 'Sound off' : 'Sound on';
}
export function initAudio1(): void {
  // sound
  actx = null;
  master = null;
  uwOut = null;
  filt = null;
  waterG = null;
  humG = null;
  nbuf = null;
  soundOn = false;
  snd.onclick = () => toggleSound();
}
export { actx, master, waterG, humG, soundOn };
