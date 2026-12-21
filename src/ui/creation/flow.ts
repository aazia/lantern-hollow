// Settler creation (accounts.md §17 step 5, settler-creation.md): five steps, one per screen, a live preview on the
// right. Mouse for everything; 1–9 pick the step's first row of options, Enter goes on (CLAUDE.md §3). Every step
// can be skipped and "Surprise me" fills them all. The rules, ranges and the final check are shared/settler.ts (the
// server's too); player text is only ever set as text (security.md §15). Opened for a new account by a welcome
// with needsSettler (src/ui/firstSettler.ts), after a final death (src/ui/final.ts), or locally with ?create.
import {
  COAT_LENGTHS,
  GARMENT_SLOTS,
  HAIR_TYPES,
  NAME,
  SettlerDraft,
  TENT_CANVAS,
  TENT_SHAPES,
  clampColour,
  clampSettler,
  defaultLook,
  nameProblem,
  type ClothSlot,
  type GarmentSlot,
} from '../../../shared/settler.ts';
import { G } from '../../state.ts';
import { CURSOR_SIZES, setCursorSize, type CursorSize } from '../settings.ts';
import { fixedLook, rng, surprise, withSkin, type Look } from './look.ts';
import { createPreview, type SettlerPreview } from './preview.ts';
import { SWATCHES, type Swatch } from './swatches.ts';

const STEPS = ['Skin and eyes', 'Hair', 'Clothes', 'Your tent', 'Name'] as const;
const TENT_STEP = 3;
const NAME_STEP = STEPS.length - 1;

const nice = (s: string) => (s.split('.').pop() ?? s).replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** The server's name rules, and no apostrophes (first-session brief). */
const nameTrouble = (name: string): string | null =>
  /['’]/.test(name) ? 'no apostrophes' : nameProblem(name);

interface Result {
  draft: SettlerDraft;
}
let root: HTMLElement | null = null;
let preview: SettlerPreview | null = null;
let step = 0;
let look: Look = fixedLook(defaultLook());
let name = '';
let result: Result | null = null;
/** Why the server turned the settler down, when it isn't the name (shown on the last screen). */
let refused = '';
/** Who takes the new settler (beginning again after a final death, src/ui/final.ts); none for ?create. */
let onDone: ((draft: SettlerDraft) => void) | null = null;
let seed = Date.now() >>> 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt) e.textContent = txt;
  return e;
}

function set(next: Look): void {
  look = next;
  render();
}

// ---------- controls ----------

interface Opt {
  id: string;
  label: string;
  soon?: boolean;
}
/** A row of choices. The first keyed row of a step answers 1–9. */
function options(label: string, opts: readonly Opt[], current: string, pick: (id: string) => void, keyed = false) {
  const box = el('fieldset', 'opts' + (keyed ? ' keyed' : ''));
  box.append(el('legend', '', label));
  opts.forEach((o, i) => {
    const b = el('button', 'opt', (keyed && i < 9 ? `${i + 1} ` : '') + o.label + (o.soon ? ' (coming soon)' : ''));
    b.type = 'button';
    b.dataset.id = o.id;
    b.setAttribute('aria-pressed', String(o.id === current));
    if (o.soon) {
      b.disabled = true;
      b.title = 'Coming soon';
    } else b.addEventListener('click', () => pick(o.id));
    box.append(b);
  });
  return box;
}

/** Named swatches plus a free colour picker that is clamped to the hollow's range (§6). */
function swatches(label: string, list: readonly Swatch[], current: string, pick: (hex: string) => void, warm = false) {
  const box = el('fieldset', 'swatches');
  box.append(el('legend', '', label));
  for (const s of list) {
    const b = el('button', 'swatch');
    b.type = 'button';
    b.style.background = s.hex;
    b.title = s.name;
    b.setAttribute('aria-label', s.name);
    b.dataset.hex = s.hex;
    b.setAttribute('aria-pressed', String(s.hex === current));
    b.addEventListener('click', () => pick(s.hex));
    box.append(b);
  }
  const free = el('input', 'free');
  free.type = 'color';
  free.value = current;
  free.title = 'Any colour (kept within the hollow’s range)';
  free.setAttribute('aria-label', `${label}: any colour`);
  free.addEventListener('change', () => pick(clampColour(free.value, warm)));
  box.append(free);
  return box;
}

