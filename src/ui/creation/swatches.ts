// The colour swatches for settler creation (settler-creation.md §6): visuals' curated sets, drawn from look.png
// (content/rules/swatches.json), each named for screen readers and colour-blind players. Every swatch still passes
// through shared clampColour, so a hand-edited file can never put a colour outside the hollow's range (glow: warm).
import FILE from '../../../content/rules/swatches.json';
import { clampColour } from '../../../shared/settler.ts';

export interface Swatch {
  readonly name: string;
  readonly hex: string;
}
const set = (list: readonly Swatch[], warm = false): readonly Swatch[] =>
  list.map(({ name, hex }) => ({ name, hex: clampColour(hex, warm) }));

export const SWATCHES = {
  skin: set(FILE.skin),
  flush: set(FILE.flush),
  eye: set(FILE.eye),
  hair: set(FILE.hair),
  glow: set(FILE.glow, true),
  cloth: set(FILE.cloth),
} as const;
