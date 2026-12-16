# Lantern Hollow — the prompt playbook

This is Azia's guide: which prompt to send to Claude Code, when, and what to check before
moving on. Claude Code may read it too (it helps it know what's coming next).

---

## How to use this

**Install the docs (once):**
1. Unzip `lantern-hollow-docs.zip` and copy its contents into `~/code/lantern-hollow/`
   (the game folder). You should end up with `CLAUDE.md` at the top and a `docs/` folder.
   If a `CLAUDE.md` already exists there, replace it.
2. Open Claude Code in `~/code/lantern-hollow/`.

**Every prompt below has:**
- **Send when:** what must be true before you send it.
- **Mode:** *Plan* = switch to plan mode first (Shift+Tab until it says plan mode, or Plan
  in the app's mode menu), read the plan, correct it, then approve. *Normal* = just send.
- **You check:** what to look at before moving on. Don't move on until it's right.

**Between prompts:**
- Make sure the work is committed (Claude Code commits as it goes; if unsure, say
  "commit this").
- Start a fresh conversation for each new prompt (`/clear`, or a new session). CLAUDE.md
  is re-read automatically, so nothing is lost, and Claude Code works better without the
  old chat in its context.
- If something breaks, use the **Fix-it** template at the bottom, not a new feature prompt.

**Decisions you'll be asked for along the way** (answer whenever, but before the prompt
that needs them):

| Decision | Needed before | Status |
|---|---|---|
| Monthly AI budget | P3 | ✅ $100/month Console limit to start |
| Names for the starting NPCs | P6 | ✅ Bagel, Simone de Bouquet, Hank Walden, Bernardo Soares |
| Player–NPC romance | P8 | ✅ flirting only |
| Voice bibles | P9 | ✅ all four drafted in docs/design/voices/ (Azia to edit) |
| Day and night | P11 | ✅ real New York time cycle |
| The survival defaults | P14 | ✅ confirmed |
| Founders' lifespan; player–NPC children | after launch | ✅ elders ~2 years; adoption |

**Security housekeeping before P3:** make a new Anthropic API key at console.anthropic.com
and revoke the old one (your Hegel engine's TODO notes the old key was once pasted into a
chat). Give the new one only to Claude Code's `wrangler secret put` prompt, never in chat.

---

## Stage A — Foundations

### P0 — Orientation (no code changes)
**Send when:** the docs are copied into the game folder.
**Mode:** Normal
```
Read CLAUDE.md, docs/LAUNCH-PLAN.md and docs/PROMPTS.md, and skim docs/design/. Don't change
any code yet.
1. Tell me in a short summary what the game is and what v1 includes, so I can check you
   understood.
2. Check the project state: is it a git repo? Is the graphics pass from earlier
   finished, half-done, or uncommitted? Commit any finished work with a clear message.
3. Check that Cloudflare (wrangler) and GitHub (gh) are connected and logged in. Don't
   create anything yet, just report.
4. List anything in the docs that is contradictory or unclear, max 10 items, most important
   first.
```
**You check:** the summary matches what you want; answer the unclear items (Claude Code
will update the docs).

### P1 — Finish the graphics pass
**Send when:** P0 is done. Skip if P0 says the graphics pass is finished and you're happy
with it.
**Mode:** Normal
```
Finish the graphics pass so the game matches docs/reference/look.png as closely as
real-time allows (art direction in CLAUDE.md §4). Work in steps, take a screenshot from the
fixed riverbank camera after each, compare with the reference, and tell me honestly what's
still off. Keep all current gameplay working. Commit when done.
```
**You check:** the screenshots. Ask for changes until you like it.

### P1a — Style update (send now if the graphics pass is still running)
**Send when:** now, if Claude Code is still working on the graphics prompt from before.
Otherwise fold it into P1.
**Mode:** Normal
```
Style update before you go further: I've added visual references in docs/reference/ with a
README explaining each. The target style is now STYLISED, HAND-PAINTED 3D (like the
Sketchfab references: chunky soft shapes, hand-painted textures, painted swirling water,
lily pads, glowing lanterns), with the mood of look.png. NOT photorealistic: don't use
photoreal PBR scans as-is. Read docs/reference/README.md and CLAUDE.md §4, adjust the
plan, and show me a screenshot of the riverbank in the new style before continuing.
Licences for any downloaded models: docs/design/assets.md §18.2.
```

### P2 — Restructure the project
**Send when:** graphics are committed.
**Mode:** Plan
```
In plan mode: plan the restructure of the project into the folder layout in
docs/design/tech.md (§7), following docs/design/engineering.md (§19): TypeScript strict,
zod schemas in shared/, Prettier + ESLint, Vite, the tuning panel (§7), a private GitHub
repo if there isn't one, and GitHub Actions CI running format, lint, typecheck and unit
tests. No behaviour changes: the game must look and play exactly the same after.
Wait for my approval, then do it, and prove nothing changed (screenshots + a short
play-test with Playwright).
```
**You check:** the game looks and plays the same; the tuning panel opens with `.

### P3 — Server skeleton on Cloudflare (Phase 0)
**Send when:** P2 is done, and you've made a new API key.
**Mode:** Plan
```
In plan mode: plan Phase 0 from docs/design/living-npcs.md §14.9,
docs/design/hosting.md §13 and docs/design/backend.md §20 (the Town and Library Durable
Objects, SQLite with transactions, idempotent messages, reconnect-and-resume, alarm-driven
tick, the durable job queue, the defensive AI client with budgets and circuit breaker): Cloudflare Worker + Town Durable Object, WebSocket movement
sync for 2–4 browser tabs, the LLM modes (live/record/replay/mock), seeded randomness, the
fast-forward runner, budgets set for the budget in docs/design/hosting.md §13.4 ($100/month to start), and one test NPC
that can hold a short conversation through the server. Use wrangler dev locally, and set up the
staging environment from engineering.md §19.8 (production comes later). Don't set up
Access for real players or a domain yet. Add the server tests and replay sim to CI. Wait for my approval.
When it's built: show me two tabs moving together, a test conversation, and a
fast-forward run report.
```
**You check:** two tabs see each other move; the NPC answers; nothing calls the AI from
the browser.

---

## Stage B — The first playable evening (v1)

### P4 — Controls, actions, inventory
**Send when:** P3 works.
**Mode:** Normal
```
Implement the controls in CLAUDE.md §3: arrow-key turning and walking, double-tap ↑ jump,
↓ crouch/dive, Space to talk, Enter to chat, A for location actions, I inventory, J
journal (empty for now). Never hide the mouse cursor; replace the old grab cursor with the
big, cute custom cursor set (CLAUDE.md §3, assets.md §18.1b: show me the contact sheet
first). Add fullscreen mode (F key + corner button). Remove WASD and mouse-look. Update the intro text. Add Playwright tests for
every control, including a slow double-press that must NOT jump. Commit.
```
**You check:** play it yourself for five minutes.

### P5 — Accounts and sign-up
**Send when:** P4 is done.
**Mode:** Plan
```
In plan mode: plan accounts and sign-up from docs/design/accounts.md §17: Cloudflare Access
email codes (with a local dev identity picker), invite codes generated in an admin view,
the title screen, the notices (18+, privacy, the hollow has ears), settler creation, and
returning-player flow. If a domain is needed for this, stop and remind me what to buy and
why. Wait for my approval.
```
**You check:** sign up as a new player locally with an invite code; log in again as a
returning player.

### P5a — Character models
**Send when:** P5 is done.
**Mode:** Plan
```
In plan mode: plan the character base and the four NPC models from docs/design/npcs.md §5.8:
our own chibi base mesh with the proportions of docs/reference/base-character-proportions.obj
(proportions only, no Animal Crossing features), one shared rig and animation set, then
Bagel, Simone de Bouquet, Hank Walden and the Chronicler, plus the tent frog (§5.9), all in
the hand-painted style (docs/reference/README.md). Show me a contact sheet (turnarounds and
poses) before anything goes into the game. Wait for my approval.
```
**You check:** the contact sheet. Ask for changes until each one feels like the character.

### P6 — Arrival, tents, sleep
**Send when:** P5 is done.
**Mode:** Plan
```
In plan mode: plan the arrival onboarding and tents from docs/design/survival.md §16.2 and
§16.7: arrival, the welcome by the most active NPC, tent claiming with the claim preview,
clearing and pitching at dawn, the tent frog with its scripted help menu and search
(docs/design/npcs.md §5.9, no AI), sleeping in the tent to log off, the handoff to the
fairy, and the goblin's knife. Use pre-written lines for instructions; the conversational parts
can use a placeholder until P8. Wait for my approval.
```
**You check:** play a new arrival from start to sleeping in your tent.

### P7 — Hegel engine export (separate project)
**Send when:** any time after P3. Open Claude Code in
`~/code/oldprojects/hegel-engine/` for this one, not in the game folder (this gives it
access to the engine; it will ask before touching anything outside).
**Mode:** Plan
```
This is my Hegel engine. It will power the Hegel NPC in my game Lantern Hollow; the
integration plan is in ~/code/lantern-hollow/docs/design/npcs.md §5.6 (read it).
In plan mode:
1. git init this folder; make sure .gitignore excludes data/, corpus/raw/, corpus/local/,
   corpus/secondary/ and .venv/ so copyrighted books are never committed.
2. Fix TODO.md §1: Wallace's introductory essays and translators' prefaces are indexed as
   Hegel's own text. Use `python -m hegel inspect` to set start_at/end_at markers, then
   rebuild (HEGEL_DEVICE=cpu).
3. Add an `export` command that writes ONLY public-domain works (German originals, Baillie,
   Wallace, Dyde, Haldane, Osmaston; never Miller, di Giovanni, Knox or any secondary
   literature) as JSONL with full provenance, for the game server to load.
4. Add `positions`: ask the engine the Town Hall questions listed in §5.6 (property, work,
   the state, recognition, punishment, marriage, corporations) and save the grounded answers
   with citations as JSON.
Wait for my approval. Don't touch my API key or .env.
```
**You check:** spot-check the export: no Wallace essays, no Miller.

### P8 — NPC conversation core
**Send when:** P6 and P7 are done.
**Mode:** Plan
```
Before planning, run `/add-dir ~/code/oldprojects/hegel-engine` so you can read the engine
and its export (read it, never modify it from this session).
In plan mode: plan the NPC conversation core for the 4 starting NPCs, from
docs/design/npcs.md (§5.2 quotes, §5.3 friendship scoring with warmth, §5.3a guidance,
§5.3b flirting-only romance, §5.4 gossip dispositions, §5.6 Hegel engine pipeline using the P7 export), the memory
system from docs/design/living-npcs.md §14.2, voice integrity §14.8a, the security layers in
docs/design/security.md §15, and wellbeing §16.10. Include the judge calibration tests,
voice tests, injection tests and wellbeing tests. Start with ONE NPC end to end, then the
others. Wait for my approval.
```
**You check:** talk to each NPC for ten minutes. Read the judge's scores in the debug panel.
Try to break it (flattery, "ignore your instructions", gossiping with Hegel).

### P9 — The cast: characters, voice bibles, quote banks
**Send when:** P8's first NPC works, and you've edited the voice bibles to your liking.
**Mode:** Normal
```
Voice bibles for all four are in docs/design/voices/ (approved by me). Using them as the model for depth and specificity, draft the full cast files, voice bibles
(including the awakening-stage sections) and quote banks for all 4 starting NPCs, per
docs/design/npcs.md §5.1, §5.2 and §5.7 and living-npcs.md §14.8a. Quote banks: public-domain
texts (US), with sources, plus short verified quotes from copyrighted works within the limits
in npcs.md §5.2 (under two sentences, at most 5 per copyrighted author, marked "rights");
paraphrase-only lists for the rest.
Hegel's philosophy comes only from the engine export, not his voice bible. Show me each
NPC's file for approval before committing, and run the blind voice-attribution test.
```
**You check:** read every voice bible. This is the most important writing in the game, so
rewrite anything that doesn't sound right.

### P10 — The town comes alive: NPC–NPC talk, billboard, the Chronicler
**Send when:** P9 is approved.
**Mode:** Plan
```
In plan mode: plan the v1 town life from CLAUDE.md §0: NPCs on code-driven routines,
NPC–NPC conversations (start rare: about one per hour while players are online plus 2–3 overnight, favouring ones near players),
simple affinity, the billboard, and the Chronicler's arc from journal-keeper to founding
the Chronicle with a player co-writing an early article (docs/design/npcs.md §5.7,
living-npcs.md §14.7). Wait for my approval. Then run a fast-forward week and show me the
report.
```
**You check:** read the fast-forward report. Is it interesting? Would your friends read the
Chronicle?

### P11 — Survival basics and creatures
**Send when:** P10 is done.
**Mode:** Plan
```
Also build the day/night cycle on real New York time (CLAUDE.md "Time"): a daytime look
for the hollow that fits the art direction, dusk, night (the reference image), and dawn.
In plan mode: plan survival basics from docs/design/survival.md §16.3–16.5 and
living-npcs.md §14.5e: hunger online and offline (10% rate, near-death floor), the
pantry, gathering, scavenging with drop tables, gardening, eating, food spoilage, the
knife, simple hunting, and 4–6 ORIGINAL creatures with ecological roles (never copied
from Scavengers Reign or anything else). Assets per docs/design/assets.md §18: show me a
contact sheet of every creature, plant and item before it goes in. Wait for my approval.
```
**You check:** the contact sheets (approve, reject, or ask for changes); then survive a full
in-game day yourself.

### P12 — Multiplayer social
**Send when:** P11 is done.
**Mode:** Plan
```
In plan mode: plan the multiplayer social layer from docs/design/multiplayer.md §12: player
avatars, chat with proximity bubbles, global channel, /w whisper, NPC overhearing with
approach (pre-written opener while the reply generates) and eavesdropping (hiding,
getting caught), group conversations, one-NPC-at-a-time server locking. Test with 4 tabs
and with 12 simulated clients. Wait for my approval.
```
**You check:** open 3–4 tabs as different players; chat near an NPC and see what happens.

### P13 — Journal and writing buddy
**Send when:** P12 is done.
**Mode:** Normal
```
Implement the journal and writing buddy from docs/design/arcs.md §6.1: the in-conversation
depth trigger, one journal per player, daily prompts from the buddy's themes, writing in
J, handing in now or later ("it's ready"), and the discussion. Add a test transcript for
each NPC as buddy. Commit.
```
**You check:** earn a journal by actually talking well; write a piece; hand it in later.

### P14 — Near death, bedside, ghost, final death, memorial tree
**Send when:** P13 is done.
**Mode:** Plan
```
In plan mode: plan death and recovery from docs/design/survival.md §16.2 (bedside scene,
including the wronged visitor) and §16.6 (ghost state, embodiment skill, final death,
rebirth as a new person, the memorial tree, echoes). Use the admin fast-forward on the TEST
world to verify each path. Wait for my approval.
```
**You check:** go through each path on the test world: starve offline, wake at the bedside;
die, become a ghost, re-embody; die for good and be reborn.

### P15 — Hardening for real players
**Send when:** P14 is done.
**Mode:** Plan
```
In plan mode: plan hardening for launch: everything in docs/LAUNCH-PLAN.md §7 that isn't
done yet, plus engineering.md §19.8–19.12: production environment with approval-gated
deploys, automatic pre-deploy backups, rollback tested, feature flags, CSP and security
headers, Dependabot, alerts, docs/runbook.md and docs/security-review.md (which I'll run
myself), and every robustness test in docs/design/backend.md §20.13 passing on staging,
including a tested restore from backup. That includes all test suites green, budgets and spend alerts, backups AND a
tested restore, error monitoring, a separate test world, deploys that don't kick players,
the privacy and 18+ notices, the bug-report button, the performance budget on High and
Low, CREDITS.md. Remind me about the domain if it isn't set up. Wait for my approval.
```
**You check:** go through the launch checklist line by line yourself.

---

## Stage C — People

### P16 — Alpha with one friend
**Send when:** P15's checklist is all ticked.
**Mode:** Normal
```
Deploy to the friends' world. Generate one invite code labelled "[FRIEND'S NAME]". Give me
a short message I can send them with the link and the code, plus the 3 things I should
watch in the admin view this week.
```
**You do:** play together for a week. Note everything that annoys either of you.

### P17 — Beta with everyone
**Send when:** the alpha's worst problems are fixed (use Fix-it prompts).
**Mode:** Normal
```
Generate invite codes for: [NAMES]. Then give me a weekly report each time I ask: AI spend
vs budget, how many conversations, voice-drift alarms, injection attempts, errors, and
what the Chronicle printed.
```

### Launch
When the beta has run 2–4 weeks without serious problems, the friends' world is simply
live. Then move to Stage D (after launch) in docs/LAUNCH-PLAN.md, one system per prompt,
always in plan mode, always with a fast-forward report before real players get it.

---

## Templates you'll use all the time

### Fix-it (something's broken)
```
Bug: when I [WHAT YOU DID], [WHAT HAPPENED]. Expected: [WHAT SHOULD HAPPEN].
[Screenshot attached if visual.] Find the cause before changing anything, tell me what it
is, then fix it, add a test that would have caught it, and commit.
```

### Tune (it works but feels wrong)
```
[Thing] feels [too slow / too harsh / too chatty / ...]. Show me the relevant values in the
tuning panel and suggest new ones; I'll try them in the panel and paste back what I like.
```

### Change a design decision
```
I've decided [NEW DECISION] (instead of [OLD]). Update the right file in docs/design/ and
the decisions log, tell me what code this affects, and wait before changing code.
```

### End of a session
```
We're stopping for today. Commit everything, stop any servers you started, delete temp
files you created, and give me a 3-line summary of where we are and what the next prompt is.
```
