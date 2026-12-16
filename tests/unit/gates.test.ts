// Gate defaults (src/sim/gates.ts, GATES in src/sim/config.ts) and the daily friendship cap.
import { describe, it, expect } from 'vitest';
import { GATES } from '../../src/sim/config.ts';
import { capDailyGain, FRIENDSHIP } from '../../src/sim/friendship.ts';
import {
  conversationDepth,
  dangerLongEnough,
  forumStarts,
  hostilityLevel,
  isDeep,
  journalReady,
  type DepthTurn,
} from '../../src/sim/gates.ts';

const t = (recognition: 0 | 1 | 2 | 3, continuity: 0 | 1 | 2 | 3, intimate = false): DepthTurn => ({
  scores: { recognition, continuity },
  intimate,
});

describe('conversation depth', () => {
  it('needs a few judged turns, then averages the last window', () => {
    expect(conversationDepth([t(3, 3), t(3, 3)])).toBeNull();
    expect(conversationDepth([t(0, 0), t(3, 3), t(3, 3), t(3, 3), t(3, 3), t(3, 3)])).toBe(6);
    expect(conversationDepth([t(2, 1), t(2, 1), t(2, 1)])).toBe(3);
  });

  it('guidance turns off at "deep"; a first talk can get there on recognition alone', () => {
    expect(isDeep(conversationDepth([t(3, 0), t(3, 0), t(3, 0)]))).toBe(true);
    expect(isDeep(conversationDepth([t(1, 0), t(2, 0), t(1, 0)]))).toBe(false);
    expect(isDeep(null)).toBe(false);
  });

  it('sharing something personal adds to depth; the journal also needs friendship 40', () => {
    const turns = [t(3, 0), t(3, 0), t(3, 0, true)];
    expect(conversationDepth(turns)).toBe(3 + GATES.depth.intimacyBonus);
    expect(journalReady(conversationDepth(turns), 40)).toBe(true);
    expect(journalReady(conversationDepth(turns), 39)).toBe(false);
    expect(journalReady(conversationDepth([t(3, 0), t(3, 0), t(3, 0)]), 80)).toBe(false);
  });
});

describe('the Forum, hostility and the daily cap', () => {
  it("Bernardo's paper starts at the town's involvement threshold", () => {
    const five = [30, 30, 30, 30, 30];
    expect(forumStarts({ conversations: 30, gossipShared: 5, friendships: five })).toBe(true);
    expect(forumStarts({ conversations: 29, gossipShared: 5, friendships: five })).toBe(false);
    expect(forumStarts({ conversations: 0, gossipShared: 0, friendships: [-50, -50] })).toBe(false);
  });

  it('hostility levels; danger must last before code allows an attack', () => {
    expect(hostilityLevel(0)).toBe('none');
    expect(hostilityLevel(GATES.hostility.wronged)).toBe('wronged');
    expect(hostilityLevel(GATES.hostility.danger)).toBe('danger');
    const H = 3_600_000;
    expect(dangerLongEnough(70, 0, 47 * H)).toBe(false);
    expect(dangerLongEnough(70, 0, 48 * H)).toBe(true);
    expect(dangerLongEnough(40, 0, 100 * H)).toBe(false);
    expect(dangerLongEnough(70, null, 100 * H)).toBe(false);
  });

  it('gains stop at the daily cap; losses pass through', () => {
    expect(FRIENDSHIP.dailyGainCap).toBe(10);
    expect(capDailyGain(4, 0)).toBe(4);
    expect(capDailyGain(4, 8)).toBe(2);
    expect(capDailyGain(4, 10)).toBe(0);
    expect(capDailyGain(-3, 10)).toBe(-3);
  });
});
