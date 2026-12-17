// A panel that takes the player's attention (G.ui): opened by a key or its on-screen button, closed by the same key,
// Esc (outside fullscreen) or a click outside it. Only one panel is open at a time.
import { G, type GameState } from '../state.ts';

type Ui = Exclude<GameState['ui'], 'none'>;

export interface Panel {
  el: HTMLElement;
  toggle(): void;
  open(): void;
  /** Close; with a click target, only if the click was outside the panel and its button. */
  close(clicked?: Node | null): void;
}

export function makePanel(
  id: string,
  ui: Ui,
  label: string,
  onOpen: (el: HTMLElement) => void,
  button?: HTMLElement,
  /** After it closes (e.g. the journal saves what's typed). */
  onClose?: () => void,
): Panel {
  const el = document.createElement('div');
  el.id = id;
  el.hidden = true;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', label);
  document.body.append(el);
  const p: Panel = {
    el,
    open() {
      if (G.ui !== 'none') return;
      onOpen(el);
      el.hidden = false;
      G.ui = ui;
    },
    close(clicked = null) {
      if (G.ui !== ui || (clicked && (el.contains(clicked) || button?.contains(clicked)))) return;
      el.hidden = true;
      G.ui = 'none';
      onClose?.();
    },
    toggle() {
      if (G.ui === ui) p.close();
      else p.open();
    },
  };
  button?.addEventListener('click', () => p.toggle());
  return p;
}
