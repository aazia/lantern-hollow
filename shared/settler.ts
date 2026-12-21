// The settler record (settler-creation.md §3–12): what a player chooses at creation, as data the client offers and
// the server accepts. One source for both: the client builds its screens from these lists and calls clampSettler
// live; the server calls parseSettler and rejects anything outside them. Cosmetic only (§1): nothing here changes
// stats. Pure; no imports beyond zod, so the client bundle stays small.
//
// Not decided by the doc, marked [DEFAULT, Azia to confirm]: the colour clamp numbers, the pattern scale range,
// part sockets and the tent canvas hexes (visuals may tune these once content/plans/biped.json exists).
import { z } from 'zod';

// ---------- ranges and options (exported data) ----------

/** §4 Height. */
export const SIZE = { min: 0.92, max: 1.08, default: 1.0 } as const;

export type Range = { readonly min: number; readonly max: number };

/** §4–5: the standard morph ranges. Default 0 for every morph. `head` and `age` are not choices. */
export const MORPHS = {
  slender: { min: 0, max: 0.6 },
  girth: { min: 0, max: 0.6 },
  belly: { min: 0, max: 0.5 },
  shoulders: { min: -0.3, max: 0.5 },
  leg_length: { min: -0.2, max: 0.3 },
  arm_length: { min: -0.1, max: 0.3 },
  hand_size: { min: 0, max: 0.4 },
  stoop: { min: 0, max: 0.3 },
  brow: { min: -0.3, max: 0.6 },
  nose_length: { min: -0.5, max: 0.5 },
  forehead: { min: -0.3, max: 0.5 },
  jowls: { min: -0.3, max: 0.3 },
} as const satisfies Record<string, Range>;
export type Morph = keyof typeof MORPHS;
export const MORPH_NAMES = Object.keys(MORPHS) as Morph[];

export const KIN_IDS = ['drifter', 'fae-touched', 'goblin-kin', 'moth-kin', 'ogre-kin', 'bat-kin'] as const;
export type KinId = (typeof KIN_IDS)[number];

/** A part a kin brings: `required` ones are always worn (scale within range), the others are the player's choice. */
export interface KinPart {
  readonly type: string;
  readonly socket: string;
  readonly scale: Range;
  readonly required: boolean;
  /** Visuals hasn't made it yet (§15): show it greyed out as "coming soon". */
  readonly new?: true;
}

const ear = (type: string, more: Partial<KinPart> = {}): KinPart => ({
  type,
  socket: 'ear',
  scale: { min: 0.8, max: 1.2 },
  required: true,
  ...more,
});

/** §3: the six kin, each a set of parts and the morph ranges it opens (overrides of MORPHS). */
export const KIN: Record<
  KinId,
  {
    readonly label: string;
    readonly parts: readonly KinPart[];
    readonly morphs: Partial<Record<Morph, Range>>;
  }
> = {
  drifter: { label: 'Drifter', parts: [ear('ear.round')], morphs: {} },
  'fae-touched': {
    label: 'Fae-touched',
    parts: [
      ear('ear.fae'),
      { type: 'wings.fae', socket: 'back', scale: { min: 0.5, max: 0.7 }, required: false },
    ],
    morphs: { slender: { min: 0, max: 0.6 } },
  },
  'goblin-kin': {
    label: 'Goblin-kin',
    parts: [ear('ear.goblin')],
    morphs: { nose_length: { min: -0.5, max: 0.8 }, hand_size: { min: 0, max: 0.6 } },
  },
  'moth-kin': {
    label: 'Moth-kin',
    parts: [
      { type: 'antennae.thin', socket: 'head_top', scale: { min: 0.8, max: 1.2 }, required: true, new: true },
      { type: 'wings.moth', socket: 'back', scale: { min: 0.6, max: 0.6 }, required: false, new: true },
      { type: 'ruff.small', socket: 'neck', scale: { min: 0.8, max: 1.2 }, required: false, new: true },
    ],
    morphs: {},
  },
  'ogre-kin': {
    label: 'Ogre-kin',
    parts: [
      ear('ear.ogre'),
      { type: 'tusk.small', socket: 'jaw', scale: { min: 0.6, max: 0.8 }, required: false },
    ],
    morphs: {
      girth: { min: 0, max: 0.8 },
      belly: { min: 0, max: 0.8 },
      shoulders: { min: -0.3, max: 0.8 },
      hand_size: { min: 0, max: 0.8 },
      brow: { min: -0.3, max: 0.8 },
    },
  },
  'bat-kin': {
    label: 'Bat-kin',
    parts: [
      ear('ear.bat.small', { new: true }),
      { type: 'wings.bat', socket: 'back', scale: { min: 0.6, max: 0.6 }, required: false, new: true },
    ],
    morphs: { nose_length: { min: -0.6, max: 0.5 }, stoop: { min: 0, max: 0.3 } },
  },
};

