# Lantern Hollow — what to install, what to sign up for, and how to get to launch

CLAUDE.md and docs/design/ are the *what*; docs/PROMPTS.md is the step-by-step prompts; this
is the *how and in what order*.

---

## 1. Accounts and services

| Service | What it's for | Cost | Who sets it up |
|---|---|---|---|
| **Cloudflare** (Workers + Durable Objects + Access) | Hosting the game, the server (Town Durable Object), storage, login | Workers Free can run SQLite-backed Durable Objects. Workers Paid is $5/month minimum, with higher limits. Access (Zero Trust) is free up to 50 users. | ✅ Azia has an account. Claude Code does the rest via `wrangler`. |
| **Anthropic Console** (API key) | All NPC AI | Pay per use. **This is the real cost.** Set a monthly spend limit before anything else. | Azia only. Never paste the key in chat. Set it with `wrangler secret put ANTHROPIC_API_KEY`. |
| **GitHub** (private repo) | Backups of the code, history, automated tests on every push | Free | ✅ Azia has an account. Claude Code creates the private repo and pushes. |
| **A domain name** | A nice address (e.g. lanternhollow.xyz) and simpler Access setup | ~$10–15/year through Cloudflare Registrar | Azia buys it **when Claude Code reminds her** (before real players are invited). |

Recommendation: start on Workers Free while building; switch to Workers Paid ($5/month)
when friends start playing, so a busy evening can't hit the free daily limits and break
the game.

---

## 2. On your Mac

### Required
- **Homebrew** (installs everything else): brew.sh
- **Git**: `brew install git`
- **Node.js (current LTS)**, via a version manager: `brew install fnm`, then
  `fnm install --lts`
- **Claude Code** (you have it)
- **Browsers for testing:** Chrome, Firefox, Safari (already there)

### Installed by Claude Code inside the project (not globally)
- `wrangler` (Cloudflare CLI), `vite`, `three`, Playwright browsers
  (`npx playwright install`)

### Installed by Claude Code for making assets (Azia doesn't make assets)
- **Blender** (run headless by script) for models
- **ImageMagick**, Python with Pillow/OpenCV for textures
- **sox**, **ffmpeg** for sounds
- **gltf-transform**, **KTX-Software** (`toktx`) for compression
Claude Code sources free assets and makes the rest, then shows Azia a contact sheet to
approve (CLAUDE.md §18).

Per your rule, Claude Code cleans up after itself: no stray temp files, servers or
downloads left on the Mac when a task is done.

---

## 3. Project dependencies (Claude Code installs these)

| Package | Why |
|---|---|
| `three` | 3D engine |
| `vite` | Dev server and build |
| `wrangler` | Run the server locally, deploy to Cloudflare |
| `@anthropic-ai/sdk` | AI calls from the server |
| `zod` | Validating every message between client and server |
| `vitest` + `@cloudflare/vitest-plugin` | Testing the server and the Durable Object |
| `@playwright/test` | Browser tests (controls, onboarding, multiplayer tabs) |
| `tweakpane` (or `lil-gui`) | The tuning panel |
| `seedrandom` | Seeded randomness for replayable simulations |
| `eslint` + `prettier` | Keeping the code tidy |

---

## 4. Free content sources (CC0 or similar; log everything in CREDITS.md)

- **Textures and HDRIs:** Poly Haven, ambientCG
- **Models:** Quaternius, Kenney, Poly Haven (check each licence; prefer CC0)
- **Sound:** Freesound (filter to CC0), Kenney audio
- **Fonts:** Google Fonts (Open Font Licence)
- **Quote banks:** Project Gutenberg (public-domain texts and pre-1929 translations), plus
  short quotes from copyrighted works checked against Azia's own copies, within the limits
  in npcs.md §5.2 (not CC0: marked `"rights": "copyrighted"`, switchable off in config)
- **Creatures:** original designs only (Azia + Claude Code), inspired by ecological
  principles, never copied from *Scavengers Reign* or any other work

---

## 5. Build order to launch

Each step: plan mode first for anything structural, commit before and after, and Azia
checks the result before moving on. Rough effort is in focused sessions with Claude Code.

### Stage A — Foundations
1. **Setup:** accounts (§1), Mac tools (§2), private GitHub repo, CLAUDE.md and
   `docs/` in the project, the reference image saved as `docs/reference/look.png`.
   *(1 session)*
2. **Graphics pass** (in progress). *(2–4 sessions)*
3. **Restructure** into the module layout + tuning panel. *(1–2 sessions)*
4. **Server skeleton (Phase 0):** Worker + Town Durable Object + Access + WebSocket
   movement sync for 2–4 tabs + LLM modes (live/record/replay/mock) + fast-forward
   runner + one NPC talking through the server. *(3–5 sessions)*

