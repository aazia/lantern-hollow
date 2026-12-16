// Server/sim tunables. Client feel and look values go in src/config.js (P2) and the tuning panel; these are
// read by the Town DO and the fast-forward runner. Budget figures from hosting.md §13.4.

export type JobKind =
  'dialogue' | 'npcTalk' | 'chronicle' | 'reflection' | 'background' | 'admin' | 'adminPrompt' | 'eval';

export const SIM_CONFIG = {
  tickMs: 5_000,
  /** Quiet mode (§20.5): slower ticks when nobody is online. */
  quietTickMs: 60_000,

  budget: {
    monthUsd: 100,
    /** Daily town allowance; unused budget carries forward within the month (§13.4). */
    townDailyUsd: 4,
    /** Carry-forward is capped so one evening can't spend a fortnight's savings (Azia confirmed). */
    carryForwardMaxDays: 3,
    playerHourlyUsd: 0.5,
    npcDailyUsd: 1.5,
    alertFractions: [0.5, 0.8],
    /** Below this fraction of today's allowance left, only high-priority jobs run (§20.6). */
    degradeBelow: 0.2,
    /** Azia's Well-keeper conversations: their own monthly line, inside monthUsd (Azia confirmed, 2026-12-15). */
    adminMonthUsd: 15,
  },

  /** Model per job is config, not code (§19.4). Use the cheapest model that passes the calibration tests. */
  models: {
    dialogue: 'claude-haiku-5-5',
    npcTalk: 'claude-haiku-5-5',
    chronicle: 'claude-haiku-5-5',
    reflection: 'claude-haiku-5-5',
    background: 'claude-haiku-5-5',
    /** The Well-keeper: listens to Azia and relays her requests; cheap on purpose (Azia, 2026-12-15). */
    admin: 'claude-haiku-5-5',
    /** Writes the final Claude Code prompt from Azia's planning with the Well-keeper (Azia: Opus, for rigour). */
    adminPrompt: 'claude-opus-5-5',
    /** Offline evals (the blind voice-attribution judge, §14.9): never in the game. [DEFAULT] */
    eval: 'claude-sonnet-5-5',
  } satisfies Record<JobKind, string>,

  /** USD per million tokens. Check against current Anthropic pricing when changing models. */
  pricing: {
    // Haiku 5.5 has a long-prompt tier: every price is 5× when a request's total input (including cache reads
    // and writes) is over 100,000 tokens (Anthropic pricing page).
    'claude-haiku-5-5': {
      input: 0.1,
      output: 0.5,
      cacheRead: 0.01,
      cacheWrite: 0.125,
      longPrompt: { overTokens: 100_000, multiplier: 5 },
    },
    'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  } as Record<
    string,
    {
      input: number;
      output: number;
      cacheRead: number;
      cacheWrite: number;
      longPrompt?: { overTokens: number; multiplier: number };
    }
  >,

  ai: {
    /** Per-attempt timeouts (§20.7). The SDK retries 429/5xx itself, honouring retry-after. */
    timeoutMs: {
      dialogue: 15_000,
      npcTalk: 60_000,
      chronicle: 60_000,
      reflection: 60_000,
      background: 60_000,
      admin: 60_000,
      adminPrompt: 300_000,
      eval: 180_000,
    } satisfies Record<JobKind, number>,
    maxRetries: 2,
    /** Includes thinking tokens (Haiku 5.5 thinks adaptively), so leave room above the visible reply. */
    maxOutputTokens: {
      dialogue: 1500,
      npcTalk: 3000,
      chronicle: 4000,
      reflection: 3000,
      background: 3000,
      admin: 4000,
      // Includes thinking. Kept under ~21k so a non-streaming call stays allowed by the SDK.
      adminPrompt: 20_000,
      eval: 12_000,
    } satisfies Record<JobKind, number>,
    /** Circuit breaker: this many failures inside the window opens it for coolDownMs. */
    breaker: { failures: 5, windowMs: 60_000, coolDownMs: 120_000 },
    /** Max AI calls running at once from the job queue (§20.6). Live dialogue has its own lane. */
    concurrency: 3,
    /** Thinking effort per job; low keeps live replies quick. */
    effort: {
      dialogue: 'low',
      npcTalk: 'low',
      chronicle: 'medium',
      reflection: 'low',
      background: 'low',
      admin: 'low',
      adminPrompt: 'high',
      eval: 'medium',
    } satisfies Record<JobKind, 'low' | 'medium' | 'high'>,
  },

  jobs: { leaseMs: 90_000, maxAttempts: 4, backoffBaseMs: 5_000 },

  rate: {
    // Token buckets per player per message type (§20.3): capacity, refill per second.
    move: { capacity: 30, perSec: 15 },
    talk: { capacity: 3, perSec: 0.2 },
    chat: { capacity: 5, perSec: 1 },
    hello: { capacity: 3, perSec: 0.1 },
    ping: { capacity: 5, perSec: 1 },
    adminSay: { capacity: 3, perSec: 0.1 },
    adminConfirm: { capacity: 10, perSec: 1 },
  },

  npc: { conversationLeaseMs: 60_000 },

  /** §16.10 alerts for Azia: how many earlier lines go with one, and how long its text is kept after she has seen it. */
  wellbeing: {
    alertContextLines: 4,
    /** Azia confirmed, 2026-12-16. */
    alertKeepDays: 30,
  },
} as const;

/** Job priorities (§20.6): live dialogue > overhearing > NPC–NPC near players > Chronicle > reflections > background. */
export const PRIORITY = {
  live: 100,
  overhear: 80,
  npcNearPlayers: 60,
  chronicle: 40,
  reflection: 20,
  background: 0,
} as const;
