# Lantern Hollow — engineering practices (§19)

How to write, structure, test and deploy the game so it stays maintainable for years and
safe for friends to play. Part of the design docs; CLAUDE.md has the map. Where this
conflicts with older notes in tech.md (§7) or hosting.md (§13), this file wins, and
Claude Code should fix the older note.

## 19.1 Language and tooling
- **TypeScript everywhere** (client, server, shared, sim, scripts), `strict` mode on.
  The game sends a lot of structured data between client, server and AI; types catch
  mismatches before friends do. Plain JS only for tiny build scripts.
- **One repo, one package manager** (npm or pnpm, pick one and stick to it), with a
  lockfile committed.
- **Shared schemas with zod** in `shared/`: every WebSocket message, every stored record,
  every AI JSON output (dialogue, judge, overhearing, petitions...) has a schema. Types are
  derived from the schemas, so there's one source of truth.
- **Formatting and linting:** Prettier + ESLint (typescript-eslint), run on save and in CI.
  No arguing about style.
- **Node:** current LTS, pinned in `.nvmrc` / `package.json` engines.

## 19.2 Architecture rules (the ones that keep it sane)
1. **`sim/` is pure.** No DOM, no network, no `Date.now()` or `Math.random()` directly:
   time and randomness are passed in (clock + seeded RNG). Same inputs → same outputs. This
   is what makes replay tests, fast-forward and server authority possible.
