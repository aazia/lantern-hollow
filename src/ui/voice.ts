// Proximity voice, the screen side (voice, plan A3): the corner button to join and leave, the speaking marker over
// people's names, and what the right-click player menu and the settings panel show. The calls themselves are in
// src/voice/controller.ts. Voice is only here when the server says so (`welcome.voice`, and "voice" not in
// `welcome.off`), on a desktop with a microphone API; push to talk by default, held key B. Never recorded, never listened
// to: the notice says so. Text only (§15).
import { PTT_KEY } from '../voice/rules.ts';
import { VoiceController, type JoinResult, type VoiceDeps } from '../voice/controller.ts';
import { browserDeps, listMics, voiceSupported } from '../voice/browser.ts';
import { markSpeaking, settlerPos } from '../player/others.ts';
import { P } from '../player/player.ts';
import { G } from '../state.ts';
import { isOff } from './features.ts';
import { note } from './notes.ts';

export const NOTICE = 'Voice is not recorded or monitored.';
const KEY_LABEL = PTT_KEY.replace('Key', '');
const DEVICE_KEY = 'lh_voice_mic';

let ctl: VoiceController | null = null;
let btn: HTMLButtonElement | null = null;
let supported = false;
let urlOf: (op: string) => string = (op) => `/voice/${op}`;
let sendTalk: (talking: boolean) => void = () => {};
let sendBlock: (playerId: string, blocked: boolean) => void = () => {};

const read = (): string | null => {
  try {
    return localStorage.getItem(DEVICE_KEY);
  } catch {
    return null;
  }
};
const write = (id: string | null): void => {
  try {
    if (id) localStorage.setItem(DEVICE_KEY, id);
    else localStorage.removeItem(DEVICE_KEY);
  } catch {}
};

/** Set by src/player/online.ts once connected: where the server calls go, and how to tell the server. */
export function setVoiceTransport(
  u: (op: string) => string,
  talk: (talking: boolean) => void,
  block: (playerId: string, blocked: boolean) => void,
): void {
  urlOf = u;
  sendTalk = talk;
  sendBlock = block;
}

/** The controller, made when first needed. Tests may put a fake one in. */
export function voice(deps?: Omit<VoiceDeps, 'sendTalk' | 'sendBlock'>): VoiceController {
  if (!ctl || deps) {
    const send = {
      sendTalk: (t: boolean) => sendTalk(t),
      sendBlock: (id: string, b: boolean) => sendBlock(id, b),
    };
    ctl = new VoiceController(
      deps ? { ...deps, ...send } : browserDeps((op) => urlOf(op), send.sendTalk, send.sendBlock),
    );
    ctl.onChange = refresh;
  }
  return ctl;
}

/** Voice is on here, for this player, on this device. */
export const voiceAvailable = (): boolean => supported && !!ctl?.available;

function refresh(): void {
  const c = ctl;
  if (!c) return;
  markSpeaking(c.speaking);
  if (!btn) return;
  btn.hidden = !voiceAvailable();
  const s = c.state;
  btn.classList.toggle('on', s === 'on');
  btn.classList.toggle('talking', c.iAmTalking);
  btn.textContent =
    s === 'joining'
      ? 'Voice: joining…'
      : s === 'on'
        ? c.iAmTalking
          ? 'Talking…'
          : `Voice on (hold ${KEY_LABEL})`
        : 'Join voice';
  btn.title =
    s === 'on' ? 'Click to leave voice. People within earshot hear you while you hold the key.' : NOTICE;
  btn.setAttribute('aria-pressed', String(s === 'on'));
}

const WHY: Record<string, string> = {
  'voice is closed to you': 'Voice is closed to you.',
  'not now': "Voice isn't open to you just now.",
  'slow down': 'Slow down a moment, then try again.',
};
function say(r: JoinResult): void {
  if (r.ok) return;
  note(
    r.why === 'denied'
      ? "Your browser didn't let the game use the microphone. Allow it from the icon by the address, then try again."
      : r.why === 'nomic'
        ? "There's no microphone to use."
        : ((r.reason && WHY[r.reason]) ?? "Couldn't join voice just now."),
  );
}

export async function joinVoice(): Promise<void> {
  const c = voice();
  const first = c.state === 'idle';
  const r = await c.join(read());
  say(r);
  if (r.ok && first && voice().state === 'on') note(`${NOTICE} Hold ${KEY_LABEL} to talk.`);
}
export const leaveVoice = (): Promise<void> => voice().leave();

export function initVoice(): void {
  supported = voiceSupported();
  btn = document.createElement('button');
  btn.id = 'voiceBtn';
  btn.type = 'button';
  btn.hidden = true;
  btn.addEventListener('click', () => void (ctl?.state === 'on' ? leaveVoice() : joinVoice()));
  document.body.append(btn);
  voice();
  refresh();
  // closing the page leaves voice, so nobody keeps hearing a silent line
  addEventListener('pagehide', () => void ctl?.leave());
}

/** The server's welcome: whether voice is on here, and who you are. */
export function voiceWelcome(on: boolean, me: string): void {
  voice().onWelcome(on && supported && !isOff('voice'), me);
}

/** Push to talk (src/player/input.ts): the key went down or up. */
export function voicePtt(down: boolean): void {
  if (!ctl) return;
  // never while a field has the keys, in creation, or asleep: a letter typed into chat is not speech
  ctl.ptt(down && G.started && G.ui !== 'creation' && G.ui !== 'asleep');
}
export const voicePttKey = PTT_KEY;

let lastUpdate = 0;
/** Each frame: how loud and on which side each voice is (a few times a second is plenty). */
export function updVoice(nowMs: number): void {
  if (!ctl || ctl.state !== 'on' || nowMs - lastUpdate < 100) return;
  lastUpdate = nowMs;
  ctl.update({ x: P.x, z: P.z, yaw: G.yaw }, settlerPos);
}

/** The right-click player menu: what to offer for this settler (nothing where voice is off). */
export function voiceMenuFor(id: string): { muted: boolean; blocked: boolean } | null {
  if (!voiceAvailable() || !ctl) return null;
  return { muted: ctl.isMuted(id), blocked: ctl.isBlocked(id) };
}
export const voiceMute = (id: string, on: boolean): void => voice().mute(id, on);
export const voiceBlock = (id: string, on: boolean): void => voice().block(id, on);

/** The settings panel's microphone choice: names once the browser has let the page use one. */
export async function micChoices(): Promise<{
  current: string | null;
  list: { id: string; label: string }[];
}> {
  const list = await listMics().catch(() => []);
  return { current: read(), list };
}
export async function chooseMic(id: string | null): Promise<void> {
  write(id);
  say(await voice().useDevice(id));
}
