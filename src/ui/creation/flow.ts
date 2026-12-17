// Settler creation (accounts.md §17 step 5, settler-creation.md): ten steps, one per screen, a live preview on the
// right. Mouse for everything; 1–9 pick the step's first row of options, Enter goes on (CLAUDE.md §3). Every step
// can be skipped and "Surprise me" fills them all. The rules, ranges and the final check are shared/settler.ts (the
// server's too); player text is only ever set as text (security.md §15). Opened for a new account by a welcome
// with needsSettler (src/ui/firstSettler.ts), after a final death (src/ui/final.ts), or locally with ?create.
import { hollowTime, type DayPhase } from '../../sim/clock.ts';
import {
  ACCESSORIES,
  COAT_LENGTHS,
  DRIFTED_FROM_MAX,
  EXPRESSIONS,
  EYE,
  GARMENT_SLOTS,
  HAIR_TYPES,
  KIN,
  KIN_IDS,
  LEAVING_BEHIND_MAX,
  LIDS,
  NAME,
  PATTERN_CONTRAST,
  PATTERNS,
  SIZE,
  SettlerDraft,
  TENT_CANVAS,
  TENT_SHAPES,
  clampColour,
  clampSettler,
  defaultLook,
  morphRange,
  nameProblem,
  type ClothSlot,
  type GarmentSlot,
  type KinId,
  type Morph,
  type Range,
} from '../../../shared/settler.ts';
import { G } from '../../state.ts';
import { CURSOR_SIZES, setCursorSize, type CursorSize } from '../settings.ts';
import { buildOf, buildRange, rng, surprise, withBuild, withKin, withSkin, type Look } from './look.ts';
import { createPreview, type SettlerPreview } from './preview.ts';
import { SWATCHES, type Swatch } from './swatches.ts';

const STEPS = [
  'Kin',
  'Body',
  'Face',
  'Colours',
  'Hair',
  'Clothes',
  'One small thing',
  'Your tent',
  'Name',
  'Look at yourself',
] as const;

const nice = (s: string) => (s.split('.').pop() ?? s).replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase());
const MORPH_LABEL: Partial<Record<Morph, string>> = {
  belly: 'Belly',
  shoulders: 'Shoulders',
  leg_length: 'Leg length',
  arm_length: 'Arm length',
  hand_size: 'Hands',
  stoop: 'Posture',
  brow: 'Brow',
  nose_length: 'Nose',
  forehead: 'Forehead',
  jowls: 'Cheeks',
};

interface Result {
  draft: SettlerDraft;
}
let root: HTMLElement | null = null;
let preview: SettlerPreview | null = null;
let step = 0;
let look: Look = defaultLook();
let text = { name: '', driftedFrom: '', leavingBehind: '' };
let result: Result | null = null;
/** Who takes the new settler (beginning again after a final death, src/ui/final.ts); none for ?create. */
const WHEN: Record<DayPhase, string> = { dawn: 'at dawn', day: 'by day', dusk: 'at dusk', night: 'at night' };
let onDone: ((draft: SettlerDraft) => void) | null = null;
let seed = Date.now() >>> 0;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', txt = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt) e.textContent = txt;
  return e;
}

