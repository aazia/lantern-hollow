// The memorial tree's stages (src/sim/memorial.ts): Astra's four models by growth, at her thresholds (seedling below
// 0.20, sapling below 0.45, young below 0.75, then mature), crossing on her days 3.65, 11.26 and 20.39, and the
// growing within a stage that runs 0..1 so a change of stage never jumps.
import { describe, it, expect } from 'vitest';
import { MEMORIAL_STAGES, memorialGrowth, memorialStage, memorialStageGrow } from '../../src/sim/memorial.ts';

const DAY = 86_400_000;

describe('memorial stages', () => {
  it('her thresholds, in order', () => {
    expect(MEMORIAL_STAGES.map((s) => [s.stage, s.from])).toEqual([
      ['seedling', 0],
      ['sapling', 0.2],
      ['young', 0.45],
      ['mature', 0.75],
    ]);
    expect(memorialStage(0.08)).toBe('seedling');
    expect(memorialStage(0.1999)).toBe('seedling');
    expect(memorialStage(0.2)).toBe('sapling');
    expect(memorialStage(0.4499)).toBe('sapling');
    expect(memorialStage(0.45)).toBe('young');
    expect(memorialStage(0.7499)).toBe('young');
    expect(memorialStage(0.75)).toBe('mature');
    expect(memorialStage(1)).toBe('mature');
  });

  it('the crossings fall on her days (3.65, 11.26, 20.39), from the server growth', () => {
    const at = (d: number) => memorialStage(memorialGrowth(0, d * DAY));
    expect([at(0), at(3.64), at(3.66), at(11.25), at(11.27), at(20.38), at(20.4), at(28)]).toEqual([
      'seedling',
      'seedling',
      'sapling',
      'sapling',
      'young',
      'young',
      'mature',
      'mature',
    ]);
  });

  it('within a stage the growing runs 0..1, and starts again at 0 on the next', () => {
    expect(memorialStageGrow(0)).toBe(0);
    expect(memorialStageGrow(0.1)).toBeCloseTo(0.5, 6);
    expect(memorialStageGrow(0.2)).toBe(0);
    expect(memorialStageGrow(0.325)).toBeCloseTo(0.5, 6);
    expect(memorialStageGrow(0.6)).toBeCloseTo(0.5, 6);
    expect(memorialStageGrow(0.75)).toBe(0);
    expect(memorialStageGrow(1)).toBe(1);
    expect(memorialStageGrow(2)).toBe(1);
  });
});
