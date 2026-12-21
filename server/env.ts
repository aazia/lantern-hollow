import type { Town } from './town.ts';
import type { Library } from './library.ts';

import type { LlmMode } from './llm/types.ts';
export type { LlmMode };

/** Bindings and vars from wrangler.toml, plus secrets set with `wrangler secret put`. */
export interface Env {
  TOWN: DurableObjectNamespace<Town>;
  LIBRARY: DurableObjectNamespace<Library>;
  ASSETS: Fetcher;
  /** Which world this deployment serves; one Town DO per world (§13.1). */
  WORLD_NAME: string;
  LLM_MODE: LlmMode;
  ADMIN_EMAIL: string;
  /** "true" only in local dev: the dev identity picker replaces Cloudflare Access (§13.6). */
  DEV_IDENTITY?: string;
  /** "on": a new account needs an invite code (accounts.md §17). */
  INVITES?: string;
  /** "on": the first-session arrival (stricter settler choices, a tent at once). Off until client and lessons ship. */
  NEW_ARRIVAL?: string;
  /** Cloudflare Access team domain (e.g. "lanternhollow.cloudflareaccess.com") and application AUD tag. */
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  /** Secret: signs the identity the Worker hands to the DO (§20.1). */
  INTERNAL_SECRET: string;
  /** Secret: only needed for LLM_MODE live or record. */
  ANTHROPIC_API_KEY?: string;
  /** Secret, optional: fine-grained GitHub token (Issues read/write on aazia/lantern-hollow only). When set, the
   * Well-keeper files agreed changes as issues right away; otherwise they wait for `npm run petitions:file`. */
  GITHUB_ISSUES_TOKEN?: string;
  /** Secret, staging preview only: the shared password of the gate (server/gate.ts) until Access exists (P5). */
  STAGING_PASSWORD?: string;
  /** Staging preview only: a hard cap on all AI spend per New York day, USD (all jobs, the Well-keeper included).
   *  Past it every call is refused, so NPCs use their fallback lines and wellbeing falls back to the keyword check. */
  HARD_DAILY_USD?: string;
  /** "on": chess is open (docs/design/chess.md). Unset or anything else: every chess action is refused. */
  CHESS?: string;
  /** "on": hunting, cooking, hunger, spoilage, deals and intro visits run (src/sim/features.ts). For test servers;
   *  v1 has them off. */
  DEFERRED_SYSTEMS?: string;
  /** "on": proximity voice (plan A). Also needs the four secrets below, else voice stays off. Off by default. */
  VOICE?: string;
  /** Secrets: Cloudflare Realtime SFU app and TURN key (server/voice/cloudflare.ts). Never sent to a browser. */
  CF_REALTIME_APP_ID?: string;
  CF_REALTIME_APP_SECRET?: string;
  CF_TURN_KEY_ID?: string;
  CF_TURN_KEY_TOKEN?: string;
  /** R2 bucket for backups (backend.md §20.9). Local dev simulates it; staging and production name a real bucket. */
  BACKUPS?: R2Bucket;
  /** "on": an admin may restore a backup over this world. Never set on production except by hand, for a disaster. */
  RESTORE_ALLOWED?: string;
}