function set(next: Look): void {
  look = next;
  preview?.show(look);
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

function slider(label: string, r: Range, value: number, change: (v: number) => void, ends?: [string, string]) {
  const wrap = el('label', 'slider');
  const name = el('span', '', label);
  const input = el('input');
  input.type = 'range';
  input.min = String(r.min);
  input.max = String(r.max);
  input.step = '0.01';
  input.value = String(value);
  input.setAttribute('aria-label', label);
  input.addEventListener('input', () => change(Number(input.value)));
  wrap.append(name);
  if (ends) wrap.append(el('small', '', ends[0]), input, el('small', '', ends[1]));
  else wrap.append(input);
  return wrap;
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

const kinParts = (k: KinId) => KIN[k].parts;
const has = (type: string) => look.parts.some((p) => p.type === type);
const partScale = (type: string) => look.parts.find((p) => p.type === type)?.scale ?? 1;
const withPart = (type: string, on: boolean, scale?: number): Look => {
  const spec = kinParts(look.kin).find((p) => p.type === type);
  const rest = look.parts.filter((p) => p.type !== type);
  if (!on) return clampSettler({ ...look, parts: rest });
  const socket = type === EYE.type ? EYE.socket : (spec?.socket ?? '');
  return clampSettler({ ...look, parts: [...rest, { type, socket, scale: scale ?? partScale(type) }] });
};
const morph = (m: Morph) =>
  slider(MORPH_LABEL[m] ?? nice(m), morphRange(look.kin, m), look.morphs[m] ?? 0, (v) =>
    set(clampSettler({ ...look, morphs: { ...look.morphs, [m]: v } })),
  );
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
        options(
          'Kin',
          KIN_IDS.map((k) => ({ id: k, label: KIN[k].label })),
          look.kin,
          (k) => set(withKin(look, k as KinId)),
          true,
        ),
      );
      for (const p of kinParts(look.kin).filter((x) => !x.required)) {
        out.push(
          options(
            nice(p.type),
            [
              { id: 'off', label: 'No' },
              { id: 'on', label: 'Yes', ...(p.new && { soon: true }) },
            ],
            has(p.type) ? 'on' : 'off',
            (v) => set(withPart(p.type, v === 'on')),
          ),
        );
      }
      // §14: cursor size is offered on the first screen
      out.push(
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
        slider('Height', SIZE, look.size, (v) => set(clampSettler({ ...look, size: v }))),
        slider('Build', buildRange(look.kin), buildOf(look), (v) => set(withBuild(look, v)), ['slender', 'sturdy']),
        ...(['belly', 'shoulders', 'leg_length', 'arm_length', 'hand_size', 'stoop'] as Morph[]).map(morph),
      );
      break;
    case 2: {
      const ear = kinParts(look.kin).find((p) => p.required && p.socket === 'ear');
      out.push(
        options(
          'Resting face',
          EXPRESSIONS.map((x) => ({ id: x, label: nice(x) })),
          look.expression,
          (x) => set(clampSettler({ ...look, expression: x as Look['expression'] })),
          true,
        ),
        options(
          'Eye shape',
          LIDS.map((x) => ({ id: x, label: nice(x) })),
          look.lid,
          (x) => set(clampSettler({ ...look, lid: x as Look['lid'] })),
        ),
        slider('Eyes', EYE.scale, partScale(EYE.type), (v) => set(withPart(EYE.type, true, v))),
        ...(['brow', 'nose_length', 'forehead', 'jowls'] as Morph[]).map(morph),
      );
      if (ear) out.push(slider('Ears', ear.scale, partScale(ear.type), (v) => set(withPart(ear.type, true, v))));
      out.push(
        options(
          'Freckles and markings',
          PATTERNS.map((x) => ({ id: x, label: nice(x) })),
          look.pattern.type,
          (x) => set(clampSettler({ ...look, pattern: { ...look.pattern, type: x as Look['pattern']['type'] } })),
        ),
      );
      if (look.pattern.type !== 'none')
        out.push(
          slider('How strong', PATTERN_CONTRAST, look.pattern.contrast, (v) =>
            set(clampSettler({ ...look, pattern: { ...look.pattern, contrast: v } })),
          ),
        );
      break;
    }
    case 3: {
      const pal = (k: keyof Look['palette']) => (hex: string) =>
        set(clampSettler({ ...look, palette: { ...look.palette, [k]: hex } }));
      out.push(
        swatches('Skin', SWATCHES.skin, look.palette.back, (hex) => set(withSkin(look, hex))),
        swatches('Flush', SWATCHES.flush, look.palette.accent, pal('accent')),
        swatches('Eyes', SWATCHES.eye, look.palette.eye, pal('eye')),
        swatches('Hair', SWATCHES.hair, look.hair.colour, (hex) =>
          set(clampSettler({ ...look, hair: { ...look.hair, colour: hex } })),
        ),
        swatches('Glow', SWATCHES.glow, look.palette.glow, pal('glow'), true),
      );
      break;
    }
    case 4:
      out.push(
        options(
          'Hair',
          HAIR_TYPES.map((h) => ({ id: h.type, label: nice(h.type), ...(h.new && { soon: true }) })),
          look.hair.type,
          (t) => set(clampSettler({ ...look, hair: { ...look.hair, type: t } })),
          true,
        ),
      );
      break;
    case 5: {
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
    case 6:
      out.push(
        el('p', 'lede', 'The one thing you brought from wherever you drifted from.'),
        options(
          'One small thing',
          [
            { id: '', label: 'Nothing' },
            ...ACCESSORIES.map((a) => ({ id: a.type, label: nice(a.type), ...(a.new && { soon: true }) })),
          ],
          look.keepsakes[0]?.type ?? '',
          (t) => set(clampSettler({ ...look, keepsakes: t ? [{ type: t, socket: 'lapel' }] : [] })),
          true,
        ),
      );
      break;
    case 7:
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
    case 8: {
      const problem = el('p', 'problem');
      const showProblem = () => {
        problem.textContent = text.name ? (nameProblem(text.name) ?? '') : '';
      };
      showProblem();
      out.push(
        field('Your name', NAME.max, text.name, (v) => {
          text.name = v;
          showProblem();
        }),
        problem,
        field('Where did you drift from?', DRIFTED_FROM_MAX, text.driftedFrom, (v) => (text.driftedFrom = v), 'The townsfolk may ask.'),
        field('What are you leaving behind?', LEAVING_BEHIND_MAX, text.leavingBehind, (v) => (text.leavingBehind = v), 'Optional.'),
      );
      break;
    }
    case 9: {
      // the hollow's clock is New York's (CLAUDE.md, Time): name the time it really is (characters, #389)
      const when = WHEN[hollowTime(Date.now()).phase];
      out.push(el('p', 'lede', `${text.name ? text.name.trim() : 'You'}, at the riverbank ${when}.`));
      const problems = el('ul', 'problems');
      out.push(problems);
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
  const r = SettlerDraft.safeParse({ ...text, look });
  if (!r.success) {
    listProblems(
      r.error.issues.map((i) => ({
        name: i.path[0] === 'name',
        text: `${i.path[0] === 'name' ? 'Name' : nice(String(i.path.at(-1) ?? ''))}: ${i.message}`,
      })),
    );
    return;
  }
  result = { draft: r.data };
  const done = onDone;
  onDone = null;
  closeCreation();
  done?.(r.data);
}

/** The last step's list of problems, with a way back to the name when the name is the problem. */
function listProblems(items: { name: boolean; text: string }[]): void {
  root?.querySelector('.problems')?.replaceChildren(
    ...items.map((p) => {
      const li = el('li', '', p.text + ' ');
      if (p.name) {
        const fix = el('button', 'fix', 'Choose a name');
        fix.type = 'button';
        fix.addEventListener('click', () => go(8));
        li.append(fix);
      }
      return li;
    }),
  );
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
  look = clampSettler(start);
  step = opts.problem ? STEPS.length - 1 : 0;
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
  preview.spin(!reduced());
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
  preview.show(look);
  render();
  if (opts.problem) listProblems([opts.problem]);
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
    text: { ...text },
    preview: preview?.state() ?? null,
  };
}

/** For tests: repeatable surprises. */
export function setSurpriseSeed(s: number): void {
  seed = s;
}

/** Reset the text fields (a new life starts with none: §13). */
export function resetCreationText(): void {
  text = { name: '', driftedFrom: '', leavingBehind: '' };
}