/** §5 Eyes: every settler has `eye.almond`; moth-kin's range is the same top end (1.3). */
export const EYE = {
  type: 'eye.almond',
  socket: 'eye',
  scale: { min: 0.9, max: 1.3 },
  default: 1.0,
} as const;

/** The range of a morph for a kin. */
export const morphRange = (kin: KinId, m: Morph): Range => KIN[kin].morphs[m] ?? MORPHS[m];

export const LIDS = ['open', 'soft', 'sleepy'] as const;
export const EXPRESSIONS = ['neutral', 'pleased', 'sceptical', 'interested'] as const;
export const PATTERNS = ['none', 'freckles', 'spots'] as const;
export const PATTERN_CONTRAST = { min: 0, max: 0.4, default: 0.2 } as const;
/** [DEFAULT, Azia to confirm] the doc gives no range; §12's example uses 6. */
export const PATTERN_SCALE = { min: 2, max: 10, default: 6 } as const;

/** §7 Hair. */
export const HAIR_TYPES: readonly { readonly type: string; readonly new?: true }[] = [
  { type: 'none' },
  { type: 'short' },
  { type: 'bun' },
  { type: 'long' },
  { type: 'braids', new: true },
  { type: 'curls', new: true },
  { type: 'tuft', new: true },
  { type: 'cropped', new: true },
  { type: 'ponytail', new: true },
];

export const CLOTH_SLOTS = ['outer', 'mid', 'lower', 'feet', 'neck', 'lining'] as const;
export type ClothSlot = (typeof CLOTH_SLOTS)[number];

/** §8: the garment slots, their options (`null` = nothing in that slot) and defaults. At most one garment per slot. */
export const GARMENT_SLOTS = {
  mid: { options: [{ type: 'tunic' }, { type: 'dress.wrap' }], optional: false, default: 'tunic' },
  outer: {
    options: [
      { type: 'cloak' },
      { type: 'coat.long' },
      { type: 'waistcoat' },
      { type: 'apron' },
      { type: 'cardigan', new: true },
      { type: 'jacket', new: true },
    ],
    optional: true,
    default: 'cloak',
  },
  lower: {
    options: [{ type: 'trousers' }, { type: 'skirt', new: true }, { type: 'shorts', new: true }],
    optional: false,
    default: 'trousers',
  },
  feet: { options: [{ type: 'boots' }], optional: true, default: 'boots' }, // none = barefoot
  neck: {
    options: [{ type: 'neckcloth' }, { type: 'ribbon.neck', new: true }, { type: 'scarf', new: true }],
    optional: true,
    default: null,
  },
  head: {
    options: [{ type: 'hood' }, { type: 'hat.soft', new: true }, { type: 'headband', new: true }],
    optional: true,
    default: null,
  },
} as const satisfies Record<
  string,
  { options: readonly { type: string; new?: true }[]; optional: boolean; default: string | null }
