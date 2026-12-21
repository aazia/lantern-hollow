import { describe, expect, it } from 'vitest';
import { bodyLook, moveMods } from '../../src/ui/effectMods.ts';

describe('what an effect changes on a body and on how you move', () => {
  it('changes nothing without an effect', () => {
    expect(bodyLook(undefined)).toEqual({ scale: 1, glow: 0, tint: null, sway: 0, dance: false });
    expect(moveMods(undefined)).toEqual({ speed: 1, jump: 1, gravity: 1 });
  });
  it('reads the primitives it draws and ignores the rest', () => {
    expect(bodyLook({ scale: 2, glow: 0.8, tint: '#5fd0ff', sway: 0.3, trail: 'beads', speed: 1.3 })).toEqual(
      {
        scale: 2,
        glow: 0.8,
        tint: '#5fd0ff',
        sway: 0.3,
        dance: false,
      },
    );
    expect(bodyLook({ dance: true }).dance).toBe(true);
  });
  it('turns speed, jump and gravity into movement multipliers', () => {
    expect(moveMods({ speed: 1.3, jump: 1.4 })).toEqual({ speed: 1.3, jump: 1.4, gravity: 1 });
    expect(moveMods({ gravity: 0.5, scale: 2 })).toEqual({ speed: 1, jump: 1, gravity: 0.5 });
    expect(moveMods({ speed: 'fast' })).toEqual({ speed: 1, jump: 1, gravity: 1 }); // a word is not a number
  });
});
