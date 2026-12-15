// The tuning panel (tech.md §7): backquote (`) shows or hides live sliders for every value in src/config.ts.
// "Copy values" puts the current values on the clipboard as JSON, to paste back into src/config.ts.
// Hidden by default; while one of its inputs has focus, the game ignores movement keys (src/player/input.ts).
import { CONFIG } from '../config.ts';

type Group = Record<string, number>;
const DEFAULTS: string = JSON.stringify(CONFIG);

/** The groups of CONFIG as plain records of numbers (every value in it is a number). */
function groups(): [string, Group][] {
  return Object.entries(CONFIG);
}

/** True while the player is typing or adjusting a control, so game keys should be left alone. */
export function typingIn(t: EventTarget | null): boolean {
  return (
    t instanceof HTMLInputElement ||
    t instanceof HTMLTextAreaElement ||
    t instanceof HTMLSelectElement ||
    (t instanceof HTMLElement && t.isContentEditable)
  );
}

function slider(group: Group, key: string): HTMLLabelElement {
  const v0 = group[key] ?? 0;
  const row = document.createElement('label');
  row.className = 'tune-row';
  const name = document.createElement('span');
  name.textContent = key;
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = String(v0 > 0 ? v0 * 3 : 1);
  range.step = String(v0 > 0 ? v0 / 100 : 0.01);
  range.value = String(v0);
  const out = document.createElement('output');
  out.textContent = String(v0);
  range.addEventListener('input', () => {
    const v = Number(range.value);
    group[key] = v;
    out.textContent = String(+v.toPrecision(4));
  });
  row.append(name, range, out);
  return row;
}

function build(): HTMLElement {
  const panel = document.createElement('div');
  panel.id = 'tuning';
  panel.hidden = true;
  const title = document.createElement('b');
  title.textContent = 'Tuning (` to close)';
  panel.append(title);
  for (const [name, group] of groups()) {
    const fs = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = name;
    fs.append(legend, ...Object.keys(group).map((k) => slider(group, k)));
    panel.append(fs);
  }
  const copy = document.createElement('button');
  copy.textContent = 'Copy values';
  const note = document.createElement('textarea');
  note.readOnly = true;
  note.hidden = true;
  copy.addEventListener('click', () => {
    const json = JSON.stringify(CONFIG, null, 2);
    note.value = json;
    navigator.clipboard.writeText(json).then(
      () => {
        copy.textContent = 'Copied';
        setTimeout(() => (copy.textContent = 'Copy values'), 1500);
      },
      () => {
        // no clipboard (insecure page or denied): show the JSON to copy by hand
        note.hidden = false;
        note.select();
      },
    );
  });
  const reset = document.createElement('button');
  reset.textContent = 'Reset';
  reset.addEventListener('click', () => {
    const d: Record<string, Group> = JSON.parse(DEFAULTS);
    for (const [name, group] of groups()) Object.assign(group, d[name]);
    panel.replaceWith(build());
    const fresh = document.getElementById('tuning');
    if (fresh) fresh.hidden = false;
  });
  panel.append(copy, reset, note);
  return panel;
}

export function initTuning(): void {
  document.body.append(build());
  addEventListener('keydown', (e) => {
    if (e.code !== 'Backquote' || e.repeat) return;
    // a backquote typed into some other text field (chat, later) is just a character
    const t = e.target;
    if (typingIn(t) && !(t instanceof HTMLElement && t.closest('#tuning'))) return;
    const panel = document.getElementById('tuning');
    if (panel) panel.hidden = !panel.hidden;
    e.preventDefault();
  });
}
