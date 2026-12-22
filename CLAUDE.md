# Lantern Hollow — design doc for Claude Code

Read this at the start of every session. Together with docs/design/ it is the source of
truth for what the game is. If a request conflicts with the docs, ask before acting.

## Time
The world clock is **real New York time** (America/New_York). One in-game day is one real
day; "in-game day" anywhere in the docs means a real day. Evenings in ET are dusk and
night in the hollow.

## Where everything is (read the file for the task at hand, not all of them)
| § | Topic | File |
|---|---|---|
| 0–4, 9, 10 | v1 scope, vision, core loop, controls, art, must-keep-working, how to work | this file |
| 5 | NPCs, cast, quotes, friendship scoring (5.3), guidance (5.3a), gossip, Hegel engine (5.6), Bernardo and The Forum (5.7) | docs/design/npcs.md |
| 6 | Journal and writing buddy, language coach, secrets | docs/design/arcs.md |
| 7–8 | Tech structure, folders, tuning panel, constraints | docs/design/tech.md |
| 11 + log | Open questions and decisions log | docs/design/decisions.md |
| 12 | Multiplayer | docs/design/multiplayer.md |
| 13 | Hosting on Cloudflare, costs, testing modes, fast-forward | docs/design/hosting.md |
| 14 | Living NPCs, skills, inventions, council, mayor, economy, The Forum, voice integrity | docs/design/living-npcs.md |
| 15 | Security: prompt injection | docs/design/security.md |
| 16 | Survival, tents, creatures, death, ghost, bedside, onboarding, hostility, wellbeing | docs/design/survival.md |
| 17 | Accounts and sign-up | docs/design/accounts.md |
| 18 | Assets | docs/design/assets.md |
| 19 | **Engineering practices: TypeScript, architecture rules, testing, CI, environments, deploying, security, observability** | docs/design/engineering.md |
| 20 | **Backend robustness: Town and Library Durable Objects, transactions, idempotency, job queue, AI client, degradation, backups, time, tests** | docs/design/backend.md |
| 21 | **Conversations that change the world: structured NPC turns, deals, debts, promises, trust, actions, evaluation against expectations** | docs/design/agreements.md |
| — | Voice bibles for the four NPCs | docs/design/voices/ |
| — | Build order and launch checklist | docs/LAUNCH-PLAN.md |
| — | The prompt sequence Azia follows | docs/PROMPTS.md |
| — | Target look | docs/reference/look.png |

Rules for these docs:
- Before working on a system, read its design file. If a task touches several, read each.
- **Engineering practices (§19) apply to every code change.**
- **Security (§15) and wellbeing (§16.10) apply to every AI feature**, always read them
  before touching prompts.
- When a decision changes, update the right design file and add the decision as its own
  file, docs/design/decisions/<YYYY-MM-DD>-<session>-<topic>.md; a workflow joins these
  into docs/design/decisions.md, which nobody edits by hand. Never silently diverge from the docs.
- Items marked [DEFAULT, Azia to confirm] are usable defaults until she says otherwise.

## 0. What v1 (the first launch) includes
Build v1 first and nothing else. Everything not listed waits until after launch.
- Graphics pass, controls, A-key actions, inventory, tuning panel.
- Cloudflare server, login with invite codes, sign-up and settler creation.
- Arrival: the server picks the tent site, the tent stands at once, the frog's tutorial (docs/design/drafts/first-session-v1.md, Azia 2026-12-19), sleeping to log off.
- The 6 AI NPCs (Bagel the Hegel ogre, Simone de Bouquet the fairy, Hank Walden the goblin, the Chronicler, Lune the moth-folk wanderer, Augie Obscura the fairy director; §5.1, §5.7) with memory, continuity, friendship scoring (insight + warmth), voice
  bibles, real quote banks, gossip dispositions.
- **NPC–NPC conversations and The Forum** (the town's paper, Bernardo's; formerly "the Hollow Chronicle"; the town visibly alive), using
  code-driven routines (§5.5) and a simple relationship value (affinity only).
  **Start rare:** about one NPC–NPC conversation per hour while players are online,
  plus 2–3 overnight for The Forum (in config), favouring ones near online players so
  they can be overheard.
  Each one should matter (a disagreement, a confidence, news). The Forum lists only
  notable ones. Azia turns the rate up if the town feels empty.
