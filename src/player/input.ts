// Keyboard input (CLAUDE.md §3). Movement keys go to the controls state machine (./controls.ts via ./keys.ts);
// Space, Enter, A, I, J, F, 1–9 and Esc go to the UI. The mouse is a free cursor for the UI only: no pointer lock, no mouse-look,
// never hidden. Touch has no controls (desktop only, tech.md §8): phones get a "best on desktop" note.
import { closeChess } from '../ui/chess/play.ts';
import { toggleSound } from '../audio/audio.ts';
import { closeActions, pick, toggleActions } from '../ui/actions.ts';
import { closeChat, openChat } from '../ui/chat.ts';
import { toggleFullscreen } from '../ui/fullscreen.ts';
import { closePanels, toggleBag, toggleJournal } from '../ui/inventory.ts';
import { closeSettings } from '../ui/settings.ts';
import { closeBug } from '../ui/bug.ts';
import { closeFrog } from '../ui/frog.ts';
import { closeTalk, toggleTalk } from '../ui/dialogue.ts';
import { closeMap, toggleMap } from '../ui/map.ts';
import { typingIn } from '../ui/tuning.ts';
import { MOVE_KEYS } from './controls.ts';
import { askDive } from './move.ts';
import { toggleView } from './view.ts';
import { report } from '../ui/lesson.ts';
import { ctl } from './keys.ts';
import { inWater } from './player.ts';
import { cancelPitch, confirmPitch } from '../ui/pitch.ts';
import { closeForum } from '../ui/forum.ts';
import { closeDeal } from '../ui/deal.ts';
import { closeRelationships } from '../ui/admin-relationships.ts';
import { closeOps } from '../ui/admin-ops.ts';
import { closeReport } from '../ui/report.ts';
import { voicePtt, voicePttKey } from '../ui/voice.ts';
import { G } from '../state.ts';

export function initInput1(): void {
  addEventListener('keydown', (e) => {
    // keys typed into a field (chat, the tuning panel) don't move you or open things (CLAUDE.md §3)
    if (typingIn(e.target)) return;
    if (e.code === voicePttKey) {
      if (!e.repeat) voicePtt(true);
      return;
    }
    if (e.code === 'KeyN') toggleSound();
    // settler creation has its own keys (1–9, Enter); only fullscreen and sound work there
    if (G.ui === 'creation') {
      if (e.code === 'KeyF') toggleFullscreen();
      return;
    }
    if (!G.started || G.ui === 'asleep' || G.ui === 'final' || G.ui === 'adults' || G.ui === 'notices')
      return;
    if (G.ui === 'chess') {
      if (e.code === 'Escape') closeChess(); // at the board you don't walk; Esc leaves it (§3)
      return;
    }
    // choosing a tent spot: walk to choose; Enter or A pitches, Esc puts the kit away
    if (G.ui === 'pitch' && !e.repeat) {
      if (e.code === 'Enter' || e.code === 'KeyA') {
        e.preventDefault();
        return confirmPitch();
      }
      if (e.code === 'Escape') return cancelPitch();
    }
    if (MOVE_KEYS.has(e.code) || e.code === 'Space') e.preventDefault(); // no page scrolling
    ctl.key(e.code, true, e.repeat, e.timeStamp);
    if (e.repeat) return;
    if (e.code === 'ArrowDown' && G.mode === 'land' && inWater())
      askDive('key'); // the core waits out the cool-down
    else if (e.code === 'Space') toggleTalk();
    else if (e.code === 'KeyA') toggleActions();
    else if (e.code === 'KeyI') {
      toggleBag();
      report(G.ui === 'inventory' ? 'bagOpened' : 'bagClosed');
    } else if (e.code === 'KeyJ') toggleJournal();
    else if (e.code === 'KeyF') toggleFullscreen();
    else if (e.code === 'KeyM' && G.mode === 'land') {
      toggleMap();
      report(G.ui === 'map' ? 'mapOpened' : 'mapClosed');
    } else if (e.code === 'KeyV') {
      toggleView();
      report('view');
    } else if (G.ui === 'actions' && /^(Digit|Numpad)[1-9]$/.test(e.code)) pick(Number(e.code.slice(-1)) - 1);
    else if (e.code === 'Enter') {
      e.preventDefault();
      openChat();
    } else if (e.code === 'Escape') {
      closeMap();
      closeForum();
      closeDeal();
      closeRelationships();
      closeOps();
      closeReport();
      closeTalk();
      closeActions();
      closePanels();
      closeSettings();
      closeBug();
      closeFrog();
    }
  });
  // releases always count, even inside a field, so no key stays stuck down
  addEventListener('keyup', (e) => {
    ctl.key(e.code, false, false, e.timeStamp);
    if (e.code === voicePttKey) voicePtt(false);
  });
  addEventListener('blur', () => {
    ctl.clear();
    voicePtt(false); // a key let go while another window had the focus never reports its release
  });
  // focusing a field (chat, tuning panel) lets go of the movement keys
  addEventListener('focusin', (e) => {
    if (typingIn(e.target)) {
      ctl.clear();
      voicePtt(false);
    }
  });
  // a click anywhere outside the open panel closes it (Esc is taken by the browser in fullscreen); a drag (to look
  // around, ./look.ts) is not a click, so it never closes anything
  let down: { x: number; y: number; t: Node | null } | null = null;
  document.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: e.target instanceof Node ? e.target : null };
  });
  document.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return void (down = null);
    const t = down.t;
    down = null;
    if (G.ui === 'map') closeMap(t);
    if (G.ui === 'report') closeReport(t);
    if (G.ui === 'forum') closeForum(t);
    if (G.ui === 'deal') closeDeal(t);
    if (G.ui === 'relationships') closeRelationships(t);
    if (G.ui === 'ops') closeOps(t);
    if (G.ui === 'talk') closeTalk(t);
    if (G.ui === 'chat') closeChat(t);
    if (G.ui === 'actions') closeActions(t);
    closePanels(t);
    closeSettings(t);
    closeBug(t);
    closeFrog(t);
  });
  // a mouse click leaves no focus on a button or option, so Space (talk), Enter (chat) and the arrows (walking)
  // never also press or change it
  document.addEventListener('click', (e) => {
    if (e.detail > 0 && e.target instanceof HTMLElement)
      (e.target.closest('button, input[type=radio], input[type=checkbox]') as HTMLElement | null)?.blur();
  });
}
