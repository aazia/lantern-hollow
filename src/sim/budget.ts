// Budget maths (§13.4, §20.7). Pure: the server passes in what the ledger says was spent; this decides.
import { SIM_CONFIG, PRIORITY } from './config.ts';

export interface Spend {
  /** Spent this calendar month (New York), USD. */
  month: number;
  /** Spent today (New York day) by the game, USD (the Well-keeper's spend is not counted here). */
  today: number;
  /** 1-based day of the month today. */
  dayOfMonth: number;
  /** This player's spend over the last 60 minutes, if the call is for a player. */
  playerLastHour?: number;
  /** This NPC's spend today, if the call is for an NPC. */
  npcToday?: number;
  /** The Well-keeper's spend this month (admin + adminPrompt; already included in `month`). */
  adminMonth?: number;
}

export type BudgetDecision =
  | { ok: true; degraded: boolean }
  | {
      ok: false;
      reason: 'month' | 'town_day' | 'player_hour' | 'npc_day' | 'degraded' | 'admin_month' | 'hard_day';
    };

type Budget = typeof SIM_CONFIG.budget;

/** Today's town allowance with carry-forward: what the month's daily allowances add up to so far, minus spend. */
export function townAllowanceLeft(s: Spend, b: Budget = SIM_CONFIG.budget): number {
  const spentBeforeToday = s.month - (s.adminMonth ?? 0) - s.today;
  const earned = b.townDailyUsd * s.dayOfMonth;
  const carried = Math.min(earned - spentBeforeToday, b.townDailyUsd * b.carryForwardMaxDays);
  return Math.min(carried, b.monthUsd - spentBeforeToday) - s.today;
}

/** Azia's Well-keeper: its own monthly line, and never past the month's total. It doesn't touch the town allowance. */
export function checkAdminBudget(
  s: Spend,
  estimateUsd: number,
  b: Budget = SIM_CONFIG.budget,
): BudgetDecision {
  if (s.month + estimateUsd > b.monthUsd) return { ok: false, reason: 'month' };
  if ((s.adminMonth ?? 0) + estimateUsd > b.adminMonthUsd) return { ok: false, reason: 'admin_month' };
  return { ok: true, degraded: false };
}

export function checkBudget(
  s: Spend,
  estimateUsd: number,
  priority: number,
  b: Budget = SIM_CONFIG.budget,
): BudgetDecision {
  if (s.month + estimateUsd > b.monthUsd) return { ok: false, reason: 'month' };
  if (s.playerLastHour !== undefined && s.playerLastHour + estimateUsd > b.playerHourlyUsd)
    return { ok: false, reason: 'player_hour' };
  if (s.npcToday !== undefined && s.npcToday + estimateUsd > b.npcDailyUsd)
    return { ok: false, reason: 'npc_day' };
  const left = townAllowanceLeft(s, b);
  if (left - estimateUsd < 0) return { ok: false, reason: 'town_day' };
  const degraded = left / b.townDailyUsd < b.degradeBelow;
  // Near the cap, live dialogue is protected; everything else waits (§20.8).
  if (degraded && priority < PRIORITY.live) return { ok: false, reason: 'degraded' };
  return { ok: true, degraded };
}

/** Which alert thresholds (fractions of the monthly budget) were crossed by going from `before` to `after`. */
export function crossedAlerts(beforeUsd: number, afterUsd: number, b: Budget = SIM_CONFIG.budget): number[] {
  return b.alertFractions.filter((f) => beforeUsd < f * b.monthUsd && afterUsd >= f * b.monthUsd);
}

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  /** Split of cache writes by lifetime; 1-hour writes cost 2× input, 5-minute ones 1.25×. */
  cache_creation?: { ephemeral_1h_input_tokens?: number; ephemeral_5m_input_tokens?: number } | null;
}

export function costUsd(model: string, u: Usage): number {
  const p = SIM_CONFIG.pricing[model];
  if (!p) throw new Error(`No pricing for model ${model}: add it to SIM_CONFIG.pricing`);
  const write1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const totalInput = u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
  const tier = p.longPrompt && totalInput > p.longPrompt.overTokens ? p.longPrompt.multiplier : 1;
  return (
    (tier *
      (u.input_tokens * p.input +
        u.output_tokens * p.output +
        (u.cache_read_input_tokens ?? 0) * p.cacheRead +
        ((u.cache_creation_input_tokens ?? 0) - write1h) * p.cacheWrite +
        write1h * p.input * 2)) /
    1_000_000
  );
}

/** Characters per token for estimates: the current tokenizer gives ~30% more tokens than the old ~4. */
export const CHARS_PER_TOKEN = 3;

export function estimateTokens(chars: number): number {
  return Math.ceil(chars / CHARS_PER_TOKEN);
}

/** Rough pre-call estimate: ~3 characters per token, plus the full output allowance. */
export function estimateUsd(model: string, inputChars: number, maxOutputTokens: number): number {
  return costUsd(model, { input_tokens: estimateTokens(inputChars), output_tokens: maxOutputTokens });
}