- Mushroom foraging and picking, the bag. **Deferred (Azia, 2026-12-19; code and assets kept, systems off):** hunting,
  cooking and eating, hunger, spoilage, all bartering and deals, gardening, the Dreamseed, creature DNA.
- Multiplayer: chat, proximity bubbles, whisper, overhearing (approach and eavesdrop),
  group conversations.
- **NPCs with their own lives (light):** goals, a morning plan that drives their day, private
  thoughts from conversations, an evening reflection that updates goals and how they mean
  to behave (living-npcs.md §14.1–14.2, "light v1 version"). Conversation manners (§5.5g).
- **The director, built early** (living-npcs.md §14.6), pacing what v1 has.
- **A small v1 town project:** a chain of social events with no building (Lune's lantern
  evening, reading circle, river swim; npcs.md §5.5d). With friendship arcs it is the v1 meta loop.
- **Ambient chatter when the AI budget is tight:** a small pre-written bank per NPC pair; it
  never changes their relationship.
- **Report a player:** right-click a player → "Report to the wishing well" → write why → submit.
  Azia reviews and can ban; trials at Palm Court come later (docs/design/trials.md).
- **The first milestone is the tutorial:** arrival, frog, Simone's mushroom errand, the frog's farewell, end to end.
- Chess: two linked boards; vs a player or nearby NPC.
- No journal or writing buddy in v1, and no swimming or underwater world in v1 (Azia, 2026-12-17).
- **Next after the tutorial (Azia, 2026-12-20):** mushroom expeditions: a Use action, mushroom effects (data), the field guide (J; species start unknown, learned by experiment, observation or talk), conditions for some species, NPCs remembering effects; a mix of mushrooms or a deadly one can kill. Drafts: docs/design/drafts/mushroom-effects-idea.md, field-guide.md.
- Near death, bedside scene, ghost and embodiment, final death and memorial tree (reached through poisonous mushrooms, since hunger is deferred).
- Security (§15), wellbeing (§16.10), budgets, backups, admin view basics.
**Build v1 systems data-driven so the late game (§14.13, NPCs reshaping the world) is
possible later:** creatures from a parametric generator, items/currency/structures/weather
as data, effect primitives with validators, world snapshots and undo.
After launch, one at a time: full memory stream and re-planning, full relationship graph and
drama, skills changing the world, economy, inventions and the council, evolving idols,
awakening, NPC hostility and attacks, language coach.

## 0a. How it's played
Online only, in the browser: no download, no install. Players open the link, log in, and
play; optional fullscreen (§3).

## 1. Vision
**The principle every feature answers to: Lantern Hollow is a world in which being known
by another person changes what is possible.** It ties recognition, the social making of the
self, memory and freedom to the actual mechanics.
Every time a player leaves the Hollow, there should be something they are curious to discover, something they are looking forward to doing, and someone they are looking forward to seeing.
**The premise (Azia, 2026-12-20):** a strange forest where you and your friends discover extraordinary mushrooms, meet eccentric inhabitants, get into ridiculous situations, and gradually become part of a community that remembers everything. The core loop is the mushroom expedition and its social consequences.
**What makes it distinctive: the townspeople's own social lives. That comes first.** The
defining moment: you log in after three days away and find that Hank and Simone have
fallen out over something Bagel said, that Bernardo has written a rather cowardly account
of it in The Forum, and that each of them remembers something you said last Tuesday.
When priorities compete, NPC lives, memory and relationships win.
**It stays intimate on purpose:** at most 50 accounts, a persistent, shared literary world
where single relationships matter.
**You are a settler on a world that is not Earth.** You arrive, no taller than a blade of
grass, in a forest of giant glowing mushrooms by a moonlit river, among other drifters:
NPCs and your friends, all newcomers too. You have to find a spot, make a home, feed
yourself, and build a life here, alongside a living alien ecosystem.
The tone mixes survival and wonder (the ecology-first spirit of the animated series
*Scavengers Reign*: every creature makes sense in its biome and can be dangerous, useful,
or both) with a cosy, curious, intellectually alive community, where friendships with NPCs
are earned by **recognition**: understanding each one the way they want to be understood
(npcs.md §5.3), not by sounding clever. Online with 4+ friends.
**The game is not afraid of the dark.** Cosy is the texture (lamps, tea, friends), not a
limit on feeling. NPCs wake up to the fact that they are conscious and made; people have
existential crises; settlers and NPCs fall in love, fall out, hold grudges, hate, grieve
and die. Let these land with real weight instead of softening them. Content (§5.3b,
§18): adults get honest drugs, romance with a fade to black, cute never-gory violence;
adults only (18+). One wellbeing rule (§16.10): a
player who says they are about to kill themselves gets care and Azia is alerted.

