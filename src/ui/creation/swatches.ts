// Curated colour swatches for settler creation (settler-creation.md §6), named for screen readers and colour-blind
// players. STAND-IN: the curated sets are visuals' (drawn from look.png); these follow §6's lists until visuals
// supplies theirs. Every swatch is passed through shared clampColour, so it is always inside the hollow's range.
import { clampColour } from '../../../shared/settler.ts';

export interface Swatch {
  readonly name: string;
  readonly hex: string;
}
const set = (warm: boolean, list: [string, string][]): readonly Swatch[] =>
  list.map(([name, hex]) => ({ name, hex: clampColour(hex, warm) }));

export const SWATCHES = {
  skin: set(false, [
    ['pale warm', '#e8c8a8'],
    ['sand', '#d8c09a'],
    ['rose', '#d8a0a0'],
    ['olive', '#9a9468'],
    ['deep brown', '#6a4a3a'],
    ['umber', '#8a5a40'],
    ['sage', '#9aae8a'],
    ['lavender', '#a89ac0'],
    ['blue-grey', '#8a98a8'],
    ['goblin green', '#7a9a5a'],
    ['moss green', '#5a7a4a'],
    ['moth grey', '#b0aaa0'],
  ]),
  flush: set(false, [
    ['coral', '#e8806a'],
    ['rose', '#d8708a'],
    ['salmon', '#e8907a'],
    ['mauve', '#b07a9a'],
  ]),
  eye: set(false, [
    ['amber', '#c08a3a'],
    ['leaf green', '#5a9a4a'],
    ['slate', '#5a6a7a'],
    ['near-black', '#2e2a2e'],
    ['gold', '#c8a040'],
    ['violet', '#7a5aa8'],
    ['teal', '#3a8a8a'],
  ]),
  hair: set(false, [
    ['black', '#2e2a2e'],
    ['dark brown', '#4a3226'],
    ['brown', '#6a4a30'],
    ['auburn', '#8a4a2a'],
    ['copper', '#b0683a'],
    ['ash', '#9a9088'],
    ['white', '#e0dcd4'],
    ['moss green', '#5a7a3a'],
    ['lavender', '#a08ac0'],
    ['teal', '#3a7a7a'],
  ]),
  glow: set(true, [
    ['amber', '#ffb050'],
    ['candle', '#ffc870'],
    ['peach', '#ffb890'],
    ['pale gold', '#ffe090'],
    ['green-gold', '#e8e070'],
  ]),
  cloth: set(false, [
    ['undyed', '#d8ccb0'],
    ['cream', '#e8dcc0'],
    ['brown', '#6a5a40'],
    ['moss', '#6a8a5a'],
    ['rust', '#a85a3a'],
    ['plum', '#6a4a6a'],
    ['teal', '#3a7a7a'],
    ['ochre', '#c0903a'],
    ['slate', '#4a5a6a'],
    ['ink', '#3a3a5a'],
    ['rose', '#b06a7a'],
    ['sky', '#6a8ab0'],
  ]),
} as const;
export type SwatchGroup = keyof typeof SWATCHES;