### Stage B — The first playable evening (v1)
**First milestone (Azia, 2026-12-19): the tutorial** (docs/design/drafts/first-session-v1.md): arrival,
frog, Simone's mushroom errand, the frog's farewell, end to end. (The Hank slice of 12-16 is deferred.)
5. **Controls + A-key actions + inventory UI + cursor rules.** *(1–2 sessions)*
6. **Sign-up and onboarding:** title screen, Access login, invite codes, notices, settler
   creation (CLAUDE.md §17), then arrival, welcome NPC, tent claiming and dawn clearing, sleeping to
   log off, the second NPC. *(2–3 sessions)*
7. **The 6 NPCs (Bagel, Simone, Hank, Bernardo, Lune, Augie; Lune arrives a few weeks after launch) with memory, continuity, friendship scoring, voice bibles, quote
   banks.** *(4–6 sessions + Azia writing the voice bibles)*
7a. **Hegel engine export** (in `~/code/oldprojects/hegel-engine`): `git init`, fix the
   TODO §1 problem (Wallace's essays and translators' prefaces indexed as Hegel), add an
   `export` command for the public-domain passages only, load them into the game server
   (CLAUDE.md §5.6). *(2–3 sessions)*
7a2. **NPCs' own lives (light):** goals, morning plans driving their day, thoughts from
    conversations, evening reflection; conversation manners. Started on the P3 test NPC.
7b. **NPC–NPC conversations + The Forum** (the town paper, formerly the Hollow Chronicle): NPCs meet on their routines, talk
   (one AI call per exchange), remember it, gain or lose affinity, gossip about it, and the
   notice board shows what happened. *(2–3 sessions)*
8. **Survival basics: DEFERRED (Azia, 2026-12-19)** hunger, gardening, eating, the knife, creatures,
   hunting, spoilage; code and assets kept, systems off. Foraging and the bag stay.
9. **Multiplayer social:** chat, proximity bubbles, whisper, overhearing (approach and
   eavesdrop), group conversations. *(3–4 sessions)*
10. **Journal and writing buddy.** *(2 sessions)*
11. **Near death, ghost and embodiment, bedside scene, final death, memorial tree.**
    *(3–4 sessions)*
12. **Hardening:** injection defences and tests, wellbeing path and tests, budgets and
    spend caps, backups, error monitoring, admin view basics. *(3–4 sessions)*

### Stage C — Testing with people
13. **Closed alpha:** Azia + 1 friend for a week. Fix what hurts. *(ongoing)*
14. **Beta:** Azia + 3 friends. Watch spend, voice drift, fun. *(2–4 weeks)*
15. **Launch** = the friends' world goes live permanently (§7 checklist).

### Stage D — After launch (one system at a time)
- NPCs' own lives, the full version: memory stream and weekly summaries, mid-day re-planning,
  full relationships and drama (the light version, goals + plans + thoughts + reflection, is in v1)
- Skills and world changes with decay; barter economy
- Invention tree and the invention council (5 code-level inventions per month)
- Evolving idols and the awakening arc; player enlightenment
- Hostility and NPC attacks
- Language coach, educational secrets, new areas
- The world begins to break: NPC manifestation (§14.13)
- Later patch: player manifestation (§14.13 design notes)
- Petitions to the universe: the wishing well and the admin inbox (a simple version, from
  bug reports and player feedback, could come early, right after launch)

Stage D is deliberately after launch: the game should be fun with Stage B alone, and
every Stage D system is easier to tune once real friends are playing.

---

## 6. Monthly running costs (estimate, check current prices)

| Item | Estimate |
|---|---|
| Cloudflare Workers | $0 (Free) or $5 (Paid, recommended once friends play) |
| Cloudflare Access | $0 (up to 50 users) |
| Domain | ~$1/month |
| **Anthropic API** | **The variable that matters.** Depends on how many conversations, which models, and how much NPC "life" runs (Stage D multiplies it). Measure it in the alpha with the admin view before deciding the monthly cap. |

---

## 7. Launch checklist

- [ ] Domain bought and connected; Access login working; invite codes generated per
      friend; admin = Azia only
- [ ] API key set as a secret; spend limit set in the Anthropic Console; in-game budgets on
- [ ] Staging and production environments separate (engineering.md §19.8); approval-gated
      production deploys; pre-deploy backups; rollback tested
- [ ] Daily backups running, and a restore actually tested
- [ ] Error logging and alerts (spend near cap, world stopped ticking, injection hit)
- [ ] `test:e2e`, `test:judge`, `test:voice`, `test:injection`, `test:wellbeing`,
      `test:sim` all green
- [ ] Load test with 12 simulated clients, then a real evening with 4–8 friends
- [ ] Privacy note shown on first login: messages go to Anthropic's API and are stored on
      the server; what's kept, for how long, how to delete or export
- [ ] 18+ notice
- [ ] Performance budget met on a MacBook Air (High) and an older laptop (Low)
- [ ] CREDITS.md complete
- [ ] CI green on main; runbook written; security review checklist run by Azia
- [ ] "Beta" label and an in-game way to report bugs
