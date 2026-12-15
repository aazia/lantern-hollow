// Procedural sound: ambience and creature sounds, the sound toggle.
// (Split from the single-file client in P2; behaviour unchanged.)
import { camera } from '../render/renderer.ts';
import { snd } from '../ui/dom.ts';
import { clamp, pick } from '../world/terrain.ts';
import { G } from '../state.ts';

let actx: AudioContext | null, master: GainNode | null, uwOut: GainNode | null, filt: BiquadFilterNode | null, waterG: GainNode | null, humG: GainNode | null, nbuf: AudioBuffer | null, soundOn: boolean, outN: () => GainNode | null;
function initAudio() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    return;
  }
  filt = actx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 18000;
  filt.connect(actx.destination);
  master = actx.createGain();
  master.gain.value = 0;
  master.connect(filt);
  uwOut = actx.createGain();
  uwOut.gain.value = 0;
  uwOut.connect(actx.destination);
  const len = actx.sampleRate * 4,
    buf = actx.createBuffer(2, len, actx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let l = 0;
    for (let i = 0; i < len; i++) {
      l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = l * 3.5;
    }
  }
  nbuf = actx.createBuffer(1, actx.sampleRate * 3, actx.sampleRate);
  {
    const d = nbuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = actx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const bp = actx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.5;
  const lfo = actx.createOscillator(),
    lg = actx.createGain();
  lfo.frequency.value = 0.3;
  lg.gain.value = 350;
  lfo.connect(lg).connect(bp.frequency);
  lfo.start();
  waterG = actx.createGain();
  waterG.gain.value = 0.3;
  src.connect(bp).connect(waterG).connect(master);
  const lp2 = actx.createBiquadFilter();
  lp2.type = 'lowpass';
  lp2.frequency.value = 250;
  const wg = actx.createGain();
  wg.gain.value = 0.45;
  src.connect(lp2).connect(wg).connect(master);
  src.start();
  [110, 164.8, 220.5].forEach((f, i) => {
    const o = actx.createOscillator();
    o.frequency.value = f;
    o.detune.value = (i - 1) * 7;
    const g = actx.createGain();
    g.gain.value = 0.01;
    o.connect(g).connect(master);
    o.start();
  });
  humG = actx.createGain();
  humG.gain.value = 0;
  humG.connect(master);
  [196, 293.7, 392].forEach((f, i) => {
    const o = actx.createOscillator();
    o.frequency.value = f;
    o.detune.value = i * 4;
    const g = actx.createGain();
    g.gain.value = 0.3 / (i + 1);
    const tl = actx.createOscillator(),
      tg = actx.createGain();
    tl.frequency.value = 0.2 + i * 0.13;
    tg.gain.value = 0.15;
    tl.connect(tg).connect(g.gain);
    tl.start();
    o.connect(g).connect(humG);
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
function pan(node, v) {
  if (actx.createStereoPanner) {
    const p = actx.createStereoPanner();
    p.pan.value = clamp(v, -1, 1);
    node.connect(p);
    return p;
  }
  return node;
}
export function panOf(p) {
  const dx = p.x - camera.position.x,
    dz = p.z - camera.position.z,
    l = Math.hypot(dx, dz) || 1;
  return (dx * Math.cos(G.yaw) - dz * Math.sin(G.yaw)) / l;
}
function chirp() {
  const t = actx.currentTime,
    o = actx.createOscillator(),
    g = actx.createGain();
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
  pan(g, Math.random() * 2 - 1).connect(master);
  o.start(t);
  o.stop(t + n * 0.06 + 0.1);
}
export function chime(f, v, p = Math.random() * 2 - 1) {
  const t = actx.currentTime;
  [1, 2.76, 5.4].forEach((k, i) => {
    const o = actx.createOscillator(),
      g = actx.createGain();
    o.frequency.value = f * k;
    g.gain.setValueAtTime(v / (i + 1), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5 / (i + 1));
    o.connect(g);
    pan(g, p).connect(master);
    o.start(t);
    o.stop(t + 2.6);
  });
}
export function pluck(f, v, p) {
  const t = actx.currentTime,
    o = actx.createOscillator(),
    g = actx.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  o.connect(g);
  pan(g, p).connect(master);
  o.start(t);
  o.stop(t + 1);
}
export function noise(dur, f, q, v, p = 0, out) {
  const t = actx.currentTime,
    s = actx.createBufferSource();
  s.buffer = nbuf;
  const b = actx.createBiquadFilter();
  b.type = 'bandpass';
  b.frequency.value = f;
  b.Q.value = q;
  const g = actx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g);
  pan(g, p).connect(out || master);
  s.start(t, Math.random() * 2);
  s.stop(t + dur + 0.1);
}
export function croak(p, v) {
  const t = actx.currentTime;
  for (let i = 0; i < 2; i++) {
    const o = actx.createOscillator(),
      g = actx.createGain(),
      lp = actx.createBiquadFilter();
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
    pan(g, p).connect(master);
    o.start(s);
    o.stop(s + 0.15);
  }
}
export function tock(p, v) {
  const t = actx.currentTime,
    o = actx.createOscillator(),
    g = actx.createGain();
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(160, t + 0.06);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(g);
  pan(g, p).connect(master);
  o.start(t);
  o.stop(t + 0.12);
}
export function clicks(p, v) {
  const t = actx.currentTime,
    n = 6 + ((Math.random() * 10) | 0);
  for (let i = 0; i < n; i++) {
    const o = actx.createOscillator(),
      g = actx.createGain(),
      s = t + i * 0.035;
    o.frequency.value = 2500 + Math.random() * 2500;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(v, s + 0.003);
    g.gain.linearRampToValueAtTime(0, s + 0.012);
    o.connect(g);
    pan(g, p).connect(uwOut);
    o.start(s);
    o.stop(s + 0.02);
  }
}
function blip() {
  const t = actx.currentTime,
    o = actx.createOscillator(),
    g = actx.createGain();
  o.frequency.setValueAtTime(250 + Math.random() * 300, t);
  o.frequency.exponentialRampToValueAtTime(900 + Math.random() * 600, t + 0.12);
  g.gain.setValueAtTime(0.02, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  o.connect(g);
  pan(g, Math.random() * 2 - 1).connect(uwOut);
  o.start(t);
  o.stop(t + 0.2);
}
export function setAudioUW(on) {
  if (!actx) return;
  filt.frequency.setTargetAtTime(on ? 600 : 18000, actx.currentTime, 0.25);
}
export function toggleSound() {
  if (!actx) initAudio();
  if (!actx) return;
  soundOn = !soundOn;
  if (soundOn && actx.resume) actx.resume();
  master.gain.setTargetAtTime(soundOn ? 0.6 : 0, actx.currentTime, 0.4);
  uwOut.gain.setTargetAtTime(soundOn ? 0.6 : 0, actx.currentTime, 0.4);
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
  outN = () => (G.mode === 'uw' ? uwOut : master);
  snd.onclick = () => toggleSound();
}
export { actx, master, waterG, humG, soundOn };