function field(label: string, max: number, value: string, change: (v: string) => void, note = '') {
  const wrap = el('label', 'field');
  wrap.append(el('span', '', label));
  const input = el('input');
  input.type = 'text';
  input.maxLength = max;
  input.value = value;
  input.setAttribute('aria-label', label);
  input.addEventListener('input', () => change(input.value));
  wrap.append(input);
  if (note) wrap.append(el('small', '', note));
  return wrap;
}

// ---------- the steps ----------

const garment = (slot: GarmentSlot) => look.clothes.find((g) => slotOfType(g.type) === slot);
function slotOfType(type: string): GarmentSlot | undefined {
  return (Object.keys(GARMENT_SLOTS) as GarmentSlot[]).find((s) =>
    (GARMENT_SLOTS[s].options as readonly { type: string }[]).some((o) => o.type === type),
  );
}

function body(): HTMLElement[] {
  const out: HTMLElement[] = [];
  switch (step) {
    case 0: {
      out.push(
        swatches('Skin', SWATCHES.skin, look.palette.back, (hex) => set(withSkin(look, hex))),
        swatches('Eyes', SWATCHES.eye, look.palette.eye, (hex) =>
          set(clampSettler({ ...look, palette: { ...look.palette, eye: hex } })),
        ),
        // §14: cursor size is offered on the first screen
        options(
          'Cursor size',
          (Object.keys(CURSOR_SIZES) as CursorSize[]).map((s) => ({ id: s, label: nice(s) })),
          document.documentElement.dataset.cursorSize ?? 'normal',
          (s) => {
            setCursorSize(s as CursorSize);
            render();
          },
        ),
      );
      break;
    }
    case 1:
      out.push(
        options(
          'Hair',
          HAIR_TYPES.map((h) => ({ id: h.type, label: nice(h.type), ...(h.new && { soon: true }) })),
          look.hair.type,
          (t) => set(clampSettler({ ...look, hair: { ...look.hair, type: t } })),
          true,
        ),
        swatches('Hair colour', SWATCHES.hair, look.hair.colour, (hex) =>
          set(clampSettler({ ...look, hair: { ...look.hair, colour: hex } })),
        ),
      );
      break;
    case 2: {
      let first = true;
      for (const slot of Object.keys(GARMENT_SLOTS) as GarmentSlot[]) {
        const s = GARMENT_SLOTS[slot];
        const now = garment(slot);
        const opts: Opt[] = [
          ...(s.optional ? [{ id: '', label: slot === 'feet' ? 'Barefoot' : 'None' }] : []),
          ...(s.options as readonly { type: string; new?: true }[]).map((o) => ({
            id: o.type,
            label: nice(o.type),
            ...(o.new && { soon: true }),
          })),
        ];
        out.push(
          options(
            nice(slot === 'mid' ? 'top' : slot === 'outer' ? 'over' : slot),
            opts,
            now?.type ?? '',
            (t) => {
              const rest = look.clothes.filter((g) => slotOfType(g.type) !== slot);
              const colour: ClothSlot = slot === 'head' ? 'outer' : slot;
              set(clampSettler({ ...look, clothes: t ? [...rest, { type: t, colour }] : rest }));
            },
            first,
          ),
        );
        first = false;
        if (now?.type === 'coat.long')
          out.push(
            options(
              'Coat length',
              COAT_LENGTHS.map((l) => ({ id: l, label: nice(l) })),
              now.length ?? 'long',
              (l) =>
                set(
                  clampSettler({
                    ...look,
                    clothes: look.clothes.map((g) =>
                      g.type === 'coat.long' ? { ...g, length: l as (typeof COAT_LENGTHS)[number] } : g,
                    ),
                  }),
                ),
            ),
          );
      }
      for (const c of ['mid', 'outer', 'lower', 'feet'] as ClothSlot[])
        out.push(
          swatches(`${nice(c === 'mid' ? 'top' : c === 'outer' ? 'over' : c)} colour`, SWATCHES.cloth, look.cloth[c], (hex) =>
            set(clampSettler({ ...look, cloth: { ...look.cloth, [c]: hex } })),
          ),
        );
      break;
    }
    case TENT_STEP:
      out.push(
        options(
          'Shape',
          TENT_SHAPES.map((s) => ({ id: s, label: nice(s) })),
          look.tent.shape,
          (s) => set(clampSettler({ ...look, tent: { ...look.tent, shape: s as Look['tent']['shape'] } })),
          true,
        ),
        options(
          'Canvas',
          TENT_CANVAS.map((c) => ({ id: c.hex, label: nice(c.name) })),
          look.tent.canvas,
          (hex) => set(clampSettler({ ...look, tent: { ...look.tent, canvas: hex } })),
        ),
      );
      break;
    case NAME_STEP: {
      out.push(
        field('Your name', NAME.max, name, (v) => (name = v)),
        el('p', 'lede', 'Letters, spaces and hyphens. It is what everyone will call you.'),
      );
      if (refused) out.push(el('p', 'problem', refused));
      break;
    }
  }
  return out;
}