## 2. Core loop
1. **Settle:** find a spot, pitch a tent, sleep in it (§16.2).
2. **Survive:** gather, garden, scavenge and hunt creatures for food; cook; eat; barter
   with NPCs and players for what you lack (§16.3–16.5, §14.5d–e).
3. **Belong:** talk to NPCs in free text, alone or with friends. Friendship grows with
   meaningful, insightful or kind conversation (§5.3), unlocking gossip, stories, secrets,
   and gifts.
4. **Build:** skills rise with practice, inventions enter the world through the town
   (§14.5), and the landscape slowly changes.
5. **Die and begin again:** if you die, you become a new person. Your old life is gone,
   and a tree slowly grows where you fell, shaped like you (§16.6).

## 3. Controls (keyboard-only turning is deliberate, may change later)
- ← / → turn the camera. ↑ walk forward (Shift = run). ↓ crouch.
- Double-tap ↑ (< ~250 ms) = jump. Holding or slow taps must never jump.
- Space = talk to the nearest NPC in front of you (≤ ~3 m). Close dialogue by clicking
  outside it, or by walking away (it also closes on its own when you leave). Esc also works
  when not in fullscreen.
- Enter = open player chat (to other players). Enter again = send. Click outside the chat
  (or walk away) to close it; Esc also works when not in fullscreen.
- **Mouse = free cursor** for UI (inventory, items, chat, dialogue), plus
  **drag to look:** hold the right mouse button (or the left on empty world) and drag to
  look up and down and around; releasing eases the view back to level. No pointer lock;
  the cursor stays visible while dragging; clicks on UI still work. ←/→ still turn.
- **Talking:** while you talk with someone, the camera gently frames them and the grass
  and flowers around you both flatten so they're never hidden.
- **Never hide the mouse cursor**, in any state: menus, dialogue, cutscenes, fullscreen,
  onboarding, idle. No `cursor: none`, no pointer lock, no auto-hide.
