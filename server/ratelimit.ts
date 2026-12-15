// Token buckets per player per message type (§20.3). In memory: if the DO is evicted the buckets refill,
// which errs on the side of the player. The edge rate-limit rule is the second wall.
import { SIM_CONFIG } from '../src/sim/config.ts';

type Kind = keyof typeof SIM_CONFIG.rate;

export class RateLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>();

  allow(playerId: string, kind: Kind, nowMs: number): boolean {
    const { capacity, perSec } = SIM_CONFIG.rate[kind];
    const key = `${playerId}:${kind}`;
    const b = this.buckets.get(key) ?? { tokens: capacity, at: nowMs };
    b.tokens = Math.min(capacity, b.tokens + ((nowMs - b.at) / 1000) * perSec);
    b.at = nowMs;
    const ok = b.tokens >= 1;
    if (ok) b.tokens -= 1;
    this.buckets.set(key, b);
    return ok;
  }

  forget(playerId: string): void {
    for (const k of this.buckets.keys()) if (k.startsWith(`${playerId}:`)) this.buckets.delete(k);
  }
}
