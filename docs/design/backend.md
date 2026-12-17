# Lantern Hollow — backend robustness (§20)

The server design in detail, built to survive real-world failure: dropped connections,
AI outages, crashes mid-action, bad deploys, budget limits, abuse. Extends hosting.md §13
and engineering.md §19; where they differ, this file wins. **Claude Code: verify every
Cloudflare feature named here against the current Cloudflare docs before relying on it,
and note any difference in this file.**

**Checked against the Cloudflare docs on 2026-12-15 (P3):**
- SQLite-backed Durable Objects work on Workers Free (it's the only kind there). We
  declare them with a `[[migrations]] new_sqlite_classes` entry; Cloudflare now also
  offers a declarative `exports` map, but switching to it is one-way, so we stay on
  migrations for now.
- `ctx.storage.transactionSync(fn)` is the transaction primitive (`sql.exec` can't run
  `BEGIN`). Cursors must be consumed before any `await`.
- Hibernation: attachments are limited to 16 KB; heartbeats use
  `setWebSocketAutoResponse` (answered without waking the object).
- Alarms retry a thrown handler only 6 times, then stop, so the Town always reschedules
  its own next alarm in a `finally`.
- Point-in-time recovery exists for SQLite DOs (30 days, via bookmarks), but not in local
  dev. §20.9's second layer is real.
- Free plan daily limits that shape the design: 100k requests, 100k SQLite rows written,
  5M rows read, 13,000 GB-s. Hence movement isn't persisted per message.
- Testing uses `@cloudflare/vitest-plugin` (it replaced `@cloudflare/vitest-pool-workers`).

## 20.1 Components
```
Browser ──HTTPS──▶ Worker (edge router)
   │                 ├─ verifies Cloudflare Access JWT → identity
   │                 ├─ serves static client + assets
   │                 ├─ /admin API (Azia only)
   └──WebSocket────▶ Town Durable Object  (one per world: staging, production)
                       ├─ authoritative game state in its SQLite storage
                       ├─ realtime: connections, snapshots, chat, NPC results
                       ├─ sim tick via alarms (also when no one is online)
                       ├─ durable job queue (AI work, backups, digests)
                       └─ calls ──▶ Library Durable Object (read-only)
                                       Hegel export, quote banks, trivia, frog help
                     ──▶ Anthropic API (via one client module, with budgets)
                     ──▶ R2 bucket: backups, exports, large blobs
                     ──▶ Analytics/metrics: counters and timings for the admin view
```
- **Town DO** owns everything that changes. **Library DO** holds large read-only content
  (Hegel passages with full-text search, quote banks, trivia, frog answers), rebuilt from
  files on deploy, so the Town's storage and backups stay small and fast.
- The Worker is stateless. It authenticates, then forwards to the DO with a **signed
  internal identity** (the DO only accepts requests that come through the Worker).
- **Why one Town DO:** a single place where every change happens in order removes whole
  classes of bugs (double-spending items, two players winning the same journal moment).
  4–8 players and a handful of NPCs are far below one DO's capacity. If that ever changes,
  shard by area, not by player.

## 20.2 State and storage (Town DO SQLite)
- **Tables** (each with `schemaVersion` on the row or table): `players`, `settlers`,
  `inventory`, `storage_chests`, `camps`, `npcs`, `npc_state` (position, plan, mood,
  awareness, skills), `memories` (with provenance/taint, §15), `friendship`, `relationships`,
  `events` (gossip and town events), `world_mods` (gardens, buildings), `issues`,
  `petitions`, `inventions`, `chronicle`, `jobs`, `ledger` (AI cost), `idempotency`,
  `audit_log`, `config`. Built so far (P3): `npc_goals`, `npc_memories`, `npc_plan` (§14.1–14.2
  light version).
- **Every change is a transaction.** Read → validate → write happens inside one storage
  transaction, so a crash mid-action leaves either the old state or the new one, never
  half of each.
- **In memory = a cache only.** The DO can be evicted or hibernate at any time; on wake it
  rebuilds its cache from SQLite. Never keep anything important only in memory.
- **Indexes** for the hot queries (memories by NPC + relevance tags, friendship by
  player/NPC, events by time, jobs by due time).
- **Size control:** memories are summarised weekly (§14.2), the event log is compacted
  (old details roll into summaries), the audit log and AI ledger keep 90 days in the DO and
  move older rows to R2. An alert fires at 50% of the storage limit.
- **Migrations** run on DO start inside a block that holds all requests until they finish;
  each migration is tested against a copy of a real (anonymised) snapshot before deploy.

## 20.3 Handling messages safely
- **Every client message** has: `type`, `protocolVersion`, `msgId` (unique per client
  message), `seqAck` (last server message the client saw). Validated with zod; unknown or
  malformed → dropped and logged.
- **Idempotency:** each `msgId` is recorded; a retried message (after a reconnect) is
  recognised and its original result is returned instead of applying it twice.
- **Intents, not commands:** "plant seed X at spot Y". The DO checks everything (you own
  the seed, you're close enough, the spot is free, the season allows it) and replies with
  the outcome.
- **Interleaving at await points:** the DO handles one thing at a time *until* it waits on
  something (like an AI call), and then other messages can run. So any multi-step action
  that waits must **re-check its assumptions after the wait** before committing (e.g. after
  the AI replies, confirm the NPC is still in that conversation and the player still
  there; use a version number on the NPC/conversation and abort cleanly if it changed).
- **Locks with timeouts:** an NPC in a conversation is "busy" with a lease that expires
  (e.g. 60 s) so a crashed turn can't lock an NPC forever.
- **Rate limits:** a token bucket per player per message type (movement, chat, dialogue,
  actions) inside the DO, plus an edge rate-limit rule as a second wall. Message size caps.

## 20.4 Realtime connections
- **WebSocket hibernation** so idle connections cost nothing; state is restored from
  storage when the DO wakes.
- **Heartbeats:** ping every ~20 s; a connection that misses a few is closed and the
  player marked away (their character stands still, then walks home after a while).
- **Reconnect and resume:** clients reconnect automatically with exponential backoff and
  jitter, send their last `seqAck`, and get either the missed messages (if few) or a fresh
  snapshot. The player sees "Reconnecting..." briefly, never a broken game.
- **Snapshots + deltas:** on join, a full snapshot of what that player needs (nearby
  world, NPCs, players, their inventory); then deltas. Movement updates are batched per tick
  and only sent for nearby entities.
- **Backpressure:** if a client falls behind, skip intermediate movement updates and send
  the latest state; never queue unboundedly.
- **Version mismatch:** if the server's protocol is newer, the client is told to refresh
  ("The hollow has changed. Refresh to continue."); the server supports the previous
  protocol version for a short window during deploys.

## 20.5 The sim tick (when nobody is clicking)
- Driven by **DO alarms**, never by in-memory timers (those stop when the DO sleeps).
- Each tick has a number; ticks are **idempotent** (a repeated tick number does nothing)
  and **catch up** after gaps by computing elapsed time (hunger, growth, decay, ageing are
  formulas of time, not loops per second).
- **Bounded work per tick:** a tick does its cheap code work (routines, decay, economy,
  growth) and **enqueues** AI work as jobs; it never waits on AI itself.
- **Quiet mode** when no players are online: slower tick rate, fewer jobs.

## 20.6 The durable job queue (all AI and slow work)
- AI work (NPC–NPC conversations, reflections, plans, petitions, Forum writing,
  overhearing decisions, judge for journal entries, backups, digests) is a **job row** in
  SQLite: `id, kind, payload, priority, due_at, attempts, status, lease_until, cost_estimate`.
- An alarm-driven runner takes due jobs in priority order with a **concurrency limit**
  (e.g. 3 AI calls at once), leases each job, runs it, writes the result in a transaction,
  and marks it done. A job whose lease expires (crash) is retried.
- **Retries** with exponential backoff and jitter; after N attempts the job is marked
  failed, the fallback is applied (e.g. a pre-written line, or the event is skipped) and an
  error note goes to the well (§14.12).
- **Priorities:** live dialogue with a player > overhearing near players > NPC–NPC near
  players > Forum > reflections/plans > background. When budget or the API is tight,
  low priorities wait or are dropped.
- **Live dialogue is not queued behind background work:** it uses the same AI client but
  its own fast lane with the highest priority and streaming to the player.

## 20.7 The AI client (one module, defensive)
- **Timeouts** per job type (e.g. 15 s for live dialogue first token, 60 s for background).
- **Retries** on rate limits, overload and server errors, with backoff + jitter, honouring
  any retry-after hint; never retry on validation errors from our side.
- **Circuit breaker:** after repeated failures, stop calling for a cooling-off period and
  switch NPCs to fallback mode (run-away excuses, routines in code), then probe again.
- **Budget check before every call** (per player/hour, per NPC/day, town/day, month) and an
  atomic ledger write after it (tokens, cost, job, NPC, player). Over budget → degrade by
  priority (§20.6), never a surprise bill.
- **Output validation:** parse against the job's zod schema; one repair retry with the
  error; then fallback. Quote verification for the quote banks (Bagel's too, public-domain translations only, npcs.md §5.6).
- **Prompt assembly** always follows §15 (trusted/untrusted separation, nonce tags) and
  §16.10 (wellbeing checks first).
- **Model per job from config**, prompt caching for stable prefixes, and a hard cap on
  input size per job (retrieval keeps prompts small).

## 20.8 Degradation modes (the game never just breaks)
| Situation | What players experience |
|---|---|
| AI slow | pre-written "thinking" beats, then the reply streams in |
| AI down / circuit open | NPCs use run-away excuses; routines, economy, survival and multiplayer all keep working; the frog still answers |
| Near budget | fewer NPC–NPC conversations, shorter reflections, live dialogue protected |
| Over budget | live dialogue limited per player; NPCs politely tired; everything code-driven continues |
| DO restarting / deploy | brief "Reconnecting...", state intact |
| Storage near limit | compaction runs; alert to Azia |
| A bad job keeps failing | job dead-lettered, fallback applied, note in the well, alert |

## 20.9 Backups and recovery
- **Daily backup** of the Town DO's SQLite to R2 (compressed, encrypted at rest by the
  platform), plus **an automatic backup right before every production deploy and every
  migration**. Keep 30 daily + 12 monthly.
- Use the platform's **point-in-time recovery** for Durable Object SQLite storage if
  available (verify in the docs) as a second layer.
- **Restore is tested**: monthly, restore last night's backup into staging and run the
  smoke tests. A backup that's never been restored doesn't count.
- **Export/import world** (admin) for disasters and for moving hosts.
- **Built (2026-12-16):** server/core/backup.ts (dump, restore, schedule, retention), server/backup-store.ts (R2,
  gzip), the admin endpoints `/admin/backup`, `/admin/backups`, `/admin/restore` (RESTORE_ALLOWED only), and
  `npm run backup:restore-check` in CI. How to use them: docs/runbook.md. Point-in-time recovery: runbook only.

## 20.10 Identity, permissions and admin
- Identity comes only from the verified Access JWT (email) → mapped to a player id in the
  DO. Display names are separate and changeable.
- **Roles:** player, admin (Azia's email, from an env var). Admin endpoints check the role
  server-side on every call; every admin action is written to the `audit_log`.
- Admin powers: invite codes, bans/exiles, mayor confirmations, petitions, budget changes,
  feature flags, backups/restores, purge a player's records (§15), export a player's data,
  delete an account.
- **Player data rights:** "export my data" and "delete my account" work end to end.
  - **Export (built 2026-12-16):** `GET /me/export` (⚙ → Privacy and data) downloads a JSON file of everything tied
    to the account, every life, at most once an hour, and audited. server/core/account-data.ts lists what is exported
    and what is left out and why. A test fails if a table holding player ids is in neither list.
- **What happens when a player deletes their account (decided):** the town keeps the
  shape of what they did, not who they were.
  - Offered first: an export of their journal, conversations and Forum pieces.
  - **NPC memories of them are kept in anonymised form:** "a drifter who once argued that
    the river dreams" instead of their name. Their words survive only as **paraphrase**
    (no verbatim text), and identifying details (settler name, appearance, camp location,
    unique phrases, anything about their real life) are stripped.
  - Forum articles they co-wrote keep the text with the byline "a drifter".
    Relationship values and friendship scores with them are deleted. Gossip about them is
    anonymised the same way.
  - **Deleted outright:** their account, settler, inventory and storage, private journal
    entries and drafts, chat logs, the AI cost ledger rows tied to them (kept only as
    totals), and anything flagged sensitive.
  - Their memorial trees (from past lives) stay, unnamed.
  - **Reports made about them** stay for moderation, unlinked: they name only a hash tag, so Azia can still see a
    pattern. **A ban survives deletion** by a salted hash of the email, so a banned person can't delete and sign up
    again to dodge it. (PM, 2026-12-16)
  - **For launch the anonymisation is code only (Azia, 2026-12-16):** every life's name, their email and ids are
    replaced everywhere ("a drifter", or a hash tag); rows holding their verbatim words are deleted. The AI paraphrase
    pass below waits until after launch. A scan of every text column must then find none of their names, email or ids,
    or the whole deletion rolls back and Azia is alerted (`account_delete_failed`).
  - **Backups:** a restore applies every deletion since the backup again (by email hash), so nobody comes back. Older
    backups expire within 12 months. The delete screen says: "Removed now; older backups expire within 12 months, and
    are never restored with you in them".
  - The anonymisation runs as a job (§20.6) using a dedicated prompt plus code checks
    (their names and identifiers must not appear anywhere afterwards); a report of what
    was kept and deleted goes to the audit log.

## 20.11 Time
- **The server clock is the only clock.** All game time is computed server-side; the
  client only displays it.
- Conversions to America/New_York (sunrise, dusk, "in-game day") happen in one module,
  with tests for daylight-saving switches (the spring-forward missing hour and the
  fall-back repeated hour must not double-tick or skip growth, hunger or ageing).

## 20.12 Observability and limits
- **Correlation ids** on every message and job, carried through AI calls and logs, so one
  player's turn can be traced end to end.
- **Metrics:** messages/s, tick duration and lag, job queue depth and age, AI latency
  (first token, total), AI errors by type, circuit state, spend, storage size, connected
  players, reconnects.
- **Targets** (watched in the admin view, alert when broken for a while): 95% of live
  dialogue replies start streaming within ~4 s; tick lag under 5 s; job queue oldest
  item under 10 min (for non-background jobs); zero failed backups.

## 20.13 Robustness tests (on top of §19.5)
Run against `wrangler dev` / the staging world:
- **Crash mid-turn:** kill/evict the DO while an AI call is in flight → no half-applied
  state, the job retries, the player sees a clean outcome.
- **Duplicate and out-of-order messages** → applied once, in order.
- **Connection chaos:** drop sockets randomly, slow networks, resume after 5 minutes away.
- **AI chaos:** 429 storms, timeouts, malformed JSON, very slow streams → fallbacks and
  the circuit breaker behave.
- **Budget exhaustion** mid-evening → graceful degradation as in §20.8.
- **Clock:** DST transitions, long offline gaps (catch-up), server restarts across
  midnight.
- **Migrations** on an old snapshot.
- **Load:** 12 simulated clients + full NPC activity for an hour on staging.
- **Abuse:** message floods, oversized messages, forged identities, admin endpoint access
  by a non-admin, injection corpus (§15).