>;
export type GarmentSlot = keyof typeof GARMENT_SLOTS;
/** §8 "short or long" for the long coat is a variant, not a slot option. */
export const COAT_LENGTHS = ['short', 'long'] as const;
/** The schema's limit (§8). */
export const MAX_GARMENTS = 6;

/** §9: the one small thing a settler arrives with, and where keepsakes may be worn. */
export const ACCESSORIES: readonly { readonly type: string; readonly new?: true }[] = [
  { type: 'keepsake.feather' },
  { type: 'keepsake.stone' },
  { type: 'keepsake.flower' },
  { type: 'keepsake.ribbon' },
  { type: 'keepsake.bell', new: true },
];
export const KEEPSAKE_SOCKETS = ['lapel', 'neck_pin', 'keepsake_wrist'] as const;
/** Gifts from NPCs and friends can be worn too, up to this many in all (§9). */
export const MAX_KEEPSAKES = 4;

/** §9: the cast's signature parts, never offered to or accepted from players. */
export const RESERVED_PARTS = [
  'wings.dragonfly',
  'flowers.scatter',
  'antennae.feather',
  'pack.travel',
  'ukulele',
  'skates',
  'ear.bat',
  'scarf.long',
  'cap.velvet',
  'tusk',
  'tusk.large',
  'bow',
  'staff.warden',
  'wings.warden',
] as const;

/** §10: at creation only shape and canvas. Canvas hexes [DEFAULT, Azia to confirm], drawn from look.png. */
export const TENT_SHAPES = ['ridge', 'dome', 'lean-to'] as const;
export const TENT_CANVAS = [
  { name: 'undyed', hex: '#d8ccb0' },
  { name: 'moss', hex: '#6a8a5a' },
  { name: 'rust', hex: '#a85a3a' },
  { name: 'plum', hex: '#6a4a6a' },
  { name: 'teal', hex: '#3a7a7a' },
  { name: 'ochre', hex: '#c0903a' },
] as const;

/**
 * §6: free colours are clamped to the hollow's range (HSV, s and v in 0..1). Glow is warm only (hue in degrees).
 * [DEFAULT, Azia to confirm] numbers; the curated swatches themselves are visuals' (from look.png).
 */
export const COLOUR_CLAMP = {
  saturation: { min: 0.12, max: 0.8 },
  brightness: { min: 0.18, max: 0.95 },
  glowHue: { min: 15, max: 65 },
  /** Glow is light itself, so it may be brighter (and must not be dim). */
  glowBrightness: { min: 0.6, max: 1 },
} as const;

export const PALETTE_KEYS = ['back', 'belly', 'pattern', 'accent', 'glow', 'eye'] as const;

/** §11 */
export const NAME = { min: 2, max: 20 } as const;
export const DRIFTED_FROM_MAX = 80;
export const LEAVING_BEHIND_MAX = 120;
/** The cast's names, whole or in part (tests/unit/settler.test.ts keeps this in step with content/cast/). */
export const CAST_NAMES = [
  'augie',
  'obscura',
  'bagel',
  'bernardo',
  'soares',
  'hank',
  'walden',
  'lune',
  'simone',
  'de bouquet',
  'chronicler',
] as const;

// ---------- colours ----------

const HEX = /^#[0-9a-f]{6}$/;