// ---------- the shell ----------

function go(to: number): void {
  step = Math.max(0, Math.min(STEPS.length - 1, to));
  render();
}

function finish(): void {
  const trouble = nameTrouble(name);
  if (trouble) return nameDialog(trouble);
  const r = SettlerDraft.safeParse({ name, driftedFrom: '', leavingBehind: '', look });
  if (!r.success) {
    refused = r.error.issues.map((i) => `${nice(String(i.path.at(-1) ?? ''))}: ${i.message}`).join(' ');
    return go(NAME_STEP);
  }
  result = { draft: r.data };
  const done = onDone;
  onDone = null;
  closeCreation();
  done?.(r.data);
}

/** A name that won't do: the reason and the name field together, in the middle of the screen. */
function nameDialog(reason: string): void {
  root?.querySelector('.name-popup')?.remove();
  const back = el('div', 'name-popup');
  const box = el('div', 'name-box');
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Your name');
  const why = el('p', 'problem', reason.replace(/^./, (c) => c.toUpperCase()) + '.');
  const input = field('Your name', NAME.max, name, (v) => (name = v));
  const retry = () => {
    const still = nameTrouble(name);
    if (still) return nameDialog(still);
    back.remove();
    refused = '';
    render();
  };
  const ok = el('button', 'ok', 'Use this name');
  ok.type = 'button';
  ok.addEventListener('click', retry);
  box.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Enter here answers the popup, not the screen behind it
    if (e.key === 'Enter') {
      e.preventDefault();
      retry();
    }
  });
  box.append(why, input, ok);
  back.append(box);
  root?.append(back);
  box.querySelector('input')?.focus();
}

function render(): void {
  if (!root) return;
  const rail = root.querySelector('.rail') as HTMLElement;
  rail.replaceChildren(
    ...STEPS.map((s, i) => {
      const b = el('button', 'rail-step', `${i + 1}. ${s}`);
      b.type = 'button';
      b.setAttribute('aria-current', String(i === step));
      b.addEventListener('click', () => go(i));
      return b;
    }),
  );
  const panel = root.querySelector('.step') as HTMLElement;
  const h = el('h2', '', STEPS[step]);
  h.append(el('small', 'count', ` ${step + 1} of ${STEPS.length}`));
  panel.replaceChildren(h, ...body());
  const nav = root.querySelector('.nav') as HTMLElement;
  const btn = (label: string, cls: string, fn: () => void, disabled = false) => {
    const b = el('button', cls, label);
    b.type = 'button';
    b.disabled = disabled;
    b.addEventListener('click', fn);
    return b;
  };
  const last = step === STEPS.length - 1;
  nav.replaceChildren(
    btn('Back', 'back', () => go(step - 1), step === 0),
    ...(last ? [] : [btn('Skip', 'skip', () => go(step + 1))]),
    last ? btn('Enter the hollow', 'enter', finish) : btn('Next', 'next', () => go(step + 1)),
  );
  root.dataset.step = String(step + 1);
  preview?.show(look, step === TENT_STEP ? 'tent' : 'settler');
}

