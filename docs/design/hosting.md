# Lantern Hollow — Cloudflare architecture, security and access, cost controls, data, local dev and testing

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 13. Hosting: Cloudflare from the start, server-authoritative

### 13.1 Architecture
```
Browser (Three.js client)  ⇄ WebSocket ⇄  Town Durable Object (one per world)
   renders, predicts own movement            authoritative: clock, NPC sim, dialogue,
   sends inputs + text                        scoring, inventions, world changes
                                              │
                                              ├─ Anthropic API (key = Worker secret)
                                              ├─ DO SQLite storage (hot state)
                                              └─ R2 (backups, exports, large blobs; see §20)
Static client + assets: Workers static assets (or Pages)
Access control: Cloudflare Access (invite-only, friends' emails)
```
- **One Town Durable Object per world** is the single source of truth. It holds the
  WebSocket connections (use the hibernation API), the world clock, NPC states, the
  gossip log, friendships and world modifications. Every change goes through it, one at a
  time, so there are no race conditions.
- **Clients never call the AI and never write state.** They send inputs (movement, chat,
  dialogue text, journal text, invention spec edits). The server validates, decides, calls
  the AI, applies results, and broadcasts.
- **The world runs without players:** DO alarms tick the simulation (§14.8) even when no
  one is online.
- **Player movement:** clients send their position ~10×/s; the server relays snapshots to
  others and sanity-checks speed and bounds (no teleporting).
- `sim/` is pure logic (no DOM, no platform). It runs inside the DO and in tests.
- Prompts and the judge rubric live in `sim/prompts/` as plain data.

### 13.2 Folder additions
```
server/
  worker.ts            routes: static assets, /ws (upgrade to Town DO), /admin API
  town.ts              Town Durable Object: connections, tick loop, message handling
  llm.ts               Anthropic client: retries, timeouts, budget accounting
  storage.ts           DO SQLite helpers, schema migrations
  admin.ts             admin endpoints (Azia only)
src/net/client.ts      WebSocket client, reconnect with backoff, message schemas
shared/messages.ts     message types + validation (used by client AND server)
wrangler.toml
```

### 13.3 Security and access
- **Address: `lantern.aziiia.com`** (Azia, 2026-12-16), a subdomain of aziiia.com, which is already on her
  Cloudflare account (zone active), so there's nothing to buy. Staging and Azia's tests are served there behind
  Access; production deploys only on her click.
- **Private preview (until Access, P5):** `https://lantern-hollow-staging.aziiia.workers.dev`, the
  `[env.staging]` Worker (its own Durable Objects and data, never production's). A shared password page
  (`server/gate.ts`, the `STAGING_PASSWORD` secret) covers every request, the game's files included; behind it the
  dev identity (`?as=Name`, `?as=admin` for Azia's view) is used. AI is live with a hard cap of $1 per New York day
  on all spend (`HARD_DAILY_USD`); past it NPCs use their fallback lines and wellbeing falls back to the keyword
  check. No GitHub token, so nothing is filed from it. Deploy: `npm run deploy:staging`.
- **Cloudflare Access** in front of everything: only invited emails can load the game or
  open a WebSocket. Identity comes from the Access JWT, verified in the Worker.
- **Admin role:** Azia's email only (env var). Admin endpoints and the admin view check it
  server-side.
- **Secrets:** `ANTHROPIC_API_KEY` set with `wrangler secret put`, never in code, never
  in the client, never in git.
- **Validate every message** against `shared/messages.ts` schemas: types, lengths, rates.
  Drop and log anything malformed.
- Prompt-injection defences per §15 are enforced server-side.

### 13.4 Cost controls (Azia pays for all AI now)
- Set a monthly spend limit in the Anthropic Console for the key used.
- **Budget (4–8 players online, a few evenings a week):** expected roughly $40–150/month
  depending on how much people talk (estimate; measure in the alpha). **Console spend limits
  (Azia, 2026-12-16):** production key $120/month, above the in-game $100 month so our own guards always trip first
  and the Console only catches a bug; staging key $35/month (its $1/day HARD_DAILY_USD × 31); a separate dev/eval key
  $25/month for judge, voice and record runs, so test spend never eats the game's month. Azia sets these in the
  Anthropic Console herself. Production also sets `HARD_DAILY_USD = "12"`, the most the 3-day carry-forward can
  allow in one day (3 × $4). In-game: alerts at 50% and 80% of the monthly
  budget; a daily town budget of about $4/day that carries unused budget forward; a
  per-player hourly cap so one very chatty session can't eat the month. Review after the
  first two weeks of real play.
- In-game budgets in `config`: max LLM calls and tokens per player per hour, per NPC per
  in-game day, and for the whole town per real day. Near the cap the sim degrades (fewer
  NPC–NPC conversations, shorter reflections, more pre-written lines); at the cap NPCs use
  their run-away excuses (§8) and routines continue in code.
- Use the cheapest model that passes the calibration tests for each job (overhearing
  checks, routine dialogue, judging, reflection), configurable per job. Use prompt caching
  for the long stable parts of prompts (rules, character sheets).
- Optionally route through Cloudflare AI Gateway for logging, caching and rate limits.
- Admin view shows spend today / this month and calls by job type.

### 13.5 Data and migrations
- Every stored record and document has `schemaVersion`. Migrations in `server/` run on
  DO startup.
- Admin "export world" (JSON) and "import world" for backups and resets. Daily automatic
  backup of the DO state to R2.

### 13.6 Local development and testing
- `wrangler dev` runs the Worker and the Town DO locally. Open 2–4 browser tabs to test
  multiplayer. Access is bypassed locally with a dev identity picker.
- **LLM modes** (`LLM_MODE` env var):
  - `live`: real API calls.
  - `record`: real calls, and every request/response is saved to `tests/fixtures/llm/`
    keyed by a hash of the prompt.
  - `replay`: no network; responses come from fixtures (fails loudly if one is missing).
  - `mock`: canned deterministic responses for UI work.
- **Seeded randomness:** all randomness in `sim/` uses a seeded RNG so a replayed run is
  identical.
- **Fast-forward:** `npm run sim -- --days 7 --speed max --llm replay|live` runs the town
  headless (no rendering) as fast as possible and writes a readable report: each NPC's
  days, conversations, reflections, relationship and skill changes, world changes,
  inventions, spend estimate, and anything that hit a cap. Use it for every §14 phase.
  An admin-only in-game fast-forward (1 hour = 1 day, etc.) exists on a separate test
  world, never on the friends' world.
- Tests: `test:judge`, `test:injection`, `test:sim` (replay fixtures, assert invariants:
  caps respected, no NPC stuck, no runaway events), `test:e2e` (Playwright, controls).