function hexToHsv(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255;
  const max = Math.max(r, g, b),
    d = max - Math.min(r, g, b);
  let h = 0;
  if (d > 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, max === 0 ? 0 : d / max, max];
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s,
    x = c * (1 - Math.abs(((h / 60) % 2) - 1)),
    m = v - c;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return (
    '#' +
    [r, g, b]
      .map((u) =>
        Math.round((u + m) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

const clampN = (x: number, r: Range) => Math.min(r.max, Math.max(r.min, x));

/** A colour moved into the hollow's range (§6); `warm` also pulls the hue into the glow range. */
export function clampColour(hex: string, warm = false): string {
  const c = HEX.test(hex.toLowerCase()) ? hex.toLowerCase() : '#808080';
  const [h0, s, v] = hexToHsv(c);
  let h = h0;
  if (warm) {
    // Outside the warm band: move to whichever end is nearer around the colour wheel.
    const { min, max } = COLOUR_CLAMP.glowHue;
    const around = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    if (h < min || h > max) h = around(h, min) <= around(h, max) ? min : max;
  }
  return hsvToHex(
    h,
    clampN(s, COLOUR_CLAMP.saturation),
    clampN(v, warm ? COLOUR_CLAMP.glowBrightness : COLOUR_CLAMP.brightness),
  );
}

/** Whether a colour is already inside the range (what the server checks): clamping it moves no channel by more than
 *  2 of 255, which absorbs the rounding of dark and greyish colours, where hue and saturation are imprecise. */
export function colourOk(hex: string, warm = false): boolean {
  if (!HEX.test(hex)) return false;
  const c = clampColour(hex, warm);
  const ch = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return [0, 1, 2].every((i) => Math.abs(ch(hex, i) - ch(c, i)) <= 2);
}

// ---------- the record ----------

const colour = z.string().regex(HEX, 'a #rrggbb colour');
const warmColour = colour.refine((c) => colourOk(c, true), 'outside the warm glow range');
const hollowColour = colour.refine((c) => colourOk(c), 'outside the hollow’s colour range');
const num = z.number().finite();

const Part = z.strictObject({ type: z.string().max(40), socket: z.string().max(24), scale: num });
const Garment = z.strictObject({
  type: z.string().max(24),
  colour: z.enum(CLOTH_SLOTS),
  length: z.enum(COAT_LENGTHS).optional(),
});

/** The look: a biped preset (§12) without the server-assigned id. */
const PresetFields = z.strictObject({
  kin: z.enum(KIN_IDS),
  size: num,
  morphs: z.partialRecord(z.enum(MORPH_NAMES as [Morph, ...Morph[]]), num),
  lid: z.enum(LIDS),
  palette: z.strictObject({
    back: hollowColour,
    belly: hollowColour,
    pattern: hollowColour,
    accent: hollowColour,
    glow: warmColour,
    eye: hollowColour,
  }),
  cloth: z.strictObject(
    Object.fromEntries(CLOTH_SLOTS.map((s) => [s, hollowColour])) as Record<ClothSlot, typeof hollowColour>,
  ),
  clothes: z.array(Garment).max(MAX_GARMENTS),
  hair: z.strictObject({ type: z.string().max(16), colour: hollowColour }),
  parts: z.array(Part).max(6),
  keepsakes: z
    .array(z.strictObject({ type: z.string().max(40), socket: z.enum(KEEPSAKE_SOCKETS) }))
    .max(MAX_KEEPSAKES),
  pattern: z.strictObject({ type: z.enum(PATTERNS), scale: num, contrast: num }),
  expression: z.enum(EXPRESSIONS),
  tent: z.strictObject({
    shape: z.enum(TENT_SHAPES),
    canvas: z.enum(TENT_CANVAS.map((c) => c.hex) as [string, ...string[]]),
  }),
});

/**
 * A memorial tree's shape (survival.md §16.6; agreed with props, 2026-12-16): the dead life's kin, build, hair, parts
 * and glow, so the tree reads as them. From that life's settler record only, never a later life's.
 */
export const MemorialShape = PresetFields.pick({
  kin: true,
  size: true,
  morphs: true,
  hair: true,
  parts: true,
}).extend({ glow: warmColour });
export type MemorialShape = z.infer<typeof MemorialShape>;

/** The shape from a stored settler record (JSON), or the plain drifter's when it's missing or doesn't parse. */
export function memorialShape(settlerJson: string | null): MemorialShape {
  const fallback = (): MemorialShape => {
    const d = defaultLook('drifter');
    return { kin: d.kin, size: d.size, morphs: d.morphs, hair: d.hair, parts: d.parts, glow: d.palette.glow };
  };
  if (!settlerJson) return fallback();
  try {
    const look = (JSON.parse(settlerJson) as { look?: Partial<SettlerLook> } | null)?.look;
    const r = MemorialShape.safeParse({
      kin: look?.kin,
      size: look?.size,
      morphs: look?.morphs,
      hair: look?.hair,
      parts: look?.parts,
      glow: look?.palette?.glow,
    });
    return r.success ? r.data : fallback();
  } catch {
    return fallback();
  }
}

/**
 * A settler's look, on the wire and in storage (one schema: creation sends it, the server stores it, and every client
 * gets it in `welcome`, `joined` and `settled` to draw that settler). Enums, colours, numbers and catalogue ids only.
 */
export const SettlerLook = PresetFields.superRefine((p, ctx) => {
  for (const problem of lookProblems(p)) ctx.addIssue({ code: 'custom', message: problem });
});
export type SettlerLook = z.infer<typeof SettlerLook>;

const playerText = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((s) => s.replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(max));

/** What the client sends and the server stores per life (§11–12). `driftedFrom` and `leavingBehind` are untrusted
 *  player text (security.md §15), kept with the life and never in the preset; `leavingBehind` never reaches a prompt. */
export const SettlerDraft = z.strictObject({
  name: z.string().superRefine((n, ctx) => {
    const why = nameProblem(n);
    if (why) ctx.addIssue({ code: 'custom', message: why });
  }),
  driftedFrom: playerText(DRIFTED_FROM_MAX),
  leavingBehind: playerText(LEAVING_BEHIND_MAX),
  look: SettlerLook,
});
export type SettlerDraft = z.infer<typeof SettlerDraft>;

/** A stored life's look (players.settler JSON), or null when it's missing or no longer valid: never forwarded unchecked. */
export function lookOf(settlerJson: string | null): SettlerLook | null {
  if (!settlerJson) return null;
  try {
    const r = SettlerLook.safeParse((JSON.parse(settlerJson) as { look?: unknown } | null)?.look);
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** The saved preset (§12): the look plus the server-assigned id and the plan. */
export type SettlerPreset = SettlerLook & { id: string; plan: 'biped' };
export const toPreset = (look: SettlerLook, accountId: string, life: number): SettlerPreset => ({
  id: `settler-${accountId}-${life}`,
  plan: 'biped',
  ...look,
});

/** Why a name can't be used (format and cast names only; the server adds its blocklist and uniqueness). */
export function nameProblem(raw: string): string | null {
  const n = raw.replace(/\s+/g, ' ').trim();
  if (n.length < NAME.min || n.length > NAME.max) return `${NAME.min}–${NAME.max} characters`;
  if (!/^[\p{L}][\p{L}' -]*$/u.test(n)) return 'letters, spaces, apostrophes and hyphens only';
  const lower = n.toLowerCase();
  if (
    CAST_NAMES.some(
      (c) => lower === c || lower.split(/[ '-]+/).includes(c) || (c.includes(' ') && lower.includes(c)),
    )
  )
    return 'that name belongs to someone in the hollow';
  return null;
}

const partSpec = (kin: KinId, type: string) => KIN[kin].parts.find((p) => p.type === type);
const slotOf = (type: string): GarmentSlot | undefined =>
  (Object.keys(GARMENT_SLOTS) as GarmentSlot[]).find((s) =>
    GARMENT_SLOTS[s].options.some((o) => o.type === type),
  );
const inRange = (x: number, r: Range) => x >= r.min - 1e-9 && x <= r.max + 1e-9;

/** Everything wrong with a look, in plain words (empty = acceptable). The server's check. */
export function lookProblems(p: z.infer<typeof PresetFields>): string[] {
  const out: string[] = [];
  if (!inRange(p.size, SIZE)) out.push('size out of range');
  for (const [m, v] of Object.entries(p.morphs) as [Morph, number][])
    if (!inRange(v, morphRange(p.kin, m))) out.push(`${m} out of range`);
  if ((p.morphs.slender ?? 0) > 0 && (p.morphs.girth ?? 0) > 0)
    out.push('build is slender or sturdy, not both');
  const reserved = new Set<string>(RESERVED_PARTS);
  const seen = new Set<string>();
  let eye = 0;
  for (const part of p.parts) {
    if (reserved.has(part.type)) out.push(`${part.type} is reserved`);
    else if (part.type === EYE.type) {
      eye++;
      if (part.socket !== EYE.socket || !inRange(part.scale, EYE.scale)) out.push('eye out of range');
    } else {
      const spec = partSpec(p.kin, part.type);
      if (!spec) out.push(`${part.type} is not a ${p.kin} part`);
      else if (spec.socket !== part.socket || !inRange(part.scale, spec.scale))
        out.push(`${part.type} out of range`);
    }
    if (seen.has(part.type)) out.push(`${part.type} twice`);
    seen.add(part.type);
  }
  if (eye !== 1) out.push('one eye.almond');
  for (const spec of KIN[p.kin].parts)
    if (spec.required && !seen.has(spec.type)) out.push(`${spec.type} missing`);
  const slots = new Set<GarmentSlot>();
  for (const g of p.clothes) {
    const slot = reserved.has(g.type) ? undefined : slotOf(g.type);
    if (!slot) out.push(`${g.type} is not a garment`);
    else if (slots.has(slot)) out.push(`two garments in ${slot}`);
    else slots.add(slot);
    if (g.length && g.type !== 'coat.long') out.push('only the coat has a length');
  }
  for (const s of Object.keys(GARMENT_SLOTS) as GarmentSlot[])
    if (!GARMENT_SLOTS[s].optional && !slots.has(s)) out.push(`${s} garment missing`);
  if (!HAIR_TYPES.some((h) => h.type === p.hair.type)) out.push('unknown hair');
  const accessories = new Set(ACCESSORIES.map((a) => a.type));
  for (const k of p.keepsakes)
    if (reserved.has(k.type) || !k.type.startsWith('keepsake.')) out.push(`${k.type} is not a keepsake`);
  if (p.keepsakes.length > 0 && !accessories.has(p.keepsakes[0]?.type ?? ''))
    out.push('the first keepsake is the accessory you arrived with');
  if (!inRange(p.pattern.contrast, PATTERN_CONTRAST) || !inRange(p.pattern.scale, PATTERN_SCALE))
    out.push('pattern out of range');
  return out;
}

/** Server: parse and check a settler from the client. Throws nothing; returns the problems instead. */
export function parseSettler(
  input: unknown,
): { ok: true; settler: SettlerDraft } | { ok: false; problems: string[] } {
  const r = SettlerDraft.safeParse(input);
  return r.success
    ? { ok: true, settler: r.data }
    : { ok: false, problems: r.error.issues.map((i) => `${i.path.join('.') || 'settler'}: ${i.message}`) };
}

// ---------- new arrivals (Azia's first-session brief) ----------

/** Every new arrival glows the same (Azia: "same glow"). */
export const NEW_GLOW = '#ffc070';
/** Every new arrival's one body (Azia: max legs and arms, size 1, slender, small shoulders). */
export const NEW_MORPHS = {
  slender: MORPHS.slender.max,
  shoulders: MORPHS.shoulders.min,
  leg_length: MORPHS.leg_length.max,
  arm_length: MORPHS.arm_length.max,
} as const satisfies Partial<Record<Morph, number>>;

/** A new arrival's look before they choose their colours, hair, clothes and tent. */
export const newArrivalLook = (): SettlerLook => ({ ...defaultLook('drifter'), morphs: { ...NEW_MORPHS } });

/**
 * What a new arrival may not choose (first-session brief): no kin, one build, no face, one glow, no keepsake or
 * history, no apostrophes. Checked only when a settler is made; stored records keep reading through SettlerLook.
 */
export function newArrivalProblems(d: SettlerDraft): string[] {
  const out: string[] = [];
  const p = d.look;
  if (/['’]/.test(d.name)) out.push('no apostrophes in names');
  if (d.driftedFrom || d.leavingBehind) out.push('no history at arrival');
  if (p.kin !== 'drifter') out.push('new arrivals are drifters');
  const fixed: Partial<Record<Morph, number>> = NEW_MORPHS;
  if (p.size !== 1 || MORPH_NAMES.some((m) => (p.morphs[m] ?? 0) !== (fixed[m] ?? 0)))
    out.push('the build is fixed');
  if (p.lid !== 'open' || p.expression !== 'neutral' || p.parts.some((part) => part.scale !== 1))
    out.push('the face is fixed');
  if (p.palette.glow !== NEW_GLOW) out.push('everyone has the same glow');
  if (p.keepsakes.length > 0) out.push('no keepsake at arrival');
  return out;
}

// ---------- the default and the live clamp ----------

export function defaultLook(kin: KinId = 'drifter'): SettlerLook {
  return {
    kin,
    size: SIZE.default,
    morphs: {},
    lid: 'open',
    palette: {
      back: '#d8c8b0',
      belly: '#ebdcc4',
      pattern: '#a8957a',
      accent: '#d89078',
      glow: '#ffc070',
      eye: '#3a6a5a',
    },
    cloth: {
      outer: '#6a5a40',
      mid: '#e8dcc0',
      lower: '#3a4a5a',
      feet: '#4a3a30',
      neck: '#c06a3a',
      lining: '#6a5a40',
    },
    clothes: [
      { type: 'tunic', colour: 'mid' },
      { type: 'cloak', colour: 'outer' },
      { type: 'trousers', colour: 'lower' },
      { type: 'boots', colour: 'feet' },
    ],
    hair: { type: 'short', colour: '#4a3a2a' },
    parts: [
      { type: EYE.type, socket: EYE.socket, scale: EYE.default },
      ...KIN[kin].parts
        .filter((p) => p.required)
        .map((p) => ({ type: p.type, socket: p.socket, scale: clampN(1, p.scale) })),
    ],
    keepsakes: [],
    pattern: { type: 'none', scale: PATTERN_SCALE.default, contrast: PATTERN_CONTRAST.default },
    expression: 'neutral',
    tent: { shape: 'ridge', canvas: TENT_CANVAS[0].hex },
  };
}

type DeepPartial<T> = T extends readonly (infer U)[]
  ? readonly DeepPartial<U>[]
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
const numOr = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/**
 * Client: turn whatever the sliders and pickers hold into a look the server will accept. Out-of-range numbers are
 * clamped, colours pulled into range, unknown or reserved parts dropped, missing ones filled from the default.
 * Name and texts are not touched here (show nameProblem() as the player types).
 */
export function clampSettler(draft: DeepPartial<SettlerLook>): SettlerLook {
  const kin = pick(draft.kin, KIN_IDS, 'drifter');
  const base = defaultLook(kin);
  const morphs: Partial<Record<Morph, number>> = {};
  for (const m of MORPH_NAMES) {
    const v = draft.morphs?.[m];
    if (typeof v === 'number' && Number.isFinite(v) && v !== 0) morphs[m] = clampN(v, morphRange(kin, m));
  }
  // Build is one slider (§4): slender or sturdy, never both; the stronger one wins.
  if ((morphs.slender ?? 0) > 0 && (morphs.girth ?? 0) > 0) {
    if ((morphs.slender ?? 0) >= (morphs.girth ?? 0)) delete morphs.girth;
    else delete morphs.slender;
  }

  const reserved = new Set<string>(RESERVED_PARTS);
  const parts: SettlerLook['parts'] = [];
  const eye = draft.parts?.find((p) => p?.type === EYE.type);
  parts.push({
    type: EYE.type,
    socket: EYE.socket,
    scale: clampN(numOr(eye?.scale, EYE.default), EYE.scale),
  });
  for (const spec of KIN[kin].parts) {
    const got = draft.parts?.find((p) => p?.type === spec.type);
    if (got || spec.required)
      parts.push({ type: spec.type, socket: spec.socket, scale: clampN(numOr(got?.scale, 1), spec.scale) });
  }

  const clothes: SettlerLook['clothes'] = [];
  const used = new Set<GarmentSlot>();
  for (const g of draft.clothes ?? []) {
    const type = g?.type;
    const slot = type && !reserved.has(type) ? slotOf(type) : undefined;
    if (!type || !slot || used.has(slot) || clothes.length >= MAX_GARMENTS) continue;
    used.add(slot);
    const colourSlot = pick(g?.colour, CLOTH_SLOTS, slot === 'head' ? 'outer' : (slot as ClothSlot));
    clothes.push({
      type,
      colour: colourSlot,
      ...(type === 'coat.long' && { length: pick(g?.length, COAT_LENGTHS, 'long') }),
    });
  }
  for (const s of Object.keys(GARMENT_SLOTS) as GarmentSlot[]) {
    const def = GARMENT_SLOTS[s].default;
    if (!GARMENT_SLOTS[s].optional && !used.has(s) && def)
      clothes.push({ type: def, colour: s as ClothSlot });
  }

  const keepsakes = (draft.keepsakes ?? [])
    .filter((k) => typeof k?.type === 'string' && k.type.startsWith('keepsake.') && !reserved.has(k.type))
    .slice(0, MAX_KEEPSAKES)
    .map((k) => ({ type: k?.type ?? '', socket: pick(k?.socket, KEEPSAKE_SOCKETS, 'lapel') }));
  if (keepsakes.length && !ACCESSORIES.some((a) => a.type === keepsakes[0]?.type)) keepsakes.shift();

  const col = (v: unknown, d: string, warm = false) => clampColour(typeof v === 'string' ? v : d, warm);
  const pal = draft.palette ?? {};
  const cloth = draft.cloth ?? {};
  const canvas = TENT_CANVAS.some((c) => c.hex === draft.tent?.canvas)
    ? (draft.tent?.canvas as string)
    : base.tent.canvas;
  return {
    kin,
    size: clampN(numOr(draft.size, SIZE.default), SIZE),
    morphs,
    lid: pick(draft.lid, LIDS, 'open'),
    palette: {
      back: col(pal.back, base.palette.back),
      belly: col(pal.belly, base.palette.belly),
      pattern: col(pal.pattern, base.palette.pattern),
      accent: col(pal.accent, base.palette.accent),
      glow: col(pal.glow, base.palette.glow, true),
      eye: col(pal.eye, base.palette.eye),
    },
    cloth: Object.fromEntries(
      CLOTH_SLOTS.map((s) => [s, col(cloth[s], base.cloth[s])]),
    ) as SettlerLook['cloth'],
    clothes,
    hair: {
      type: pick(
        draft.hair?.type,
        HAIR_TYPES.map((h) => h.type),
        'short',
      ),
      colour: col(draft.hair?.colour, base.hair.colour),
    },
    parts,
    keepsakes,
    pattern: {
      type: pick(draft.pattern?.type, PATTERNS, 'none'),
      scale: clampN(numOr(draft.pattern?.scale, PATTERN_SCALE.default), PATTERN_SCALE),
      contrast: clampN(numOr(draft.pattern?.contrast, PATTERN_CONTRAST.default), PATTERN_CONTRAST),
    },
    expression: pick(draft.expression, EXPRESSIONS, 'neutral'),
    tent: { shape: pick(draft.tent?.shape, TENT_SHAPES, 'ridge'), canvas },
  };
}