function onKey(e: KeyboardEvent): void {
  if (!root) return;
  const typing = e.target instanceof HTMLInputElement && e.target.type === 'text';
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    if (e.target instanceof HTMLButtonElement && !typing) return; // a focused button gets its own Enter
    e.preventDefault();
    if (step === STEPS.length - 1) finish();
    else go(step + 1);
    return;
  }
  if (typing) return;
  const m = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  if (m) {
    const b = root.querySelectorAll<HTMLButtonElement>('.step .opts.keyed .opt')[Number(m[2]) - 1];
    if (b && !b.disabled) {
      e.preventDefault();
      b.click();
    }
  }
}

/**
 * Open settler creation. `done` takes the new settler when "Enter the hollow" is pressed; `problem` reopens it on the
 * last step with that problem listed (the server turned the settler down, e.g. a name someone has).
 */
export function openCreation(
  start: Look = defaultLook(),
  opts: { done?: (draft: SettlerDraft) => void; problem?: { name: boolean; text: string } } = {},
): void {
  if (root) return;
  onDone = opts.done ?? null;
  look = fixedLook(clampSettler(start));
  step = opts.problem ? NAME_STEP : 0;
  refused = opts.problem && !opts.problem.name ? opts.problem.text : '';
  result = null;
  root = el('section');
  root.id = 'creation';
  root.setAttribute('aria-label', 'Create your settler');
  const head = el('header');
  head.append(el('h1', '', 'Create your settler'));
  const surpriseBtn = el('button', 'surprise', 'Surprise me');
  surpriseBtn.type = 'button';
  surpriseBtn.addEventListener('click', () => set(surprise(rng(seed++))));
  head.append(surpriseBtn);
  const main = el('div', 'body');
  const left = el('div', 'left');
  left.append(el('nav', 'rail'), el('div', 'step'), el('div', 'nav'));
  const right = el('div', 'right');
  preview = createPreview();
  const lightBtn = el('button', 'light', 'Daylight');
  lightBtn.type = 'button';
  lightBtn.addEventListener('click', () => {
    const day = preview?.state().light !== 'day';
    preview?.light(day ? 'day' : 'dusk');
    lightBtn.textContent = day ? 'Dusk' : 'Daylight';
  });
  right.append(preview.el, lightBtn);
  main.append(left, right);
  root.append(head, main);
  document.body.append(root);
  G.ui = 'creation';
  addEventListener('keydown', onKey);
  render();
  if (opts.problem?.name) nameDialog(opts.problem.text);
}

export function closeCreation(): void {
  if (!root) return;
  removeEventListener('keydown', onKey);
  preview?.dispose();
  preview = null;
  root.remove();
  root = null;
  G.ui = 'none';
}

/** What was made, kept in memory only until the server takes it (accounts, P5). */
export function creationResult(): SettlerDraft | null {
  return result?.draft ?? null;
}

/** For tests. */
export function creationState() {
  return {
    open: !!root,
    step: step + 1,
    look,
    text: { name },
    preview: preview?.state() ?? null,
  };
}

/** For tests: repeatable surprises. */
export function setSurpriseSeed(s: number): void {
  seed = s;
}

/** Reset the text fields (a new life starts with none: §13). */
export function resetCreationText(): void {
  name = '';
}