2. **The server is authoritative.** Clients send *intents* ("I want to plant here", "I
   said X to Bagel"); the Town Durable Object validates, decides, and broadcasts results.
   Clients never write game state and never call the AI.
3. **Clients predict, the server corrects.** Your own movement is predicted locally for
   smoothness and corrected gently if the server disagrees; other players are interpolated.
4. **Rendering never owns game logic.** `render/` and `world/` read state and draw it;
   they don't decide anything.
5. **One way in for each external thing:** all AI calls through `server/llm.ts`, all
   storage through `server/storage.ts`, all network through `src/net/client.ts`. Easy to
   mock, log, budget and secure.
6. **Content is data, not code:** NPC cast files, voice bibles, quote banks, trivia,
   creatures, items, activities, frog answers, prompts and the judge rubric live in
   `content/` or `sim/prompts/` as JSON/Markdown, validated by schemas at build time.
7. **Small modules:** one responsibility per file, files under ~400 lines, no circular
   imports (lint rule).
8. **Fixed-timestep simulation** (e.g. server sim ticks at a steady rate; client renders at
   display rate and interpolates). Never tie game rules to frame rate.

## 19.3 Protocol and data versioning
- Every WebSocket message has a `type` and the **protocol version**. The server rejects
  clients that are too old and asks them to reload ("The hollow has changed. Refresh to
  continue.").
- Every stored record has `schemaVersion`; **migrations** live in `server/migrations/`,
  run automatically on Durable Object startup, are tested, and are never edited after
  release (add a new one instead).
- Deploys must be **backward compatible for one version**: a new server must accept the
  previous client for a few minutes while people refresh.

## 19.4 AI engineering (prompts are code)
- **Prompts are versioned files** in `sim/prompts/` (one file per job: dialogue, judge,
  Hegel expansion, Hegel grounded answer, overhearing, NPC–NPC talk, reflection, petition,
  invention guardian...). Each has a version number and a changelog line.
- **Every AI output is parsed against its zod schema.** On failure: one retry with the
  error, then a pre-written fallback line. Never let malformed output reach the world.
- **Eval suites gate prompt and model changes:** `test:judge`, `test:voice`,
  `test:injection`, `test:wellbeing`, plus Hegel grounding tests. They run in **replay mode**
  in CI (free, deterministic, from recorded fixtures) and in **live mode** on demand before
  merging a prompt or model change (costs a little; reports pass rates and cost).
  Built so far: `test:wellbeing` (tests/wellbeing/cases.json, tools/wellbeing/run.ts; replay in CI,
  `-- --llm record` to re-record after a prompt change).
- **Model per job is config**, not code. Switching a model = config change + eval run.
- **Cost accounting on every call** (tokens in/out, cached, job type, NPC, player), in the
  admin view and the weekly report.
- **Prompt caching** for the long stable parts (rules, voice bibles, character sheets).

## 19.5 Testing (what runs when)
| Kind | What | Runs |
|---|---|---|
| Unit | `sim/` logic: friendship maths, drop tables, decay, inventions, hostility gates, schemas, migrations | every commit (fast, seconds) |
| Server | Town Durable Object with `@cloudflare/vitest-plugin` (replaced `vitest-pool-workers`): messages, authority, locking, budgets | every commit |
| Replay sim | fast-forward a week with recorded AI fixtures; assert invariants (caps respected, no NPC stuck, no runaway events, no crash) | every commit |
| Evals | judge, voice, injection, wellbeing, Hegel grounding (replay); live on demand | every commit (replay) / before prompt or model changes (live) |
| E2E | Playwright: controls, sign-up, onboarding, multiplayer with several browser contexts, frog answers | before every deploy |
| Visual | screenshots from fixed cameras compared with approved baselines (flag big changes for Azia) | before every deploy |
| Load | 12 simulated clients for 10 minutes on the test world | before launch and big releases |
| Performance | frame time on High/Low, bundle size budget, asset size budget | before every deploy (CI fails if over budget) |

Rule: **a bug fix comes with a test that would have caught it.**

**Today (after P2):** unit, server and replay sim run in the `checks` CI job; the client's Playwright
tests (controls, quality, tuning panel) run in `client-e2e` after `vite build`, with WebGL on SwiftShader in
CI; the multiplayer tests run in `server-e2e` on pull requests, followed by the game against the Worker
(`tests/game-e2e`, client's). The Worker serves the Vite build (`dist/`), with the dev test page copied in as `/net`
(`npm run build:serve`); locally `npm run dev:server` serves the game at `/index.html?as=Name`. Both e2e configs pass their own throwaway
`INTERNAL_SECRET` (and blank API key and GitHub token), so they run in a fresh worktree with no `.dev.vars`; for
`npm run dev:server` by hand, put a test-only value in `.dev.vars` (`INTERNAL_SECRET=` any random string, never the
real one), or `/ws` answers 500 "server misconfigured".

**Client refactors that should change nothing** (moving code, types, formatting) are proved with
`node tests/visual/p2/compare.mjs`: screenshots in six poses at both qualities plus a recorded input trace,
compared with a baseline captured first (`... compare.mjs capture`). The world is generated from one seeded
random stream (`R()` in `src/world/terrain.ts`), so **the order of `R()` calls is behaviour**: keep the init
order in `src/main.ts` and the order of random calls inside a builder when refactoring.

## 19.6 Git workflow
- `main` is always deployable. Work happens on short branches, one per prompt or fix
  (`p8-npc-core`, `fix-double-tap-jump`).
- Small, clear commits ("Add judge schema and replay tests"). Claude Code commits as it
  goes, and before/after each risky step.
- **Pull requests to `main`** on GitHub, even solo: CI runs everything, and the PR
  description says what changed, how it was tested, and what Azia should check.
- For big changes (security, AI prompts, migrations, the server), a **separate review
  pass**: a fresh Claude Code session (or subagent) that didn't write the code reviews the
  diff against the docs, especially §15 security and §16.10 wellbeing, before merge.
- **Tags for releases** (`v0.3.0`) with short release notes, which also feed the in-world
  "the Workshop finished something" notes.
- Never commit secrets, `.env`, saves, player data, copyrighted corpora, or large raw
  assets (Git LFS or keep them out of the repo, with a script to fetch/build them).

## 19.7 CI (GitHub Actions)
On every push and PR: install (cached) → format check → lint → typecheck → unit → server
tests → replay sim → evals (replay) → build → bundle/asset size check. On PRs to `main`
also: Playwright E2E against a local `wrangler dev` → visual diff report. Secrets for live
evals are only available to manually triggered workflows, never to pull requests from
outside.
- **Kept within a small Actions budget** (about $20/month, Azia 2026-12-16): CI runs on pull
  requests and on pushes to main only; a newer push cancels the older run; the fast checks
  (about 2 min, including the decisions check) always run; the browser suites run only when
  their inputs change (`tools/ci/suites.sh`: client-e2e for the game client and its build,
  server-e2e for server/, shared/, src/sim, src/net, and the game files too, since it runs the
  game against the Worker) and only after the fast checks pass;
  every job has a timeout. Docs-only and cast-text PRs cost about 2 billed minutes.

## 19.8 Environments and deploying
| Environment | What | AI key | Data |
|---|---|---|---|
| **local** | `wrangler dev`, dev identity picker, LLM mock/replay/live | Azia's dev key with a small limit (live mode only) | throwaway |
| **staging (test world)** | deployed to Cloudflare, separate Worker and Durable Objects, Access: Azia only | separate key, small limit | test world, fast-forward allowed |
| **production (friends' world)** | the real game | production key, $100/month limit | real saves, daily backups |

- Environments are defined in `wrangler.toml` (`[env.staging]`, `[env.production]`) with
  separate bindings, secrets and Durable Object namespaces. **Staging can never touch
  production data.**
- **Deploy flow:** merge to `main` → CI green → deploy to **staging** automatically → Azia
  (or a scripted smoke test) checks it → **manual approval** → deploy to production (a
  GitHub Actions workflow with a required approval, or a deliberate `npm run deploy:prod`).
- **Deploy at quiet times** (not during the friends' evening sessions). The server warns
  connected players a few minutes ahead in-world ("The air feels strange. Find a safe
  place.") and they reconnect automatically after.
- **Rollback:** keep the previous version ready; Cloudflare keeps deployment versions, so
  rolling back the code is one command. Data migrations must be reversible or preceded by
  a backup (take one automatically before every production deploy).
- **Feature flags** in config for anything big (e.g. NPC attacks, duels, children): ship
  dark, turn on in staging, then production; turn off instantly if it misbehaves.

## 19.9 Security practices (beyond §15)
- Secrets only via `wrangler secret`; never in code, logs, client bundles or chat.
- **Access** in front of production and staging; verify the Access JWT in the Worker on
  every request and WebSocket upgrade; admin endpoints check Azia's identity server-side.
- Strict **Content-Security-Policy** and security headers on the client; no inline
  scripts; escape every string from players or AI before it reaches the DOM (text only,
  never HTML).
- **Validate everything** with zod at the server boundary; rate-limit per player and per
  message type; cap message sizes.
- **Dependencies:** pinned via lockfile; Dependabot (or Renovate) for updates; `npm audit`
  in CI; prefer few, well-known packages.
- **Logs:** never log secrets, full prompts with private player content, or wellbeing
  conversations. Log ids, types, sizes, timings, costs, errors.
- **Least privilege:** the Cloudflare API token Claude Code uses can deploy Workers for
  this project only; Azia keeps the account owner role.
- Periodic **self pen-test** (Azia's field): a checklist in `docs/security-review.md` run
  before launch and every few months: auth bypass, WebSocket message tampering, rate
  limits, injection corpus, admin endpoints, CSP, dependency audit.

## 19.10 Observability
- **Structured logs** (JSON) from the Worker and the Durable Object, viewable in the
  Cloudflare dashboard; errors also go to the wishing well notes (§14.12) and the admin
  view.
- **Error tracking in the client** (uncaught errors and WebGL context loss are reported to
  the server with a short context, rate-limited).
- **Health signals** in the admin view: players online, sim tick rate, AI latency and error
  rate, spend today/month, budget state, last backup, last deploy, eval pass rates.
- **Alerts** (email or push) for: spend at 50/80%, sim stopped ticking, error spike,
  backup failed, injection hit.
  **As built (2026-12-17):** `ops_alerts` (migration 34, server/core/ops-alerts.ts), shown at
  `/admin/ops-alerts` and marked seen there; numbers and ids only, never player text. Kinds:
  `budget` (50/80%), `hard_day` (the daily cap refused a call), `tick_stalled` (a Worker cron
  every 5 minutes asks the town for its last tick; over 3 minutes stale raises it and re-arms the
  alarm; a gap over 10 minutes on boot too), `injection_hit` (player id and NPC), `error_spike`
  (the AI circuit opened), `job_dead`, `backup_failed`, `account_delete_failed`. A repeat of an
  unseen kind within 6 hours is counted, not added.
  **Pushes (part 3, Azia 2026-12-17):** each alert also files a GitHub issue, which GitHub emails
  her. The issues go in her **private** alerts repo (`ALERTS_REPO`), never the public game repo.
  - At most one per kind per 6 hours, carrying numbers only (no ids).
  - A wellbeing alert sends a ping, at most hourly, that says only "A wellbeing alert is waiting in
    the admin view".
  - Live only, with `GITHUB_ISSUES_TOKEN`. Without `ALERTS_REPO` nothing is pushed.

## 19.11 Asset pipeline
- Raw assets in `assets/src/` (outside the bundle); a build step optimises them into
  `public/assets/`: glTF with Draco or meshopt compression via gltf-transform, textures to
  KTX2 (Basis) or WebP, audio to Opus/OGG with MP3 fallback.
- **Budgets enforced in CI** (triangles per asset type, texture size, total download).
- Lazy-load areas; show a gentle loading state ("the forest is growing...").
- CREDITS.md is generated/checked from asset metadata (source, licence, author), so nothing
  ships without a licence record.
- **Today:** `assets/manifest.json` is the asset registry and `tools/assets/build.mjs` the
  one build command (`sh tools/build-assets.sh` / `npm run assets`; incremental by input hash, parallel, budgets checked, downloads'
  licences checked against `assets/src/sketchfab/SOURCES.json` and CREDITS.md). Kits
  describe themselves: `tools/assets/kits.mjs` derives `src/creatures/plans.gen.js` from
  the built kits, and a unit test fails if it is stale (assets §18.5).

## 19.12 Documentation as code
- The design docs in `docs/` are the spec. Any change that alters behaviour updates the
  relevant doc and the decisions log **in the same PR**.
- **The decisions log, without conflicts:** write each decision as its own file,
  `docs/design/decisions/<YYYY-MM-DD>-<session>-<topic>.md` (the decision in plain words;
  see that folder's README). **Never edit `docs/design/decisions.md` by hand**: after each
  merge to main a workflow (`decisions-join`) runs `tools/decisions/join.ts`, which writes
  the files in date order below the marker at its end. The log above the marker is the
  history before 2026-12-16 and stays as it is. CI fails a PR that edits decisions.md.
- Code comments explain *why*, not *what*. Each top-level folder has a short README.
- `docs/runbook.md`: how to deploy, roll back, restore a backup, rotate the API key, add a
  friend, ban a player, read the admin view, and what to do if the bill spikes.

## 19.13 Azia's time: about 5 hours a week now, CI doing more over time
Azia is the only human in the loop. Her hours go where a person matters most; everything
else is automated and reported to her.

**Now (about 5 hours a week):**
| Time | What Azia does | Why a human |
|---|---|---|
| ~2 h | **Play the game** on staging or with friends; note what feels wrong | fun, feel and voice can't be tested by CI |
| ~1 h | **Read the weekly report** (spend, errors, eval pass rates, voice drift, injection attempts, petitions) and decide on petitions | judgement and priorities |
| ~1 h | **Review pull requests flagged `needs-human`**: anything touching security (§15), wellbeing (§16.10), prompts, the judge, money/budgets, data migrations, or admin powers. Read the summary and the fresh-session review, skim the diff, approve or ask | the places where a mistake hurts people or costs money |
| ~30 min | **Approve production deploys** (one click after staging looks right) | last check before friends see it |
| ~30 min | **Send the next prompt** from PROMPTS.md and answer Claude Code's questions | direction |
Monthly, extra: run the security-review checklist (`docs/security-review.md`).

**What Claude Code + CI handle without her:** everything else: routine PRs (art, content,
UI, refactors, tests) merge when CI is green and the fresh-session review passes; staging
deploys; backups; dependency updates that pass tests; the weekly report itself.

**Moving toward "CI handles most":** each time a kind of check proves reliable, move it
from Azia's list to CI:
1. Visual screenshot diffs auto-approve when the change is under a threshold (Azia only sees
   big visual changes).
2. Prompt changes auto-merge when all live evals pass above thresholds and cost per call
   doesn't rise (Azia only sees failures or cost increases).
3. Production deploys go automatic for PRs not labelled `needs-human`, at quiet times, with
   automatic rollback if error rates or tick rate get worse after deploy (a canary check).
4. Petitions get auto-triaged (duplicates merged, obvious bugs turned into draft prompts);
   Azia only decides on features.
Things that **always stay human:** mayor transfers, bans and exiles, security-sensitive
changes, wellbeing behaviour, raising the AI budget, and deciding what the game *is*.

Label rule: Claude Code adds `needs-human` to any PR in the categories above, and says in
the PR description in two lines what Azia should look at.