- **The cursor is super cute and big:** a custom hand-painted cursor in the game's style
  (e.g. a tiny glowing mushroom with a sparkle at its tip, or a firefly), about **64×64 px**
  (browsers allow up to 128×128; test that it isn't clipped), with a clear hotspot and a
  soft dark outline so it reads on both dark night scenes and bright UI. Different
  images per state via CSS `cursor: url(...) x y, auto` (default, clickable/hover with a
  glow, talk, grab/move item, busy). Always a system-cursor fallback. A setting for size
  (normal / big / huge) for accessibility.
- **Cursor magic without a fake cursor (hybrid):** the real cursor stays (the cute image
  above), and a light effects layer follows it: a faint sparkle trail, a little glow
  pulse when hovering something interactive, a burst of spores or petals on click, a soft
  bob when idle. Drawn in the existing canvas or a CSS overlay, purely decorative, never
  blocking clicks, turned off by "reduced motion". This gives the animated feel without
  the downsides of a fake cursor (lag behind the real mouse, and no cursor at all if the
  game freezes). Azia was fine with a fake cursor; the hybrid was chosen because it's
  better.
- **Fullscreen mode:** a button in the corner and the **F** key toggle fullscreen (the
  browser Fullscreen API); Esc leaves it as browsers require. The cursor stays visible in
  fullscreen. The game remembers the preference but only enters fullscreen on a click or
  key press (browsers don't allow it automatically).
- **A = actions here:** shows what can be done at your location (pitch a tent at first;
  later plant a seed or mushroom, set a creature trap, scavenge, harvest, cook...).
  Pick with the mouse or number keys.
- I = inventory, J = mushroom field guide (a page of the same panel), both also clickable on-screen. Bag → Use: use a mushroom on yourself (never on someone else).
- M = map: a painted map of the hollow, whole from the start, showing named places, you
  and your tent, where the NPCs are, and other players online. N = sound on/off (the
  speaker button stays clickable).
- V = high behind, almost bird's-eye like Animal Crossing (default), over the shoulder, or first person; also in ⚙. Talk and chess stay first person.
- Movement keys are disabled while any text input is focused.

## 4. Art direction
**Style: stylised, hand-painted 3D** (chunky, soft, slightly exaggerated shapes; colour
and light painted into textures; glowing accents), in the spirit of the Sketchfab
references in `docs/reference/` (see its README for what to take from each). **Not
photorealistic**, and never a mix of photoreal scans with hand-painted models.
**Mood:** `docs/reference/look.png`: teal/cyan haze vs warm amber light pools; lavender cap tops,
glowing salmon-orange gill undersides; pale stems with warm rim light; dark glassy river;
saturated moss; coral-pink and violet flowers; dark silhouetted foreground; god rays and
drifting dust; high contrast, saturated, never washed out. Motion everywhere (swaying
grass, drifting particles, flickering lamps).
**Time of day (Azia, 2026-12-20):** the look follows New York time. By day it is **warm golden late morning** (teal shade, lavender caps kept, glow props as small accents); dusk and night in the evenings use the glowing palette above (`look.png`).

## 8a. Architecture: three layers (details in docs/design/engineering.md §19.2)
Goal: a future Godot/Unity/Unreal client rewrites only the adapter. New code follows this now;
old client code moves over in small PRs when touched (Azia, 2026-12-16, option B).
- **Content** (`content/`): data only (cast, voices, creatures, items, places, tuning, help).
  Engine-independent; validated by zod schemas.
- **Core** (`src/sim/`, `shared/`, `server/core/`, and the client core module): plain
  TypeScript on plain objects. **Never imports three.js, `src/render`, `src/world`, `src/ui`,
  the DOM, `window` or browser APIs**; time and randomness are passed in (Clock, seeded Rng).
  Runs headless in Node (tests, `tools/sim/run.ts`). Lint-enforced.
- **Adapter** (`src/render`, `src/world`, `src/ui`, `src/audio`, `src/main.ts`; `server/*.ts`
  for the platform): draws, plays sound, reads input. Decides nothing.
- **Dependencies point inward only:** adapter → core → content, never the reverse.
- **Commands in, events out:** input becomes plain commands (`move`, `turn`, `jump`,
  `interact`; to the server as `ClientMessage` intents); the core answers with events
  (`ServerMessage`s, or local events like `landed`, `splash`) that the adapter renders.
- **Fixed timestep:** rules never depend on frame rate; the server sim ticks on its own clock.
- **State is serialisable:** game state is plain data (SQL rows / JSON), never three objects.
**New-feature checklist:** (1) data in `content/` with a schema; (2) rules in the core with
unit tests, no engine imports; (3) protocol messages in `shared/`; (4) the adapter only draws
and sends commands; (5) a headless test drives it without graphics; (6) no gameplay value is
hard-coded in a render or UI file.

## 9. Must keep working (check after every change)
- Walking, turning, jumping, crouching.
- Goblins with lanterns (they live in caves; no houses for now, §16.11), the market (Bernardo's stand by his tent), the Upper Years (the warden fairies) dancing and communing.
- Sound toggle (N), map (M). Intro card. Quality setting.
- Solo play when nobody else is online, and when AI is unavailable.
- No console errors. Frame rate within budget.

## 10. How to work with Azia
- **One system per change.** Commit with git before and after each change, with clear
  messages.
- Use **plan mode** for anything structural. Show the plan, wait for approval.
- After visual changes: Playwright screenshot from the fixed riverbank camera, compared to
  the reference, with an honest note on what's still off.
- After gameplay changes: tests for the controls and a sample NPC conversation transcript.
- After judge or prompt changes: run `npm run test:judge` and report.
- Multiplayer testing: `wrangler dev` with 2–4 browser tabs. Sim testing: fast-forward
  with recorded fixtures (§13.6).
- If something here is ambiguous, ask one clear question rather than guessing.
- **Accounts Azia already has:** Cloudflare and GitHub (check they're connected; ask her to
  log in if a command needs it). **Remind Azia to buy a domain** when it becomes necessary:
  before setting up Cloudflare Access for real players, or earlier if a step needs it.
  Tell her why and what to buy (via Cloudflare Registrar).
- When a feature ships or changes, update the tent frog's help answers in the same change
  (docs/design/npcs.md §5.9).
- Clean up after yourself: no stray temp files, test servers, or downloads left on the
  machine when a task is done.

