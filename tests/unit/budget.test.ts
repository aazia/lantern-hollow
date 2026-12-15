import { describe, expect, it } from 'vitest';
import { checkBudget, costUsd, crossedAlerts, townAllowanceLeft } from '../../src/sim/budget.ts';
import { PRIORITY } from '../../src/sim/config.ts';

const base = { month: 0, today: 0, dayOfMonth: 1 };

describe('budget', () => {
  it('unused daily allowance carries forward within the month', () => {
    // Day 3, nothing spent yet: 3 × $4 available today.
    expect(townAllowanceLeft({ ...base, dayOfMonth: 3 })).toBe(12);
    // Day 3, $5 spent on earlier days, $1 today: 12 - 5 - 1.
    expect(townAllowanceLeft({ month: 6, today: 1, dayOfMonth: 3 })).toBe(6);
  });
  it('carry-forward is capped at a few days', () => {
    expect(townAllowanceLeft({ ...base, dayOfMonth: 15 })).toBe(12);
  });
  it('never exceeds the monthly budget', () => {
    expect(checkBudget({ month: 99.99, today: 0, dayOfMonth: 31 }, 0.05, PRIORITY.live)).toEqual({
      ok: false,
      reason: 'month',
    });
  });
  it('per-player hourly cap', () => {
    expect(checkBudget({ ...base, playerLastHour: 0.49 }, 0.02, PRIORITY.live)).toEqual({
      ok: false,
      reason: 'player_hour',
    });
  });
  it('per-NPC daily cap', () => {
    expect(checkBudget({ ...base, npcToday: 1.49 }, 0.02, PRIORITY.background)).toEqual({
      ok: false,
      reason: 'npc_day',
    });
  });
  it('near the cap, live dialogue still runs and background work waits', () => {
    const near = { month: 3.5, today: 3.5, dayOfMonth: 1 };
    expect(checkBudget(near, 0.01, PRIORITY.live)).toEqual({ ok: true, degraded: true });
    expect(checkBudget(near, 0.01, PRIORITY.chronicle)).toEqual({ ok: false, reason: 'degraded' });
  });
  it('alerts fire once when crossing 50% and 80%', () => {
    expect(crossedAlerts(49, 51)).toEqual([0.5]);
    expect(crossedAlerts(51, 52)).toEqual([]);
    expect(crossedAlerts(40, 85)).toEqual([0.5, 0.8]);
  });
  it('costs tokens by model, cache reads cheaper', () => {
    // 100k tokens: under Haiku's long-prompt tier.
    const plain = costUsd('claude-haiku-5-5', { input_tokens: 100_000, output_tokens: 0 });
    const cached = costUsd('claude-haiku-5-5', {
      input_tokens: 0,
      output_tokens: 0,
      cache_read_input_tokens: 100_000,
    });
    expect(plain).toBeCloseTo(0.01);
    expect(cached).toBeLessThan(plain);
    expect(() => costUsd('nope', { input_tokens: 1, output_tokens: 1 })).toThrow();
  });
});
