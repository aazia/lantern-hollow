import type { z } from 'zod';
import type { JobKind } from '../../src/sim/config.ts';
import type { Usage } from '../../src/sim/budget.ts';

/** `record-missing`: replay what has a fixture, call the model (and save) only for what doesn't. */
export type LlmMode = 'live' | 'record' | 'record-missing' | 'replay' | 'mock';

export interface Completion {
  text: string;
  usage: Usage;
  stopReason: string | null;
}

export interface TransportRequest {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  timeoutMs: number;
  effort: 'low' | 'medium' | 'high';
  schema: z.ZodType;
  /** Let the API retry a refused request on its fallback model (server-side fallback beta; not on Haiku). */
  refusalFallback?: boolean;
  /** Keep the cached system prompt for an hour instead of 5 minutes (writes cost 2× input, not 1.25×). */
  cacheHour?: boolean;
}

/** Where completions come from: the Anthropic API, or a test double. */
export interface Transport {
  complete(req: TransportRequest): Promise<Completion>;
}

/** Recorded completions keyed by a hash of the prompt (§13.6). */
export interface FixtureStore {
  get(key: string): Promise<Completion | undefined>;
  put(key: string, value: Completion): Promise<void>;
}

/** Thrown by transports for failures worth counting toward the circuit breaker (timeouts, 5xx, 429 after retries). */
export class TransportError extends Error {
  constructor(
    message: string,
    readonly kind: 'timeout' | 'rate_limit' | 'server' | 'connection' | 'auth' | 'other',
  ) {
    super(message);
  }
}

export interface LlmRequest<T> {
  job: JobKind;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  priority: number;
  /** Replaced by a fixed token before hashing, so replay keys don't depend on the random nonce. */
  nonce?: string;
  playerId?: string;
  npcId?: string;
  /** Deterministic stand-in for mock mode. */
  mock: () => T;
}

export type LlmFailure = 'budget' | 'circuit' | 'failed' | 'invalid' | 'refusal' | 'missing_fixture';

export type LlmResult<T> =
  | { ok: true; value: T; costUsd: number }
  | { ok: false; reason: LlmFailure; detail?: string; budgetReason?: string };
