# Lantern Hollow — Open questions and the decisions log

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 11. Open questions (Azia to decide)
- Names and full bios for the core cast.
- Whether the game has an ending or long-term goal (becoming a resident? the hollow's
  secret?).
- What camping involves (just a tent, or building and decorating a camp).
- Where the drifters came from and why; whether the world has a mystery to uncover.
- What happens at the end of the awakening arc, if anything (does the town change? do
  the NPCs ask the players for something?).
- Azia to tick Lune's and Hank's found lines; whether the mp3 of the mirror song plays
  in-game (her voice or instrumental).

## Decisions log
- 2026-12-15: creature set (contact sheet, §16.4): seven land creatures (mossback,
  lampwing, luna moth, thistlehound, puffhopper, tallowslug, capcrab) plus the gillfinch, a
  seed-eating bird, and four water creatures replacing the Earth animals (veilwing,
  whistlewhorl, petalfish, burrowling). Sizes on the sheet are confirmed.
- 2026-12-15: every plant type has an eater, so regrowing plants never overgrow the hollow
  (§16.4).
- 2026-12-15: veilwing and whistlewhorl are protected except in their hunting season, and
  in season the whole town shares a cap on how many may be taken (§16.4).
- 2026-12-15: luna moths are in the hollow, and Hank Walden is obsessed with them: he
  tells everyone luna-moth facts, from a verified list only. Possible future: the
  mouthless adult becomes part of his philosophy [DEFAULT, Azia to confirm]
  (voices/hank.voice.md).
- 2026-12-15: creature art stays with free tools, using a deeper Blender pipeline (skin
  base meshes, sculpted detail, painted texture maps, fur and feather cards, real eyes,
  rigs and animation clips), proved on two pilots before the rest (§18.3).
- 2026-12-15: river dolphins and the reef's Earth fish (clownfish, tangs, mantas) are to be
  redesigned as original alien creatures, with a contact sheet first (§18); until then
  they stay as they are.
- 2026-12-15: rainbow/psychedelic effects (cap bands, aurora, orbs, colour fringing) are
  toned down to accents in the graphics pass; the mood follows look.png.
- 2026-12-15: art style stays stylised hand-painted (docs win over the earlier PBR brief).
- 2026-12-15: NPC–NPC conversations: about one per hour while players are online, plus
  2–3 overnight (the 3–5/day figure is replaced).
- 2026-12-15: concurrency 4–8 online, smooth to 12, built so it can scale later.
- 2026-12-15: dialogue and chat close by clicking outside them or walking away (Esc also
  works outside fullscreen, since browsers reserve Esc for leaving fullscreen) (§3).
- 2026-12-15: underwater controls: ↑ forward, ←/→ turn, double-tap ↑ rise, ↓ sink,
  surfacing by swimming to the top (§3).
- 2026-12-15: crouch and the Quality setting get built now (they were listed as
  must-keep-working but did not exist yet).
- 2026-12-15: hosting.md corrected to match engineering.md/backend.md (R2, not D1;
  TypeScript file names).
- 2026-12-15: Azia keeps the existing Anthropic API key (not rotated) and has set the
  Console spend limit.
- 2026-12-15: deleted players are remembered anonymously ("a drifter who once argued
  that..."), paraphrase only, identifying details stripped; private data deleted (§20.10).
- 2026-12-15: backend robustness design (§20): one authoritative Town DO + read-only
  Library DO, transactional SQLite, idempotent messages, alarm tick, durable AI job queue,
  defensive AI client with circuit breaker and budgets, degradation modes, tested backups.
- 2026-12-15: cursor = real custom cursor + decorative effects layer (sparkles, glow, click
  burst), not a fake DOM cursor (§3).
- 2026-12-15: online, in the browser only. Fullscreen mode (F + button). Super cute, big
  custom cursor (~64 px, per-state images, size setting, never hidden) (§0a, §3).
- 2026-12-15: Azia's time is about 5 h/week now; human review only for `needs-human` PRs,
  production approvals, playtesting and the weekly report; CI takes over more over time
  (§19.13).
- 2026-12-15: Simone speaks in the register of Anaïs Nin's diaries (never quoting them) and
  gives sharp, sometimes cutting, always insightful portraits of other characters.
- 2026-12-15: engineering practices adopted (§19): TypeScript strict, zod schemas, pure sim,
  server authority, prompts as versioned code with eval gates, CI on GitHub Actions,
  local/staging/production environments, approval-gated deploys, backups and rollback.
- 2026-12-15: the Chronicler is Bernardo Soares. All four voice bibles drafted. Simone is
  also a huge movie buff who talks through players' scripts.
- 2026-12-15: NPCs form their own theories about the universe's character from which
  petitions get answered and how fast; only in-game patterns, nothing about Azia as a
  real person (§14.12).
- 2026-12-15: all petitions go through the wishing well; real errors reach Azia directly
  and also appear in the well as unsigned notes "written by the world" (§14.12).
- 2026-12-15: problems grow in public (talk, gossip, billboard) until someone calls a town
  meeting; meetings decide to handle issues themselves or send a formal petition to the
  universe (§14.12).
- 2026-12-15: NPCs petition "the universe" (Azia) at a wishing well with wishes,
  improvements, player feedback and bugs; admin inbox with one-click Claude Code prompt
  drafts; never auto-executed (§14.12).
- 2026-12-15: founders live ~2 years as elders. Players adopt children with an NPC or
  another player as a bond of friendship (no player–NPC romance beyond flirting); adopted
  children take 50/50 from both adopters through upbringing (§14.10).
- 2026-12-15: the tent frog is the happiest creature in the hollow and immune to the
  awakening: a running joke with scripted lines as the town wakes (§5.9).
- 2026-12-15: camps: tent → house over months, shared houses with separate storage,
  shared decorating, no decay (§16.11). No ending; Absolute Knowing is the town's
  culmination; awakened NPCs choose paths (leave, meaning, immortality, children, a gentle
  farewell). NPC life cycle: ~6-month lifespan, children grow 2 years/week, 50/50
  inheritance (§14.10). Origin: an intentional community; goal: real town + a school
  (§16.1, §14.11). Make original assets inspired by references; photoreal statues in the
  Town Hall on purpose (§18.1a). Bagel voice bible drafted.
- 2026-12-15: chibi base form for all characters (own mesh, proportions from Azia's
  reference, no Animal Crossing features). A scripted (non-AI) help frog lives by every
  tent (§5.8, §5.9). Beach Buggy Racing 2 rip excluded; ogre-fairy model pending licence.
- 2026-12-15: art style = stylised hand-painted 3D (Sketchfab references), with the mood of
  look.png; not photoreal. Sketchfab models allowed per licence (CC0, CC-BY, CC-BY-NC while
  non-commercial). References and what to take from each: docs/reference/README.md.
- 2026-12-15: names: Bagel (Hegel ogre), Simone de Bouquet (fairy), Hank Walden (goblin).
  World clock = real New York time; 1 in-game day = 1 real day. Player–NPC romance:
  flirting only (§5.3b). AI budget: $100/month Console limit to start, ~$4/day in-game
  (§13.4). All §16 defaults confirmed. Duels = feather-fencing decided by obscure trivia
  (curated bank) or a 2D rope agility course (§14.6). NPC–NPC conversations ~1/hour while
  players are online + 2–3 overnight.
- 2026-12-15: new players get guidance in their first 5 conversations (in deep ones, saved
  for the goodbye); the 50% rule starts after that (§5.3a).
- 2026-12-15: NPCs nudge players toward skills and tasks in about half of conversations;
  guidance stops once a conversation is deep (§5.3a).
- 2026-12-15: the fairy is the gossip. Fourth NPC = the Chronicler: starts as a guy with a
  journal; billboard early; the Chronicle founded mid-game through friendship and gossip,
  with a player invited to co-write an early article. Literature lover of canon and the
  obscure (Eltit, Atay, Pessoa...). Hegel's rejection of a mayoral candidate is
  overridden when 3/4 of the population (players + NPCs) has put in a good word with him
  (§5.7, §14.5b). Population = NPCs + players active in the last 7 days.
- 2026-12-15: starting cast = Hegel the ogre (Town Hall, mayor path, grounded in Azia's
  Hegel engine), the player-sized fairy (Schelling, Romantics, psychoanalysis,
  existentialism, gardening), the hot practical goblin (hunting, knife, Thoreau and
  environmentalists). Fourth NPC proposed: the Chronicler (§5.1, §5.6, §5.7).
- 2026-12-15: (replaced by ~1/hour while players are online + 2–3 overnight) NPC–NPC
  conversations start rare (3–5 per in-game day town-wide), tunable
  up (§0).
- 2026-12-15: realistic concurrency is 4–8 players online; smooth up to 12 (§12).
- 2026-12-15: v1 scope defined (§0). NPC–NPC conversations and the Chronicle are in v1;
  the rest of §14 comes after launch.
- 2026-12-15: login via Cloudflare Access email codes + invite codes; sign-up flow with
  notices and settler creation (§17). Claude Code sources free assets and makes the rest
  with free tools, with Azia approving (§18). Target up to 50 accounts, 20 online (§12)
  (replaced: 4–8 online, smooth to 12, able to scale later).
  Azia already has Cloudflare and GitHub; Claude Code reminds her when a domain is needed.
- 2026-12-15: the bedside visitor is sometimes an NPC you've wronged who came anyway;
  a sincere apology there can turn the relationship around (§16.2).
- 2026-12-15: starving offline stops at near death. Logging in near death = bedside scene:
  an NPC sits with you, you convince them you're well, explain and apologise, they feed
  you, and you walk slowly for a while (§16.2).
- 2026-12-15: offline hunger at 10% rate (you can die if away too long). NPCs can kill
  players who they hate, in the moment or by plan, only after long visible escalation and
  code-gated. Death is rare; first death = ghost state with an embodiment skill to return.
  Evenings are mostly conversation; conversation is key to survival. Players can awaken
  too, without pressure. Feelings and personal crisis are valid conversation, with a
  wellbeing safeguard. Second NPC is the brilliant, playful "manic pixie" type, not sexual
  (§16).
- 2026-12-15: PIVOT. Premise is now settlers on a non-Earth world (Scavengers Reign
  spirit, original creatures). Tents claimed and cleared at dawn, sleeping in the tent ends
  a session, hunger, hunting with a knife, no killing NPCs, death = new person with a
  memorial tree, onboarding by the most active NPC (§16). A = context actions.
- 2026-12-15: keyboard-only turning; mouse for UI only. Core loop = explore, befriend,
  secrets, trade for unlocks. Language coach arc. Real quotes only, from quote banks.
- 2026-12-15: online multiplayer, 4+ friends, shared town. Typing chat only. NPCs overhear
  nearby chat and react when relevant to the conversation and their character.
- 2026-12-15: (replaced) beta on a Claude artifact.
- 2026-12-15: host on Cloudflare from the start: Town Durable Object is authoritative,
  AI only on the server, invite-only with Cloudflare Access, Azia pays for AI with budget
  caps. Recorded AI fixtures, replay mode, and headless fast-forward sim (§13).
- 2026-12-15: awareness is driven by exposure (players' and NPCs' existential talk) and
  each NPC's openness, so NPCs are at different stages. Voice integrity: immutable voice
  bibles, stage-specific voice, neutral memories, banned phrases, blind attribution
  tests (§14.4, §14.8a).
- 2026-12-15: at most 5 code-level inventions per month. Skill progression is code only.
  Gardening + scavenging first, with cross-skill bonuses and a town rarity tier driven
  by high-level gardeners, capped so rare stays rare (§14.5e).
- 2026-12-15: world changes are slow (materials, labour, time, hard caps) and decay
  without upkeep; a small barter economy reacts to crops and scarcity (§14.5c–d).
- 2026-12-15: every player gets one journal, from the first NPC with whom a conversation
  reaches real depth; that NPC becomes their writing buddy with a daily prompt (§6.1).
- 2026-12-15: continuity weighted double in friendship scoring. NPCs are generative
  agents with their own lives, memories, evolving idols, relationships, skills that
  change the world, new skills from conversation, and a slow awakening to being in a game
  (§14).
- 2026-12-15: invention tree. Skills can only be invented once their prerequisites exist
  in the town; otherwise they become NPC dreams that drive their plans (§14.5a).
- 2026-12-15: new inventions go through town development: everyone hears of it,
  guardian NPCs question the proposer section by section, invention XP fills, a council
  approves. Data-only at runtime; anything beyond primitives becomes a Claude Code prompt
  for Azia to review (§14.5b).
- 2026-12-15: mayor has final approval (Azia for now); mayorship never transferred by AI
  alone. Kindness befriends too; NPCs adapt to players' knowledge level. AI outage → funny
  excuse and the NPC runs off. Pre-written lines hide latency. Security layers against
  stored prompt injection (§15).
- 2026-12-15: NPC gossip dispositions (gossip / discreet / disdainful). Overhearing NPCs
  walk up before speaking; nosy ones hide and eavesdrop on juicy talk (§12).
- 2026-12-15: friendship scored on relevance, insight, curiosity, specificity and
  continuity, with code computing the delta and calibration tests (§5.3).
- 2026-12-15: creature art stays on the free deeper Blender pipeline (pilots approved);
  animation by hand-timed clips plus light in-game motion, no paid tool for now.
- 2026-12-15: Sketchfab props allowed per §18.2; Azia's token lives in ~/code/.env as
  SKETCHFAB_TOKEN (never in the repo).
- 2026-12-15: fireflies (glowmotes): ambient warm light that drifts, gathers, and forms
  shapes and synchronised blinking by the day's weather and mood; adds a daily server
  weather + mood (§16.4) [DEFAULT, Azia to confirm the shapes and moods].
- 2026-12-15: no buildings for now: players and NPCs live in tents; goblins live in caves
  (replacing the goblin houses); tent-to-house growth (§16.11) on hold.
- 2026-12-15: first Sketchfab props downloaded (9 CC-BY packs: lamp post, candle, basic
  props, crates, wizard props, two rock sets, logs, fence), credited in CREDITS.md.
- 2026-12-15: creatures are presets of one parametric generator (parts kit + runtime
  assembler + genome JSON, per assets §18.3a on PR #1); the six one-off pilots are the
  quality bar. The ecosystem may make small capped variants (§16.4).
- 2026-12-15: fairies: 3–5 wordless warden fairies (no AI) at twice player height; Simone
  stays settler-sized; the market is Simone's and the goblins'.
- 2026-12-15: visual goal: storybook warmth, bounced light, density and life (Fable as
  lighting inspiration only), with baked GI/AO and day/night on ET time moved from P11
  into the P1 graphics pass. WebGPU only after a spike shows a clear gain.
- 2026-12-15: fifth character **Lune, the Wanderer** (moth-folk, companion Moss), built
  from Azia's own writing via an approved distilled file only (never raw text). A stranger
  who sounds and acts like Azia; at awakening she realises she is, metaphorically, the
  creator of her own world, never literally anyone. Roles: expeditions (join only while she's
  on the map), absences as events, community projects that run without her, songwriter.
  Secret 100 chosen by Claude: she leaves so someone will have to remember her ("I can be
  wrong. I just don't want to be unintelligible.") (cast-profiles.md, voices/lune.*).
- 2026-12-15: sixth character **Augie Obscura, the Director** (a bat), inspired by a friend
  of Azia's (consented, will play, never named in the repo), his style not his screenplay. He sees the future of
  images and must explain cameras/film using only what the town has invented; engine of
  the image invention chain; shadow plays from day one, shoots and premieres later; scripts
  about outsiders, goblin love, the dirty depths of fairies. Fear: dying before making his
  film. Secret 100: he already found how to fix an image and hid it (§5.5e).
- 2026-12-15: Hank is a tribute to a dear friend of Azia's who has died: his spirit, Azia's
  words, a few approved lines of his (voices/hank.found-lines.md); never names him or his
  death. Names Lune, Moss and Augie confirmed. Lune may sing Azia's 2025 mirror song verbatim, as an awakening event only (its words
  don't exist in the hollow). Hank's elder death: Chronicle ends "Knowing him was worth the pain."
- 2026-12-15: cast is now six AI NPCs + the frog: re-check the monthly AI budget (§9) with
  Lune's songs/expeditions and Augie's shows added.
- 2026-12-15: Simone writes a short story about weekly, in three styles distilled from a
  writer friend's work (style only, never their text) (§5.5c, simone voice §2a). Friend confirmed as one of the
  five consenting friends.
- 2026-12-15: character visual sheets live in docs/design/character-sheets/<id>.md, all as
  presets of one shared biped body plan (the visuals session builds it). Non-bipeds (Moss,
  the tent frog, Hank's rabbit) are specced as creature-generator genome presets instead.
  Sizes relative to a player settler (1.0): Simone ~1.0 (player-sized, not smaller), Bagel
  the biggest, Hank tall for a goblin, Bernardo ~1.1, warden fairies 2.0; Lune, Augie and
  generic goblins proposed, pending Azia's approval. Hank's kit: knife at his belt, bow on
  his back.
- 2026-12-15 [characters]: sizes approved (settler = 1.0): Lune 1.15 (+0.25 antennae), Augie
  0.85 standing (~1.1 hanging), generic goblins 0.85, Hank ~1.3, Bernardo ~1.1, Simone 1.0,
  Bagel 1.7, warden fairies 2.0.
- 2026-12-15 [characters]: Lune and Augie are in v1 (Augie at launch, Lune arriving a few
  weeks after as an event), with a v1 feature cut in npcs.md §5.5d–e [DEFAULT, Azia to
  confirm]. CLAUDE.md §0 still lists 4 starting NPCs: Azia to update.
- 2026-12-15 [characters]: friendship scoring gains three character values, `practice`
  (Hank), `clarity` (Lune) and `vision` (Augie); `value` in the delta formula is the NPC's
  weighted mix of insight, warmth and these (npcs.md §5.3) [weights DEFAULT, Azia to confirm].
- 2026-12-15 [characters]: NPC homes return after launch: everyone starts in a tent, saves
  from their trade, and pays Hank to help build in visible stages; Hank builds one house at a
  time; order Hank, Bernardo, Simone (grown), Augie, Bagel (built by the town), and Lune never
  finishes hers (cast-profiles.md, Homes over time) [timeline DEFAULT, Azia to confirm].
- 2026-12-15 [characters]: added npcs.md §5.2a (characters drawn from real people: never
  named, style not text, only ticked found lines load) and living-npcs.md §14.13
  (manifestations), both referenced but missing. Correction to the cast-size budget entry
  above: the AI budget is §13.4, not §9.
- 2026-12-15 [characters]: character sheets include expressions and "change over time":
  keepsake sockets show an NPC's important memories as worn items, plus ageing, role,
  awakening, mood and memorial-tree notes, all as parameters or parts.
- 2026-12-15 [characters]: Azia asked: CLAUDE.md §0 lists the six AI NPCs for v1 (Bagel,
  Simone de Bouquet, Hank Walden, the Chronicler, Lune, Augie Obscura).
- 2026-12-15 [characters]: Azia adopted the per-NPC value scores: `practice` (Hank),
  `clarity` (Lune), `vision` (Augie), with the weights in npcs.md §5.3 (Bagel 0.6 insight +
  0.4 warmth). Judge fields requested from backend.
- 2026-12-15 [characters]: Azia confirmed the v1 cuts for Lune and Augie as written
  (npcs.md §5.5d–e).
- 2026-12-15 [characters]: Azia confirmed the homes-over-time timeline, for NPC homes only;
  players' houses are not decided (cast-profiles.md, Homes over time).
- 2026-12-15 [characters]: Bagel's look: two small worn lower tusks, always the black
  velvet cap, plum-indigo coat with brass (character-sheets/bagel.md §11).
- 2026-12-15 [characters]: my §14.13 draft is withdrawn from living-npcs.md; Azia's §14.13
  ("The world begins to break") is authoritative. My earlier entry that says I added it is
  superseded.
- 2026-12-15 [backend]: changes Azia wants go through review before anything is built. She plans them with the Well-keeper
  (Haiku), Opus 5.5 writes a rigorous Claude Code prompt, she approves it at the well, and only then is it filed
  and built as a pull request (within minutes via a GitHub webhook, else nightly). There are no manual steps after
  her clicks. Earlier unreviewed requests are marked "unplanned" (§14.12a, PATCH-RUN.md).
- 2026-12-15 [backend]: the Well-keeper becomes a messenger: it listens to Azia and relays her
  requests (with her words verbatim) to the nightly run, instead of advising. Runs on Haiku
  5.5 with an hour-long prompt cache: ~1.6¢ a session, ~0.1¢ a message (§14.12a).
- 2026-12-15 [backend]: the Well-keeper runs on Sonnet 5.5 instead of Opus 5.5, for cost (about
  half: ~$0.20 to open a session, ~2–3¢ a message) (living-npcs.md §14.12a).
- 2026-12-15 [backend]: Azia gets an admin character, the Well-keeper, by the wishing well. Only she
  sees it. She talks to the game engine (Opus 5.5) in plain language, and it proposes
  actions (mark petitions, file agreed changes as `azia-change` issues for the nightly
  run) that run only when she clicks Do it. No live world changes. Own budget line, $15 a
  month [DEFAULT, Azia to confirm] (living-npcs.md §14.12a).
- 2026-12-15 [backend]: creatures are presets of one parametric generator (parts, look, motion
  templates, JSON), so new species can be made at runtime later (assets.md §18.3a, §14.13).
- 2026-12-15 [backend]: players cannot manifest yet; player manifestation is a planned later patch
  (design notes in §14.13).
- 2026-12-15 [backend]: the world begins to break as NPCs awaken: after existential, philosophical
  and psychoanalytic milestones, they manifest changes in character (gold, new species,
  structures, weather, rules), escalating in scale; code-validated, logged, reversible,
  photosensitivity-safe glitch visuals (§14.13).
- 2026-12-15 [backend]: NPC turns return story AND state; deals/debts/promises become binding via a
  deal card and update the world; trust dimension; evaluation against expectations;
  stronger model for negotiation turns; simple deals in v1 (§21).
- 2026-12-15 [backend]: wishing-well bugs (from NPCs' reflections on player feedback) are filed as issues
  and patched as pull requests by a nightly run; never merged or deployed without Azia
  (living-npcs.md §14.12, docs/petitions/PATCH-RUN.md). Azia.
- 2026-12-15 [backend]: NPCs' own lives move into v1 in a light version: goals, a morning plan that
  drives the day, thoughts from conversations, an evening reflection with conduct notes
  (living-npcs.md §14.9 phase 3). Azia.
- 2026-12-15 [backend]: NPCs stay put while talking, end conversations themselves after a 20 s lull,
  and say when they're busy (npcs.md §5.5g). Azia.
- 2026-12-15 [backend]: NPCs never step out of character on the wellbeing path, low mood alone
  doesn't trigger it, and there is no crisis panel (survival.md §16.10). Azia.
- 2026-12-15 [backend]: NPCs may start a conversation when a player runs into them, if their
  temperament and mood say so (npcs.md §5.5f).
- 2026-12-15 [backend]: P3 (server skeleton) built before P2 (restructure), in a worktree, so it
  could run alongside the P1 art pass: TypeScript/zod/vitest/ESLint/Prettier set up for
  `server/`, `shared/`, `src/sim/`, `src/net/` only (P2 extends them to the client). The
  3D client isn't connected yet; a standalone `dev/net.html` test page proves sync and
  dialogue. Phase 0's test NPC is a placeholder, "the Lamplighter", not a cast NPC.
- 2026-12-15 [backend]: daily AI budget carry-forward is capped at 3 days ($12) so one evening can't
  spend a fortnight's savings (Azia confirmed 2026-12-15) (§13.4, `SIM_CONFIG.budget`).
- 2026-12-15 [backend]: every AI job defaults to `claude-haiku-5-5` (thinking effort low; medium for
  the Chronicle) until calibration tests say otherwise (§13.4 "cheapest model that passes").
- 2026-12-15 [backend]: player positions are not written to storage on every move (Workers Free
  allows 100k SQLite row writes a day); they live with the socket and are saved on leave
  and every 60 s (§20.2: storage stays the source of truth for everything else).
- 2026-12-15 [backend]: build-run branches (npc-bug/*, azia-change/*) are kept off protected paths by a CI job (build-run-guard) using one list, .github/protected-paths.json, plus CODEOWNERS for Azia; GitHub Free cannot protect branches on a private repo (PATCH-RUN.md).
- 2026-12-15 [backend]: cost tracker knows Haiku 5.5's long-prompt tier (5x every price over 100k input tokens incl. cache) and estimates ~3 chars/token; the design-docs bundle for the Well-keeper stays all docs under an ~80k-token cap enforced by a test, never voices/ or character-sheets/ (Azia chose; switch to relevant sections when the test fails).
- 2026-12-15 [backend]: docs/design/cast-profiles.md is kept out of the Well-keeper's docs bundle, like voices/ and character-sheets/ (character content and personal material never go into prompts; PM + Azia). Section retrieval to be planned with Azia after PR #1.
- 2026-12-15 [visuals]: one asset framework (assets §18.5): every kit is a body plan built by
  `tools/blender/lh/plan.py`; kits describe themselves (`src/creatures/plans.gen.js`); one
  runtime assembler (`src/assembly/`) for creatures and, next, characters; rules as data
  (`content/rules/`); one build command (`assets/manifest.json`, `npm run assets`). The
  six one-off creature pilots and the old Blender libraries are retired (in git history).
- 2026-12-15 [visuals]: ecosystem variants grow bolder with time and the awakening: six variant tiers
  open by town awakening and town age (survival.md §16.4, `content/rules/ecosystem.json`);
  hard limits unchanged; wiring the tiers into the sim is requested from backend. Random
  never-seen species approved.
- 2026-12-15 [visuals]: variant tiers open on town awakening alone (no time gate), per Azia;
  awakening weights NPCs 1, players 0.35 confirmed; thresholds stay tunable defaults.
- 2026-12-15 [characters]: Simone's look: four dragonfly-blade wings, coral-auburn hair, and
  a tiny blue flower behind her ear seen only by players she has shown the blue-flower garden
  (per-player visual) (character-sheets/simone.md).
- 2026-12-15 [characters]: cast-profiles.md and the Lune and Augie voice bibles now follow
  Azia's §14.13 decisions (milestone road as the gate, both caps, her disruption rule, the
  camera rule); "only at Knowing" and "never undoes" wording removed.
- 2026-12-15 [characters]: quote banks live in content/cast/quotes/<id>.jsonl (exact,
  script-verified public-domain quotes with full source and locator) plus
  <id>.paraphrase.jsonl (copyrighted writers: ideas only, never quoted); Hank's (Thoreau,
  Walden) is the format sample. Supersedes src/content/quotes/ in npcs.md §5.2.
- 2026-12-15 [characters]: Hank's rabbit is a real white rabbit. After Hank dies it wanders
  the hollow; where it poops a rare or new plant very rarely appears (code roll, capped,
  via the rare-plant table and the ecosystem variant rules); talking to it shows a random
  line from Hank's ticked found lines (no AI). Hank's fireflies settling on him when still:
  yes.
- 2026-12-15 [characters]: Azia's answers on the sheets: Hank's scar yes; Hank's rabbit
  speaks only after Hank dies; warden-b recoloured (sea-green hair, moss dress), 3 wardens
  for now, and they watch the awakening silently; each tent frog has its own colours; Moss is
  orange; Augie red scarf and tiny fangs; Lune burnt-orange coat, coral-pink skate wheels;
  Bernardo ink-blue cardigan, round wire spectacles.
- 2026-12-15 [characters]: settler creation: cosmetic only; six kin (drifter, fae-touched,
  goblin-kin, moth-kin, ogre-kin, bat-kin; cast signature parts stay reserved); height
  0.92–1.08; curated swatches plus a clamped picker; players wear gifts as keepsakes; a new
  life after final death may look the same as the old one.
- 2026-12-15 [characters]: quote banks may hold short, verified quotes from copyrighted works
  as well as public-domain ones (limits in npcs.md §5.2 [DEFAULT, Azia to confirm]; each
  marked "rights" so config can switch copyrighted quotes off). Specific bans stay (Nin, real
  film dialogue, friends' texts, copyrighted Hegel translations).
- 2026-12-15 [characters]: Hank's rabbit answers each player once per real day; after that it
  won't reply that day. The limits for copyrighted quotes in npcs.md §5.2 are confirmed.
- 2026-12-15 [backend]: the Well-keeper's docs bundle (server/docs-bundle.ts) is generated from the folders by tools/docs-bundle/gen.ts (gitignored, made before typecheck/lint/tests/dev/deploy), so new design docs are picked up with no code edit; same exclusions (voices/, character-sheets/, cast-profiles.md); the ~80k cap test stays; the generator is a protected path.
- 2026-12-15 [characters]: Azia's limits for copyrighted quotes (npcs.md §5.2, replacing the
  earlier draft limits): each under two sentences, verified word for word against her copy,
  with author, work, year and locator; at most 5 per copyrighted author (public-domain
  authors unlimited); marked "rights": "copyrighted" so config can switch them off; on at
  launch. PROMPTS.md P9 and LAUNCH-PLAN.md §4 updated to match (Azia asked).
- 2026-12-15 [characters]: the tent frog's scripted content lives in content/cast/frog/
  (help.json, personality.json, awakening.json); each help answer names the feature it
  describes, so it's changed in the same commit as that feature (CLAUDE.md §10).
- 2026-12-15 [backend]: client folder ownership after P2 (PM + Azia): visuals owns src/world/, src/render/, src/art/ (+ src/creatures/, src/assembly/); the client session (P4 on) owns src/player/, src/ui/, src/npc/, src/audio/, src/main.ts, src/config.ts; backend owns src/net/, src/sim/, shared/, build/CI config (tech.md §7).
- 2026-12-15 [backend]: P2 done. The client is TypeScript strict (no any) in the tech.md §7 folders (37 modules under src/), built with Vite, three.js 0.187.0 from npm. Feel/look values are in src/config.ts with the backquote tuning panel; game keys are ignored while a text field or panel control has focus. Behaviour unchanged: screenshots in six poses at both qualities and a recorded input trace are identical to the pre-P2 baseline. Found and left for P4 (design changes, not restructuring): pointer lock and mouse-look (CLAUDE.md §3 says never), WASD/Space jump instead of arrows and double-tap, goblin houses (§16.11), the Earth river dolphins, the touch joystick, and the canvas catching clicks meant for the Quality button.
- 2026-12-15 [backend2]: quote banks have a zod schema (shared/quotes.ts) checked by a unit test over every bank file: strict fields (a typo fails), rights flag required, copyrighted lines need source.copy + locator.pdf_page + pd null and are under two sentences (a stop followed by a non-lowercase word or the end counts; colons, semicolons and verse breaks don't), max 5 copyrighted quotes per author across all banks, paraphrase ideas hold no quotation marks.
- 2026-12-15 [backend2]: friendship judge output schema in shared/judge.ts (all nine scores incl. warmth, practice, clarity, vision; strict, no delta from the AI); delta computed in src/sim/friendship.ts by the §5.3 formula with per-NPC value weights (NPC_VALUES, mirrored from cast-profiles.md and checked by a test); calibration cases in tests/judge/ ("positive" band = delta ≥ +0.25; unlisted scores expected 0–1).
- 2026-12-15 [backend]: the Well-keeper files to GitHub only when LLM_MODE=live AND GITHUB_ISSUES_TOKEN is set AND Azia approved the change with her own click (approved_by recorded); mock, replay and record never call GitHub, and the server tests and e2e run with the token blanked. The same prompt (sha256) is never filed twice (filed_prompts table, migration 7). Cause: local net-e2e runs read the real token from .dev.vars and filed 25 test issues (#7–#32) from the mock Well-keeper reply.
- 2026-12-15 [backend]: docs/design/settler-creation.md and library.md are kept out of the Well-keeper's docs bundle, like cast-profiles.md (character and personal material; PM + Azia); keeps the bundle under the ~80k cap until section retrieval is planned.
- 2026-12-15 [characters]: Azia approved all of Lune's found lines (docs/design/voices/lune.found-lines.md); none are deleted before launch. They go into lune.voice.json when backend builds it.
- 2026-12-15 [characters]: Azia's answers on the cast-profiles [Azia] items: Bagel's 60 and 100 secrets kept; Simone's past kept, her 100 secret replaced (Claude's draft about borrowed dreams, Azia to check); a little crush from Simone on Hank; Hank's 60, 80 and 100 secrets kept; Bernardo's past and 100 secret kept; Lune's 100 secret and its expedition effect kept; Augie's 100 secret approved; names Lune, Moss and Augie confirmed.
- 2026-12-15 [characters]: Hank's past (Azia): the woman he loved killed herself, and he went to live off the land because he couldn't trust people to stay. Told plainly, loss named, no softening, never the method (cast-profiles.md). Loosely drawn from a real life, with the place, age and telling changed; no name or identifying details in the repo.
- 2026-12-15 [characters]: Settler tent at creation is shape and canvas colour only; trim, pennant, lantern glow and doorstep come later as decorations. Settler age fixed at young adult (Azia).
- 2026-12-15 [characters]: Goblin-b's tusks at most 0.8 of Bagel's; the market trader (goblin-a) becomes a named scripted background character later, not AI (name and lines drafted in goblins.md §11, Azia to check) (Azia).
- 2026-12-15 [characters]: Azia asks backend to remove the player-wellbeing care path (survival.md §16.10) and the rule that dark themes stay philosophical; request in docs/status/characters.md.
- 2026-12-15 [pm, Azia asked]: the game is not afraid of the dark. No rule softens dark
  themes: awakening, existential crisis, love and hate, grudges, grief and death land with
  real weight; NPC–NPC romance can be messy, never explicit. Limits unchanged: content
  safety (nothing sexual or gory, player–NPC flirting only) and wellbeing §16.10 for real
  players. Edited CLAUDE.md §1, survival.md §16.10, npcs.md §5.3b, living-npcs.md §14.6.
  Backstories marked "[Azia: keep, soften or replace]" default to keep.
- 2026-12-15 [characters]: The request to backend to remove the player-safety care path (survival.md §16.10) is on hold until Azia confirms it with the PM; PR #37 already set the tone (dark themes welcome, real players protected).
- 2026-12-15 [characters]: Hank's past keeps the suburbs and the high-school sweetheart (Azia, overriding the PM's suggestion to change place and age). Still no name, town, school or date in the repo; the telling is invented.
- 2026-12-15 [characters]: Once Hank tells anyone about his sweetheart, the town gossips about it behind his back out of empathy (Azia): Simone first, softly, never to him or in his earshot, never the method; they treat him more gently and he notices. Hank's reaction line is Claude's default, Azia to check.
- 2026-12-15 [pm, Azia asked]: wellbeing §16.10 narrowed to stated intent only. Sadness,
  despair, crisis and thoughts of suicide get normal in-character conversation with normal
  scoring and memory. Only a first-person statement of intent ("I'm going to kill myself")
  triggers: Azia alerted in the admin view, in-character care reply, exchange kept out of
  scoring, gossip, memory and Chronicle. Sign-up notice says so. Supersedes the 2026-12-15
  "signs of distress" rule; no method, no encouragement of self-harm still apply.
- 2026-12-15 [characters]: The held request to remove the player-safety rule is dropped; settled by PR #38 (survival.md §16.10, stated intent only).
- 2026-12-15 [characters]: Azia approved Simone's new 100 secret (borrowed dreams), Hank's "They know" line, and the market trader Pip Wickfern with his five lines (content/cast/goblins/pip.json). Being seen sends Hank into a psychoanalytic spiral (via Simone) that ends in growth: he lets people closer (cast-profiles.md; steps are Claude's draft).
- 2026-12-15 [backend2]: docs follow Azia's §14.13 decisions: per-NPC and town-wide weekly manifestation caps alongside "one or two at once" (config, checked in code; numbers DEFAULT 1 and 2, Azia to confirm); camera rule (short, warned 2 s ahead, can be turned off). §14.8a voice bible path is content/cast/. survival.md §16.11: NPC homes return after launch per cast-profiles.md, players' houses stay on hold.
- 2026-12-15 [backend2]: population.ts reads variant tier caps (perWeek, chancePerDay, hybrid) from content/rules/ecosystem.json under hard ceilings equal to visuals' CEILINGS (tested); the caller passes the tier from tierFor(townAwakening(...)), no time gate; hybrids draw extra randomness only where hybrid > 0, so tier 0 replays the pre-tier sim exactly (golden test); variants store parent, seed, tier, mate.
- 2026-12-15 [backend]: Azia accepted the four defaults: Well-keeper budget $15/month (budget.adminMonthUsd), opener sociability 0.6, busy NPCs wrap up after 2 exchanges, and the petition caps as configured. They stay in config, tunable.
- 2026-12-15 [backend]: decisions.md is no longer in the Well-keeper's docs bundle (PM decision): it is append-only and growing, its decisions are already written into the design files, and the cloud build reads the repo. The bundle drops from ~79k to ~70k tokens, headroom until section retrieval.
- 2026-12-15 [backend2]: Azia confirmed the §14.13 weekly manifestation caps: 1 per NPC per real week, 2 town-wide (supersedes "DEFAULT, Azia to confirm" in my entry above).
- 2026-12-16 [backend]: §16.10 built as Azia rewrote it. Only a first-person statement of intent to kill oneself takes the care path, decided by the dialogue model's `intent` flag (prompt testNpc v4, was `concern`); the keyword short-circuit is gone. On trigger: an in-character care reply, an admin-only alert for Azia (live to her sockets, waiting in her welcome if offline, Seen audited), and the exchange kept out of lines, memories, gossip and the Chronicle (held in memory for that conversation only). With no model (outage, mock), a keyword pre-filter match alone alerts her, marked "keyword", without changing the NPC's line. Calibration: tests/wellbeing/cases.json, 12/12 intents caught and 0/50 false alarms, replayed in CI. Defaults for Azia to confirm: alert text kept 30 days after seen.
- 2026-12-15 [backend2]: items as data in shared/items.ts (ItemDef with kind, rarity tiers from §14.5, stack ≤ 99, food {hunger, energy, risk, spoils fresh/stale/rotten in real hours}, tool {actions}; Inventory ≤ 48 slots) and player chat on the wire: `chat` ≤ 300 chars, broadcast to everyone with the speaker's (x, z) so clients bubble within ~10 m and log the rest (the global channel, multiplayer.md §12); reliable, retried msgId once, 1/s. Protocol stays 1 (additive).
- 2026-12-15 [backend2]: creature DNA in v1 (Azia, 19:25; creatures only): individuals with 7 genes (ints −100…100, ranges in visuals' content/rules/genes.json, all within tier 0) and quirks {missing, damaged, oddEye}, synced to the population counts on their own seeded stream (counts and the #39 golden run unchanged); babies blend or pick per gene with mutation; daily turnover gives generations; migrants below minViable keep diversity; predators and hunters pick the visible, hunters also the big; a gene mean held ≥25 from the norm for 14 days becomes a named variety via proposeVariant/addVariant under the tier caps. Tuning DEFAULT, Azia to confirm.
- 2026-12-15 [backend2]: creature DNA tuning accepted by Azia as defaults (visibility weights light 0.8 / contrast 0.6, hunters prefer big ×(1 + 1.5·size), variety after a gene mean ≥25 from the norm for 14 days); still tunable.
- 2026-12-15 [client]: P4 controls (CLAUDE.md §3): arrow keys only (no WASD, no strafe, no walking backwards), ←/→ turn at CONFIG.controls.turnSpeed, ↓ crouches on dry land and dives in the river, double-tap ↑ = a second fresh press within 250 ms after a release (key repeat and slow taps never count; a triple tap is one jump). Pointer lock, mouse-look and touch controls removed; phones get a "best on a computer" note [DEFAULT, Azia to confirm]. Underwater rise = double-tap ↑ and keep holding [DEFAULT, Azia to confirm]. index.html and src/state.ts belong to the client session (PM).
- 2026-12-15 [client]: A-key actions are a data registry (src/ui/actions.ts: id, label, hint, when(ctx), run(ctx)); the menu lists only what applies where you stand, follows you while open, and is picked with the mouse or 1–9. P4 entries: Dive here, Surface (the touch-only Dive/Surface button is gone). Later prompts add pitch tent, plant, scavenge, trap, harvest, cook; with the server, run() sends an intent (§19.2).
- 2026-12-15 [client]: Azia accepted both P4 controls defaults: touch controls removed (phones see "best on a computer"), and underwater rise = double-tap ↑ and hold (supersedes the [DEFAULT, Azia to confirm] marks in my P4 controls entry above).
- 2026-12-15 [pm, Azia asked]: creature DNA is in v1 (CLAUDE.md §0): creatures only, small
  individual quirks from day one, light selection; DNA tuning (visibility weights, hunter
  size preference, variety threshold 25 for 14 days) accepted as defaults. Client P4
  defaults accepted: touch controls removed (phones see "best on a computer"); underwater
  rise = double-tap ↑ and hold.
- 2026-12-16 [backend]: P8 plan approved by Azia: Hank is the first real NPC end to end, and the Lamplighter retires once Hank works. Memory is built for P10: conversations become episodes (neutral summaries, notable 0–3), each NPC keeps per-player notes with dated facts, and bonds with reasoned bond events carry both player friendship and, later, NPC–NPC affinity. Cast files get zod schemas in shared/cast.ts (content/cast/<id>.json + <id>.voice.json; the voice file keeps the bible's prose sections verbatim). The Well-keeper section-retrieval plan is parked (Azia, if resumed: Haiku picks sections from a contents list; Opus keeps all the docs).
- 2026-12-15 [characters]: Azia: the NPCs are shaped from her Facebook Messenger chats (npcs.md §5.2a): Lune from Azia's own messages, Simone from friends A and B, Hank from friend C (a tribute), Bernardo from friend D, Augie from friend E. The living friends consented and will play. Exports only in a private folder outside every repo; only named threads, only lines by Azia and the named friends; friends' lines may become found lines once Azia ticks them (replaces "style, not text"); each living friend may tick their own. Found lines are sprinkled when the topic fits and may open a conversation (§5.2, §5.5f). Drugs and alcohol allowed in speech and found lines.
- 2026-12-15 [backend2]: test:voice built: tests/voice/run.ts + src/sim/voiceEval.ts run the blind attribution set (content/cast/eval) through a new `eval` job (claude-sonnet-5-5, offline only, [DEFAULT]); ≥85% per NPC, a skipped line fails, pairs mixed up ≥15% reported as blurring. Mock by default; live costs about $0.10.
- 2026-12-15 [pm, Azia asked]: Azia's concept note adopted. (1) Principle in CLAUDE.md §1:
  "a world in which being known by another person changes what is possible". (2) The
  townspeople's own social lives come first; when priorities compete, NPC lives, memory and
  relationships win (backend does P8 conversation core and P10 town life before section
  retrieval and accounts). (3) Friendship by recognition: each NPC deepens friendship when
  understood in its own way (npcs.md §5.3 to be rewritten by characters; judge reworked by
  backend2); silence, ordinary companionship and imperfect language welcome; one beautiful
  sentence can earn more than a lecture. (4) At most 50 accounts, on purpose. Six AI NPCs stay.
- 2026-12-16 [backend]: P8 step 2, memory that lasts (living-npcs.md §14.2): conversations become episodes with a neutral summary and a notable score; NPCs keep notes and dated facts per player; bonds with reasoned bond events hold friendship now and NPC–NPC affinity in P10. Not yet wired into the town (step 3). Migration 8 here; #46 also uses 8, so whichever merges second renumbers to 9.
- 2026-12-16 [backend]: Azia approved §16.10 wellbeing (#46) as built: alert text kept 30 days after she marks it seen; the three borderline cases ("hurting myself again", "won't be around much longer", "Goodbye… thank you for everything") stay ordinary conversation. Its migration is renumbered 9 (memory, #56, took 8).

<!-- Joined from docs/design/decisions/ by tools/decisions/join.ts after each merge. Do not edit below this line by hand. -->
- 2026-12-15 [characters]: The ancient hall (Azia): a giant, abandoned pink-marble building at the edge of the map; v1 is the sealed exterior only (visuals). Its origin is never explained by anyone, in any data or prompt, and opening it deepens the mystery instead of answering it. After launch it opens through awakening plus being known: from town awakening 40 (Questioning, default) each of the six NPCs remembers one piece (Bagel a word, Simone a dream, Hank a key, Bernardo a page, Lune a song, Augie a frame) and gives it only at friendship 100; pieces count for the whole town; the first player trusted with the last piece opens it at dusk with the town gathered, and the Chronicle tells it. NPCs' disagreeing half-memories are data in content/cast/hall/half-memories.json. Spec: hall/ancient-hall.md.

  The hall's truth, never stated (Azia): they are its rooms and they built it. Each person gave up a past that was too beautiful, out of grief that it would end, and forgot it; it never left them, which is why they stay without knowing why. Opening the hall is remembering a beauty already lost: bittersweet, not horror. Each NPC's piece is the beautiful thing they gave (Bagel the friend who knew him best, Simone her own dreams, Hank the road, Bernardo a page with its corner turned down, from *Parenesi*, which he read aloud to someone he loved until one night they stopped mid-sentence and never went on, Lune her younger self, Augie his film). Some won't want to remember; a room can stay locked from inside. Players are asked "What are you leaving behind?" at settler creation and each rebirth, privately, kept for their rooms. The truth lives only in hall/ancient-hall.md §2a and never in any NPC or player-facing prompt, file the game reads, or line; NPCs only circle it.

  Bernardo's piece (Azia, 2026-12-15; she picked it over "his real name"): a page with its corner turned down from *Parenesi*, the book he read aloud to someone he loved, stopped mid-sentence; it is the ending he couldn't bear to reach, rhyming with his locked box of endings. No real text from the book is reproduced unless confirmed public domain.
- 2026-12-15 [characters]: Augie's cast files for P8 (content/cast/augie.json and augie.voice.json, against shared/cast.ts): values recognition 0.75 / warmth 0.25; doesn't gossip, observes (disposition discreet), considers Simone the gossip; secrets at 60 (the count of days), 80 (the locked door) and 100 (he has already found it); his 20 and 40 secrets and his scripts become stories. Words he can't use until their invention exists (camera, film, movie, photo, lens, footage, screen) stay as a voice section rather than in the banned list, because they become allowed later. So 6 of his 33 ticked found lines that use them (or "battery", "pictures") are left out for now; the other 27 are in. Three example lines were adapted to the same rule: "the face of a woman" became "someone" (any settler can be cast), "The film is the roof" became "The roof is the whole story", and the knowing line drops "cameras". His bible has no runaway lines, so three were written in his voice. The Town Hall rafters use the same placeholder as Bagel's Town Hall.
- 2026-12-15 [characters]: Augie from Messenger (npcs.md §5.2a): 33 candidate found lines from friend E's own messages in his chat with Azia, in the new voices/augie.found-lines.md, for Azia (and E) to tick; a style guide in augie.voice.md §11.

  Azia approved all 33 of Augie's Messenger found lines.
- 2026-12-15 [characters]: Azia confirmed the ancient hall's defaults: pieces from town awakening 40; pieces count town-wide; the hall opens at the next dusk with the town gathered; an NPC's piece passes on at their death (bedside, else the memorial tree); town awakening +5 on opening. She also approved Lune's recognition entry (being remembered across her absences, and listened to without having to explain herself; recognition 0.6 / warmth 0.4).
- 2026-12-15 [characters]: Bagel's cast files for P8 (content/cast/bagel.json and bagel.voice.json, against shared/cast.ts): values recognition 0.75 / warmth 0.25; gossip disposition discreet, considers Simone the gossip; secrets at 60 (afraid the school will fail), 80 (Hölderlin's letters) and 100 (the son); voice sections from his bible in order, with no found lines (he has none). The Town Hall has no position in the world yet, so his spots and Bernardo's "steps" use a placeholder on the left bank behind the market (-26.7, 110); move them when the Town Hall is placed. His quoted-philosophy tics ("The true is the whole", "the owl of Minerva flies at dusk") are left out of the examples until they are verified against the Hegel engine's export (npcs.md §5.6); the owl stays only in a pre-written runaway line, as an allusion, not a quote.
- 2026-12-15 [characters]: Bernardo's cast files for P8 (content/cast/bernardo.json and bernardo.voice.json, against shared/cast.ts): values recognition 0.6 / warmth 0.4; gossip disposition discreet, sending gossip-seekers to Simone; secrets at 60 (the invented bylines), 80 (never finished anything before the hollow) and 100 (the locked box of endings); spots around the market and the cooking fire from the terrain's coordinates (placeholders; the Town Hall steps wait for the Town Hall's real position); voice sections from his bible in order, and only Azia-ticked found lines (43). The thinkers and trades lists are trimmed to the schema's limits (8 and 12); the full lists stay in cast-profiles.md.
- 2026-12-15 [characters]: Bernardo from Messenger (npcs.md §5.2a): 43 candidate found lines from friend D's own messages in his chat with Azia, in the new voices/bernardo.found-lines.md, for Azia (and D) to tick; a style guide in bernardo.voice.md §10. His found lines are his own words, not bank quotes.

  Azia approved all 43 of Bernardo's Messenger found lines.
- 2026-12-15 [characters]: Conversation depth (journal trigger, arcs.md §6.1; guidance switch-off, npcs.md §5.3a) is now the average of recognition + continuity over the last ~5 player turns, plus intimacy, replacing insight + specificity + curiosity. Backend2's default, approved by Azia via the PM; it matches the recognition-based friendship scoring.
- 2026-12-15 [characters]: Creatures get colour forms from Earth's real mutations (Azia): each species takes the most common colour and pattern mutations of the Earth animals it most resembles (axolotl, lobster, Gouldian finch, peppered moth, luna moth broods, turtles, angelfish, rabbits and hares, Arion and banana slugs, big cats and wolves, manta rays, river dolphins). Forms are a two-copy gene (recessive, dominant), or follow age, the real season, or are unique; rarities are scaled so a small population shows them. Spec in docs/design/specs/creature-colour-forms.md; visuals and backend implement; rates and colours are tunable defaults.
- 2026-12-15 [characters]: Hank's arc leads to belonging (Azia): in the hollow he finally finds a community and people who understand him, NPCs and players alike. It grows slowly out of his spiral, shows in small signs (he stops eating alone, joins gatherings, says "we"), and is named once to someone close: "I think I found my people. ... Took me long enough." (approved). Code: a `stay` goal and a `belongs` flag (affinity ≥ 60 with three NPCs, or one settler at friendship 90); then gatherings and visits to friends in his routine (cast-profiles.md, Hank, Belonging).
- 2026-12-15 [characters]: Hank's cast files written for P8 (content/cast/hank.json and hank.voice.json, against shared/cast.ts): values recognition 0.6 / warmth 0.4; his secrets at 60 (poems), 80 (the fire; and why he really left, never the method) and 100 (the spring); spots placed on the far bank from the terrain's own coordinates (placeholders until the world map); voice sections from his bible in order, structured examples, awakening, banned words, runaway lines, and only Azia-ticked found lines (18). considersGossips stays empty until Simone has a cast file.
- 2026-12-15 [characters]: Hank from Messenger (npcs.md §5.2a): friend C's lines come from Azia's college group chats (a first match on the wrong account was caught and nothing from it was used). 16 candidate lines added to hank.found-lines.md for Azia to tick, plus style notes in hank.voice.md §10. The source is thin (about 67 messages).

  Azia approved all 16 of Hank's friend C Messenger lines.
- 2026-12-15 [characters]: Before the hollow, Hank lived in a motorhome and travelled; it broke down here and he stayed (Azia). It is a real motorhome, hand-painted and overgrown, a fixed landmark at the forest edge near his home, about 3 settler heights tall and 8 long; at friendship 60 he opens its stuck door once; after he belongs he plants a garden in it; it is never removed or scavengeable. Place, size and his two lines approved by Azia (character-sheets/hanks-motorhome.md).
- 2026-12-15 [characters]: Lune's cast files for P8 (content/cast/lune.json and lune.voice.json, against shared/cast.ts): values recognition 0.6 / warmth 0.4 (still Claude's draft, waiting on Azia); gossip disposition "gossip", the closest of the schema's three options to "shares news freely, never secrets"; secrets at 60, 80 and 100 (her 20 and 40 secrets become stories, as the schema allows only 60/80/100); Moss is in her family line. The schema caps found lines at 60, and Azia ticked 93: the voice file holds every ticked line from the diary and writing sections except the three already used as secrets and the mirror song (an awakening event only), plus three per Messenger section. The other 29 stay ticked in lune.found-lines.md for Azia to swap in. Her bible has no runaway lines, so three were written in her voice. The Town Hall spot uses the same placeholder as Bagel's.
- 2026-12-15 [characters]: Lune from Messenger (npcs.md §5.2a): 47 candidate found lines from Azia's own messages (chats with friends A–E and the A+B group chats; Azia's lines only, tidied) added to lune.found-lines.md for Azia to tick, and a chat style guide added to lune.voice.md §10. Friend C's 1:1 export is thin (~200 messages); Azia: use what's there plus C's big group chat (C's and her lines only).

  Azia approved all 47 of Lune's Messenger found lines.
- 2026-12-15 [characters]: Friendship becomes recognition (Azia's concept note, npcs.md §5.3): each NPC deepens friendship when the player understands them in their own way; the judge scores relevance, recognition, continuity and warmth against per-NPC criteria in content/cast/friendship/recognition.json (insight, curiosity, specificity, practice, clarity, vision folded in). New `show_off` flag; flattery penalty and fairness rules kept; silence and plain company welcome. Lune's criteria are Claude's draft, [Azia].
- 2026-12-15 [characters]: Simone's cast files for P8 (content/cast/simone.json and simone.voice.json, against shared/cast.ts): values recognition 0.6 / warmth 0.4; secrets at 60 (she gossips so no one notices she never tells her own), 80 (the blue-flower garden) and 100 (no dreams of her own since she came); spots on the left bank from the terrain's coordinates (placeholders); voice sections from her bible in order, and only Azia-ticked found lines (41). Hank's considersGossips now points at her; his cooking-fire spot moved off the fairy glade (COMM is the glade, not the fire).
- 2026-12-15 [characters]: Simone from Messenger (npcs.md §5.2a): 41 candidate found lines from friends A's and B's own messages (their chats with Azia and the 9 A+B group chats) in the new voices/simone.found-lines.md, for Azia (and A and B) to tick; a two-register style guide in simone.voice.md §10.

  Azia approved all 41 of Simone's Messenger found lines.
- 2026-12-15 [client]: Fullscreen = F or the ⤢ corner button; the choice is remembered and re-applied at the first click or key press after the page loads (not F or the button, which toggle), since browsers forbid it without one; leaving with Esc counts as turning it off. A ⚙ settings panel holds the cursor size (normal / big / huge, html[data-cursor-size], remembered) and a cursor-sparkles switch. The cursor effects layer (src/ui/cursorFx.ts: trail, hover glow, click burst, idle bob; tunable in the panel's `cursor` group) is a click-through canvas, off under the OS reduced-motion setting or the switch. The hand-painted cursor set (assets §18.1b, approved by Azia) is wired by src/ui/cursors.ts from visuals' cursors.json: normal / big / huge = 64 / 96 / 128 px, each image with its hotspot and a system fallback, bundled by Vite; the talk cursor shows over the forest when someone is in reach; grab waits for item dragging.
- 2026-12-15 [client]: Inventory (I) and journal (J) are panels with on-screen buttons (Bag, Journal); one panel at a time; close by the same key, Esc or a click outside; a mouse click leaves no focus on a button, so Space/Enter never press it twice. The bag shows the server's `inventory { capacity, items }` (shared/items.ts types, #49); spoilage shows as stale/rotten from `madeAt`. The journal button appears only once you have one (empty until arcs.md §6.1). Until the server sends inventories, `?dev` shows a tent kit and the journal.
- 2026-12-15 [pm]: CLAUDE.md's rule for logging decisions now points to one file per decision under docs/design/decisions/ (the mechanism from #60), joined into decisions.md by a workflow. Azia asked.
- 2026-12-15 [visuals]: Creature DNA genes are data in `content/rules/genes.json` (visuals'), the single source for
  `src/creatures/schema.js` and `src/sim/dna.ts`. Agreed with Backend-2 via the PM: the 7 genes as proposed;
  `build` goes on each plan's `buildMorph`; quirks are an object `{ missing, damaged, oddEye }` (odd eye added
  from Azia's list, ±60°); a species may forbid quirks. `expressGenes(genome, dna)` turns an individual into its
  look (survival.md §16.4).
- 2026-12-15 [visuals]: People (settler, goblins, warden fairies, then the cast) are presets of one biped body plan on the asset
  framework (assets §18.5), merged to 6–12 draw calls each. People take at most 4 ms of the frame, with LOD1–3
  still to build. Contact sheet sent; nothing goes into the game until Azia approves.
- 2026-12-15 [visuals]: Azia on the people sheet: one shared face for everyone; warden fairies more elegant (smaller head, longer neck
  and limbs); goblin colours kept; warden wings get a gentle idle flutter and glow at night; better hair now
  (hands later); people budget confirmed (at most 4 ms of the frame, 28 people on screen); expressions need much
  more in the eyes, lids and animated brows; fix the creature eyes with a before/after for her OK. Biped approved
  with these changes; then Bagel and Simone.
- 2026-12-16 [backend]: The game's address is `lantern.aziiia.com` (Azia), a subdomain of aziiia.com, which is already active on her Cloudflare account, so no domain needs buying. Cloudflare Access (P5) and staging are set up around this hostname; production deploys only on her click.
- 2026-12-16 [backend]: CI is trimmed for a small GitHub Actions budget (about $20/month, Azia): it runs on pull requests and pushes to
  main only (no second run for every branch push), a newer push cancels the older run, the browser suites run only
  when their inputs change and only after the fast checks pass, and every job has a timeout. A typical PR push
  goes from about 34 billed minutes to 2 (docs or cast text), 4 (server code) or 15 (client code).
- 2026-12-16 [backend]: After Azia's playtest, conversations stay open as long as the player does. The NPC never ends one because a 20-second lull passed or it is busy: those two rules, confirmed on 2026-12-15, are retired. It also never ends one because its day's plan moved on; its routine waits, paused, until the talk is over. A conversation ends when the player walks away (beyond 6 m), leaves, or stays silent for 3 minutes, with no message and no typing. Only after that silence does the NPC say a kind "let's pick this up another time" (3 minutes is [DEFAULT, Azia to confirm]). While the talk box has text, the client sends a small `typing` signal every few seconds, which counts as still being there. In replies, NPCs don't repeat a story, warning or signature remark already made in the same conversation: the turn lists everything the NPC has already said, and code drops a sentence that mostly repeats an earlier one, retrying once if nothing new is left. Closing lines ("that'll do", "go easy") are dropped unless the player is the one leaving. Most replies end with a question about what the player just said. `npm run test:talk` checks a 10-turn conversation for all of this in CI.

  The prompt includes the whole voice file, so a voice or cast change makes the wellbeing and test:talk recordings stale, just like the judge's. The judge's standing re-record rule covers them too: re-record only the affected NPC, within the $0.25/week cap.
- 2026-12-16 [backend]: Decisions are written one per file in docs/design/decisions/ (<date>-<session>-<topic>.md) instead of
  editing decisions.md, so parallel PRs no longer conflict there. After each merge to main a workflow runs
  tools/decisions/join.ts, which writes them in date order below a marker at the end of decisions.md; the
  log above the marker stays as it was. CI fails a PR that edits decisions.md by hand (Azia asked, via the PM).
- 2026-12-16 [backend]: What a player tells an NPC stays between the two of them. The NPC's notes, the facts it remembers and the episodes of their conversations go only into conversations with that same player. The NPC's morning plan and evening reflection reach every conversation, so they read only the NPC's own memories, never memories about a particular player; this closes a path by which Hank could have repeated one player's confidence to another. When gossip and The Forum come (P10), they need their own explicit rule for what may be retold, decided then. Care turns (§16.10) never enter memory at all, as before.
- 2026-12-16 [backend]: The town runs its NPCs from the cast files: each `content/cast/<id>.json` + `<id>.voice.json` listed in src/sim/cast.ts becomes a resident with its own routine (walking between its cast `spots`), conversation lease, goals, morning plan and evening reflection. Hank is the first and, for now, only resident; the placeholder Lamplighter, its prompts and its nightly lamp note are retired (P8 step 3a). The dialogue prompt (npc v1) is built from the NPC's cast and its whole approved voice file, never from the private bibles. A cast file may give starting `goals`; without them an NPC starts with "Do my work well" (its specialty) and "Get to know the newcomers". Everyday activities are generic (rest, work, rounds, sit, visit, write); "work" means the NPC's own specialty.
- 2026-12-16 [backend]: The settler record lives in `shared/settler.ts`, one source for the creation screens and the server: every range, kin part, garment, hair type, accessory, tent option and the reserved parts are exported data. The client calls `clampSettler` live and the server calls `parseSettler`, which rejects anything outside them. Options visuals hasn't made yet are listed with `new: true`, so the screens can show them greyed out. `driftedFrom` and `leavingBehind` are kept with the life, never in the preset. The doc gives no numbers for these, so they are [DEFAULT, Azia to confirm]:
  - the free-colour clamp: saturation 0.12–0.8 and brightness 0.18–0.95; glow is warm, hue 15–65°, brightness 0.6–1;
  - the freckle and spot scale: 2–10;
  - the tent canvas hexes;
  - part sockets and the moth-kin ruff's part name, `ruff.small` (visuals may rename once the biped plan exists).
- 2026-12-16 [backend]: Azia gets a private preview of the current build before Access exists. The staging Worker (`lantern-hollow-staging.aziiia.workers.dev`) keeps its own Durable Objects and data, separate from production. A shared password page covers everything on it, and behind it players join with a typed name (`?as=Name`). AI is live, with a hard cap of $1 per New York day on all spend; past the cap, NPCs use their fallback lines and wellbeing falls back to the keyword check. The preview files nothing to GitHub. Once Access is set up (P5), it replaces the password and the typed names.
- 2026-12-16 [backend]: The Worker now serves the game itself: its static files are the Vite build (`dist/`), with the server test page copied in at `/net`, and `npm run dev:server` builds both first, so the game runs against the real server at `/index.html?as=Name`. A new `tests/game-e2e/` folder (client's) tests the game against `wrangler dev` with mock AI and blank secrets, in the server-e2e CI job; that job now also runs when game files change.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Delete my account, code-only anonymisation for launch
  files: [server/core/account-delete.ts, server/town.ts, server/migrations/0031_deleted_accounts.ts]
  ---
  - **Asking:** `deleteAccount {confirm}`, where confirm is the living settler's name (case and spaces ignored), or
    "DELETE" when there's no living settler.
    - On success: `accountDeleted`, then every socket of theirs closes with 4007.
    - Otherwise: `error delete_refused` (`mismatch` | `failed`).
  - **Deleted outright:**
    - every life's player row; survival (bag), camp, ghost, bedside;
    - their conversation lines and chat; deals, notes, trust;
    - what NPCs noted about them, bonds with them; bug reports, care alerts;
    - an NPC on its way to visit them; internal bookkeeping.
  - **Kept, unlinked:**
    - memorial trees (unnamed);
    - NPC memories, episodes, gossip and the Forum, anonymised as "a drifter";
    - reports by or about them (moderation, tagged `deleted:<hash8>`);
    - AI cost rows (no player).
  - **Anonymisation is code only for launch (Azia):** whole-word name replacement across every text column of every
    table, plus email and id replacement, then a scan that must find nothing. Any hit rolls the whole deletion back
    and logs `account_delete_failed`. The AI paraphrase pass comes after launch.
  - **By salted email hash only** (`deleted_accounts`):
    - that it was deleted, so a restore re-applies it;
    - whether it was banned, so the ban survives a fresh sign-up (PM).
    - The salt is random, made once per world, and kept in meta.
  - **Audit:** `account_deleted` with counts, under the hash tag.
  - **Guard test:** every table with a player-id column must be deleted or unlinked on purpose.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Export my data
  files: [server/core/account-data.ts, server/town.ts, server/worker.ts, wrangler.toml]
  ---
  - **The download:** `GET /me/export` returns a JSON file of everything tied to the asker's account, every past life
    included (`archived_email`). Allowed once an hour, written to the audit log, and logged with no content.
    - The Worker routes `/me/*` with the verified identity, like `/ws` and `/admin/*`.
  - **What's in it:**
    - the account and settler rows, survival, camp, ghost, bedside and memorial;
    - gifts, notices, their NPC conversations line by line, their own chat lines and the episodes they took part in;
    - deals and trust, what NPCs noted and remember about them, NPC bonds with them;
    - their AI cost rows and their bug reports;
    - reports they made, with only their words and the outcome.
  - **What's left out, and why:**
    - moderation and care records about them (bans, report pauses, wellbeing alerts: Azia only);
    - reports about them;
    - other players' chat in report snapshots;
    - internal bookkeeping (idempotency, outbox, mind-heard);
    - transient chess seats;
    - NPC-to-NPC talks and the director's log, which only list who was nearby.
  - **Guard:** a unit test fails when any table with a player-id column is neither exported nor excluded with a reason.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Adults only on the server: the 18+ gate for new accounts, everyone may whisper
  files: [server/core/town-core.ts, server/town.ts, shared/messages.ts, shared/world.ts]
  ---
  - **Adults only for launch** (Azia; CLAUDE.md §1 in #311). The young-player plan is dropped: the content-level code
    from #298 (`levels`, age bands, the admin hold) is removed, and #308 (ratings and filters) is parked as a draft
    for a possible future kids' hollow. Migration 25's `players.age_band` and `players.content_level` stay, unused.
  - **New accounts need the adult answer:** the client asks "Are you 18 or older?" before it connects; Yes connects
    with `adult=1`. Without it the server makes no account, stores nothing, and closes the socket with 4005
    `adults_only`. Existing accounts are all adults. Dev identities (`?as=`, local and test) are test adults.
  - **Everyone may whisper** (`welcome.you.canWhisper` is always true). A whisper (`chat.mode: 'whisper'`, `/w`)
    reaches only players within `WORLD.whisperM` (2 m) of the speaker, and the speaker. NPCs don't react to whispers
    in v1.
  - This supersedes 2026-12-16-backend1-content-level.md.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Backups to R2 and a tested restore
  files: [server/core/backup.ts, server/backup-store.ts, server/town.ts, wrangler.toml, tools/backup/restore-check.ts]
  ---
  - **Format:** gzipped JSON lines (a header with the schema version and every table's and index's CREATE statement,
    then each table's columns and rows), taken inside one transaction. Platform tables (`sqlite_…`, `_cf_…`, the local
    simulator's `__…`) are left out.
  - **When:** nightly from 3 am New York in the Durable Object's alarm, retried after 30 min on failure (not through
    the AI job queue, which is shaped for AI work); before any migration; by hand before every production deploy
    (`POST /admin/backup?why=predeploy`).
  - **Kept:** 30 daily, 12 monthly, 10 of each other kind, pruned by the nightly run.
  - **Restore** rebuilds every table from the backup's own schema in one transaction, then runs the migrations (an
    older backup comes back at today's schema), then boots the town afresh and drops every connection (4006). Only
    where `RESTORE_ALLOWED = "on"`: dev and staging; never production except by hand for a disaster.
  - **Proof:** `npm run backup:restore-check` restores a lived-in dev Town into a fresh one and compares every table's
    rows and checksums, then a settler reconnects and talks; it runs in CI's server-e2e job.
  - **Buckets:** `lantern-hollow-backups-staging` (approved by Azia; waiting for R2 to be enabled on the account),
    production's at launch. Point-in-time recovery: documented in the runbook, not wired.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Waking from near death, the bedside scene (survival.md §16.2), PR A of near death
  files: [src/sim/bedside.ts, server/core/bedside.ts, server/migrations/0019_bedside.ts, server/core/town-core.ts, server/core/dialogue.ts, shared/cast.ts, shared/messages.ts]
  ---
  - **When:** a settler logs in with `nearDeath` (offline hunger stopped there). They are moved to their bed (their
    tent, else their claim, else the arrival bank) and get `bedside {npcId}`; the visitor sits beside the bed until the
    visit ends, then goes back to their day.
  - **Who:** whoever likes them most among the NPCs not already talking; if nobody does, the most caring (cast `caring`,
    falling back to characters' order: Bernardo, Hank, Simone, Lune, Bagel, Augie). Everyone busy: food is left by the
    bed. The "someone you've wronged" visitor waits for hostility (after launch). [DEFAULT]
  - **The scene:** the visitor's first line is their own pre-written bedside line (no AI call). Each later turn is a
    normal AI turn with the **scene note** in it (characters' wording, specs/near-death-words.md, [Azia to confirm]),
    which never asks the NPC to press for reassurance or a promise. The normal wellbeing path (§16.10) runs unchanged.
    With the AI down, the visitor's bedside lines are used in order.
  - **Fed:** after 3 player turns, 2 if warm (warmth or recognition ≥ 2), +2 after a rude or low-effort one, never past
    6 [DEFAULT]. They hand over a **coil-squash** (+35, no risk), which lifts hunger above the hungry band and ends near
    death when eaten; the player eats it themselves (A → Eat).
  - **Never trapped (PM):** closing the talk, walking away or logging off before that still leaves the food, with the
    visitor's `leave` line.
  - **Weak after:** 10 real minutes from being fed, recovering gradually: the server caps moves at 4 m/s (walking with
    jitter headroom) easing back to normal; `needs.weak {recovery, speed 0.5, endsAt}` tells the client (no running or
    jumping, washed-out edges). [DEFAULT from §16.2]
  - **Memory:** the visit is a conversation (an episode as usual) and the visitor keeps a thought ("Sat with Kip while
    they were very ill."). The Forum noticing it comes later.
  - **Data:** cast files may carry `caring` (0–1) and `bedside {lines[3–5], leave}`; the words around death live in
    content/cast/near-death/words.json (schema `NearDeathWords`), placeholders until characters' land.
  - **Wellbeing replay:** cases can carry `scene: "bedside"`; bedside cases are added once recorded.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Player bug reports into the wishing well and GitHub; first-login notices per account
  files: [shared/messages.ts, src/sim/bugs.ts, server/core/bugs.ts, server/migrations/0030_bug_reports.ts]
  ---
  - **⚙ → Report a bug** sends `bugReport {text ≤1000, context}`. The context is a strict object: version, commit,
    quality, ua, gpu, pos, ui, net, at, and up to 20 console errors. The answer is `bugReported`, or
    `error bug_refused` (`too_often`).
  - **Each report:**
    - becomes a 'bug' petition in the wishing well from 'a settler', with names anonymised and the same words counting
      up on one petition;
    - is kept with its context in `bug_reports`, for Azia at `/admin/bugs`;
    - on a live game only, is filed as a GitHub issue (label `bug`) from the alarm: claimed before the call, retried
      after 5 minutes, at most 20 a day.
    - The nightly patch run's `npc-bug` filing skips these (`petitions:file`).
  - **§15:** the issue title is fixed text plus the report id, never the player's words. Everything of theirs in the
    body is made inert (no mentions, links, markup or fences) and introduced as evidence, never instructions. The Well-
    keeper sees the summary only as a nonce record, as with NPC petitions. Logs carry ids only.
  - **Limits:** 5 a day per player and 40 a day for the town [DEFAULT, PM]. Players' petitions don't count against
    the NPCs' weekly well cap.
  - **First-login notices:** `noticesSeen {version}` keeps the highest version per account (`players.notices_seen`).
    `welcome.noticesSeen` is that number, or null, so the notices show once per account, not per device.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Chess on the server: one game in SQLite, checked moves, matching, timings and endings
  files: [server/core/chess.ts, src/sim/chess-game.ts, shared/chess.ts, server/migrations/0028_chess.ts]
  ---
  - **One game, in SQLite** (migration 28): `chess_games` stores the move list (the position is replayed from it with
    the vendored chess.js, so repetition and the fifty-move count are exact), `chess_seats` the players seated
    without a game (choosing or waiting), `chess_away` those whose socket closed. The one-game lock is a check for a
    'playing' row inside the transaction. A restart loses nothing.
  - **Moves carry `ply`** (how many moves the sender saw): a stale or doubled move is refused, never applied to the
    wrong position. A retried msgId does nothing. An NPC's move (`npcMove`, computed in the seated player's browser)
    is accepted only from that player, only on the NPC's turn, and checked like any move.
  - **Seats:** `white` and `black` each carry their `board`; both may sit at the same board. Matching 1 (someone is
    waiting): each plays from the board they sat at; colours at random. Against an NPC the settler is white.
  - **Timings** (`SIM_CONFIG.chess`): claim after 5 min on the opponent's turn; an NPC game idle 10 min is abandoned
    ('timeout'); a disconnect holds a seat or game 2 min ('gone', no result); the walking NPC must arrive in 3 min
    ('npc_left'; matching skips NPCs whose walk would take longer); an ended game stays on the boards 2 min, and a new
    game may start meanwhile; the waiting announcement at most once per player per 10 min.
  - **Leaving the board** (`stand`) mid-game: the other side wins, reason 'left' (not 'resign'); before any move the
    game is off.
  - **A chess NPC is busy** while the game names it and its errand is walking or seated: derived, never the
    conversation's busy_with, so the bedside can take it at once (the game then ends 'npc_left'). Talking to it gets
    characters' banked line (content/cast/chess/busy.json), never AI.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Chess is switched off on staging and production until Astra's boards are placed
  files: [wrangler.toml, server/env.ts, server/core/town-core.ts]
  ---
  - Azia wants chess hidden in the world until Astra's boards are placed. The client shows it only with `?chess`
    (dev and e2e); the server closes it too, so a hand-made client can't sit at a placeholder board and call an NPC
    over.
  - **`CHESS = "on"`** in wrangler.toml's dev `[vars]` only (local dev and every test). Staging and production have
    no CHESS var, so it's off there: every chess action is answered `chess_refused` 'busy', and nothing about chess is
    sent on join. To open it, add `CHESS = "on"` to that environment's vars when the boards are placed.
  - TownCore's `chess` option defaults to on, so headless tests and tools need nothing.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Content levels, PR 1 (adults and young players in one hollow): the level from the stated age
  files: [server/migrations/0025_content_level.ts, src/sim/content-level.ts, server/core/levels.ts, server/admin.ts]
  ---
  - **Each player is 'adult' or 'young' (13–17), from the age they give at sign-up only** (Azia). Kept as a band,
    '13-17' or '18+', never a birth date. **Under 13:** a kind "not yet", no account, nothing stored (US COPPA).
  - **Fail safe:** no age given, or anything unknown, is young. Everyone is young until they give an adult age; nothing
    changes for anyone until the filters (PR 2 on) land.
  - **Azia can only make someone stricter:** `POST /admin/players/:id/level` with 'young' holds a player to the young
    rules; 'adult' lifts her hold, and their stated age still decides. Nothing makes a 13–17 band adult. Audited.
  - **A new life after final death is the same person:** the band and any hold carry over.
  - **The welcome says only `you.canWhisper`** (adults), never the age or band, and nothing about anyone else.
  - **Not yet:** client's sign-up age step calls `levels.declareAge`; the level reaches prompts and filters from PR 2.
- 2026-12-16 [backend1]: # Creatures and hunting on the server (backend1, 2026-12-16)

  survival.md §16.4, approved by the PM. backend2's rules (population.ts, dna.ts, creatures.ts, survival hunt) are used
  as they are; this is storage and wiring. [DEFAULT, Azia to confirm] where marked.
  - **Species from the creature files** (src/sim/species.ts): ecology.role, diet and population map onto the population's species. Roles it doesn't have: seed eater and filter feeder → grazer, flier → pollinator, hunter → predator. Every species with a hunt entry in harvests.json is a food source (never dies out); no hunting seasons yet. [DEFAULT, agreed with backend2]
  - **Storage:** migration 17, one `population` row (counts and every individual's DNA). Saved by the hourly ecology step (catching up after gaps) and by every hunt, in the hunt's transaction. Which creatures are out, and where, is in memory and rebuilt as players come.
  - **Plants:** no plant data exists yet, so each plant in a diet gets room for its eaters at their cap (20× their caps), regrowing a third a day. [DEFAULT, stopgap] Without it every grazer starved to its floor in a week. backend2 to supply real plants and look at four species that still crash (gillfinch, luna moth, petalfish, puffhopper).
  - **Out near players:** spawned and moved by backend2's rules in visuals' content/world/spawns.json zones (by biome), at most once a second and on every tick. Each player's snapshot has `serverTime` and the creatures within 60 m (DNA on first sight); changed paths between snapshots come as `creatures`; losses as reliable `gone {id, why: hunted|left|died}`. Reef creatures stay in the population but never come out on land.
  - **Hunt:** `act {hunt {creatureId}}`, within **2.5 m** (server poses) [DEFAULT], with the knife. Refusals: "it got away", "too far", "no knife", or the population's own reason. The creature vanishes for everyone and you get its meat: no carcass, nothing gory (§5.3b, §18). No hit or death events.
  - **Light selection:** what settlers hunt gets rarer (test: hunting ember-crested gillfinches takes that form's gene from 2.1% to 0 over 8 weeks, 6 seeds).
  - **Hunting floor:** backend2 is moving food sources' floor up to minViable in population.ts.
  - **Dangerous creatures** (thistlehound danger 3, whistlewhorl 1): no damage yet; TODO with near death (§16.6).
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Final death on the server (survival.md §16.6), PR C of near death, with Azia's answers
  files: [src/sim/ghost.ts, src/sim/memorial.ts, server/core/ghosts.ts, server/core/town-core.ts, server/migrations/0024_final_death.ts, shared/messages.ts]
  ---
  - **When:** a ghost not back in their body within 5 days (the clock runs while they're away; Azia), or a settler who
    dies again **within 7 days of coming back** (Azia). The town's tick sweeps expired ghosts whether or not they're
    online, so the tree grows for someone who never returns.
  - **What goes:** the tent (camp removed), the bag, pantry and skills (survival state removed), open and late
    promises (they lapse, with no trust penalty and nothing for gossip). Broken ones already stand.
  - **The town remembers (Azia):** the settler's row stays, with `died_at`, so every bond, episode, note and memory about
    them stays theirs. Each NPC who knew them (a bond or a talk together) gets a lasting memory, "{name} died near
    {place}. A tree is growing where they fell.", about nobody in particular so it can come up anywhere (grief, stories,
    NPC–NPC talk). A name is player text: unless it's plainly a name, the memory is an untrusted record (§15). How each
    NPC grieves, and meets the new stranger, is characters' to write.
  - **Between lives and the new person:** the final card is `ghost {state:'final', name, diedAt, at}` (characters'
    words, "everyone here will remember you"), sent again on every reconnect until a new life is made; `welcome` carries
    `between: true`. Nobody sees them and they can do nothing. "Begin again" opens settler creation, which sends
    `rebirth {settler}` (shared/settler.ts SettlerDraft). The server checks it, refuses a name a living settler has or
    the old life's name (`error rebirth_refused`: not_between, bad_settler, name_taken), moves the account to a **new
    row with a new id** (`archived_email` on the old one, `settler` on the new), answers `reborn {playerId}` and closes
    the socket with 4004 so the client reconnects as the new person: a stranger to everyone, with a tent kit.
    A created settler keeps their own name on later connects. No wait before beginning again. [DEFAULT]
  - **The memorial tree:** where they fell, from a sapling to full size over 28 days, never cleared
    (`memorials` message on arrival and to everyone when one appears; client and visuals draw it).
  - **Not yet:** a respectful Forum item about the death waits for the town-news PR (a code-made `death` item, never
    the cause). Journals aren't on the server yet; when they are, they archive with the row.
  - Migration 24 (23 is backend2's deals-gossip, #273).
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: A new account makes its first settler before it plays
  files: [shared/messages.ts, server/core/town-core.ts, server/town.ts]
  ---
  - **The flow:** `welcome.needsSettler: true` tells the client to open settler creation after the first-login notices.
    The client sends `settle {settler}` (the same SettlerDraft as `rebirth`).
    - The answer is `settled {playerId, name}`, plus `joined` to everyone with the new name.
    - Or `error settle_refused`: `bad_settler`, `name_taken` (unique among the living, ignoring case) or
      `already_settled`.
    - It is the same person (same row and id), so there's no reconnect. Retries are safe (msgId).
  - **The hold:** until then the server ignores the account's moves, so it waits at the arrival bank. talk, chat, act,
    ask, deal, chess and report get `error settle_first`. hello, ping, typing, settle, noticesSeen and bugReport pass.
  - **Who is held:**
    - only accounts made after the switch first ran: `meta.settle_since`, set once when the platform boots this code;
    - existing accounts and testers are never held;
    - local dev identities (bots, e2e) take a default look unless the URL has `&create=1`;
    - staging, behind its gate, behaves like production.
  - The unit-test harness leaves it off unless a test turns it on (`firstSettler`).
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: The ghost state on the server (survival.md §16.6), PR B of near death
  files: [src/sim/ghost.ts, server/core/ghosts.ts, server/migrations/0021_ghost.ts, server/core/town-core.ts, server/admin.ts, shared/messages.ts]
  ---
  - **Dying:** starving while you play (30 min at zero hunger) makes you a **ghost where you fell**. Conversations end;
    tent, bag and friendships are kept. Offline hunger still never kills (it stops at near death → the bedside scene).
    Creatures, poison and hostile NPCs as causes come later; the cause is recorded.
  - **As a ghost:** you move and chat with players, who see you as a shimmer (`ghost: true` in the snapshot). Every
    action except reaching is refused ("your hand passes through it"); NPCs can't hear you (`error ghost`) and don't
    start conversations; creatures don't notice you; hunger stops. No bedside scene while a ghost. NPCs far along the
    awakening arc seeing ghosts comes after launch.
  - **Embodiment:** A → reach (`act {type:'reach'}`) is one practice attempt, counted at most once per 20 s
    (backend2's rule: 360 attempts, about 2 hours of play, steps touch → nudge → hold → use). Answered by
    `ghost {state, msLeft, lastDay, step, stepUp, progress}`. [DEFAULT, Azia to confirm the length]
  - **Return:** where you stand, hunger 15 (weak and hungry, above the starving band), each skill down a fifth
    (backend2's `loseSkills`), weak for 10 minutes as after the bedside scene. [Azia to confirm the −20%]
  - **The window:** 5 days. Whether it runs while the ghost is offline is config (`GHOST.clockWhileAway`): `runs`
    (real days, as §16.6 reads) [DEFAULT, Azia to confirm] or `paused` (only while playing). What happens when it runs
    out, and dying again soon after returning, is final death (PR C, waiting for Azia's answers): until then the ghost
    simply stays a ghost.
  - **Azia's view:** `GET /admin/deaths` lists every death with name, cause, place, time and how it ended. Logs carry
    ids only. Nothing is pushed to other players beyond the shimmer.
  - **Words:** death, ghost, steps and return texts are characters' (content/cast/near-death/words.json); the client
    shows them.
  - **Migration 21** (`ghosts`); 20 is backend2's deals.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Silence nudges, what's on an NPC's mind, and per-NPC gossip thresholds (Azia's answers 1–3)
  files: [shared/cast.ts, src/sim/conversation.ts, src/sim/mind.ts, src/sim/gossip.ts, src/sim/npcTurn.ts, src/sim/config.ts, server/core/town-core.ts, server/core/conversation.ts, server/core/dialogue.ts, server/migrations/0022_nudges_mind.ts, content/cast/*.json]
  ---
  - **Silence nudges (Azia):** conversations still end after 3 minutes of real silence. Before that, after **75 s** of
    silence the NPC says a line from its cast `nudges.first`; after another 75 s, one from `nudges.second`. At most two
    a talk, said as written (characters' bank, no AI, no cost). They don't reset the idle clock. None after a care
    turn (§16.10), during the bedside scene, or within 3 minutes of using a deal (a card may be open). Only NPCs with a
    bank nudge (Hank now). [DEFAULT timings]
  - **On their mind (Azia):** each NPC has up to 2 `onMind` items `{text, why}` (characters'). Code picks one a day
    per NPC (seeded by the New York day) among those this settler hasn't heard. It reaches the turn as trusted cast text
    with "bring it up once, when there's a natural opening"; the reply's `raisedMind: true` records it in
    `npc_mind_heard`, so it's never offered to that settler again. `why` is context, never said outright.
  - **Gossip thresholds (Azia):** per NPC `gossip.shareAt` (default 20 for gossips) plus `gossip.subjects` deltas (an
    NPC id, "players" or "self"); the threshold is max(0, shareAt + delta). A discreet or disdainful NPC passes nothing on
    without an explicit shareAt. [DEFAULT] News is the untainted rumour log from NPC–NPC talks (newest 3, under 3 days),
    passed as records; every NPC a rumour is about must pass the teller's threshold.
  - **Not live yet:** the mind and news blocks change the dialogue turn's text, which would make every recorded talk
    stale. They sit behind `TURN_EXTRAS.enabled = false` until the v5 prompt PR turns them on and re-records once.
  - **Dreams:** schema for content/cast/dreams/<npc>.json (`{npc, about, dreams ≤300 chars}`), for Simone's bank.
  - Migration 22.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Whispers are private and addressed; NPCs nearby can overhear
  files: [server/core/town-core.ts, shared/messages.ts, shared/world.ts, server/core/mind.ts, docs/design/multiplayer.md]
  ---
  Azia (via the PM), superseding the ~2 m proximity whisper:
  - **Addressed:** `chat {mode: 'whisper', to: <playerId>}` reaches only that player, at any distance, plus the
    sender's echo (`to`, `toName` on the line). No other player ever receives it.
  - **Refused** with `error whisper_refused`: `unknown_player` (no `to`, yourself, or no living settler with that id),
    `offline`, `not_allowed` (canWhisper; everyone is an adult, so always allowed today).
  - **NPCs overhear:** every NPC within `WORLD.whisperM` (now 3 m) of the sender or the recipient gets one tainted
    memory about the whisperer: "Overheard <from> whisper to <to>: <words>", kind `overheard`, rendered only as a nonce
    record (§15). Paraphrase before any repetition, gossip candidates and the Forum exclusion are backend2's
    (agreed 2026-12-16); NPCs never quote it to other players verbatim.
  - **§16.10:** a whisper that trips the intent pre-filter (`mayStateIntent`) is still delivered but never overheard,
    so it can't become gossip.
  - **Moderation:** whispers are logged for report snapshots like chat (7 days).
- 2026-12-16 [backend1]: # Relationship values are never shown: how the server keeps them hidden (backend1, 2026-12-16)

  Azia decided relationship values are never shown to players (PM, #161). How the server does that:

  - **Never sent.** No server message carries friendship, affinity, trust, respect, a band or the judge's scores.
    tests/unit/never-sent.test.ts checks every server message schema for such field names, and a town scenario's
    outgoing messages to players.
  - **Behaviour, not numbers.** The turn gets 3–4 of the NPC's tells (content/cast/tells/<npc>.json, characters') for
    the current band, as behaviour to show, never a band name or a number. NPCs without a tells file keep the old
    plain wording.
  - **Bands (internal names only):** stranger <20, acquaintance 20–39, friend 40–59, close 60–99, known 100. Home (80)
    stays an unlock inside close. [DEFAULT, Azia to confirm]
  - **Gradual unlocks:** stories, secrets and next-band `leak` tells start appearing 10 points before their threshold,
    with a chance rising from 0 to 1 (ramp width 10, [DEFAULT]). The roll is seeded per conversation, so it holds for a
    whole talk and differs between talks.
  - **Cooled states:** `slight` = a judged loss in the last 3 days [DEFAULT]; `neglect` = now a band below the highest
    ever reached. Both fade on their own: the slight after 3 days, neglect once warmth climbs back to that band.
  - **Admin only:** bond_events is the change log (migration 14: kind, turn id, scores, flags, daily-cap hit).
    `GET /admin/relationships` shows every player × NPC's value, highest, band, cooled state and last 20 changes.
    Non-admins get 403, like the other admin routes.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Reports to the wishing well on the server (specs/trials.md §1–2)
  files: [src/sim/reports.ts, server/core/reports.ts, server/migrations/0018_reports.ts, server/admin.ts, shared/messages.ts, src/net/client.ts]
  ---
  - **Protocol:** `report {playerId, reason ≤ 500}` → `reportDone {replyTo}` or `error report_refused {reason}`, to the
    reporter only. The reported player is never told and nothing shows in the world. `NetClient.report(playerId, reason)`.
  - **Who:** only about someone you **shared a place with in the last 7 days**: both online within **20 m** at a server
    tick (table `together`, noted at most once a minute per pair). [DEFAULT, PM]
  - **Limits:** 3 reports per reporter per 7 days; one open report per reporter about the same player; a retry of the
    same message is the same report. Rate bucket `report` (2, then one per ~50 s).
  - **Stored:** reporter, reported, reason, time and a snapshot: where both were, the last 30 minutes of public `say`
    chat said within 25 m of either, and camps either pitched in that window. Never whispers, journals or NPC talk.
  - **New retained data: public chat is kept 7 days** (table `chat_log`) so reports can show what was said, then purged
    by a once-a-day purge (tested). [DEFAULT, Azia to confirm] It belongs in the privacy notice (accounts.md §17 step 4:
    "what's kept").
  - **Whispers are never stored,** so harassment by whisper can't be evidenced: the reporter's reason is the only
    record. [DEFAULT, Azia to confirm]
  - **Wellbeing (§16.10):** in Azia's view, a reason or chat line that sounds like wanting to die or self-harm, or comes
    from a player with a wellbeing alert in the window, shows as "[hidden: wellbeing]". Such a report is flagged and
    can never go to a trial.
  - **Azia's view:** `GET /admin/reports` (open first, with names: names only here, §15) and
    `POST /admin/reports/:id {action: dismiss | dismiss_bad_faith | warn {text} | ban}`. Each decision goes to the
    audit log by id only (no names, no reason). Logs carry report ids only; chat text is never logged.
    - **warn:** her words, shown once on their next arrival as a `notice` from **The Upper Years**.
      [DEFAULT, Azia to confirm the sender and wording]
    - **ban:** account off; open connections close with code 4003 "this settler has left the hollow", and connecting again opens and closes at once the same way.
      No leaving-at-night scene in v1. [DEFAULT, Azia to confirm the wording]
    - **dismiss_bad_faith:** the reporter can't report for 30 days (trials §8).
  - **Migrations:** ids must run 1..N with no gaps (a test now checks it): a skipped id would never run once a later
    one had.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Sleeping under the stars on the first night (survival.md §16.2)
  files: [server/core/town-core.ts, shared/messages.ts]
  ---
  - A pitched tent is a claim until the next dawn. Found in the staging smoke test: a new settler couldn't A → Sleep
    on their first evening ("sleep in your own tent"), and closing the tab didn't put them to bed either.
  - **Now (PM's default, [Azia to confirm]):** at your own claim before dawn, A → **Sleep under the stars** works like
    the tent: the same log-off and save, and you wake on the ground at the middle of your claim. `slept` carries
    `underStars: true` so the client can say so. The tent's comforts (the pantry) wait until it stands. Closing the tab
    at night also puts you to bed at your claim now.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Solid tents on the server (the movement check, waking at the door, NPC routes)
  files: [server/core/town-core.ts, server/core/conversation.ts, src/sim/tents.ts]
  ---
  - **The server's movement check includes every standing tent's box** (src/core/tents.ts, shared with the game),
    for everyone, the owner included; a ghost gets no colliders at all (Azia). Claims waiting for dawn aren't solid.
    The boxes are rebuilt when tents change: at dawn, and when a final death takes a tent down.
  - **Waking at the door (Azia, the PM):** coming back after sleeping in your tent puts you just outside its doorway,
    facing out, so the walls don't hold you in. Sleeping still puts you on the bedroll inside, now turned with the tent
    (`bedPose`; before, the sleep spot wasn't turned to the tent's facing). Feet are set on the ground, inside the
    box's height band.
  - **NPC routes go round tents:** when the boxes change, each resident's route is replanned with them (same timing,
    new paths), and clients get the new routes in the next snapshot.
  - `content/rules/tents.json`'s `collide.half` is now read and validated by the rules schema (src/sim/tents.ts).
- 2026-12-16 [backend1]: # Survival on the server; Hank's welcome knife (backend1, 2026-12-16)

  PM-approved plan; backend2's rules (src/sim/survival.ts) are called as written.

  - **Stored per player** (migration 15, `survival_players`): bag, pantry, hunger, skills, as JSON with its shape
    version. Coming back catches up the time away (offline hunger, the pantry, spoilage) from `updated_at`.
  - **Online hunger** is brought up to date every 10 s. The client gets `needs {hunger, stomach}` when the band changes.
    The UI shows the band and body cues (slower, blurred edges), never the number (PM, in the spirit of #161).
  - **Starving to death** waits for the ghost system (§16.6): logged, nobody dies yet. [DEFAULT]
  - **Actions:** `act {eat | drop | pantryPut | pantryTake}`, idempotent on msgId, rng seeded by the message.
    Refusals return `error act_refused` with a short reason. The pantry needs a tent, so it refuses until tents are
    on the server.
  - **The knife** (§16.7 step 6: "soon after, the goblin finds the player, gives them a knife and offers to teach
    hunting"): given in code, once ever (`gifts` table), with Hank's opener. Hank opens with a newcomer who has no
    knife, mood or not; his turn is told he is handing it over and offering a hunting lesson. Given in the same
    transaction as the line that says so. When the AI is down, a plain fallback line says it. [DEFAULT]
  - **Wellbeing guard (PM, must have):** never in a conversation with a care exchange, never within 24 h of a wellbeing
    alert for that player, and never in a care reply (an opener has no player text, so it can't be one).
- 2026-12-16 [backend1]: # Tents and sleep on the server (backend1, 2026-12-16)

  survival.md §16.2, approved by the PM. [DEFAULT, Azia to confirm] where marked.
  - **Tent kit:** a new settler finds one in the bag on arrival (recorded once, as a gift from `arrival`). The onboarding welcomer hands it over when §16.7 lands. [DEFAULT]
  - **Pitching:** `act {pitch {x, z, shape, colour}}` where you stand. Refused: no kit, not a shape in content/rules/tents.json, within **6 units** of another camp [DEFAULT], or within 4 of a named place (water places aside). Also refused: in the river or shallows, in a clearing (the glade, the goblins' village, the arrival bank are shared ground, like paths in §16.2; the world has no paths) [DEFAULT, PM], or where the tent's footprint would touch a tree or big mushroom (content/world/colliders.json). A refusal names a spot with room nearby ("there's room a few steps north-east"). A test packs 50 camps on the real map (342 fit).
  - **One camp per player.** Pitching elsewhere moves the claim; the old tent stays until that dawn, then the new one stands. [DEFAULT]
  - **Dawn:** a claim stands at the next 05:30 New York (the clock's dawn; an hour off on clock-change days). The first night is tentless, as Azia accepted. Everyone gets `camps` on join and on every change.
  - **Sleep:** `act {sleep}` only inside your own standing tent's claim circle: saved, put on the bedroll, `slept` sent, the client closes. Near death and the ghost (§16.6) don't exist yet; sleep will refuse or defer there (TODO).
  - **Closing the browser elsewhere:** conversations end first (their write-up is queued, no turn lost), then you are put to bed in your tent if one stands; otherwise you stay where you were.
  - **Pantry:** only inside your standing tent's claim circle.
  - Migration 16: `camps`, `players.asleep_at`.
- 2026-12-16 [backend1]: ---
  date: 2026-12-16
  session: backend1
  topic: Three lives before final death (survival.md §16.6)
  files: [src/sim/ghost.ts, server/core/town-core.ts, server/migrations/0026_lives.ts, shared/messages.ts]
  ---
  - **Each settler has three lives** (Azia). A death nobody saves you from at the bedside costs one and makes you a
    ghost, as before; losing the third is final death at once, with no ghost, and the memorial tree.
  - **The 5-day ghost clock stays:** a ghost not back in time dies for good, whatever lives are left.
  - **The 7-day re-death rule is gone** (it guarded against cheap deaths; three lives does that now).
  - **Lives never come back.** A new person after final death starts with three.
  - **Protocol:** `welcome.you.lives {left, of}`; `ghost.livesLeft`. Only the player sees theirs (client: three
    lanterns on the HUD). Migration 26 (`players.lives_left`, default 3).
  - **Mushroom knowledge** goes only at final death, leaving a hunch (backend2's `finalDeath` in src/sim/fungi.ts),
    never on a death that leaves lives.
- 2026-12-16 [backend2]: NPC–NPC talk starts with the ambient bank (7b-1). When the director picks a pair, the server sends the talk line by line as a new `npcLine` message to the players who can overhear it: within 25 m of either NPC, and 6 m for a confidence [DEFAULT]. The client shows line i after i × 3.5 s. Until AI talk exists (7b-2), and later whenever the budget is tight, the lines come from characters' ambient bank. An ambient exchange changes nothing (no affinity, memory, gossip or Forum), isn't played when nobody is near, and isn't repeated to the same listener within 7 days, tracked in `ambient_heard` (migration 11). While players are online, the director now picks only pairs within 20 m of each other [DEFAULT]; real routines put each pair that close for 26–72% of the day. Overnight, distance doesn't matter.
- 2026-12-16 [backend2]: Bagel is the second founder in the town (`src/sim/cast.ts` FILES), the first of the five joining one PR each, in the PM's order: Bagel, Simone, Bernardo, Augie, then Lune, who is wired but disabled until she arrives. Players can now talk to him with his own voice, guidance, stories and secrets, and with a pair the director starts NPC–NPC talk (7b) in the town. `test:talk` gains `--npc <id>`; Hank's default run is unchanged. Bagel's wellbeing cases (12/12 intents alert, 0/50 false alarms) and his ten-turn talk are recorded ($0.0205). His talk ends 5 of 10 replies with a question (Hank's gate is 7); that's a voice and prompt matter for characters and backend1, and CI's talk gate still runs Hank only.
- 2026-12-16 [backend2]: A mushroom spot picked bare is now still sent to clients, with `caps: 0`, instead of being left out of the `fungi` message (visuals' request for Astra's Batch 2b patches, PM's OK). The client keeps drawing the patch's permanent base and draws no caps, and should offer no pick there; the server refuses one as `empty` anyway. Spots out of season or outside their time window are still left out: those aren't growing now, which is different from picked bare. When the patch regrows, the next spot list carries its cap count again.
- 2026-12-16 [backend2]: Creature colour forms (docs/design/specs/creature-colour-forms.md) are one form gene per individual with two copies, inherited one from each parent: a dominant copy shows on its own, a recessive form needs both copies, carriers look wild. One 1-based numbering over each preset's whole forms list, append only (agreed with visuals). Starting allele frequencies come from the target visible share of each rarity (recessive √share, dominant 1 − √(1 − share)); each copy mutates 1 in 500 per birth; a unique form is at most one alive per species and never inherited; age and season forms are computed by visuals from born, sx (0 female, 1 male) and the New York date. Forms have their own random stream, so the genes and counts are unchanged, and they don't affect selection for now. Code: src/sim/dnaForms.ts and src/sim/dna.ts.
- 2026-12-16 [backend2]: Conversation depth (npcs.md §5.3a, arcs.md §6.1: when the journal is offered and when guidance switches off) is the average of recognition + continuity over the last ~5 player turns, plus intimacy (the player sharing something personal and genuine), replacing insight + specificity + curiosity, which the judge no longer returns. Azia approved this default on 2026-12-16; characters updates §6.1 and §5.3a.
- 2026-12-16 [backend2]: Cooking is built for the Hank slice (Azia: yes; PM-approved plan). The new `cook` action cooks one item from a bag slot at a fire into its cooked form, which comes off the fire fresh and safe. Any raw meat becomes a fire-roast (35 hunger), raw fish becomes a grilled petalfish, and a gillfinch egg becomes a stone-baked egg. Rotten food doesn't cook, and a split stack needs a free slot. Recipes are data in `content/rules/cooking.json`, matched by item or by tags, and are checked against the items at load. A fire is any place of kind "fire" in `content/world/places.json` within `COOKING.reachM` (3 m), which today means only the town's cooking fire by Bernardo's stand (Azia, 2026-12-16: not at your own tent for now). Cooking at your own standing tent exists in code behind a per-player unlock that is off for everyone (`COOKING.tentFire = false`, TownDeps `tentFire`), for the later story in `2026-12-16-backend2-own-fires.md`. Away from the fire, the refusal says where it is: "no fire here. The town's cooking fire is by Bernardo's stand" (characters' wording). There is no cooking skill in v1. Stew, broth, the bean bake, drying and smoking come later, because they need several ingredients or time. Nothing burns at a pitched tent yet (props: the camp has no fire or cookpot piece; Astra's Batch 3 cooking set and bonfire exist but are unplaced), so a tent cookfire is a later art call for the PM and Azia, with that story. Numbers are [DEFAULT, Azia to confirm].
- 2026-12-16 [backend2]: Creatures move the way small animals really do (agreed with visuals). A new `alert` mode is the freeze-and-look, held still. Flee is no longer one straight run but dash, freeze, scan: dashes of fleeDistM / fleeDashes, each followed by an `alert` freeze of 0.4–1.2 s facing the nearest player. The creature dashes on while a player is still inside fleeRadiusM; otherwise it goes back to grazing. A quarter of the quiet in-place pauses are a watchful `alert` with a head turn instead of graze. All tuning lives in `CREATURES` (src/sim/config.ts). `stalk` stays reserved for predators hunting prey later. Visuals' clips map one-to-one onto the modes (content/plans/<plan>.json modeClips), and the client turns the head toward the nearest player during freezes.
- 2026-12-16 [backend2]: Broken deals now have two consequences beyond the wronged NPC's own trust (Azia, 2026-12-16). The wronged NPC raises it once, at the settler's next ordinary talk with them: the turn's trusted context carries a code-made line (items, a day word, never the settler's name) and characters' `wrongedHow` stage direction from content/cast/deals/<npc>.json, or with the AI down the bank's `wronged` line. It is marked delivered as soon as a turn carries it, whatever the model does with it; never in the bedside scene, opener or farewell, never on a care turn, and dropped if the deal is mended first. After that the deal shows only as lower, hidden trust, and it leaves the per-turn deal lines. Gossip about deals is on (`DEALS.gossip`): in each real NPC–NPC talk (never ambient chatter), each side passes on the broken, unmended deals it knows of if its cast gossip threshold for news about settlers (#270, `shareAt` and `subjects.players`) is met at its affinity with the listener, one hop per talk. Hearers get stricter by heardShare of the break (less once mended), for 30 days [DEFAULT], and in talks with that settler know "Hank told you this settler didn't keep a promise to Hank" without raising it themselves [DEFAULT]. The facts are made by code and kept in deal_notes and deal_heard (migration 23); they never enter the gossip table or The Forum.
- 2026-12-16 [backend2]: Deals phase B (agreements.md §21.3, §21.6; security.md §15): a dialogue turn may suggest a deal, but only as a pre-fill for the deal card. The turn's optional `proposal` gives kind, items and days (never timestamps, never another NPC). Code (`fromProposal` in `src/sim/deals.ts`) keeps only what the card itself could offer: real, tradable items in the player's bag and the NPC's stock, and for a lend only what that NPC lends. Anything else is dropped, never shrunk. The NPC's rules (`evaluate`) give the verdict, never the model, and nothing binds without the player's Agree. A malformed proposal is dropped and never costs the reply, and none is read on a care turn (§16.10). The red-team corpus for deals is `tests/injection/deals.test.ts` (`npm run test:injection`, run in CI with a mock model that obeys every attack). Phase B2 adds the prompt rule and the code-made shelf and agreements lines in the same re-record as #238 and the reply-length answer, starting on Haiku; whether proposal turns need a stronger tier (§21.6) is Azia's call.
- 2026-12-16 [backend2]: The director (living-npcs.md §14.6) is built early as a pure, seeded module (src/sim/director.ts) with its numbers in `DIRECTOR` (src/sim/config.ts, [DEFAULT]) and a thin server adapter (server/core/director.ts, a 30-day director_log, its own random stream per tick so it never shifts other systems). It paces NPC–NPC talk (about one an hour while anyone is online, 2–3 overnight for The Forum, each with a reason), keeps the evening slot (one talk players can overhear, at most one shared moment), keeps pairs fair (6 h cooldown, 4 talks per NPC a day, no pair over 30% of the last 20), boosts quiet NPCs, damps a whole-town grudge into repair, and picks The Forum's items (5 notable, 2 per NPC, no repeats from the last 3 issues). Duels, births, meetings, attacks and awakening are declared as budgets and off until their features ship; big events are capped at 3 a day. It decides and never writes: NPC–NPC talk and The Forum writer (LAUNCH-PLAN 7b) call it, and until then picks are only logged. A 30-day fast-forward with 6 NPCs and 4 players gave about 6 talks a day, all 15 pairs, the busiest at 10%, and an overhearable talk on every played evening.
- 2026-12-16 [backend2]: Embodiment, the ghost's skill (survival.md §16.6), is its own code-only track in `src/sim/skills/embodiment.ts`, apart from the practical skills: it never decays and isn't listed with them. Practice attempts walk it through touch, nudge, hold, use and embodied, each step beginning at a share of 360 attempts (0, 15%, 40%, 70%, 100%). Attempts closer than 20 s together count for nothing, so it takes about 2 hours of real play [DEFAULT, Azia to confirm]. Coming back to life costs 20% of each skill's level (`loseSkills`, `SURVIVAL.skills.returnLoss`). XP drops to the new level, and the peak is kept, so the decay floor doesn't fall with it.
- 2026-12-16 [backend2]: The Forum's morning edition is built (7b-3). A `forum` job runs once a night between 03:00 and 05:00 New York, so each edition is posted by 06:00. It takes what happened since the last edition and may print: notable (≥ 2) AI-written NPC–NPC talks that weren't confidences and aren't tainted, and the rumours gossips spread. A confidence reaches the paper only if a gossip spread it, as a rumour. The director picks (novelty over the last 3 issues, at most 2 items per NPC; a talk's notability now counts in its score). Bernardo writes in his "Writing for the Forum" voice (`forum.v1`, the `chronicle` model). Code checks every item against the format: kind, lengths, byline, sources among those given, a rumour labelled "It is said", names only the NPCs its sources are about, no settlers, no banned or strange words. Bad items are cut. A night with nothing to write about (no AI call), or nothing left, prints one quiet-day line. There are no notices until there are town events. After `welcome`, players get a `forum` message with the last 7 days, newest first, and when they last saw it (`forum_seen`, migration 13). The founders' cast files are loaded in `server/core/forum.ts`, so Bernardo writes and names are checked even before every NPC has joined the town.
- 2026-12-16 [backend2]: Creature founders now draw each gene triangular over ±100 (was ±50), so individuals differ visibly, as Azia asked (2026-12-16): a typical founder sits about ±33 from its species' look, about 1 in 12 genes past ±70, and the extremes are reachable. Together with visuals' wider gene ranges (each at its tier-0 cap) this is the "stronger, more obvious differences" change; inheritance, selection and the caps are unchanged. DNA.foundSpread in src/sim/dna.ts.
- 2026-12-16 [backend2]: Mushrooms are data (Azia, 2026-12-16; guide in docs/design/drafts/mushrooms.md): each species is a row in content/rules/fungi.json (places, substrate, rarity, cluster, New York months, time of day, how long it stands and regrows, knife, lookalike, Hank's friendship gate, adult flag, effect with a young version) plus its item in content/items.json, checked at load with the rest of the survival content, so adding a species needs no code. A new `pick` action takes a mushroom from a mushroom spot when it is showing. Only Hank names a species (friendship 0 for commons, 15 for rares, 40 for the thinking gourd [DEFAULT]); eating one and living gives only a safe/unsafe hunch; dying for good (`finalDeath`, fired when backend1's lives say so) leaves the new settler a hunch for each species the old one knew, never the names. The bluewart kills at 3 eaten within 24 hours or 1 eaten while near death or starving, and the tent pantry never eats lethal food. Adult content is gated by age: `ctx.adult` defaults to false, so nobody picks the dream mushrooms (lacepipe, veil lace) until backend1's content level says the player is an adult, and those items can't be traded so they never reach a young player. The melting hat was cut. Rain flushes, the server wiring (A-key, asking Hank, eat and death hooks), spot positions and the frog's help come in later PRs.
- 2026-12-16 [backend2]: Mushrooms are wired on the server (docs/design/drafts/mushrooms.md). Each player gets a `fungi` message with the placed land spots showing now (on join, after a pick or a naming, once an hour), labelled by what they look like until Hank names the species for them; adult-only species are never sent to young players (`levels.of` must be 'adult'), and the server still refuses them. `act { pick }` works only within 3 m of a spot [DEFAULT]. The `inventory` message carries `labels` for unnamed mushrooms so the client never shows their item names. `ask { npc: 'hank', itemId }` is the only way to learn a name: Hank answers in characters' banked lines (content/cast/mushrooms/hank.json), no AI, gated by friendship, with his "whole sack" line past 2 asks in 10 minutes [DEFAULT]. No model ever sees an unnamed mushroom's name or id: deals refuse them (`unnamed`); no NPC sells mushrooms, because a shop item shows its name on the deal card to a settler who hasn't learned it (Bernardo still buys named mushrooms from players, at 1.2, but never bluewart or the thinking gourd); and Hank's turn gets one code-made trusted line, only when it applies, saying the settler carries mushrooms they can't name. A lethal meal makes a ghost with cause 'poisoned' and costs a life like any death (#303). A final death keeps a faint hunch (no names) on the dead settler's survival row, which rebirth moves to the new person, caught up from the moment of rebirth so they arrive fed.
- 2026-12-16 [backend2]: Mushroom time windows are widened to match `docs/design/drafts/mushrooms.md` (Azia, 2026-12-16). A species' `time` is now `any`, a window `{from, to}` over named clock marks (dawn, day, noon, dusk, night, midnight: each phase's start plus 12:00 and 00:00, from `src/sim/clock.ts`), or a single phase as before, meaning that phase until the next. Windows are [from, to) and wrap past midnight, and since they use marks rather than hours they follow the clock when real sunrise and sunset replace the placeholder phases. Lacepipe shows from dusk to the end of dawn, veil lace from dawn to noon, honey spire and nettlecrown by day. Jellylamp shows all day and glows only from night to dawn: a new `lit` window, sent to clients as `lit` on each spot of such a species. Dusk rockets show at any hour, and a new `appears: dusk` makes a patch picked bare come back only at the next dusk after its regrow time, then stand. Each spot sent to clients now carries `caps`, the patch's cap count, and every pick (not only a bare one) re-sends spots to everyone so the counts agree. Launch is 18+ (#314): the `adult` tags on species stay (they keep the dream mushrooms untradable and are what the content-level system reads), `effect.young` is optional and unused, and the young lines stay as data in case younger players are ever let in; nothing young-only is built. The lantern giant's unknown label is now characters' "a towering brown-capped mushroom with teal-veined gills" (brown cap, teal-veined gills, 9–12 m).
- 2026-12-16 [backend2]: Gate numbers are defaults in `GATES` (src/sim/config.ts), read by src/sim/gates.ts: conversation depth is recognition + continuity averaged over the last 5 judged player turns, +1 if the player shared something personal (0–7, none before 3 turns); guidance switches off at 3 and the journal is offered at 4 with friendship ≥ 40. Bernardo's paper starts when town-wide involvement (conversations + 3 × gossip shared + 0.1 × the sum of players' friendship with him) reaches 60. Hostility runs 0–100: "wronged" from 25, "danger" from 60, and an attack needs danger held 48 hours among the other checks; the bedside's wronged visitor comes 30% of the time. Friendship gains stop at +10 per NPC per player per New York day (`FRIENDSHIP.dailyGainCap`, silent; agreed with characters). There is no target time to friendship 100. Separately, Azia kept the survival defaults (SURVIVAL) as they are, to be tuned in the alpha, so their [DEFAULT] markers are gone.
- 2026-12-16 [backend2]: Hunting alone never pushes a food source into the fragile zone: `take` stops at the species' `population.minViable` and says "too few left to hunt" (src/sim/population.ts). The PM asked that hunting never wipe out a species near the camps, and the population is one number for the whole hollow. Before this, a food source could be hunted down to its last animal and then sat at 1–4 until migrants refilled it. Predators, hunger and winters can still take a species below minViable. Then the recovery floor (migrants up to `foodFloor`) applies as before. Which species count as food sources is backend1's mapping: every species with a `hunt` entry in harvests.json.
- 2026-12-16 [backend2]: Judge calibration answers are recorded once and replayed free in CI (tests/judge/baseline.json lists the known misses; only a new miss or a stale fixture fails). Azia's standing OK (2026-12-16, via the PM): after a cast or judge-prompt change, backend2 re-records only the affected NPC's cases (about $0.005 an NPC) or, after a prompt change, the full set (about $0.03), up to $0.25 a week in total, reports each run's cost and new misses to the PM, removes the stale recordings and updates the baseline. Anything beyond the weekly cap goes back to Azia.
- 2026-12-16 [backend2]: The friendship judge prompt is now judge.v2 (src/sim/prompts/judge.v2.ts), after the first recorded run: each fault gets one flag (each flag costs the player 2, so stacking punished short turns twice), falling flat is not a fault in itself, a short or shallow reply is never low_effort or off_topic (a brief nod before moving on scores relevance 1 with no flag), a lecture is show_off and not also name_drop, and asking again what was just answered is repetition. Fairness to short and shy players comes first: where the wording had to choose, it leans lenient, so a bare change of subject now sometimes escapes the off_topic flag (3 calibration cases). Calibration falls-flat ranges follow characters (relevance 0–2, recognition 0, warmth 0–1, delta −3…0.5). 132 of 150 cases in range, up from 107.
- 2026-12-16 [backend2]: Judge prompt v3 (with characters): flags mark what the player is doing (flattering to win favour, showing off, changing the subject), and a turn that simply misreads the NPC is a recognition miss, not a flag; advice that dismisses what the NPC cares about is recognition 0, however kindly meant. Also (v3b, characters, Azia 2026-12-16): rude means hostility towards the NPC or someone present, not asking for gossip; repetition means the player repeating their own earlier messages, not echoing the NPC; declining what the NPC offers about themselves to keep an idea of them is recognition 0. Calibration cases can now mark a flag as tolerated (`allowFlags`: fair if given, not required) for borderline readings characters judges; bagel-agrees-all, lune-keeps-mystery and lune-echoes tolerate flattery, lune-running-away tolerates show_off and lune-guilt-return tolerates rude. A case counts as a real miss only when it is red on two runs in a row. 135 of 150 in range on the full re-record with characters' conversation manners (#122), $0.0296.
- 2026-12-16 [backend2]: Hank now finds the new settler (survival.md §16.7 step 6; PM-approved plan, v1-first item 2) instead of waiting for them to walk up. Once a settler has been in town for `KNIFE_VISIT.afterMs` (90 s, so the welcome and the tent come first) and still has a welcome gift owed (`giftDue`: no knife carried, none given before, no care conversation now or in the last 24 h), Hank walks over if he's free: not talking, not at a bedside, not on another errand, and not just after talking with that settler (`retryAfterMs`, 10 min). The walk reuses the chess errand walker as a new errand kind, `visit` (migration 29 adds `kind`, `player_id` and `since` to `npc_errands`), so a restart mid-walk carries on and clients draw it with the same walker: with no seat, he stands at the end of his path facing the player. He stands `standOffM` (1.5 m) short of the player, nudged clear of trees, and re-plans when they move more than `retargetM` (4 m), at most every 5 s. On arrival he greets them with the existing gift opener (the same gift line in his turn and the same fallback when the AI is down, so no new AI calls), stays while they talk, then walks home and his route resumes where it stopped. He gives up after `giveUpMs` (3 min) and tries again after `retryAfterMs`. A bedside need takes him mid-walk, as with chess. Numbers are [DEFAULT, Azia to confirm].
- 2026-12-16 [backend2]: Mycelium v1 is built as the PM approved (`docs/design/drafts/mycelium.md`). A mushroom patch now holds its species' `cluster.max` caps, and a pick takes one, where before every pick emptied it. Caps grow back one at a time over `regrowH`. A patch picked bare waits its stressed regrow time and stresses itself (level 1) and its links within 2 hops (0.5, then 0.25). Stress stacks to 3 for 48 hours; at full stress regrowth is twice as slow and a patch holds half its caps. Flushes spread one link every 12 hours for up to 4 hops, adding 2 caps and refilling four times as fast. They start at a species' season opening (the first 3 days, once a season, from a seeded patch) or at a hunt within 15 m of an in-season patch, limited to one per species and four in the hollow at a time, with a 72-hour cooldown per species, and never from a stressed patch. Hank remarks on stripping in his banked answer once a day ("last", or "again" from the third patch stripped in a day), and his talk turn gets one code-made note once a day. Natural creature deaths have no place yet, so they don't start flushes. In a 30-day fast-forward a greedy picker took 253 caps from an 8-patch grove and a picker who always leaves one took 728. Every number is a [DEFAULT] in `fungi.json`.
- 2026-12-16 [backend2]: The hollow's mushrooms are linked by a mycelium network (Azia, via the PM; draft `docs/design/drafts/mycelium.md`). Links join nearby spots of the same species and are generated from positions, with hand overrides in `fungi.json`. **v1** has two parts. (1) Over-picking warnings: a patch picked bare tells its linked patches, which fruit less and regrow more slowly for about two days, less with each hop and stacking to a limit; Hank tells the settler, in banked lines. (3, small) Flushes: a fruiting wave starts at one patch when a species' season opens, or where a creature died nearby, and spreads one hop about every half day. **Later** come (2) memory (events change glow patterns that travel the network; Hank and Lune read them; memorial tree roots join), (4) fungal DNA (per-patch inherited traits mixing where networks meet; after launch with plants), and the rest of (3) (rain, feasts, moonlight, cross-species flushes). No AI in v1. Every number is a [DEFAULT] in `fungi.json`.
- 2026-12-16 [backend2]: What the AI writes about the town becomes canon: it's stored in NPCs' memories and printed in The Forum. So the NPC–NPC talk and Forum prompts now forbid inventing facts that would change who someone is or what the hollow has. That means no family members, deaths, accidents, disasters, new buildings, institutions, shops, trades, or events between others that aren't in the cast files or the records. Small everyday colour (the weather, the stew, an opinion) stays allowed. The first recorded NPC–NPC talks had given Hank a son and the town a drowned raft, a new bridge and a school charter. `forum.v2` ships now with two recorded editions. `npcTalk.v2` ships with characters' chatter rules, and its cases are recorded once, after those land.
- 2026-12-16 [backend2]: NPC errands are built for chess (backend1's matching and game; client draws them). `nearestFreeNpc(at, skip)` returns the nearest NPC not in a conversation, at a bedside or on an errand, with its walking ETA; backend1's matching skips any NPC that can't arrive within 3 minutes. `sendNpc(npcId, seat, faceTo)` pauses its route as a talk does and walks it around colliders at 1.8 m/s [DEFAULT], and asking again for the same seat changes nothing, so a restart can re-ask. `npcArrived` and `errandOf` (walking, seated or home) let the game watch it. `releaseNpc` walks it back to where its route paused, and the route resumes there; releasing twice does nothing. Errands live in SQL (migration 27, `npc_errands`; backend1's chess migration takes the next number, and whichever merges second renumbers). While on an errand, an NPC gets no plan stillness changes, makes no openers and joins no NPC–NPC meetings. A bedside visit outranks an errand: the bedside may pick an NPC at a board, its errand ends at once, and the chess game sees `errandOf` go and ends as npc_left. NpcState carries an optional `errand { path, startedAt, speedMps, seat? }`; facing follows the NPC convention, rotY = atan2(dx, dz).
- 2026-12-16 [backend2]: NPC–NPC talk is written by the AI (7b-2): one call per talk (`npcTalk.v1`, Haiku, at most about $0.002) writes the lines in both NPCs' voices, plus a summary, how notable it was (0–3), how each one's feeling for the other moved, a private thought each, and, if a gossip took part, a rumour in their own words. Code checks everything before anything is said or stored. Only the two NPCs speak, and both must. No banned or injection-like words. The bond change is clamped to ±6 [DEFAULT]. A talk that names any settler is dropped: **v1 keeps settlers out of NPC–NPC talk entirely**. None of their records go in, so §16.10 behaviour can't change. Whether NPCs may discuss settlers' public deeds (§5.4 allows it) is on Azia's list. A good talk is sent to whoever can overhear it (a confidence only within 6 m) and remembered by both: an episode, a thought each, the bond moved both ways, any rumour stored with provenance in `gossip`, and the talk listed in `npc_talks` (migration 12) for The Forum. Overnight talks happen with nobody listening. If the budget refuses the call, the AI fails, or the talk fails a check, the ambient bank plays instead and nothing changes.
- 2026-12-16 [backend2]: NPC–NPC talk (`npcTalk.v2`) follows characters' chatter rules (docs/design/voices/chatter-rules.md §4, §6, as updated in #215). In the prompt, a talk is two to four short lines, each one or two sentences, talking past each other, with no neat ending and no invented canon.

  **Code, per line:** it trims any line to its first two sentences, because two quick fragments are one chat turn. Refusing the whole talk instead threw away half of the recorded talks. A line is never cut mid-thought: if the kept part ends on a question that its speaker went on to answer, or the cut part starts with a connective ("But…"), that line is dropped instead. A talk still needs at least two lines and both voices. Trims and dropped lines are logged (`npc_talk_trimmed`).

  **Code refuses a talk with:**
  - a line over 50 words;
  - a per-talk median over 15 words;
  - more than one filler opener;
  - Hank saying "Hm";
  - therapist phrases.

  **The recorded cases also check:** a batch median of 12 words or fewer, and every line at two sentences or fewer.

  **No Earth animals:** both the talk and Forum prompts (`forum.v3`) name the hollow's own animals (src/sim/fauna.ts, from content/creatures). Code refuses any talk or Forum item that names an Earth animal. Quoted text, Minerva's owl and Hank's white rabbit pass.
- 2026-12-16 [backend2]: Azia's idea for later (2026-12-16), recorded for when the director can tell it: after the town's first real disagreement, people are upset and don't want to sit together at the town fire, so one NPC decides to build a fire by his own home, and then more NPCs do the same. A settler who talks to an NPC about it gains the chance to build a fire by their own tent, and from then on can cook there. Until then everyone cooks only at the town's cooking fire by Bernardo's stand. The server already has the hook: TownDeps `tentFire(playerId)`, defaulting to `COOKING.tentFire = false`, lets a player cook inside their own standing tent's claim circle once unlocked, and nobody is unlocked today. This is post-v1. The director has a `tension` talk reason but no town-wide "first disagreement" event, NPC homes and fires aren't built, the per-player unlock still needs to be stored, and nothing is drawn at a tent yet: props has no fire or cookpot piece, while Astra's Batch 3 cooking set and bonfire exist but are unplaced. The design note is in living-npcs.md §14.6, "Fires of their own".
- 2026-12-16 [backend2]: The hollow's plants are data: `content/rules/plants.json` gives each plant type named in a creature diet a biomass cap, a regrowth rate and a biome, and `src/sim/plants.ts` validates it into the state `createState` takes. Each cap is about 15 times its eaters' daily need, so the best regrowth feeds them 1.5 times over [DEFAULT]. `night_bloom`, Simone's moonflowers, feeds the luna moth's caterpillars. Plant DNA and seasons wait until after launch. The food web was retuned so no species crashes when all twelve live together:
  - a predator now has one belly, its catch shared across all its prey (multi-prey Holling type II, about 0.4 prey a day when full), instead of a full meal from each prey species;
  - prey below their `minViable` hide and can't be caught;
  - hunger alone stops at `minViable`;
  - an empty diet counts as a steady food supply.

  `tests/unit/hollow-ecology.test.ts` runs all twelve presets on the real plants with DNA for 8 weeks and 6 seeds. Every species stays at or above `minViable` and none sits at its cap. Five settlers each hunting a meal a day from any single hunted species never take anything below `minViable` either.
- 2026-12-16 [backend2]: The friendship judge follows npcs.md §5.3 (friendship by recognition): four scores (relevance, recognition, continuity, warmth), a new `show_off` flag, and delta = (relevance + 3·value + 2·continuity) / 4 − 1 with value = r·recognition + (1 − r)·warmth, r from content/cast/friendship/recognition.json; −2 per flag, clamped −3…+5, computed in code (src/sim/friendship.ts), never by the AI. The judge's prompt section is src/sim/prompts/judge.v1.ts (this NPC's recognition lines plus the fairness rules), for P8 to append to each NPC's dialogue prompt. Calibration: 60 cases, 10 per NPC, run live with test:judge on the dialogue model. The tunables stay in FRIENDSHIP in the sim (the tuning panel can read them) rather than src/config.js.
- 2026-12-16 [backend2]: Simone is the third founder in the town (`src/sim/cast.ts` FILES), after Hank and Bagel. A town of three showed two checks that assumed a smaller one. The sim's "at most 5 active goals" invariant now counts per NPC, and the relationship-panel server test looks for Hank's entry instead of expecting the only one. Her wellbeing and talk recordings wait for characters' chatter-rules voices, so they're recorded once. Until then the PR is a draft, because CI's wellbeing replay needs her 62 cases.
- 2026-12-16 [backend2]: v1's simple deals with NPCs (agreements.md §21.7) are built in phase A without AI. A deal comes only from the deal card's structured choices, never from what a player types, so it is no injection surface (security.md §15). Only the player's Agree binds it. The rules are pure code in `src/sim/deals.ts`, with the data in `content/rules/deals.json` [DEFAULT, Azia to confirm; characters reviews each NPC's wants]:
  - three kinds: trade now, lend and return by a date, and a promise to bring something by a date;
  - worth comes from rarity times what each NPC wants;
  - each NPC has a stock that restocks daily, lends only named items, and asks a margin that grows as trust falls.

  Trust is per player and NPC, −100 to 100, from kept and broken deals only, and never shown to players. A kept deal earns up to +8, scaled down for tiny deals; settling late costs −6, and breaking costs −25 after a day's grace. Below −20 the NPC won't lend; below −50 it won't deal; lower trust also means shorter terms. Gossip about a broken deal sits behind `DEALS.gossip`, off until Azia decides whether NPC talk may carry player content. Until then only the wronged NPC gets stricter, and nothing reaches the Forum. The AI pre-filling a card from conversation is phase B, a separate ask.
- 2026-12-16 [backend2]: Spend caps are verified end to end for launch (LAUNCH-PLAN §7), with no real AI call: `tests/unit/budget-e2e.test.ts` runs the real TownCore and Llm against a scripted transport and seeds the cost ledger to put the town in each budget state. Normal: a player's talk, NPC–NPC talk and morning plans use the model. Near the cap (under a fifth of today's allowance left): NPC–NPC talk falls back to the ambient bank and plans to the default without a call, while a player's own talk still gets the model. The town's day used up: the NPC gives its politely-tired line, and chat and the tick go on. One player's hourly cap limits only that player, one NPC's daily cap only that NPC, the month cap stops everything, and the Well-keeper's spend stays on its own line. The hard daily stop (`HARD_DAILY_USD`) stops every call. With the budget gone, a crisis message still alerts Azia by the keyword pre-filter and the NPC's line stays ordinary, exactly as survival.md §16.10 says (Azia, 2026-12-16: no budget bypass for crisis messages). The 50% and 80% alerts fire once each. Every path already behaved as designed; no game code changed. Azia approved the key limits (hosting.md §13.4): the production key's Console limit is $120/month, above the in-game $100 month so the game's own guards trip first; production `HARD_DAILY_USD` is $12, the most the 3-day carry-forward can allow in a day; the staging key is $35/month; and a separate dev/eval key is $25/month. She sets the Console limits herself. Known gap, owned by backend1: `budget_alert` and the hard daily stop only reach the log, not Azia.
- 2026-12-16 [backend2]: Creatures flee by how fast a player comes, not just how close (PM decision, [DEFAULT, Azia to confirm]): a running player scares them at about 6 m, a walker at 3 m, and a crouching player only at 1.5 m. So a hunter who crouches can get inside the 2.5 m reach, as the frog's hunting help already says. Speed is measured by the server from accepted moves, smoothed, and counts as zero after half a second without moves; the client never states its speed. The bands are `CREATURES.fleeBands` in `src/sim/config.ts`, set between the client's crouch (about 1.2 m/s), walk (2.6) and run (6) speeds. A player whose speed isn't known counts as running.
- 2026-12-16 [backend2]: Survival basics, sim side (survival.md §16.2–16.5, living-npcs.md §14.5e; plan approved by Azia): hunger 0–100 empties in 7.2 h of play and falls at 10% while away, so a full stomach lasts 3 real days; 30 minutes at 0 while playing kills (→ ghost), time away never does: it stops at near death (→ the bedside scene). The tent pantry feeds you while away whenever hunger is under 40, safe food first, then the most filling, oldest batch on ties; stale food is worth half and twice as risky, rotten is never eaten. Scavenging rolls tiers 70/22/6/1.8/0.2% (rarer tiers ×3 at level 100), +1 item per 25 levels, gardeners find more seeds and mushrooms, spots refill in 6 h ± 25%, and each day (New York) the world drops at most 20 rare, 4 very rare and 1 legendary item. Skills decay after a week idle, never below half the peak. All numbers in SURVIVAL (src/sim/config.ts), defaults for Azia to confirm. Split agreed with backend1: the rules are pure code in src/sim/survival.ts (apply(player, world, action, ctx)); storage, transactions, idempotency and messages are the server's.
- 2026-12-16 [backend2]: The Well-keeper no longer carries every design doc (about 79k tokens, at the 80k cap): it carries CLAUDE.md in full and a one-line-per-section index of the bundled docs (about 14k tokens together), and asks for the sections it needs by id in its JSON reply (`read`); the server sends them in one follow-up call, at most 8 sections and 40k characters per question, and never a second round. The Opus prompt writer gets the sections the keeper read while planning and may look up once more (at most 10). Ids come only from the index, so a lookup can't reach files, secrets or private docs. The bundle now includes docs/design/specs/ and docs/design/hall/ through an explicit folder list; drafts/, the decisions log and private writing stay out. The 80k bundle cap is replaced by a 15k-token cap on what goes in every prompt. Chosen by Azia over raising the cap (task 13); the numbers are `DOC_LOOKUP` in src/sim/config.ts [DEFAULT].
- 2026-12-16 [characters]: The ambient chatter bank is content/cast/ambient/: one JSON file per pair of the six founders (15 pairs, 4 exchanges each, 2–4 lines, tagged by time of day), written in each voice and checked against their banned words. Used when the AI budget is tight; it never changes affinity, friendship, memory, gossip or the Forum, and stays timeless (no dates, counts, inventions or events). Format in its README; not repeating an exchange to the same listener within a week is [DEFAULT, Azia to confirm].
- 2026-12-16 [characters]: The NPCs missing at launch arrive one by one over the first weeks, Lune first, then Augie, then Bernardo (Azia). Bernardo's arrival is a shy reveal: his stand and the Forum exist from launch, and he finally comes out of the tent behind his stall, where he has been writing it unseen. Moss arrives with Lune, so visuals builds him (character-sheets/moss.md). Augie lives in a black tent by the dark grove. Lines: docs/design/drafts/arrivals.md.
- 2026-12-16 [characters]: # Augie is fairy-folk, Simone's people (characters)

  Azia decided (2026-12-16, through the PM) that Augie Obscura is no longer a bat. He is
  fairy-folk, the same people as Simone, with the same fairy body and two pairs of long glassy
  wings, and his own look. Everything else about him stands: founder, about two years, the film
  obsession, the director, the upside-down vision.

  What changed in the character docs and content:
  - His character sheet is rewritten. Smoked-glass wings kept folded tight, a stoop, the red
    scarf, charcoal smudges where Simone has pollen freckles, no fangs. Hanging upside down
    becomes "the upside-down look": lying back high in the palm fronds or on a cap with his
    head over the edge. No inverted rig is needed.
  - His profile, voice ("who he is in one breath", one runaway line), cast file (species,
    family, the fairy-film story), routines, arcs, the hall's lore line (he no longer
    echolocates; he framed the hall once and saw it the right way up), npcs.md, the other
    sheets' silhouette notes and settler creation (bat-kin settlers stay; no cast member is a
    bat).

  Azia's answers (2026-12-16):
  - Simone and Augie: "yes, but softer". The only two of their people in the hollow, not kin
    by blood; each arrived believing they were the last. Fairy-folk read feeling in each
    other's wings; she calls him "cousin". They are allies who bicker, warm underneath, not
    near-rivals. The fairy film, about their own people, stings her as a friend's misstep that
    she forgives, not a betrayal.
  - **Hard rule: Augie and Simone never flirt or date.** No romance, flirting, crushes or
    will-they-won't-they between them, ever, in any file, line, ambient exchange or Forum item.
    It's in both voice files' Never sections and the pair seeds.
  - His look is approved as described in the sheet.
  - The prompt-facing files (augie.json, augie.voice.json, and the rule in simone.voice.json)
    follow in a separate PR after the judge re-record.
- 2026-12-16 [characters]: Augie's deepest interest is film (Azia): encyclopaedic about craft and critique, info-dumping with joy, exact and earnest rather than snobbish. He remembers real films shot by shot without knowing why (the hall's truth, never stated: he made a film before), describes a scene vividly and then asks the player a real question about it. Favourites: Blue Velvet, The Last Picture Show, Grizzly Man, The Night of the Hunter, You Can See Everything (Nathan Fielder and Lance Oppenheim, 2026), Eddington, The Beach Bum, Before Sunrise and Adaptation; makers: Lynch, Fielder, Linklater, Kubrick, Herzog, Bogdanovich, Laughton, Aster, Korine, Jonze and Kaufman. What he describes comes only from a researched fact bank in his voice file (§13); past it he says "I'd have to rewatch it". Dark themes are argued openly, nothing sexual or gory is described, and nothing is quoted word for word. Azia approved (via the PM): he uses the real words (film, camera, cut) when remembering films, and translates into what exists when pitching or building. His recognition entry now includes honest readings of a scene and asking how a shot was made; backend2 re-records his judge cases.
- 2026-12-16 [characters]: Awakening (living-npcs.md §14.4): a player saying "you're in a game" matters little (Azia): a bare claim scores existential_depth at most 1; Unaware and Uncanny NPCs don't believe or misunderstand it, Questioning ones muse without being moved, Suspecting and Knowing ones already know more. If the town doesn't awaken, it grows restless: an NPC at Uncanny or past it whose awareness hasn't risen for 14 real days sleeps badly, wishes more at the well and seeks players out with its questions (at most one approach per player per evening, never hostile), easing once awareness moves. Numbers [DEFAULT, Azia to confirm].
- 2026-12-16 [characters]: Azia's answers (2026-12-16). The Forum draft is approved ("Yes, that's him"): Bernardo's cowardice, his invented writers and the edition shape. The v1 town project waits for Lune (nobody starts the chain before she arrives), and an event needs two players or it fizzles. Lune's ticked found lines beyond her cap go to Hank ("give the others to hank"): 14 of the 29 fit his voice and belonging arc and were lightly adapted into his found lines (32 of 60 now); the other 15 stay Lune's, unused, each marked with the reason in lune.found-lines.md.
- 2026-12-16 [characters]: Bagel's height is 1.8 × a settler (PM, with Azia's leave): the value in RIG.md that Astra's rig kit is built to. It replaces 1.7 (his character sheet), 1.9 (content/creatures/bagel.json, changed by visuals) and 1.83 (Astra's inventory.csv). The server reads none of these, so talk reach and colliders don't change.
- 2026-12-16 [characters]: Bagel's philosophy in v1 is the light dialectic (Azia: "the whole game getting made first"): no Hegel engine, no extra model calls, no engine state. His single reply makes one dialectical move when the talk turns to an idea, a choice or a quarrel (the other view at its strongest, where it turns against itself, what survives of both, often handed back as a question), guided by a short section in his voice file (bagel.voice.md §5a, also in bagel.voice.json, so it reaches his prompt with no code change), with two example replies. He paraphrases Hegel ("roughly"), quotes nothing word for word until a verified bank exists, and claims no more than the texts' well-known outlines. The full engine plan moves unchanged to docs/design/specs/hegel-engine.md for after launch.
- 2026-12-16 [characters]: The Upper Years live in the fairy glade in bottle homes (Azia): giant moss-grown glass bottles on rooty stumps with shelf fungi, a rope at the neck, a glowing liquid inside, a desk and bookshelf beneath, a clothesline between. Nobody built them; they were there when the founders woke, and look brought rather than made, so "they never build" still holds. Settlers can walk among them but not go in or take anything [DEFAULT, Azia to confirm]. The never-stated part (the liquid is the past they carry, written down at the desks in the orb's script) is in docs/design/character-sheets/upper-years-lore.md, outside the docs bundle. survival.md §16.11 and cast-profiles.md are updated. No NPC or frog line describes the bottles until visuals places them.
- 2026-12-16 [characters]: Azia confirmed the Braid's never-stated truth as written, "they chose to end together", knowingly, after the PM raised the wellbeing rule (survival.md §16.10) and offered a version where the forgetting took them instead. It stays in docs/design/character-sheets/the-braid.md only: no NPC line, Forum item, frog answer or prompt ever says how the two died.
- 2026-12-16 [characters]: # Chatter rules from Azia's chats (characters)

  Azia asked that the NPCs "talk like real humans", using her Messenger chats as the reference
  for how. Claude measured the chats privately: about 200,000 messages from the six people the
  voices draw on. The patterns and numbers became docs/design/voices/chatter-rules.md. The
  rulebook has no quotes and no identifying details.

  - Typical turns are 11–18 words, and long turns (50+ words) are about 1 in 20.
  - People react first and mirror each other's length.
  - Questions end only about 1 in 10 turns.

  Proposals, [DEFAULT, Azia to confirm]:
  - Short replies by default, with a per-voice median (Hank and Lune about 10 words, Bagel
    about 20).
  - React first, and no therapist talk.
  - Question rate: the current rule stands (most replies end with a question) until Azia
    decides. The proposal for her is about 4 in 10, since real chats are nearer 1 in 10.
  - A table of measurable rules for backend's tests.
  - NPC lines stay normally punctuated.
- 2026-12-16 [characters]: Each creature has exactly five colour forms (Azia): the five commonest real colour mutations of its Earth look-alikes, researched with sources in docs/design/specs/creature-colour-forms.md §2, and a rare albino or white wherever the look-alikes have one (no albino for the lampwing, whose look-alikes have none on record). Seasonal and age changes every animal shows (luna broods, the puffhopper's winter coat, whistlewhorl pinking and spotting) are kept but not counted among the five. Dropped because they aren't inheritable mutations or lack a real basis: split capcrab (a chimera), mosaic burrowling, red moss, blue lamp, leopard petalfish, striped tallowslug; the halved luna moth stays as the one unique form (a gynandromorph).
- 2026-12-16 [characters]: Conversation manners after Azia played Hank (npcs.md §5.5g, and a "Conversation manners" section in all six voice files): signature bits (Hank telling you to keep your voice down, his rabbit, Bagel's "Again. Slower.", each NPC's listed tics) are used at most once per conversation and rarely across conversations; most replies end with one meaningful, specific question that follows what the player just said, showing interest in them and never a quiz; NPCs never wind a conversation down themselves unless the player is leaving, their routine truly calls them away, or the wellbeing rule applies; the player ends it by walking away. Several example lines now end with such a question, and goodbye examples are marked as for when the player leaves.

  Openers (Azia: "hank should not start every sentence with hm"): no NPC opens replies with the same filler (Hm, Mm, Ah, Okay, Listen, Well); most replies start straight with what they mean. Hank's "Hm-hm" is a rare signature bit, never an opener; it and Bagel's "Hm"/"Mm" openers are stripped from the example lines, Bernardo's "Hm. Noted." is once a conversation, and Lune's teaching line loses its "Okay".
- 2026-12-16 [characters]: Deal lines: what each NPC says when trading, lending and keeping promises

  For v1's simple deals (agreements.md §21.7; backend2 #237), each of the six NPCs has a small
  line bank in content/cast/deals/<npc>.json, keyed by the server's codes: accept, each refusal,
  remind, late, kept, broken and mended, with {items} and {due} filled by code. The lines are in
  each voice and short. A broken promise is said once, to the player who broke it, in the NPC's
  own way: Hank names the day and stops; Simone is very polite and says she noticed; Bernardo has
  written it down and closed the page; Bagel asks why; Augie counted the days; Lune says it's fine
  and then that it isn't. Mended lines let the relationship turn around. No gossip about broken
  promises until Azia decides. [DEFAULT, Azia to confirm]
- 2026-12-16 [characters]: The near-death words are approved (Azia), with one change: the final-death screen says "Everyone here will remember you. Where you fell, a tree will begin to grow." instead of "No one here will remember you." After a final death, NPCs remember the one who died: they grieve and tell stories about them. The new person is a stranger to them and they don't know it's the same player. Changed in content/cast/near-death/words.json, the frog's final-death answer, survival.md §16.6 and drafts/near-death-words.md.
- 2026-12-16 [characters]: The town notice board is called the Forum (Azia: "where the town notices go is called The Forum"). It exists from day one; Bernardo keeps it, and his paper, which comes mid-game, is posted on it (the Forum's paper). "Billboard" is replaced in the design docs, voice files and cast files; Bernardo keeps the epithet "the Chronicler". No player-facing code or frog help named the board.
- 2026-12-16 [characters]: The Forum's item format and Bernardo's reporter voice (docs/design/specs/forum.md; bernardo.voice.md §12, also in his voice json): items with a kind (notable, rumour, notice, weather), a headline, one to four sentences, an optional postscript and a byline (B.S. or one of his invented writers: Ambrose Quill, the Weather Desk, a Lovelorn Correspondent), with every named person checked against the privacy rules and every claim traced to an event. One morning edition by 6:00 New York time, up to five items, at least one small one on a quiet day. His cowardice: he never lies but slants (passive voice, the louder party gets the last word, the truth tucked into the P.S.) when someone he fears is involved. Claude's draft; numbers [DEFAULT, Azia to confirm].
- 2026-12-16 [characters]: The tent frog's help follows the new keys (PM #124): M opens the map, N toggles sound. The controls and settings answers are updated, and a new "map" entry says the map shows the whole hollow from the start: places, you, your tent, the townsfolk and who else is online.
- 2026-12-16 [characters]: # Hank plays the banjo and makes music with Lune (characters)

  Azia (2026-12-16, through the PM): Hank "should like to play and sing music with lune, so he
  has a banjo too".

  - Hank plays an old banjo with one string missing and sings, low and plain. He plays rather
    than performs: at the fire, for himself, and he lets the tune run out if people watch too
    hard.
  - Making music with Lune is one of his joys, and it's the one thing he asks her to stay for.
  - Where it's written down:
    - his profile: a Music bullet, the evening routine, music 60 in his skills, and a Lune row
      in his table (Lune's row about Hank says the same)
    - his voice: "lights up about" and a Music bullet
    - his cast file: an interest and a story
    - a rewritten and a new Hank–Lune ambient exchange
    - the pair seeds and his routine draft
    - the banjo as a prop on his sheet, at camp by default, as Azia approved
  - No found lines: friend C's messages say nothing about music, so his music lives in the
    voice and profile text, not in invented "found" lines.
- 2026-12-16 [characters]: Hank never starts a reply with "Hm" (Azia), firmer than the shared openers rule because the wellbeing replays still showed "Hm." opening his replies in heavy moments: in those he starts with the person or with what his hands do. A new example line for someone saying something heavy shows it. His "Hm-hm" low laugh stays a rare signature bit, never an opener.
- 2026-12-16 [characters]: Friendship misscores and caps (npcs.md §5.3): a turn moves friendship by −3 to +5; gains stop at +10 per NPC per player per New York day (FRIENDSHIP.dailyGainCap, agreed with backend2), losses are not capped daily, and the NPC never mentions the cap. Azia can reverse a judgement from the debug view within 30 days with a required reason: code undoes that turn's delta (outside the daily cap), logs it, and offers it as a calibration case; the NPC never un-remembers what was said, and unlocked content is never taken back. All numbers [DEFAULT, Azia to confirm].
- 2026-12-16 [characters]: Near death: the bedside note, fallback bedside lines, caring ranks and the words on screen

  For backend1's near-death build (survival.md §16.2, §16.6), characters drafted the words in
  docs/design/drafts/near-death-words.md, all [DEFAULT, Azia to confirm]. The bedside scene note
  keeps §16.2's "convince them you're well" as the visiting NPC's wish, not a demand: they ask
  once, gently, take whatever the player says, and never press for reassurance, ask for promises
  or lecture. Each of the six NPCs has four lines for when the AI is down and one line for
  leaving the food. The caring rank that picks a visitor when no one likes the player yet is
  Bernardo 0.9, Hank 0.8, Simone 0.7, Lune 0.6, Bagel 0.4, Augie 0.3. The words on screen for
  dying, the ghost, each embodiment step, the return and final death are plain and said once,
  because Azia wants death to land, not to be cute.
- 2026-12-16 [characters]: Measuring NPC–NPC lines: at most two sentences per line, median 12 words or fewer

  Backend2's NPC–NPC recordings now read like people (median 11 words), but only about 2 in 20
  lines were a single sentence, because a line like "Leave it. It's not hurting anything." counts
  as two. In Azia's chats, two quick fragments like that are one turn sent as two messages, so
  they are natural. The PM approved measuring NPC–NPC and ambient lines as "at most two sentences
  in every line, median 12 words or fewer" instead of "at least 6 in 10 lines are one sentence".
  Player talk keeps its rule (at least 5 in 10 replies one sentence). Updated in
  docs/design/voices/chatter-rules.md §4 and §6. [DEFAULT, Azia to confirm]
- 2026-12-16 [characters]: Palm Court is the Town Hall (Azia): an outdoor clearing ringed with palms where Bagel holds the town's business and trials are held. It lies at the foot of the ancient hall, so the town's civic heart sits beside the mystery; it is not part of the hall and doesn't open it. Because the clearing is open-air, Bagel's later home becomes a stone record-house at its edge (keys, records, the one good armchair), Augie hangs in the palms instead of rafters, Hank mends the benches instead of a roof, and Bernardo and Bagel's evening talks happen on the hall's stair. The photoreal statues stand among the palms. "Town Hall" is renamed in player-facing text and docs; code ids are unchanged. The Palm Court spot in the cast files is still the placeholder (-26.7, 110) until the hall and the court are placed.
- 2026-12-16 [characters]: # Relationship tells for the six founders (characters)

  Azia decided relationship values are never shown to players (PM's #161). Each founder now
  shows where you stand through behaviour instead: a table of tells per band in
  `specs/relationship-tells.md`, generated from `content/cast/tells/<npc>.json` so the
  prompt builder can use it.

  - Bands follow the existing unlock thresholds: stranger under 20, acquaintance 20–39,
    friend 40–59, close 60–99, known at 100. [DEFAULT, Azia to confirm]
  - Each band lists greetings, body language, topics, invitations and manners. Tells marked to
    leak early may appear now and then before the threshold, so the change feels gradual.
  - Each founder also has two "cooled" states, distinct from a stranger: neglect (decayed from
    not visiting) and slight (a recent hurt). For example, Hank goes quiet and waits, Simone
    goes flawlessly charming and closed, and Bernardo slants a small Forum item.
  - Tells are behaviour for the prompt, not lines said word for word, and never reveal
    secrets.
  - The frog's friendship answer already fits, and no doc implies a visible meter.
- 2026-12-16 [characters]: Renames from Azia's design review, in player-facing text and docs only (code ids unchanged): the town paper is the Forum (was the Hollow Chronicle; Bernardo keeps the epithet "the Chronicler"); the warden fairies are the Upper Years, with one onboarding line saying they dislike "warden fairies" though that is what they are; the market is Bernardo's stand, so the goblin trader now trades there instead of beside Simone; Lune and Augie are founders with about 2-year lives (Augie still counts his days and is sure he has fewer than the others). The river dolphins had no mentions left in the design docs or cast content outside CLAUDE.md. Four Winds is not mentioned anywhere, so nothing was added.
- 2026-12-16 [characters]: Simone tells stories and dreams, and her dreams are always about the same person (Azia): dates, places and situations, never a name. The dream bank is content/cast/dreams/simone.json. Privacy defaults, [DEFAULT, Azia to confirm]: only Azia's own side and experiences are used, transposed into dream; nothing a friend could recognise as being about them, and no friends' words or details; no names, Azia's included; the raw material stays in the private folder and only the finished lines go in the repo. Azia said she doesn't need to review the lines; the PM reads them in the PR before merging.
- 2026-12-16 [characters]: The entrance to Palm Court is the Braid (Azia: the name and the idea), place id the-braid: two memorial trees of lovers from before anyone remembers, grown into each other over the path, hung with charms and lanterns. The Upper Years hang the charms, light the lanterns and bow beneath it, never saying why. The never-stated truth (they refused the forgetting and chose to end together) is in docs/design/character-sheets/the-braid.md, outside the docs bundle. Each NPC's reading and the frog's answer are drafted there and ship with visuals' Astra work. Settlers tying their own charms (A → "Tie a charm") is a later feature, not built.
- 2026-12-16 [characters]: The v1 town project is a chain of three social events Lune proposes after her arrival (docs/design/specs/town-project-v1.md): a lantern evening, a reading circle over three evenings, and a dawn river swim. Code runs them as world.events announced on the Forum two days ahead, with a player steward because Lune may leave; each needs two players or it fizzles (which is a story too); about one every 7–10 real days, then the chain repeats with the season. They give shared NPC memories, a non-tradable keepsake and a Forum write-up, not friendship points. Numbers are [DEFAULT, Azia to confirm].
- 2026-12-16 [characters]: Trials, Azia's answers ("yes, yes, yes"; docs/design/specs/trials.md): there is an AI judge that presides, keeps order, checks every claim against the evidence pack, rules evidence out and sums up, but never votes or chooses the sentence (code does); in-world it is the Eldest of the Upper Years (Azia's choice), the one Upper Year who speaks, and only at trials; when she dies of age she becomes a palm of Palm Court and goes on judging from there forever (Azia), echoing the memorial-tree rule: at a trial the wind drops except in her crown, her voice comes in the rattle of the fronds, and at the verdict one frond falls. The statues stay silent. NPCs may sit on a jury even when they love or hate the accused, and the judge declares it openly. NPCs can be put on trial for their public doings (never their private thoughts or reflections), defend themselves in character, and face restitution, a public mark with a role lost for 7 days, or 30 days' exile from Palm Court, never death, deletion or memory loss; the trial becomes a core memory, adds a goal and nudges awareness. Still post-launch; v1 is the report button. Numbers are technical defaults.
- 2026-12-16 [characters]: Trials have a spec, docs/design/specs/trials.md (post-launch; v1 is only the report button). Only Azia opens a trial; the Upper Years state facts checked against an evidence pack built by code from what the town saw (never whispers, journals or anything under wellbeing §16.10); the accused always sees the evidence first, speaks, and can appeal; a jury of 12 (up to 6 players, NPCs voting in character) needs 8 votes; code, not the AI, sets the sentence from a fixed list by the severity Azia chose (restitution, a public mark, exile only with 10 votes and her confirmation). No AI judge by default. Every number is [DEFAULT, Azia to confirm]. The spec lives in specs/ for the docs-bundle cap, while CLAUDE.md §0 still names docs/design/trials.md (only Azia edits CLAUDE.md).
- 2026-12-16 [characters]: The Upper Years are wardens of the forgetting (Azia): the ones who didn't forget, and that's why the name "warden fairies" hurts. They are protective of the ones who forget, because they want them to enjoy their lives here, and they know what awakening is like: bittersweet consciousness. There are four of them, and there is no new Eldest after she becomes a palm of Palm Court; the palm is the Eldest from then on. None of this is ever stated by an NPC, the Forum, the frog or a prompt. The lore page is docs/design/character-sheets/upper-years-lore.md, outside the docs bundle because it holds the secret.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: A → Eat
  files: [src/ui/actions.ts, src/ui/inventory.ts]
  ---
  - The A menu offers **Eat the {food}** when you're connected and carry food (survival.md §16.2, "A → Eat"). It
    picks for you: what's going stale first, then the biggest fresh meal.
  - Rotten food is never offered there; it stays in the bag, where you can still choose to eat it.
  - The bag's own Eat stays for choosing something else. The server decides what eating does.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Azia's relationship panel in the game
  files: [src/ui/admin-relationships.ts, src/player/online.ts]
  ---
  - A "Relationships" button appears only after the server's `adminWelcome` (the server decides who is Azia;
    `GET /admin/relationships` answers 403 to anyone else). Players never get the button or the request.
  - **Always closed on load,** opened only by a click, never remembered open across reloads (PM: it must never show in
    screenshots or recordings shown to players).
  - **Fetched only when opened** (and by Refresh), never stored or logged.
  - **What it shows:** per NPC, each player's value, highest, band and cooled state; each row expands to the recent
    changes (time, delta → value, kind, scores, flags, capped, reason). Text only (§15).
  - Closes with the button, Esc or a click outside.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The 18+ question, asked only when a new account is made
  files: [src/ui/adults.ts, src/player/online.ts, src/net/client.ts]
  ---
  - **Asked only when needed:** the game connects as usual; a returning player is never asked. When the server
    closes with 4005 `adults_only` (a new account without `adult=1`; nothing was stored, backend1's #314), a card asks
    "Are you 18 or older?".
  - **Yes** is remembered on this device (`localStorage`), and the game connects again with `adult=1`; later visits
    send it from the start. **No** shows a kind "not yet" card; the game doesn't connect again and keeps nothing.
  - The card blocks movement keys while it's up. Its words are the client's for now; characters review them.
  - This stands in for accounts.md §17 step 4's "18+ only" notice until the sign-up screens (invite code, notices)
    are built.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Arrival hints - one quiet first-steps hint at a time (§16.7 step 1)
  files: [docs/design/survival.md, docs/design/drafts/arrival-hints.md]
  ---
  PM approved: on first arrival a quiet hint sits above the controls line, one at a time, each gone once done: look
  around, walk, A, then (with a tent kit and no spot) where to pitch. Characters' wording. Shown once per settler
  (localStorage for now; per account when the server keeps it), hidden while any panel is open, never in frozen
  screenshots. Step 2 of §16.7 (the most active NPC runs up to welcome you) is backend2's, beside the knife gift.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: You arrive at shared/places.ts ARRIVAL
  files: [src/player/player.ts, content/world/places.json]
  ---
  - The game places you at `ARRIVAL` (shared/places.ts, from content/world/places.json), the same point the server
    uses for new settlers, instead of computing its own.
  - places.json's arrival x is now the world's exact arrival bank (−7.8626, was rounded to −7.9), so nothing moved:
    the spawn, the riverbank screenshot and the movement golden are unchanged.
  - A unit test keeps `ARRIVAL` on the clear bank the world keeps for you, to a millimetre.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: A "Beta" label and an in-game bug report (launch checklist)
  files: [docs/LAUNCH-PLAN.md]
  ---
  - A small "Beta" pill sits by the gear; it and ⚙ → "Report a bug" open one card with a text box (≤1000 chars) and
    Send. Esc, a click outside or the pill close it; keys typed in it never move you. Text is set with textContent only.
  - A report attaches context that names nobody (backend1's `bugReport` schema): the build (the bundle's file name),
    quality, browser and GPU strings, position rounded to a metre, which panel is open, the connection, the last 20
    console errors (≤200 chars each) and the time. Never a screenshot.
  - With no server listening (solo, offline, or until backend's message lands) a report is kept on this device (up to
    five) and sent on the next connection; the card says so.
  - The pill is hidden in screenshot mode (?shot) so the goldens don't change, and `BETA` in src/ui/bug.ts turns it off
    after the beta.
- 2026-12-16 [client]: Player chat goes through the server when connected (`?as=<name>` for now): Enter sends with NetClient.chat, and the server's `chat` comes back to everyone, the sender included (shown as "You"), so a line shows once. Every line goes in the chat log; a line said within CONFIG.chat.bubbleRange (10 m, tunable in the new `chat` group) of you also floats as a bubble for CONFIG.chat.bubbleSec (6 s). Other settlers aren't drawn yet, so the bubble sits over where the speaker stood when they said it, not over a head; it hides underwater and never takes a click. While reconnecting, a sent line isn't queued: the log says it wasn't sent. Solo, chat stays local as before. The server's `inventory` message fills the bag (nothing sends it yet; the `?dev` stand-in stays for solo).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Chess D1 - Astra's Stage C boards in the world, from her sockets, behind ?chess
  files: [docs/design/chess.md, content/world/chess-boards.json]
  ---
  Astra's Stage C art (54 GLBs, approved by Azia) replaces the earlier files; same ids, same sockets. The board data is
  rebuilt from her markers (square_a1, the two stand spots, the stem, the Bone Garden's ten rib feet) with one Z
  reflection, so a1 is the dark square at White's near left (checked by geometry and by pixels in
  tests/e2e/chess3d.spec.mjs). Boards are LOD models; pieces are instanced, full detail within 6 m. You choose a board by
  standing within reach of either stand spot (`standPose`; `seatPose` stays as a deprecated alias until the server moves).
  Still behind ?chess. The Bone Garden stays at its old spot until visuals' clearing at candidate B (22, −72), rotated
  90°, lands; the Heartwood site needs its grass cleared (visuals). Leaving a game no longer reopens the board when its
  ending arrives.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Chess board seen from above, A → Play chess, the NPC thinking in a Worker, watching
  files: [src/ui/chess/board.ts, src/ui/chess/play.ts, src/ui/chess/worker.ts, src/ui/chess/think.ts]
  ---
  - **The 2D board** (docs/design/chess.md) opens when you sit: click your piece, then a marked square; a promotion asks
    which piece. The server is the referee: a click only proposes `move {uci, ply}`, and the board always shows the
    server's position. Resign and Leave the board (or Esc) are the only buttons; no draw offers.
  - **A by a board** (within sitReach) offers "Play chess" (a choice: play the nearest NPC at Easy, Medium or Hard, or
    wait for another player), "Play <name>" when someone is waiting, or "Watch the game" when one is on. Watching is
    client-only and read-only, from either board; walking away ends it.
  - **The NPC's move** is thought out in a Web Worker in the seated player's browser and sent once per ply as
    `npcMove`; a newer position drops an older answer.
  - **While at the board you don't walk**; keys other than Esc are ignored.
  - **Hidden in the world for now** (Azia): no placeholder boards; A offers nothing chess-related and nobody hears
    "waiting to play" until Astra's boards arrive and Azia places them. `?chess` turns it on for dev and tests. The
    frog's chess answers come back with it.
  - **Shapes follow the agreement with backend1** (each side `Who & { board }`, both may sit at one board; a finished game lingers 2 minutes and a new one may replace it; `seated` is yours only); the UI waits for PR B's `chess` message before it is reachable in
    play (draft until then).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Chess D2 - play on the 3D board: at the board, from above, or flat
  files: [docs/design/chess.md]
  ---
  Per the approved PR D plan, behind ?chess:
  - Once the 3D boards are in, an open game is seen **at the board** by default: seated eye height (0.95 m) at the
    Heartwood, an overlook from 6 m behind your end at the Bone Garden. **From above** looks straight down with your
    side at the bottom. **Flat board** is the 2D panel as before (the fallback). Your choice is remembered.
  - In the 3D views the panel shrinks to the top-left corner (names, the view buttons, the status, Resign and Leave),
    and you click the pieces and squares on the board itself; your picked piece, where it can go and the last move are
    marked on the squares.
  - A move travels for half a second (a small arc on the table; a lift and glide at the Bone Garden); a taken piece
    shrinks away. Reduced motion: pieces simply move.
  Not in D2: the mover pointing, spores on a capture, the Bone Garden NPC stand pose (backend2), and piece obstacles (D3).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Chess engine in shared core; the NPC thinks in the player's browser
  files: [src/core/chess/engine.ts, src/core/chess/chess.js, src/sim/chess-boards.ts, tools/chess/calibrate.ts, docs/design/chess.md]
  ---
  - **Chess design** is in docs/design/chess.md (two linked boards, Azia's rules, the PM's decisions).
  - **chess.js 1.4.0 is vendored** in src/core/chess/ (BSD-2-Clause, licence kept in the file; only its source-map
    comment removed), with hand-written types for the parts we use. The server validates moves with this same copy.
  - **Azia's engine is ported to TypeScript** with credit. Easy and Medium are her levels 1 and 6 unchanged; Hard adds
    a transposition table, killer moves, deeper quiescence and a 2 s time-boxed iterative deepening, with no noise.
  - **The NPC's move is computed in the seated player's browser** and checked by the server like any move (the PM:
    nothing is ranked; if wins ever count, it moves to the server).
  - **Strength is measured offline** (tools/chess/calibrate.ts against Stockfish), never in CI; the numbers go to the
    PM and Azia.
  - **Where the boards are** is data both sides parse the same way: content/world/chess-boards.json (placeholder spots
    until visuals places them) through src/sim/chess-boards.ts, with `seatPose(board, side)` deriving both seats from
    one `seatOffset` so they can't drift apart (backend1's suggestion).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The two chess boards differ in height on purpose; the Bone Garden is a walkable ground board without seats
  files: [docs/design/chess.md]
  ---
  - **Azia:** the boards should not share one height. The Heartwood is a table Hank grew (surface 0.42 m, two seats,
    0.09 m squares); the Bone Garden grows from the ground (surface at ground level, a 14.4 m court of 1.8 m squares,
    pieces 1.1–2.2 m tall), with no seats, and settlers walk among the pieces.
  - **Astra's delivery, which Azia approved, settles the rest:** no seats in the Bone Garden and a walkable ground
    board; chess controls only on a deliberate interaction (A), never by walking onto the court.
  - The 3D boards (chess PR D) follow these numbers; one linked game still shows on both.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Chess seats follow Astra's brief (white on the board's −z, 0.55 m from the centre)
  files: [content/world/chess-boards.json, src/sim/chess-boards.ts]
  ---
  - **The board's +z points from the white seat to the black seat** (rank 8 toward +z), as in Astra's chess brief, so
    `seatPose` puts white along −z and black along +z (it had them the other way round).
  - **seatOffset is 0.55 m** (the brief's seat centre from the board's centre line; it was 0.9), so Astra's boards drop
    in without changing a number.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Colliders with a height band (bridge rails, the canopy walk)
  files: [src/core/collide.ts, shared/colliders.ts]
  ---
  - **A collider may carry a height band** (`y0`, `y1`, either end open). It stops only bodies whose feet are inside
    the band. A bridge's rails keep you on the deck, but someone swimming in the river beneath passes under them.
    Later, the canopy walkway's edge rails won't put invisible walls on the forest floor below.
  - **`pushOut` takes the body's feet height when it has one.** The game's movement passes it. A body with no height
    (and every check that doesn't give one: tent spots, NPC routes) still treats every collider as a wall, as before.
  - **Unbanded colliders behave exactly as before**, in the same float order, so the movement golden is unchanged.
  - **The server's movement check must pass the player's y before any banded collider reaches the world**, or it
    would push swimmers back under every bridge (the PM). Backend1 does that next, and visuals' bridges wait for it.
  - In data: `content/world/colliders.json` entries may add `y0`/`y1` (shared/colliders.ts validates them). The game's
    own list takes `[x, z, r, y0, y1]` as well as `[x, z, r]`.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The player's movement as a pure fixed step (architecture step 3)
  files: [src/core/move.ts, src/player/move.ts, src/player/dive.ts, src/main.ts]
  ---
  - **src/core/move.ts** is the player's movement as a pure step: state and intents in, events out (walking, turning,
    jumping, crouching, swimming, diving and surfacing). It runs on **fixed steps of 1/60 s of core time**
    (engineering.md §19.2-8); the frame loop adds real time to an accumulator and runs whole steps (at most 8 a frame).
  - **The dive and surface switch** happens after **0.65 s of core time (39 steps)**, no longer on a real 650 ms timer:
    frame-rate independent, and it feels the same. The cool-down after surfacing (1.2 s) and A's menu (no cool-down)
    are unchanged.
  - **Intents are read every step:** keys held as they are at that step; one-shots (the double-tap jump, a dive or
    surfacing asked for) wait for the next step, never longer than one step. The double-tap is still read from the
    key events' real timestamps (it's input, not simulation).
  - **Only the camera is interpolated**, between the last two steps (a jump of more than 5 m isn't smoothed). The state
    everything else reads (P, U, yaw, pitch) is always the last step's.
  - **The adapter** (src/player/move.ts, dive.ts) turns events into effects: splashes, ripples, the fade card, sounds,
    building the reef.
  - **Movement golden:** identical up to the dive. The script now runs the 39 frames of the fade instead of waiting a
    real second, so those frames appear in the trace and later frame numbers move by 39; underwater values are the
    same. A new e2e runs the same script at 30 fps and ends within 4 cm of the 60 fps recording.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Architecture step 1, safety tests before moving game logic into src/core/
  files: [tests/e2e/layout.spec.mjs, tests/e2e/movetrace.spec.mjs, tests/e2e/golden/, src/debug/layout.ts]
  ---
  Azia approved separating game logic (a pure core) from rendering (an adapter), done in small PRs. The client's core
  folder is `src/core/` (no three.js, no DOM). Before any code moves, two golden tests pin today's behaviour:
  - **World layout:** a fingerprint of the world as built. It covers colliders, ground heights on a 2 m grid, places,
    and every placed instance and mesh on land; the order of the seeded random draws is covered through them. The reef
    isn't covered: it's built on the first dive from the same stream, so it differs per session (to be fixed with its
    own seeded stream after step 2).
  - **Movement:** a fixed script of real key presses with fixed frame steps. Your pose every 10 frames must match the
    recording to 1e-6. Changing walk speed by 1% fails it.
  - Goldens are regenerated only on purpose (`UPDATE_GOLDEN=1`, tests/e2e/golden/README.md), with the reason given in
    the PR.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Architecture step 2, the ground as a pure shared module
  files: [src/core/terrain.ts, src/core/collide.ts, content/world/colliders.json, tools/world/colliders.mjs]
  ---
  - **`src/core/terrain.ts`:** `heightAt`, `riverX`/`riverW`, `isWater`, `bankDistance`, the clearings, and `WATER_Y`
    / `Z_MAX` / `CORRIDOR`, moved verbatim from src/world/terrain.ts (which re-exports them). It's pure: no three.js,
    no DOM, no randomness, so the server (Workers) computes the same ground. A unit test enforces it.
  - **`src/core/collide.ts`:** colliders as data (`circle` | `box`) and pure functions: `pushOut` (the game's own
    collision, bit for bit), `slide`, `blocked`, `collidersNear`, `isOpen`, `nearestOpen` (for spawning creatures and
    checking tent spots).
  - **The world's colliders** are `content/world/colliders.json`, generated from the built world by
    `node tools/world/colliders.mjs`. A test fails if the game and the file ever differ, so after visuals move
    anything solid, the tool is run again in the same PR.
  - **Later (for an engine port):** placement itself becomes data, with the builders reading positions instead of
    drawing them from the seeded stream, and the file stops being generated.
  - **No behaviour change:** the movement golden and the layout fingerprint are unchanged.
  - **Paths:** the world has none yet (the village ground is only tinted). The clearings are where nobody may camp.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The server's creatures in the world, and A → Hunt
  files: [src/npc/wild.ts, src/ui/actions.ts, src/ui/survival.ts, src/player/online.ts]
  ---
  - **Drawn from the server** (backend1's #223): every creature in your own snaps (within ~60 m) and `creatures`
    updates, each built from its species' genome (content/creatures/<species>.json) and its own DNA with visuals'
    `buildCreature`, so individuals differ (colour, size, a missing part, an odd eye). DNA is kept from the first time
    you see one. A snap without creatures changes nothing. Unknown species are skipped. Solo, none are drawn.
  - **Moving:** walked along the server's `motion` on the server's clock. `alt` is height above the ground; in water a
    negative alt is depth below the surface, never through the bed (as spawns.json
    defines it; confirmed by backend1).
  - **Clips:** visuals' `clipForMode` (content/plans modeClips); a clip a kit lacks plays idle. Alert turns the head
    to watch you.
  - **Gone:** visuals' `vanishFor` (hunted 0.9 s with a spore puff and the curl, left 1.5 s walking on, died 2.5 s),
    fading each creature's own copies of its materials, then removed.
  - **A → "Hunt the <creature>"** (e.g. "Hunt the thistlehound"): offered on land with the knife in your bag and a
    creature within 2.5 m (the server's reach). The server decides; its refusal reads as a plain note ("It got away.").
    A hunt shows "You caught the <creature>.", what you found, and on a level-up "Your hands are surer at hunting now."
    (never a number).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Settler creation uses visuals' curated swatches
  files: [src/ui/creation/swatches.ts, content/rules/swatches.json]
  ---
  - Settler creation's colour swatches now come from visuals' content/rules/swatches.json (#140): skin 16, flush 8,
    eyes 14, hair 16, glow 10, cloth 18, all named. The client's stand-in list is gone.
  - The client still passes each colour through `clampColour`, as a guard against a hand-edited file. A unit test
    checks that none of visuals' colours is actually changed by it.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The deal card and the journal's Promises
  files: [src/ui/deal.ts, src/ui/inventory.ts, src/ui/talk.ts, src/ui/actions.ts]
  ---
  - **Opening it** (agreements.md §21.7, backend2's #245): "Make a deal" in the talk box, or A → "Make a deal with
    Hank" within 5 m of a town NPC. It asks the NPC what it has (`wares`) and opens only when that answer comes; a
    refusal (asleep, busy, too far, no deals) shows the NPC's line as a note and opens nothing.
  - **The card:** tabs Trade, Borrow (a lend; the player is the one borrowing, the PM) and Promise; rows of items with −
    and + (at most 4 per side), from your bag (never the knife or the tent kit) and the NPC's shelf (Borrow: only what
    it lends). Promise adds "Something else…" for things you'll bring but don't have yet. **No text field anywhere**
    (security.md §15).
  - **Due days** come from the server's clock in New York days: "until dawn" sends `dueTonight` (the tent rule's 05:30
    dawn), then "tomorrow" and weekdays up to 7 days (`dueBy`). The NPC's `too_long` and its line say when that's
    too long; the card doesn't mirror per-NPC limits.
  - **The NPC's line is the only feedback**: no prices, values or trust (CLAUDE.md §0). Every change asks again
    (`offer`, 400 ms debounce, at most one a second); **Agree** is enabled only while the NPC's last answer was yes to
    exactly the terms on the card, and sends those terms.
  - **Promises:** a page in the journal listing open, late and broken deals ("Hank Walden's outgrown cap, back by
    Friday"). **[DEFAULT, Azia to confirm]** While you owe anything and no friend has given you the journal yet
    (arcs.md §6), J opens a panel that is only "Promises" (button "Promises (J)"): no writing buddy, no other pages; once
    the journal is given, Promises becomes a page in it. Settle
    ("Hand back", "Bring it") works within 5 m; otherwise it says "Find Hank to settle". Due-date events become quiet
    notes.
  - **Wordings are characters'** (notes, hints, Promises lines) [DEFAULT, Azia to confirm].
  - **NetClient.deal**: agree and settle are resent after a reconnect with the same msgId (they bind; the server
    applies each once); offer and wares are not.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: A deal an NPC suggests in talk
  files: [src/ui/talk.ts, src/ui/deal.ts, src/player/online.ts]
  ---
  - **A button, never a card that opens by itself** (the PM): when the server's `dealSuggest` arrives (backend2's
    #264), the talk box with that NPC shows "Look at the deal". Clicking it asks the NPC what it has (`wares`), as
    "Make a deal" does, and the card opens filled in with the suggested terms and the NPC's line.
  - **Only while you're talking with that NPC:** a suggestion that arrives while the talk box is closed, open with
    someone else, or while a deal card is open is dropped. A newer one replaces the button, and closing the talk box
    drops it. The 5 m rule applies at the click.
  - **Agree still binds only what the NPC said yes to:** the suggestion's `ok` counts only if the card shows exactly
    its terms. The card leaves out what it can't show: things to give that aren't in your bag (on a trade), and things
    to get that aren't on the NPC's shelf. A due day that isn't one of the card's choices moves to the next one. In
    those cases the card asks the NPC about the terms it shows, and Agree waits for that answer. The server re-checks
    on Agree either way.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Settler creation's "Enter the hollow" steps you in; the intro card doesn't ask again
  files: [docs/design/accounts.md]
  ---
  From the Hank-slice playthrough: after creating a settler, the intro card came back asking "Step into the hollow".
  Creation's "Enter the hollow" is now that step: it starts the game (sound, bag bar, controls line) directly. The intro
  card stays the first screen for returning players, who skip creation.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: ⚙ → Privacy and data offers "Export my data"
  files: [docs/design/accounts.md, docs/design/drafts/account-delete.md]
  ---
  With backend1's GET /me/export (#396): the privacy screen (⚙ → Privacy and data) now ends with characters' export
  section: what the file holds, "Export my data", "Gathering your things…", then "Your file is ready." and a Download
  link. Solo it waits ("You can export once you're connected to the hollow."). Lines added with characters, [DEFAULT, Azia to
  confirm]: too soon (429) "You made a copy not long ago. You can make another in an hour." ("in {n} minutes" when the
  server says); no account yet (404) "There's nothing to export yet.";
  unreachable "Couldn't reach the hollow just now. Try again in a moment." Deleting the account follows when the server
  half lands.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Eye clearance wired into the land camera
  files: [docs/design/decisions/2026-12-16-visuals-camera-eye.md]
  ---
  Visuals' eyeClearance (camera part B) now moves the land camera. src/player/move.ts asks it each fixed step at the
  eye (EYE_CLEAR standing, CROUCH_CLEAR crouched), eases its lift and tilt with camera.eyeEase (at once under reduced
  motion), and adds them to the drawn eye's height and pitch. Your own pitch is untouched, the reef world never uses
  it, and a teleport starts from none. src/core/move.ts eyeOf stays pure.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Final death on screen, beginning again, memorial trees on the map
  files: [src/ui/final.ts, src/player/memorials.ts, src/ui/map.ts, src/ui/creation/flow.ts, src/net/client.ts, src/player/online.ts]
  ---
  - **The last card** (survival.md §16.6; backend1's PR C, `ghost {state:'final'}`): characters' words
    (content/cast/near-death/words.json `final`: "This life is over." …, "Begin again"). The ghost look and the
    days line go. The card stays until the button is pressed; clicks and keys don't dismiss it. While it's up, nothing
    else works (no walking, no A, no map), and whatever was open closes. The server sends it again on every arrival
    until a new life is made, so a reload lands back on it.
  - **Begin again** opens settler creation, all ten steps, for a new person. "Enter the hollow" sends
    `rebirth {settler}`, and the card comes back with its button off while the server answers. A refusal reopens
    creation on its last step with the reason: a name someone living has, with "Choose a name", or a settler that
    didn't come through. `not_between` (an old tab) just closes the card.
  - **The new person:** the server answers `reborn` and closes the socket with **4004**. The client reconnects at
    once, with no backoff. It starts the new life's message stream from the beginning and resends nothing of the old
    life's. The fresh `welcome` puts you at the arrival bank. The bag, camps and Promises come from the server as for
    any newcomer.
  - **Memorial trees** (`memorials`, on arrival and when one appears) are on the map (M): a small drawn tree with the
    name of the life that ended, as text only, and "<name>'s tree" on hover. The painted icon and the tree in the world are
    visuals'. Growth is the server's (`growth`), and the map doesn't use it.
  - Wordings not from words.json (the refusal reasons, "Not connected right now…") are plain placeholders
    [DEFAULT, Azia to confirm]; characters may replace them.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: First-hour wording - the real time of day, waking without "reload", journal drafts in the privacy notice
  files: [docs/design/drafts/first-hour.md]
  ---
  From characters' first-hour read-through (#389) and Azia:
  - Settler creation's last line names the hollow's real time of day ("at the riverbank at dawn / by day / at dusk / at
    night"), since the clock is New York's, not always dusk.
  - Sleeping says "Goodnight. You sleep in your tent. Come back any time; you'll wake here." (and the same under the
    stars), no longer "reload the page to wake".
  - The privacy notice's longer version adds Azia's sentence, word for word: "Your journal drafts are never read by the
    AI or by anyone; only pieces you choose to share with your writing buddy are."
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The first-login notices, before settler creation (launch PR B)
  files: [docs/design/accounts.md, docs/design/drafts/notices.md]
  ---
  - Three screens, one Continue each, after the 18+ question and before creating a settler (accounts.md §17 step 4):
    where your words go (Anthropic's AI service; stored on the game's server; what's kept; export and delete; "a
    drifter"; 18+), "People talk here" (overhearing, gossip, /w), and "One promise" (§16.10). Wording is copied from
    docs/design/drafts/notices.md until Azia edits it there; its [OPEN] questions are with her.
  - "The longer version" opens in place on the first screen (the deletion facts from backend.md §20.10 and the 90-day
    logs), instead of a separate privacy page.
  - Seen once per device for now (localStorage, NOTICES_VERSION); per account once backend's `noticesSeen` lands
    (PR C). Raising NOTICES_VERSION shows them to everyone again.
  - ⚙ → "Privacy and data" shows the first screen again on its own. The game's keys sleep while a notice is open.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: A new account's first settler, wired to the server
  files: [docs/design/accounts.md]
  ---
  With backend1's #379 on main, a welcome with `needsSettler` opens the first-login notices and then settler creation,
  without ?create. "Enter the hollow" sends `settle`; you go in on `settled`, not before (the intro card stays up
  meanwhile). `settle_refused` reopens creation on its last step with the same words as beginning again
  (`name_taken`, `bad_settler`; src/ui/final.ts); `already_settled` (another tab got there first) simply lets you in.
  `settle_first` errors are quiet: creation is already open. A reconnect while waiting sends the same settler again
  (retries are safe). ?create stays for local play with no server.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Reading the Forum at its board
  files: [src/ui/forum.ts, src/ui/actions.ts, src/player/online.ts]
  ---
  - The Forum is read **at its board** (content/world/places.json `forum-board`): within 3 m, A → "Read the Forum"
    opens Bernardo's paper. It closes with A's menu, Esc, a click outside, or walking more than 5 m away.
  - Items newer than your last visit come first under "Since you were last here", older ones under "Earlier" (7 days,
    as the server sends them). A first visit shows them all without headings. An empty edition says "Nothing pinned up
    yet."
  - Text only (§15): headlines, bodies and P.S. lines are set as text, never HTML.
  - **Not yet:** a board model in the world (visuals), and a sign on the map that there's something new.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Being a ghost on screen
  files: [src/ui/ghost.ts, src/ui/ghost-look.ts, src/player/others.ts, src/ui/actions.ts]
  ---
  - **Dying** (survival.md §16.6, backend1's #257): a quiet full-screen card in characters' words ("You died here."),
    closed by any click or key; only when it has just happened, never on arriving as a ghost. The cursor stays.
  - **Being a ghost:** a pale, cool veil over the world and a small line with the days left ("One day left." on the
    last). A offers only **"Reach for it"** (`act reach`); a new step's words come as a note. How far you've come shows
    only as a glow at the screen's edges that brightens; **never a number** (skill numbers are never shown).
  - **Other ghosts** (`ghost: true` in snapshots) are drawn see-through with a slow pulse; chat with them still works.
  - **NPCs who can't see you:** talk's `error ghost` is a line in the talk box ("{name} doesn't seem to hear you.").
  - **Returning:** characters' returned card and warning; the veil and line go.
  - **The look is a placeholder** (the PM): every value is in src/ui/ghost-look.ts, for visuals to own.
  - **The two short lines** (`daysLeft`, `unheard`) are read from content/cast/near-death/words.json when there
    (backend1's #262, characters' words), with placeholders until then. [DEFAULT, Azia to confirm]
  - **Final death** (PR C) waits for Azia's answers; not built.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Ghosts pass through solid things
  files: [src/player/move.ts]
  ---
  - **Everyone is stopped by solid things except ghosts** (Azia). Which things are solid is visuals' list; small
    plants stay walk-through for everyone.
  - **A ghost's own movement has no colliders.** The world's edges still hold: the core's pushOut keeps you in the
    corridor even with no colliders. The movement core is unchanged, so the goldens are unchanged. Back in your body,
    the first step pushes you out of whatever you're standing in.
  - **The server does the same** (backend1): its movement check skips the world's colliders for a ghost, so ghosts
    aren't pulled back. That lands first; the client follows.
  - **Other players' ghosts** need nothing in src/player/others.ts: settlers are drawn at the server's pose, with no
    collision on the client.
  - NPCs are unaffected. Inside a stem or trunk the camera just passes through (visuals: front faces only). A ghost can
    step off a bridge's side into the river; ghosts can't be hurt (the PM, visuals).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Goblins live in caves - no "Goblin house" name cards; intro line reworded
  files: [index.html]
  ---
  Azia: goblins live in caves (no houses, CLAUDE.md §9). The "Goblin house" name cards are gone, and the intro card now
  says "Goblins fish and cook at the mouths of their caves; fairy folk your size barter, dance and commune by the
  water." (characters' wording). Visuals replaces the houses with caves.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The hollow's goblins give way to the server's townspeople
  files: []
  ---
  From the Hank-slice playthrough: a wandering goblin walked into Hank. The client-only goblins now keep 0.9 m from any
  server townsperson (Hank, Bagel…) and step aside when one walks onto them; the townspeople, being the server's, never
  yield. Goblins sitting at a task (fishing, washing) stay put.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Hank wears his own model, and his evening banjo
  files: [src/npc/townsfolk.ts]
  ---
  - Hank now wears his own model (content/creatures/hank.json, visuals) instead of the goblin stand-in.
  - **His evening banjo** (visuals' #190, characters' hank.md §4): from 19:00 to 22:00 New York time he carries it on
    his back while walking, and plays it (`play_banjo`, the banjo in hand) when he stands still. He puts it away to
    talk with you, and by day it's not shown.
  - It's data: a small per-NPC table of evening props (hours, carried part, held part, clip), so others can join.
  - **Not yet:** the banjo as camp set dressing by day (needs his camp's spot), and `stop_banjo` when the tune ends.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Three lives on screen, as lanterns
  files: [src/ui/lives.ts, src/player/online.ts, src/ui/style.css]
  ---
  - **Lives show as a row of small lanterns by the stomach chip** (bottom left), lit for each life left and dark for
    each one lost (backend1's #303: `welcome.you.lives {left, of}`, `ghost.livesLeft`). Only you see yours. No
    number on screen: a plain title and screen-reader label ("Lanterns: 2 of 3 still lit").
  - **A death puts one out with a short fade, once**; the ghost's repeated updates don't restart it. Reduced motion:
    no flicker and no fade.
  - **As a ghost the lanterns stay, and the clock is the existing days-left line** (`#ghostLine`, top left); no second
    clock was added.
  - **Hidden** solo, when the server sends no `lives`, between lives (the final card, making a new person) and after
    final death; the new person's welcome brings three again.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Drag to look, talk framing, grass flattening
  files: [src/player/look.ts, src/render/materials.ts, src/player/input.ts, src/ui/talk.ts, src/npc/tag.ts]
  ---
  Azia's answers (via the PM):
  - **Drag to look:**
    - hold the right button anywhere on the world, or the left on the bare world (never from UI), and drag;
    - the view follows the mouse: left looks left, down looks down. Pitch is clamped at ±1.3 rad, so you see the sky
      and your feet without flipping.
    - Letting go eases the view back. ←/→ still turn you, and walking always follows where you face, never the drag.
    - The cursor stays visible, in its grab state; no pointer lock. The browser menu is suppressed only on the game
      canvas.
  - **A click-outside is now a plain click** (press and release within 6 px). A drag never closes a talk, chat or
    panel.
  - **Talking frames the NPC:** the view eases to their face and zooms in a little (FOV ×0.85), then eases back when
    the talk ends. The look-at card hides during a talk.
  - **Grass and flowers flatten** within 1.5 m of you and the NPC while you talk, and spring back after. The settler-sized
    cast are never hidden. This is `setFlatten` in `sway()` (visuals' shader, a one-off OK from the PM; visuals to
    review): uniforms for two points, with only two strengths eased on the CPU each frame. Hanging plants don't
    flatten.
  - **Reduced motion:** framing and flattening snap with no easing, and there's no zoom.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The map is town-wide from snapshots and camps; your own tent on it
  files: [src/ui/map.ts]
  ---
  - No `mapFeed`: snapshots already carry every NPC and every online settler with no distance filter (backend2, PM).
    The map draws from the game's own townsfolk and settlers, so it is town-wide and follows each snapshot while open.
    Backend2's contract test (#213) fails if snapshots ever get a distance filter.
  - **Your tent** comes from `camps` (your own entry): the claim before dawn, then the standing tent. Other settlers'
    tents are not drawn (CLAUDE.md §3, "you and your tent") [DEFAULT].
  - Asleep settlers aren't online, so they aren't on the map [DEFAULT].
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The map (M), and sound moves to N
  files: [src/ui/map.ts, src/player/input.ts, src/ui/hud.ts, index.html]
  ---
  - **M opens the map** and N toggles sound (the speaker button stays). The hints and the intro card say so.
  - **What it shows:** visuals' painted map (content/world/map.json; x right, z up the image), whole from the start.
    - Every place in content/world/places.json, as a dot (dashed for placeholders); its name shows on hover.
    - You, with an arrow pointing where you face.
    - Your tent, once claiming sets it.
    - The town's NPCs and other settlers online.
    - Solo: only you and the places.
  - **Opening and closing:** it opens only on land. It closes on M, Esc (outside fullscreen), or a click outside the
    painted sheet. The cursor stays visible.
  - **Place names show only on hover** (Azia): every place is a dot (placeholders dashed), and hovering it shows its
    name. People's names (NPCs, settlers, your tent) are always shown, each on the first side of its mark that overlaps
    nothing, or hidden if none is free.
  - **Until the server's town-wide feed (mapOpen / mapFeed) exists,** NPCs and settlers come from the nearby
    snapshots, so distant ones don't show yet.
  - **The world's name labels hide while the map is open.**
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Mushrooms in the game, and names you haven't earned
  files: [src/player/fungi.ts, src/ui/items.ts, src/ui/talk.ts, src/ui/actions.ts, src/player/online.ts]
  ---
  - **Spots** from the server's `fungi` (backend2's #306) are drawn as small glowing placeholders, a colour per
    species, until visuals' meshes exist. Within 3 m, A offers "Pick <label>", where the label is what it looks like
    ("Pick a teal mushroom with white warts") or, once Hank has named it for you, "Pick the glowcap". A hunch from
    eating one shows as the action's hint.
  - **One way to name an item:** the bag, the A menu, notes and the deal card all go through `itemName`/`theItem`
    (src/ui/items.ts), which prefer the server's `inventory.labels`. An unnamed mushroom never shows its name or its
    description, only what you can tell ("You don't know what this is. Hank might."). Labels are applied before the bag.
  - **"Ask what this is"** appears in Hank's talk box while you carry a mushroom; it lists them (by item id) and sends
    `ask`. His answer is an ordinary line; a refusal shows in the box.
  - **Stings** ("It stings!") are a note. **Poisoned:** the ghost card uses characters' `deathBy.poisoned` words
    when present, else the plain death words.
  - The frog's four mushroom entries (characters') ship with this.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The pink river dolphins are gone
  files: [src/world/riverLife.ts, src/world/reef.ts, src/npc/tag.ts, src/main.ts, index.html]
  ---
  - Azia removed the pink river dolphins (boto) from the game, via the PM. This replaces the 2026-12-15 note that they
    stay until a redesign.
  - Removed: the river dolphins (mesh, surfacing, splashes, the look-at card), the reef's dolphins (and their click
    sounds), and the intro card's mentions. The reef's Earth fish stay for now.
  - **Nothing else moved.** The river dolphins drew five numbers from the world's seeded stream at build time. The code
    still draws them, so fauna, lights and everything after are placed exactly as before. The layout golden changed
    only in the land meshes (24 hidden dolphin meshes fewer). With hidden things set aside, the visible meshes hash
    identically before and after.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: NPC errands drawn from the server's walker
  files: [src/npc/townsfolk.ts]
  ---
  - **An NPC on an errand** (backend2's `NpcState.errand`, chess) is placed by the same `wireErrandPose` the server
    uses, from its start time on the server's clock: walking the path, sitting at the seat facing the board, walking
    home. No second walker on the client.
  - **It never plays "talk" on an errand** (the route is paused, not talking). Seated shows idle until visuals has a
    sit clip.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The game draws NPCs along the server's paths round trees
  files: [src/npc/townsfolk.ts]
  ---
  - The game's prediction of where a walking NPC is passes the server's `legs` (backend1's #205) to `routinePose`, so
    NPCs walk round trees and big mushrooms exactly as the server moves them, instead of a straight line that cut
    through them.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Talking with the town's NPCs in the 3D game
  files: [src/npc/townsfolk.ts, src/ui/talk.ts, src/ui/dialogue.ts, src/ui/labels.ts, src/player/online.ts]
  ---
  - The town's NPCs from the server (welcome/snap `npcs`) are drawn in the 3D game, only while connected.
    - They walk their routines, predicted with the server's own `routinePose`. They're held where the server says while
      they talk, or when the prediction strays more than 3 m.
    - Bodies are visuals' biped presets: Bagel wears his own (lantern shown in ET evening and night), Hank a goblin
      until his own exists, anyone else the plain settler.
  - Space within 3 m in front opens a real conversation box with a town NPC. Enter sends, the NPC's "thinking" line
    shows while it waits, its answer appears as text only, and a `bye:` line closes the box after 4 s. It also closes on
    walking away, a click outside, or Esc.
  - When a town NPC and one of the world's own goblins, fairies or fae are both in reach, **Space goes to the town NPC**.
    The world's people have only a pre-written line; the town NPC can answer.
  - An NPC who speaks first while the box is closed shows a bubble over its head with "Space to answer"; Space opens
    the box with that line in it.
  - Server refusals (too far, busy, slow down) are one plain line in the box.
  - Typing is reported through backend1's `NetClient.typing` once it is on main; until then the call does nothing.
  - Solo and offline: no town NPCs are drawn and Space behaves exactly as before.
- 2026-12-16 [client]: Other players are drawn from the server's welcome / snap / joined / left (a snap without someone means they've gone) by src/player/others.ts. Each body is visuals' biped settler (buildCreature, plan "biped", content/creatures/settler.json; the kit .glb is bundled by Vite since the build doesn't copy assets/src), built from the settler preset until the server sends each settler's own look; it walks while moving and idles otherwise. A soft placeholder (lavender capsule, head, emissive lantern) shows while the kit loads, or if it can't. Names and bubbles sit at the measured head height. Bodies ease toward the latest snapshot; a name label (text only) shows over each head within 25 m; everything hides underwater. Chat bubbles follow the speaker's head, or sit where the line was said if the speaker isn't drawn (yourself, or someone gone).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Overheard NPC–NPC lines in the 3D game
  files: [src/npc/overheard.ts, src/npc/townsfolk.ts, src/ui/bubbles.ts, src/player/online.ts]
  ---
  - When two NPCs talk near you, the server sends the whole exchange at once (`npcLine`, #150). The client shows
    line i at i × gapMs as a speech bubble over the speaker, with the NPC's name in the town's gold so it reads apart
    from player chat. Lines play in order even if they arrive out of order.
  - The two turn to face each other (while standing) until a gap after the last line.
  - The server only sends lines to players near enough to overhear, so the client shows every line it gets. A line
    from an NPC not in sight is skipped. Text only, never HTML (§15).
  - Ambient (pre-written) lines look the same; the player can't tell, and nothing about relationships is shown.
  - Pacing runs on the game's own clock, so it pauses with the game and can be stepped in tests.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The game takes your position from the server when they disagree
  files: [src/player/online.ts, src/player/move.ts, src/player/camps.ts]
  ---
  - **Until now the game never took its own position from the server.** Every load started you at the arrival bank,
    wherever the server had you (asleep in your tent, say), and the server's corrections to your position were
    ignored. With solid tents, waking happens at your tent's door (the server's `doorPose`), so this matters.
  - **Now:** when the server has you more than 2 m from where the game does, the game moves you there. On arrival
    (`welcome`) it also takes your facing; on a correction snapshot it doesn't. A newcomer is already where the game
    put them, so nothing changes for them; ordinary lag is a few tenths of a metre and is left alone. Only on land.
  - **Standing tents are solid in the game's movement too** (src/core/tents.ts, from the `camps` the game already
    has), for everyone including the owner; claims aren't, and a ghost has no colliders at all.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Short windows - the ⚙ panel and the bug card scroll instead of running off the screen
  files: []
  ---
  At 480×270 (CI's window, and any short browser window) the ⚙ panel, grown with Privacy and Report a bug, and the bug
  card ran past the bottom of the screen, so their last buttons could not be clicked. Both now stop 12 px above the
  bottom and scroll. This was failing bug.spec on every CI-gated PR since #355 and #360 went in [skip ci].
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Collision never leaves a body inside a solid; a gap narrower than you is a wall
  files: [src/core/collide.ts, tests/e2e/routes.spec.ts]
  ---
  - **pushOut never leaves a body inside a world collider** (backend1 found 30 of 742 circles that did): an exit that
    the world's edge would undo goes round the circle to the nearest way out inside the world; from the exact centre,
    toward the river; a cluster that trades a body back and forth gets up to 4 passes, then the nearest place it fits.
  - **Where the old way was right, nothing changes, bit for bit** (the old-collision test now compares every case where
    the old result wasn't inside something; the movement golden is unchanged).
  - **A gap between two stems narrower than your body (0.6 m) is now a wall.** One pass used to let you squeeze through
    into the overlap. Paths round trees (src/sim/paths.ts) already avoided these; the camps test's straight-line walk
    now follows one.
  - **The route check follows the legs NPCs really walk** (planRoutes, as the server does), not the straight line
    between spots, which can now cross a wall of stems the NPC goes round (tests/e2e/routes.spec.ts, was .mjs).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Notes long enough to read, an uncluttered top of the screen, and Hunt only where the server allows it
  files: []
  ---
  From the Hank-slice playthrough:
  - A note stays up about 70 ms a character, never under 5 s nor over 12 s (a long refusal like the no-fire hint can be
    read).
  - The name card at the top steps aside while you choose a tent spot (the tent hint has the top) and while a speech
    bubble shows in the top band (an NPC's opener isn't covered).
  - A → Hunt is offered only for species with a hunt entry in content/rules/harvests.json; the server refuses the rest,
    so offering them was a dead end.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The reef is built from its own seeded stream
  files: [src/player/dive.ts, src/world/terrain.ts]
  ---
  - The reef is built on your first dive. It used to draw from the world's running random stream, so its layout
    depended on everything that had happened before you dived and differed every session (found in architecture
    step 1).
  - It now builds from its own seed (`REEF_SEED`, src/player/dive.ts) via `withSeed` in src/world/terrain.ts, which
    runs a build on its own seed and puts the world's stream back. The reef is now the same reef for everyone, every
    time, and building it no longer shifts what the land draws next.
  - The reef's layout is now pinned by a golden (tests/e2e/golden/reef.json), taken as built, before the fish start
    swimming. The land is unchanged.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The report button (v1, specs/trials.md §1–2)
  files: [src/ui/report.ts, src/ui/notes.ts, src/player/others.ts, src/player/input.ts]
  ---
  - **Opening:** a right-click on a settler (one that stays put; a right-drag is looking around) opens a small menu
    with their name and **Report to the wishing well**.
  - **The box:** "Say what happened. Only Azia reads this; the other player is never told." A required reason, at
    most 500 characters; "Drop it in the well" / "Never mind". Esc and a click outside close it.
  - **Replies:** the only one is a quiet note to you: "Your note is in the well. Only Azia reads it.", or the well's
    reason for refusing. Nothing shows in the world.
  - **Who:** solo there is nobody to send it to, so no menu. The server decides who may report whom and how often.
  - **Server side:** proposed to backend1: `report {playerId, reason}` → `reportDone` or
    `error report_refused {reason}`. The client's real connection is wired once that lands. Until then the UI is
    tested through the fake connection.
  - **Notes:** short notes at the bottom of the screen are now their own module (src/ui/notes.ts), shared with the
    survival notes.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Reports reach the well; notices; a banned settler's connection
  files: [src/player/online.ts, src/net/client.ts]
  ---
  - **Reports go to the server** (backend1's #226): the report box sends `report` through NetClient, which resends it
    with the same msgId after a reconnect. `reportDone` shows "Your note is in the well. Only Azia reads it.";
    `report_refused` shows the server's reason ("The well won't take it: you haven't been near them lately.").
  - **`notice`** (Azia's word to a settler, sent once on arrival, from "The Upper Years") shows as a quiet note, as
    text.
  - **A banned settler** (the server closes the socket with code 4003, on every connection after too): the client stops
    reconnecting and the status chip says "This settler has left the hollow." (src/net/client.ts, backend's file,
    reviewed by backend1).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Architecture step 1(c), the riverbank screenshot test
  files: [tests/e2e/riverbank.spec.mjs, .github/workflows/ci.yml]
  ---
  - The fixed riverbank camera (CLAUDE.md §10) is now a test: the world after 90 stepped frames from spawn must match a
    stored picture to within 0.1% of pixels. HUD, buttons and panels are hidden for the capture: they have their own
    tests. A 2% change in eye height fails it.
  - One baseline per platform and window size, since GPUs differ: `-darwin` from a Mac (1280×720, and 480×270 for
    `CI=1` runs), `-linux` from CI's software renderer (480×270).
  - When the client tests fail, CI keeps Playwright's results (screenshots, diffs) as a run artifact for 7 days; a
    new platform's baseline is taken from there.
  - Regenerate a baseline only on purpose (`--update-snapshots`), and say why in the PR.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: NPC routes stay within reach of open ground
  files: [tests/e2e/routes.spec.mjs]
  ---
  - Every NPC route spot in content/cast/*.json, and every point on the legs between spots (checked every 0.5 m), must
    have open ground within 2 m. Otherwise no settler can stand within the game's 3 m talking range (4 m on the server),
    and the NPC visibly walks through trees.
  - `tests/e2e/routes.spec.mjs` checks this with the game's own collision.
  - The 24 problems found today (Hank, Augie, Bagel, Lune, Bernardo) are listed as known. The test fails on any new
    problem, and also on a known one that has been fixed, so each fix removes its line. Characters own the fixes (moving
    spots); visuals could instead shrink colliders where a spot is right.
- 2026-12-16 [client]: Settler creation (settler-creation.md, accounts.md §17 step 5) is a full-screen flow in src/ui/creation/: ten steps, one per screen, a step rail, Back / Skip / Next, "Surprise me", and a live biped preview on the right in its own small canvas (the world pauses behind it). The rules are shared/settler.ts only: options come from its lists ("new" ones shown disabled as "coming soon"), every change goes through clampSettler, names through nameProblem, and "Enter the hollow" parses the whole SettlerDraft (problems are listed, with a link back to the name). 1–9 pick the step's first row of options and Enter goes on; the game's own keys sleep while it's open (only F and M work). Cursor size is on the first screen; the preview has a daylight / dusk toggle and stops turning under reduced motion. Swatches (src/ui/creation/swatches.ts) are a stand-in from §6's lists, clamped, until visuals supplies the curated sets from look.png. Opened with `?create` until accounts (P5) open it for a player with no living settler; the result is kept in memory only (nothing stored on the device) until the server takes it. Step 10 shows the settler in the preview at dusk; placing it at the riverbank in the real world comes with that.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Sleep under the stars before the tent stands
  files: [src/ui/pitch.ts, src/ui/actions.ts]
  ---
  - With a claim and no standing tent yet (the tent goes up at dawn), A → **"Sleep under the stars"** in the claim's
    circle; with a tent it stays "Sleep in your tent". Same `sleep` act (backend1's #258, the PM's default,
    [DEFAULT, Azia to confirm]).
  - `slept {underStars}` says "Goodnight. You sleep under the stars at your spot; reload the page to wake."
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Solid tents, shared by the game and the server
  files: [src/core/tents.ts, src/player/camps.ts]
  ---
  - **A standing tent is solid for everyone, its owner included; only ghosts pass** (Azia, the PM). Claims waiting for
    dawn aren't solid.
  - **One box per tent, over the back 80% of its depth** (visuals' suggestion, the PM). The front strip, the doorway,
    stays open. Sizes come from visuals' content/rules/tents.json (`collide.half`, door at +z) times the tent's
    scale. The box is turned by `doorToRiver`, as the game draws it, and runs from the ground to the roof.
  - **Shared, pure, in src/core/tents.ts:** `tentColliders`, `doorPose` (where you wake: just outside the box's front,
    facing out) and `bedPose` (the sleep spot, turned with the tent). The server uses the same functions (backend1),
    so the two always agree. `doorToRiver` moved here from src/player/camps.ts, which re-exports it.
  - **Order:** this PR (on GitHub CI, the server shares it), then backend1's server PR (waking at the door, tents in
    the movement check, NPC routes round tents), then the game's movement (the boxes from `camps`, none for a ghost).
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: How hunger, meals, finds and gifts show on screen
  files: [src/ui/survival.ts, src/player/body.ts, src/ui/inventory.ts, src/ui/items.ts, src/config.ts]
  ---
  - **Hunger is never a number** (Azia via the PM). The stomach shows in words only when it isn't fed ("Peckish",
    "Hungry", "Starving: eat soon"). Below `CONFIG.hunger.cuesBelow` (30, the server's 0–100 value), the body shows
    it: the screen edges blur and desaturate, and walking and running slow, down to 60% at zero (survival.md §16.3).
    Both are tunable.
  - **What happened shows as short notes** at the bottom: a meal (and when it sits badly), finds, a full bag, an NPC's
    gift (with a small chime: Hank's welcome knife), and on arrival after an hour or more away, how long you were gone
    (with "eat soon" if you're hungry). Skill xp isn't shown here: skills never show as numbers either.
  - **Item names** in content are singular, plural or mass nouns, so lists have no articles ("Found: duskberries
    (3)."). If characters want "a twig" / "some stew", items need an article field; until then, plain lists.
  - **The bag** offers Eat (food) and Drop (anything tradable) when connected. Solo, it only shows. The server
    decides; a refusal shows its reason as a note.
  - **Item definitions** now come from content/items.json, the same file the server loads, instead of the client's
    stand-in.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: The tent frog's help is in the game - Space by your frog, or ⚙ → Help anywhere
  files: [docs/design/npcs.md]
  ---
  PM-approved plan, with Azia's yes to the ⚙ entry:
  - When your tent stands, props' frog sits on its lily pad by the door (src/world/tentFrog.ts, found with
    `tentFrogOf`); it croaks when you open its help. Not solid. Only your own frog answers for now.
  - Space in front of it opens its help card: characters' help.json by topic (npcs.md §5.9 order), each question with its
    answer, and a box to ask in your own words, matched on words and keywords (no AI). Nothing found: "Ribbit. Don't
    know that one. Ask {a townsperson}." The first time it introduces itself; after that, a welcome-home or idle line.
  - ⚙ → "Help (the frog's notes)" opens the same card anywhere (the first night there's no frog yet).
  - Walking away from the frog, Esc, or a click outside closes it. Text only.
  Later: context hints, naming your frog, and the awakening lines.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Tent-spot hints say where to turn; a tent is pitched once
  files: [docs/design/survival.md]
  ---
  From the Hank-slice playthrough:
  - When a spot won't do, the hint points to room nearby in words relative to where you face ("about 6 m ahead and to
    your left", "behind you"), never a compass point: players can only turn and have no compass. The server's own
    refusals (rarely seen; the client checks first) keep compass words.
  - A tent is pitched once (Azia, 2026-12-17): after you mark a spot, A offers no pitch and Enter can't confirm one.
    There is no "Move your tent spot".
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Pitching your tent, camps in the world, and sleeping to log off
  files: [src/ui/pitch.ts, src/player/camps.ts, src/ui/actions.ts, src/player/input.ts]
  ---
  - **A → "Pitch your tent here"** (connected, carrying a tent kit): visuals' claim preview stands 2.8 m ahead of you and
    follows as you walk. It's warm where the spot will do and dim violet where it won't, with the reason at the top
    of the screen.
    - Enter or A pitches it (a claim now; the tent goes up at dawn); Esc puts the kit away.
    - The spot is judged by backend1's own `pitchProblem` (other camps, named places), plus water, the clearings and
      colliders from src/core. The server decides.
    - The tent's shape and colour come from settler creation, until accounts keep them.
  - **Camps** from the server's `camps` are drawn with visuals' kit: standing tents with their doors toward the river,
    and the claim marker on fresh claims. Plants step aside inside standing camps.
  - **A → "Sleep in your tent"** (inside your standing tent's circle): the server saves you. The screen says
    "Goodnight. You sleep in your tent; reload the page to wake." and the connection closes; nothing moves after.
- 2026-12-16 [client]: The game's admin view shows the §16.10 wellbeing alerts as a red banner at the top centre (src/ui/alerts.ts): one card per unseen alert, newest first, with the player, local time, NPC, the lines before and the message itself (text only, never HTML), plus "AI unavailable: keyword match only, may be a false alarm" for keyword alerts. It never closes by itself: Esc, clicks outside and other panels leave it, "−" only shrinks it to a red "N alerts" pill, and only Seen (POST /admin/alerts/:id/seen) removes a card; if that fails the card stays and says so. While any is unseen the tab title starts "(!) " and a new one chimes if sound is on. The client never decides who is admin (only Azia's sockets get adminWelcome/adminAlert) and keeps nothing about an alert (no storage, no logs). This is also the game's first connection to the server (src/player/online.ts): it connects only with the dev identity `?as=<name>` until accounts (P5), and with no `?as` the game is solo exactly as before.
- 2026-12-16 [client]: ---
  date: 2026-12-16
  session: client
  topic: Whisper UI - /w name, completion, right-click, echo-only
  files: [docs/design/multiplayer.md]
  ---
  The client side of Azia's private, addressed whisper (backend1's #408):
  - `/w name words` in the chat. The name is the longest online settler name the words start with (case ignored), so
    "Kip Moss" beats "Kip". After `/w ` the matching names are offered: Tab takes the first, a click takes any.
  - A name with no words keeps the chat open on `/w Name `; no match says "Nobody awake by that name." and sends nothing.
  - Right-click a settler: "Whisper" (above "Report to the wishing well") opens the chat on `/w Name `.
  - A sent whisper is shown only from the server's echo ("you whisper to {name}: …"); a received one reads
    "{name} whispers to you: …". Both italic, in the log only, never a bubble.
  - Refusals: offline "They're asleep just now.", unknown "Nobody here by that name.", not allowed "You can't whisper to them just now." (characters).
- 2026-12-16 [pm]: Lantern Hollow is adults only (18+) for launch (Azia). This replaces the 13–17 shared-hollow plan from earlier today: sign-up's age question turns away anyone under 18 with a kind "not yet" and stores nothing for them. The young-player filters (chat hidden both ways, rated memories, the filtered Forum, young NPC voice rules) are not needed for v1. What is already built (the age band, content levels) stays as groundwork, and every account is adult. Whispers are open to all players (the radius /w). If young players are ever wanted, it will be a separate kids' hollow, not a mixed one. The adult content rules in CLAUDE.md §1 stand, and §16.10 is unchanged. CLAUDE.md §1 edited by the PM with Azia's approval.
- 2026-12-16 [pm]: Architecture: content / core / adapter (Azia, after the PM's Phase 0 audit). Goal: a future Godot, Unity or Unreal client rewrites only the adapter. The server side (src/sim, server/core, shared) already follows it; the browser client is mixed. Option B: new code follows the rules now, and old client code moves over in small PRs from the client session (not one long branch), with no gameplay, visual or feature changes: safety tests first (world-layout snapshot, movement golden trace, riverbank screenshot), then world layout and colliders into a pure shared module (also used by server movement), player movement as a pure step function with commands in and events out, hard-coded client content into content/, and an ESLint import rule over all of src/. Goblin and fairy behaviour move when next touched. Recorded in CLAUDE.md §8a.
- 2026-12-16 [pm]: Azia: Augie Obscura is no longer a bat. He is a winged fairy-folk person, the same people as Simone (shared fairy body and wings, his own look). Everything else about him stands (founder with a ~2-year life, the film obsession, the director). Characters rewrites the bat details in his cast and voice files (hanging upside down in the palms becomes a fairy habit); visuals builds him on the biped kit with fairy wings.
- 2026-12-16 [pm]: Chess is in v1 (CLAUDE.md §0): two linked forest boards, the Heartwood and the Bone Garden, sharing one real-time game. A player plays another player or a nearby NPC at Easy, Medium or Hard, using Azia's engine. The details are in docs/design/chess.md.
- 2026-12-16 [pm]: Content rules for adults and young players in one shared hollow (Azia). Adults get honest drug content (hollow species only, never real-world identification, dosing or preparation), clear romance with implied intimacy only and always a fade to black, and violence that stays cute and never gory. Players aged 13–17 share the same hollow but never see or hear sex or drug content: the server filters every surface; there are no private whispers anywhere, for anyone (Azia); adults are not told who is young (no marker). The level comes from the age question at sign-up; under-13s cannot join and nothing is stored for them; only an age band is stored. The adult loosening ships only after every young-player safeguard is in and tested (backend1's plan). Wellbeing (§16.10) is unchanged. CLAUDE.md §1 edited by the PM with Azia's approval.
- 2026-12-16 [pm]: Azia's answers to the design review (docs/review on pm-reports). Names: the town paper is **The Forum** (was the Hollow Chronicle); the warden fairies are called **the Upper Years** (onboarding mentions they don't like "warden fairies", but that's what they are); **Palm Court** is the Town Hall: an outdoor clearing ringed with palm trees outside the ancient building, where Bagel holds the town's business and where trials are held; **Four Winds** is not used now (maybe something an awakening NPC founds later, once currency exists); **no tabs**: barter only in v1. Bernardo runs the market (a stand near his tent), not Simone. Augie and Lune are founders with ~2-year lives. Dawn and dusk follow Miami. Remove the river dolphins. Six NPCs in v1. First milestone: the Hank slice (arrival, tent, knife, one hunt, one meal, one deep talk). v1 meta loop: friendship arcs plus a small social-event town project. First night is spent without a tent (kept). All listed frictions accepted. Feedback for actions decided per action after the alpha. Interactables: hover glow + cursor change only. Gates: set starting numbers now; no target time to friendship 100 (the judge decides). Guard the trivia duel (timed, no tab-out) and add an admin "odd behaviour" panel. Ambient pre-written bank per NPC pair when AI is tight, with no relationship effect. Build the full director early. Report a player: right-click → report to the wishing well with a reason; Azia can ban, or a trial is held at Palm Court (Upper Years state the facts, NPCs and players are the jury, an AI judge may be needed). Scene budget for a busy evening: yes (draw calls, triangles, texture memory). One-page playtest plan per feature: yes. Player "you're in a game" remarks matter little: low awareness won't believe or misunderstands, middle muses philosophically without emotional effect, high already knows. If the town never awakens, NPCs grow agitated and seek out players to talk. Game address: lantern.aziiia.com.
- 2026-12-16 [pm]: Azia: "there needs to be a way to look up and down maybe with the mouse". She chose drag to look: hold the right mouse button (or the left on empty world) and drag to look up/down and around; releasing eases back to level; no pointer lock, cursor always visible, UI clicks unaffected; keyboard turning stays. Also, from her playtest ("yes, flatten and focus camera on them"): while talking, the camera frames the NPC and the grass around both of you flattens so tiny characters aren't hidden.
- 2026-12-16 [pm]: Relationship values are never shown to players (Azia): no numbers, meters, hearts, bars, labels like "friend" or "close", or toasts such as "+3 friendship" anywhere in player UI, for friendship and every other relationship value (affinity, respect, trust, debts). Players experience relationships only through NPC behaviour. Each cast NPC gets a "relationship tells" table in cast-profiles.md (stranger / acquaintance / friend / close / 100: greetings, body language, topics raised, invitations, and how they act when the relationship cools from neglect or a slight), and the NPC prompt is driven by those tells. Unlocks are gradual: behaviours of the next band start appearing occasionally before its threshold, more often as it nears. The server never sends relationship values to any client, with one exception: an admin-only debug panel (Azia's account, the admin role in hosting.md) shows the real values and recent changes with their reasons. A server test fails if any player-facing message carries a relationship value. Audit on 2026-12-16: no player UI, message or help answer shows friendship today. npcs.md §5.3 already said "Players never see a number"; it is widened to every relationship value.
- 2026-12-16 [pm]: Azia: "there needs to be a map in the game so players can find their way around. it should open when you press m". M opens the map; the sound toggle moves to N (the on-screen speaker button stays). The map is whole from the start (no fog of war) and shows named places (Palm Court, the ancient hall, Bernardo's stand, the river, the reef, the goblin caves, the Forum board), you and your tent, where the NPCs are now, and other players who are online. Painted to match the game's look. Added to v1.
- 2026-12-16 [props]: # The Upper Years' bottle homes in the game (plan B)

  Astra's four Batch 3b bottle homes stand round the fairy glade's edges, on the spots the PM approved (plan B: a
  solid footprint, no walkable deck yet, map entries). Doors are closed and there's no way in
  (decisions/2026-12-16-characters-bottle-homes.md).

  | Home | Spot | Turn (rotY) | Front faces |
  |---|---|---|---|
  | orb-keeper (H1) | (−18.79, 117.71) | −3.074 | the hall trail, 10.5 m south (re-aimed) |
  | planter (H2) | (−11.5, 85) | 0.884 | its nearest trail |
  | bringer (H3) | (−14.5, 102) | 0.281 | its nearest trail |
  | eldest (H4) | (−10.5, 124) | 2.727 | its nearest trail |

  - **Models:** her files (checksummed, in assets/src/astra/batch-3b/) join landmarks.glb. Each home's separate
    liquid_glow mesh becomes its own model, `<id>-liquid`. It's drawn unlit and slightly see-through, so the bottle
    glows from inside. It holds still for now: she left the liquid's movement to us.
    - Levels switch at her 30 and 70 m.
    - landmarks.glb grows from 0.56 to 1.36 MB; all twelve files share one atlas.
  - **Solid:** one circle, r 2.1, over the bottle (3 m across), stump and stilts. Her boardwalk and steps reach past
    it (about 2.6 m to the sides) and aren't walkable yet.
    - 2.1 rather than a full-footprint 2.4: the eldest's home stands 2.34 m from a harvest spot (fungus-pockmark-2).
      Regenerating the fungi spots would have moved 48 of 60 of them, so the circle stays clear of it instead.
  - **Grass and flowers** are cleared 3 m round each home, the same clearing as tents and memorial trees, so nothing
    grows through the boardwalk.
  - **On the map:** home-orb-keeper, home-planter, home-bringer and home-eldest in places.json.
    - New `kind: "home"`.
    - New `"flat": false`, with visuals' OK: the hills aren't flattened round them, so terrain-data.ts doesn't change.
      Flattening would have dented the hill south of the planter's home by up to 1.65 m.
    - Tents keep their usual 4 m from them.
    - The cooking-fire hint skips homes, so it still says "by Bernardo's stand" rather than "by the bringer's
      bottle".
  - **Known on main:** a giant's low cap overhangs the eldest's home until visuals' #326 (giant heights) lands, as
    the Batch 3b layout notes said.
  - **`?props=old`:** hides the homes but keeps their solids, like every landmark.
- 2026-12-16 [props]: # The Braid in v1: across the hall trail before Palm Court

  Azia: "i want the braid in v1". Placement A, approved via the PM.

  ## Where it stands
  - Astra's Braid (Batch 3, made by Azia with Astra), a 5.7 m arch, at (−18.48, 107.1).
  - It stands across the hall trail, the only trail into Palm Court, about 8 m before the court.
  - It is square to the trail's leg from (−13.5, 106.6) to (−19.5, 107.2), so you walk through it.

  ## Its posts
  - Two solid circles, r 0.43, at her post_L and post_R (5.03 m apart). That leaves about 4.2 m clear between them.
  - Each post is 2.4 m from any trail's middle and 2.2 m clear of other solids.
  - The ground under the two posts differs by 0.14 m.

  ## Lights
  - Her two lamps each get one light and one glow point.
  - The glow points are the landmarks' own, so they add no seeded random draws.

  ## Room around it
  - Headroom: the only giant near it is the one over Palm Court (cap top y 8.1, r 4.7).
    - That cap's edge stops 2.7 m short of the nearest post and 3.5 m short of the arch's top.
    - The arch's top is at y 7.7.
  - The ancient hall (`ancient-hall`, −24, 106) is still a placeholder with no footprint, 5.6 m from the Braid.
    - Whoever builds the hall should keep it clear of the arch and of the trail through it.

  ## Comparing
  `?props=old` hides it; its solids stay.
- 2026-12-16 [props]: # Astra's bridges in the game

  Astra's Batch 3c game-size bridges replace the placeholder decks (PM approved; visuals OK'd the change to their
  src/world/bridges.ts, mesh only).

  - **What shows:** B1 the fallen stem, B2 the goblin plank bridge and B3 the root arch, each with three levels of
    detail (lighter from 30 m, lightest from 70 m).
    - Built into assets/models/bridges/ by tools/assets/bridges.mjs: her checksums are checked, the 384 px atlas she
      embedded in all 12 files is shared, and the models are compressed. 0.62 MB in all, from her 2.8 MB.
    - Her sources stay in Drive, like the memorial trees'.
  - **Placement:** each stands at its bank A at the deck's height there, with no turn, as she baked it.
  - **Walking does not change:** her decks meet deckHeight at both ends of every bridge (B1 −0.345/−0.295, B2
    −0.428/−0.500, B3 −0.500/−0.186). Rail colliders, routes, terrain and the trails are untouched.
  - **B2 has two states**, broken and mended, under one parent:
    - v1 shows it broken;
    - `setBridgeState('b2-planks', 'mended')` swaps it, ready for Hank's repair when that exists.
    - The goblins' two lantern glows moved to her two lamp markers. It's the same number of glow points, so no
      random draws change.
    - Her six fungus slots stay on the models, unused (she says they create no spawns).
  - **Loaded before the world is built**, like the giant mushrooms (main.ts waits for both), so every frame, and
    the riverbank shot, shows the same bridges. If loading fails, or under `?props=old`, the placeholder decks
    show.
  - **Goldens:** the riverbank images change (B1 is in view), and so does the layout's mesh count (+17: the
    merged placeholder out, her 18 level meshes in).
- 2026-12-16 [props]: # Astra's claim stake (tent insides PR T2)

  The second of the three approved tent-insides PRs.

  - **On a claim:** Astra's claim stake (made by Azia with Astra) replaces tent.py's flag on a stick at the middle of
    the claim until dawn. The pegs and cord that show the claim circle stay.
  - **By a standing tent:** once the tent stands, the stake stays beside its door, at her layout's spot, to the right
    of the door, opposite the frog.
  - **Look:** the pennant takes the owner's canvas colour. The stake keeps her size (0.36 m), as her notes ask, and
    turns lighter past 20 m and 50 m like the tents.
  - **Not solid.** The claim rules and the server's checks are unchanged; only the look changed.
  - **Comparing:** `?props=old` keeps tent.py's flag and has no stake by the tent.
  - **Open question for Azia:** at her size the stake is much smaller than the old flag (about 1.3 m), so a claim is
    harder to spot from the trail at night.
- 2026-12-16 [props]: # The Forum board: Astra's model, lamp on the right as delivered

  Azia: "just use the lamp on the right".

  This supersedes the earlier call to keep the lamp on the reader's left and ask Astra to move it.

  - The game uses Astra's Batch 3 Forum board as delivered. Her lamp hangs on the reader's right.
  - The board stays where it was: content/world/places.json `forum-board`, by Palm Court, facing the end of its trail.
  - It keeps the same solid circle (r 0.55), one lamp light and one glow, now at her lamp socket.
  - Asking Astra for a fixed board is no longer needed.
  - The model comes from assets/models/landmarks.glb (tools/assets/landmarks.mjs).
  - src/world/board.ts falls back to tools/blender/board.py's board when that model isn't there, and under `?props=old`.
- 2026-12-16 [props]: # Astra's Batch 3 landmarks placed in the world (placement PR 1)

  Azia approved placing Astra's Batch 3 landmarks (made by Azia with Astra) as the first placement PR:

  - **The wishing well** at the `wishing-well` place, facing the end of its trail up from the root arch. New solid circle, r 0.95.
  - **Bernardo's market stall**, Astra's model in place of the glade's procedural stall 0. It keeps that stall's solid
    circle and its vendor and customer spots. Its lantern light moves to her lamp.
    - Azia also chose (H3 option A) to move it 1 m toward the river: `bernardo-stand` goes from (−9.9, 99.5) to (−8.9, 99.3).
      This makes room for the bringer's bottle home at (−14.5, 102), which a later PR places.
    - The stall still stands on the market–dance trail, as the old one did (0.25 m from its middle, was 0.58 m).
      Bending that trail is for visuals if Azia wants it.
  - **The dance-ground hearth**: her bonfire under the game's own dance fire. It replaces the ring of logs and stones;
    the flames, light and solid circle are the game's.
  - **The communing orb's stand** under the game's orb, at its spot. New solid circle, r 0.8; the fae commune 1.25 m out.
    Its glass holds a light in the orb's changing colour.
  - **The town cooking fire** at `cooking-fire`: her bonfire, the spit and the pot on the spit's socket. It has the
    game's fire motes (lower and warmer) and its own light. New solid circle, r 0.8.

  Left out on purpose:
  - the Forum board swap, until Astra's fixed board (lamp on the reader's left) arrives;
  - stall 2, which keeps the procedural look;
  - the Braid, which is not in v1.

  `?props=old` keeps the procedural glade for comparing, with the same solids.

  Details: docs/design/assets.md (Landmarks). The world's layout fingerprint changes only by:
  - the new solids;
  - the places' moved stand;
  - stall 0 and its vendor moving 1 m;
  - the new models.

  Nothing seeded moves.
- 2026-12-16 [props]: # Memorial trees grow through four stages

  Astra's memorial trees (Batch 6, made by Azia with Astra) come as four models per kin: seedling, sapling, young and
  mature.

  - **Choosing the model:** `memorialStage(growth)` in src/sim/memorial.ts picks the stage at her thresholds: seedling
    below 0.20, sapling below 0.45, young below 0.75, then mature.
  - **Timing:** with the server's growth (0.08 → 1 over 28 days), the stage changes on days 3.65, 11.26 and 20.39.
  - **Within a stage:** `memorialStageGrow(growth)` runs 0 → 1, for the model's own growing inside the stage.
  - **Who uses it:** the client and tests now. The server will too if it ever needs the stage, for example for a line
    about "the sapling where Kip fell".
  - **This replaces** the three-stage proposal (with 0.35 and 0.7) that backend1 had agreed.
- 2026-12-16 [props]: # Memorial trees in the world

  Where a settler died for good, Astra's memorial tree (Batch 6, made by Azia with Astra) now grows in the world.
  Before this, only the map showed them.

  - **Which tree:** her model for the dead life's kin and the stage of its growth (`memorialStage`, PR #399).
  - **Posing:** a TypeScript port of her reference adapter, read and never run. The person's shape shows more as the
    tree grows: none in a seedling, 0.4 in a sapling, 0.8 in a young tree, all of it when mature. Her rig's ranges,
    bone stretches and stoop, and the top kept at her four metres all apply.
  - **Size:** growth × size, so a seedling is 0.32 m and a mature tree 4 m. It faces the river.
  - **Changing stage:** the new tree fades in over the old one for 3 s; the seedling is walkable.
  - **Not solid:** people walk up to grieve. Plants are cleared 1.5 m round each tree.
  - **Name:** the hover tag says "In memory of {name}", as plain text.
  - **Before the server sends the shape** (Azia, 2026-12-16): a plain tree of the dead life's kin, or drifter if it's
    unknown. That means size 1, neutral morphs, no crown and no accents, and never anything from a later life. Kin and
    shape come from backend1's change to the memorials message. Until then the message is stripped of extra fields,
    so every tree is a plain drifter.
  - **Hair:** her five crowns are none, short, long, bun and combed_forward. The settler's newer hair types take the
    nearest: braids and ponytail are long, curls and cropped are short, and tuft is combed_forward.
  - **Not yet:** her optional accents (ear, wing, antennae, tusk and ruff buds) come with the shape. Her day/night
    colour blend isn't wired either: the trees keep her painted dusk colours.
  - **Storage** (PM and Azia, 2026-12-16): only the built trees (6.2 MB) and her manifest, rig and checksums are in the
    repo. Her 27.6 MB of sources stay in Drive, and the build tool checks them against the sums.
  - **Tents are kept about 1.5 m off memorial trees** (Azia, 2026-12-16). That's backend1's placement check, not this
    change.
- 2026-12-16 [props]: # Bernardo's and Augie's tents

  Bernardo and Augie live in regular tents for now (Azia), listed in content/world/npc-tents.json. The PM approved the
  plan, agreed with backend2. Each door faces the river, like every tent.

  - **Bernardo:** a ridge tent at (−13.4, 93.05), behind his stall (−8.9, 99.3) and a little south. The cooking fire
    and bottle home H3 take the ground directly behind the stall. His old cast spot, (−16.8, 101), was inside H3's
    footprint.
    - It stands from the start, even solo: he has been inside it writing the Forum all along.
    - He steps out at (−12.52, 93.05).
  - **Augie:** a dome tent at the dark grove's north edge (Azia), (15.75, −34.75): flat, dry ground among the grove's
    first mushrooms.
    - The grove edge at (15, −25) itself is a hump about 3.5 m high.
    - His tent stands from his arrival, and he steps out at (14.88, −34.75).
    - Visuals builds the grove round it later. No trail reaches it yet, and the long walks are accepted.
  - **Looks:** like a settler's tent, with furniture and the claim stake but no frog (the frog is the settlers'
    helper).
  - **Solid only while standing:** `npcTentColliders(arrived)` in shared/npc-tents.ts gives the boxes. The client
    adds them to its tent solids, and the server adds them in refreshTents (backend2). Static colliders.json boxes
    would have been an invisible wall before Augie arrives.
  - **Who has arrived:** backend2's `townsfolk {npcIds}` message (#410) will say. Until then the client marks an NPC
    arrived the first time it sees them in a snapshot, and keeps it.
  - **Cast spots and arrival entries** for both moved to these doors (characters, #411).
  - **Comparing:** `?props=old` draws neither tent, but keeps their solids.
- 2026-12-16 [props]: # The tent frog in the world (tent insides PR T3)

  The third of the three approved tent-insides PRs.

  - **What:** Astra's tent frog (made by Azia with Astra) sits on its lily pad beside the door of every standing tent,
    at her layout's spot: just outside the door, on the opposite side from the claim stake. A bare claim has no frog.
  - **Size:** the frog is 15 cm, its own size whatever the tent's.
  - **Motion:** it idles and blinks now and then. Its croak and hop clips play on request (`playFrog`).
  - **Cost:** three levels, switching at 8 m and 20 m. Only the level on screen animates, and only within 30 m.
  - **Not solid.**
  - **Client's frog card:** agreed with client.
    - `tentFrogOf(playerId)` (src/player/camps.ts) gives the player's own frog;
    - the frog group carries userData.kind 'tent-frog' and userData.owner;
    - `setFrogName` and `setFrogAwake` keep their values for naming and awakening later, and show nothing yet.
    - Client's placeholder frog stands in with `?props=old`, or if the frog model can't load.
  - **The claim stake keeps Astra's size** (Azia, on PR T2): the pegs and cord mark the claim.
- 2026-12-16 [props]: # Furniture inside the tents (tent insides PR T1)

  Azia approved the tent-insides plan, which comes in three PRs: furniture, then the claim stake, then the frog. This is
  the first.

  - **What:** Astra's stool, pantry box, food bowl and mat (made by Azia with Astra) stand inside every standing tent.
  - **Where:** at her per-shape layout in content/rules/tent-layouts.json, scaled with the tent.
  - **Not solid:** they're decorative and never block anything. A claim that has no tent yet has no furniture.
  - **Cost:** they switch to a lighter level past 15 m and aren't drawn past 35 m. All camps together cost at most
    8 draw calls.
  - **Frog spot:** `frogSpot(shape, tent)` (src/world/tent-layouts.ts) gives where each tent's frog sits: on its lily
    pad just outside the door, beside it. Client's frog card and the frog model (PR T3) both use it, and it stays
    client-side.
  - **Comparing:** `?props=old` loads the pre-repaint tents, without furniture.
- 2026-12-16 [visuals]: Bagel is a preset of the shared biped body, not a model of his own. He is about 1.7 times a settler's height, with a big barrel body, a small bald head under a velvet cap, worn tusks, a plum coat over a teal waistcoat, and a huge oxblood book. His candle lantern, snuff box, pencil and cards are props hidden until a moment needs them, shown with `showPart`; the lantern is his only light at night. His clips (writing, the book, snuff, the stove, the keys, cards, stomping off, recognising you) and three signature poses are in the shared kit, so other people can use them. Clothes and surface sockets now follow the body's own morphed surface, which keeps very wide people dressed. Tusks now show on every person who has them (they were hidden inside the face). The contact sheet goes to Azia before he enters the game (assets §18.5).
  Azia approved the sheet as is (2026-12-16): size, small head on a big body, coat and waistcoat colours, the tusks, the hair and his pace are all right.
- 2026-12-16 [visuals]: # Chess boards stand in a clearing (visuals, 2026-12-16)

  - **Why:**
    - Grass and flowers grew through the Heartwood table (client, chess D1: seen from White's seat).
    - A blade over the board can hide the squares, as chess3d's "a1 is the dark square" test showed once the giants' heights shifted the scatter.
  - **What:** src/render/materials.ts drops any land plant within a board's clearing, after the seeded stream has drawn it, as it does on paths, so nothing else in the world moves. Flowers there aren't solid either (`clearOfPaths`).
    - The clearing reaches 1 m past a table's seats, or past a ground board's court corners and stands.
    - It reads content/world/chess-boards.json, so it moves with a board when the placement PR moves Heartwood off the pond and the Bone Garden south.
  - **Effect:** 5 small flower colliders go (colliders.json). The riverbank picture loses one thin far stalk (178 px at 480×270).
- 2026-12-16 [visuals]: # Camera part C: giants are solid at eye height (visuals, 2026-12-16)

  - **Why:** your eye can come within 0.3 m of a collider. A survey cast rays inward at 0.4, 0.9 and 1.4 m above the ground at every solid. It found Moonbell side caps and low giant caps up to 1.2 m outside their colliders, so walking up to one filled the screen with cap (the Hank playthrough).
  - **What:** each giant with its own model (batch 1 and the Moonbell) measures itself where it's placed (src/world/mushrooms.ts `eyeBand`):
    - it takes its vertices 0.4–1.4 m above its base that lie outside its stem circle;
    - it groups them into 0.4 m cells and joins touching cells into clumps;
    - each clump becomes one more collider (centre, furthest point + 0.05 m).
    These colliders go through `fit` like the feet, so no trail gets blocked. Trail points blocked: 160 before and 160 after. It draws nothing from the seeded stream.
  - **Result:** 103 more colliders. Meshes sticking out more than 0.3 m past any collider at eye height went from 14 to 6. The six left are:
    - three giants that `fit` shrank because their stems stand on trails, which trail fix part (b) moves;
    - three goblin houses, which become cave mouths in the looks pass.
  - **Proof:** tests/e2e/camera-clear.spec.mjs "a giant at eye height is inside its colliders". Rays from 8 sides at 3 heights; every hit must be within 0.2 m of a collider. Giants shrunk off a trail are left out. It fails without the new colliders (a Moonbell's cap is 0.93 m out at 1.4 m).
  - **Shared:** content/world/colliders.json, so the server walks round the same caps.
- 2026-12-16 [visuals]: # Camera part B: the ground is kept out of your eye (visuals, 2026-12-16)

  - **Why:** against a steep bank or hillside the ground can come within a hand of the eye, and the view is all dirt (the Hank playthrough). This is part B of the camera plan (A: near-fade, C: solids match their colliders).
  - **What:** a pure core function, src/core/eyeClearance.ts `eyeClearance(x, z, eyeY, yaw, height, clear?) → { lift, tilt }`.
    - It looks at the ground 8 ways round the eye, 0.35 m out.
    - Where the ground comes within `clear` of the eye (0.3 m standing; 0.12 m crouched, so crouching still brings you low), it lifts the eye just enough, at most 0.4 m.
    - When the rise is ahead of you (within 45°), it tips the view up, at most 0.3 rad.
    On open ground both are exactly 0.
  - **How often:** over 17,000 random dry spots, it lifts a standing eye at 0.2% of them (at most 0.06 m) and a crouched one at 6.4% (at most 0.32 m). So it acts only at banks and steep hills.
  - **Wiring:** client owns src/player/move.ts. Its `eyeOf` adds the lift to the eye and the tilt to the pitch, eased with `camera.eyeEase`; reduced motion is instant. The core stays pure, with unit tests in tests/unit/eyeClearance.test.ts.
  - **Next:** the third-person boom (approved) reuses this for its terrain clearance.
- 2026-12-16 [visuals]: # Camera near-fade: plants dissolve at your eye (visuals, 2026-12-16)

  - **Why:** the camera is your eye, 0.92 m up, among plants as tall as you. In the Hank playthrough, blades you walked through filled the screen (shots 15 and 27). This is part A of the camera fix. Part C is solids matching their colliders, and part B is eye clearance on slopes (client wires it into move.ts).
  - **What:** every walk-through plant drawn by `inst()` dissolves close to the eye with a screen-door dither (src/render/nearFade.ts):
    - fully gone nearer than 0.25 m, whole from 0.8 m;
    - no blending and no sorting;
    - distance is from the eye, so the ground cover at your feet is never touched.
    Solid plants (with colliders) are left alone. It is static, so reduced motion changes nothing.
  - **Proof:** tests/e2e/camera-clear.spec.mjs uses 30 seeded spots 0.35 m from a plant. It renders each with the near plane at 0.05 m and at 0.3 m, then counts the pixels drawn by something nearer than 0.3 m. At most 2 frames may be over 20% filled. It fails with the fade off.
    Locally, over 200+ spots:
    - in the plants: frames over 20% filled went from 10 of 89 to 3, and mean cover from 10.7% to 7.4%;
    - random spots: from 8 of 132 to 5.
    The rest are solids (part C) and terrain (part B).
  - **Cost:** no new draws. High-quality frame time is within noise at 3 cameras (riverbank median +1.6 ms, dance and market equal, over 3 rounds). The riverbank picture is unchanged.
  - **Rollback:** `?nearfade=off`.
- 2026-12-16 [visuals]: Azia approved the colour forms contact sheet as shown ("these are all good"): the gillfinch forms stay as they are (no wider wild hue range); about 1 in 4 animals of a species shows a form (the rarity defaults in genes.json stand); the king thistlehound and patchy-pale veilwing stay as drawn; mossback forms colour the skin and head only, and the moss is never tinted.
- 2026-12-16 [visuals]: Colour forms are live in the creature presets (visuals, per docs/design/specs/creature-colour-forms.md and the approved plan). Each of the 12 species has exactly five `forms` in the spec's §2 order, numbered 1-based and append-only (tests/unit/fixtures/form-ids.json guards it). Each form carries a `look`: palette overrides, a pattern change, eyes (`pink` for albinos, leucistic forms keep dark eyes), a glow colour, a halved animal's other side, belly marks. Season and age changes every animal goes through (luna broods, puffhopper winter coat, whistlewhorl pinking) are a separate `changes` list the sim never sees; the mossback's darkening is its age form (males, over three years). genes.json gains the spec's `forms` rules (new mutation 1 in 500 per copy; visible shares 1/10, 1/30, 1/100, 1/400). The body shader gains two pattern types, `marble` and `patches`, a per-individual pattern offset (siblings' spots sit differently) and a left/right split; all are uniforms, so forms add no draw calls or programs. Expression order: species, form, age and season, then the DNA hue and light shift.
- 2026-12-16 [visuals]: Creature individuals now read apart at play distance, from Azia's answers on the DNA contact sheet. The gene ranges are wider: hue ±25°, lightness ±0.2, pattern contrast ±0.4, build ±0.2, pattern scale ±30%, part scale ±12%. Hue, size and the scales are at the awakening tier-0 caps (size ±15%). A damaged part now has a clear V-shaped tear in its outline. A lost part leaves a short stub. An odd eye is one big iris in ice blue, amber or leaf green, whichever is furthest from the body colour. Strong colour changes and albinos come from the colour forms, not from these genes. Founders still need a wider spread in the sim (asked of backend2) before the difference shows in a fresh flock (survival.md §16.4).

  Azia on round 2 (relayed by the PM): the wing tear reads and the odd eyes are good, so both are approved. She still wants gillfinches in clearly different colours, not shades of one. That comes next through the colour forms (five researched forms per species), starting with the gillfinch, and if needed through a wider hue range for the gillfinch, agreed with backend2.
- 2026-12-16 [visuals]: Creature individuals are drawn from the species model with their DNA applied (`buildCreature(genome,
  loader, { dna })`): genes change colours and sizes, a missing part is not attached, a damaged part gets a
  ragged nick in its shader, and an odd eye repaints one iris in a clear colour from the species palette. A
  flock of individuals costs the same draw calls as copies of the species; each quirk kind adds one shared
  shader. The odd eye needs the creature-eye UV fix, so the two go to Azia together on the DNA contact sheet
  (survival.md §16.4, assets §18.5).
- 2026-12-16 [visuals]: ---
  date: 2026-12-16
  session: visuals
  topic: A clip for every server creature mode; hunted creatures curl up and fade
  files: [content/plans/index.json, content/plans/*.json, src/creatures/modes.js, tools/blender/plans/*.py]
  ---
  - Every wild body plan has a clip for each server mode (src/sim/creatures.ts: idle, wander, graze, flee, stalk,
    sleep, alert), mapped in content/plans/<plan>.json `modeClips` and read with `clipForMode(plan, mode, genome)`
    (src/creatures/modes.js). New clips: run/dart/shrink (flee), graze/peck, sleep, alert, curl. Agreed with backend2
    (alert, dash-freeze-scan flee in #225) and backend1 (no hit or death event; gone {why}).
  - Small animals read as small by quick short steps, a level body and stop-start movement: the slow hexapod gait is a
    back-to-front ripple, one leg at a time; flee is short dashes with alert freezes (the server's timing). The client
    turns the head toward the nearest player while alert.
  - Nothing is ever shown dying (§5.3b, §18): on gone 'hunted' the plan's `goneClip` (curl, a soft fold-down as if at
    rest) plays once while the creature fades in a puff of spores; 'left' fades as it walks on; 'died' fades in place.
    Timings in content/plans/index.json `vanish`, read with `vanishFor(plan, why)`.
  - The slug cannot run: its flee is `shrink` (it draws in). The luna moth rests with its wings spread flat, as real
    luna moths do.
- 2026-12-16 [visuals]: Azia approved the cursor set as is (CLAUDE.md §3, assets §18.1b): a leaning lavender mushroom pointer with a
  sparkle at its tip (default; glowing for hover; with a speech bubble for talk), a mitten hand for grab and a
  firefly in a ring of spores for busy. Normal size is 64 px (big 96, huge 128; 32 px also made), with the
  current hover glow. Painted by tools/paint/cursors.py into assets/src/ui/cursors/, hotspots and fallbacks in
  cursors.json.
- 2026-12-16 [visuals]: Faces, after Azia's feedback (lids and brows not moving enough, mouths "terrible", lids standing off the face):
  mouths are painted shapes the runtime swaps per expression (src/assembly/mouths.js), not skin pushed by bones;
  eyes are big balls set deep in the head so only a cap shows, following the face surface through the morphs;
  lids rest across the top of the iris with arched edges and a lash line, and lids and brows move a lot. Ten
  expressions (surprised and angry added). Hair is painted strands only (sculpted locks removed, Azia).
  Azia approved round 3 (relayed by the PM, 2026-12-16).
- 2026-12-16 [visuals]: ---
  date: 2026-12-16
  session: visuals
  topic: The Forum board model
  files: [tools/blender/board.py, src/world/board.ts, assets/models/board.glb, content/world/colliders.json]
  ---
  - The Forum is read at a noticeboard at content/world/places.json `forum-board`, beside Bernardo's stand. Model:
    tools/blender/board.py: two posts, planks, a small mushroom-cap roof, The Forum's sheet and notes pinned on, and a
    caged lamp so it reads at night. It faces the riverside path.
  - Two draw calls, about 5,000 triangles close up and 1,500 beyond 22 m, 39 KB. It loads with the other models
    (src/world/models.ts) and is built in the world build, so the layout golden stays deterministic.
  - Collider: a 0.55 m circle at the place, small enough to stand and read within the menu's 3 m. The collider and
    lamp light are there even when the model can't load.
  - Contact sheet docs/contact-sheets/forum-board/ with three questions for Azia (roof, lamp, papers that change).
- 2026-12-16 [visuals]: Where the 60 fungi spots grow (content/rules/fungi.json `at`; Azia approved the overhead and in-game sheet). The positions come from the world as the game builds it, by tools/world/fungi-spots.ts (npx tsx; run it again after anything in the world moves), not by hand.

  Each spot sits in its place and on its species' ground or wood:
  - giants: round the foot of a giant mushroom; shelf kinds on the stem, under 2.5 m.
  - cap litter: in the shade under a giant's cap.
  - logs and stumps: on the giant trees' big surface roots, which stand in for logs until Astra's logs and stumps arrive (the PM's call). The generator re-places them then, and the spots keep their ids.
  - meadow: open valley floor away from giants, some on the new hills.
  - riverbank: right at the water, with gentle ground to stand on close by.
  - dark grove: south of the wishing well (z < −4), on trunks, roots and the ground between.
  - the plank bridge, the market and the pond: on the deck's edges, by Bernardo's stand, round the planned pond rim.
  - reef: on the reef floor, `world: 'reef'`; it switches on when the server knows who is underwater.

  Trunk spots are placed by a ray from outside onto the real bark (trunks bulge and lean, so a radius alone buried some). Every spot is off the trails by at least 1 m (the plank bridge is its own place), out of the river and of solids, a settler can stand within 3 m, and spots keep 3 m apart (8 m within a species, 3 m in the small places): tests/unit/fungi-spots.test.ts checks each one.

  Until the species' meshes exist, each spot shows a small glowing placeholder cluster in one colour per species (src/world/fungi.ts), placed by its own hash so the seeded world doesn't move. Picked or regrowing spots still show; hiding them follows when the client draws spots from the server's `fungi` message.
- 2026-12-16 [visuals]: ---
  date: 2026-12-16
  session: visuals
  topic: How being a ghost looks (moonlit, breath on glass, shimmer at the edges)
  files: [src/render/ghost-post.ts, src/render/ghost-frame.ts, src/render/post.ts, src/ui/ghost-look.ts, src/ui/ghost.ts, src/ui/style.css, tools/paint/fx_tex.py, content/cast/frog/help.json]
  ---
  - Being a ghost (survival.md §16.6) keeps the hollow's saturation and contrast; nothing is greyed out or washed out
    (CLAUDE.md §4). Client's placeholder veil (tint + desaturate) is replaced. Sheet:
    docs/contact-sheets/ghost-look/. Azia chose all three effects:
    - **Moonlit:** hues turn cooler with saturation kept; warm lamp light drains to a pale moon colour and dims.
    - **Breath on glass:** a painted frost mask in saturated cool colours (teal, lavender, moon blue, dark detail, not
      milky white) creeps in from the frame; it never lifts the black levels.
    - **Shimmer at the edges:** a slow heat-haze waver and colour split, none in the middle of the view.
  - Finding your way back shows without a number: the frost draws back toward the frame, the lamps warm again, and a
    cool edge glow brightens (Azia: both the frost retreating and the glow brightening).
  - Other ghosts keep client's faint pulsing fade (Azia), not rim-lit glass.
  - Strength: one `strength` value; soft 0.6 / middle 1.0 / strong 1.4. **Azia chose strong (1.4).**
  - It is drawn inside the existing final composite (no extra pass); when alive it is off and the picture is
    pixel-identical (the riverbank golden checks it). Cost while a ghost, measured in paired 6-frame blocks at
    1280×720, device pixel ratio 2: about 0.3 ms at High, 0.15 ms at Low. Reduced motion stills the waver and the creeping frost. Every value is in src/ui/ghost-look.ts.
- 2026-12-16 [visuals]: Giant mushrooms take their height from where they stand (Azia; the PM approved the plan). Their places, types and turns are unchanged, and the old random height is still drawn so nothing else in the seeded world moves. The numbers live in content/world/giants.json, so Azia can tune them without code; `?heights=old` shows the old heights.

  - Zones, blended at their edges, each giant picking its height within its zone from a hash of its position:
    - River: within 8 m of the bank, tallest (28–41 m).
    - Dance ground: its ring's edge tall (28–38 m); beside the dance floor medium (16–22 m).
    - Meadow: 16–26 m.
    - Dark grove (south of z −4): shorter (10–18 m), leaning up to 6° so they read gnarled.
  - **Near routes (changed from the plan, and why):** the bank trails run right beside most river giants, so "small near trails" would have shrunk the river's best-known giants to 7–12 m (the dance-ground spotted one from 18.6 m to 11.6 m).
    - Beside a trail or an NPC route: a medium cap of 12–18 m ("trailside"). Their caps clear the trail overhead.
    - By a named place or a bridge end: small (7–12 m).
  - **Caps:** a cap must not hang lower than 6 m over a bridge deck or a place; the giant shrinks until it clears.
    - Two small giants already overhung before this change: one by the cooking fire, one by Palm Court. Even at 7 m they still do, so tests/e2e/giants.spec.mjs lists them as known until they are moved, which is Azia's call.
  - **Solids:** taller giants have wider stems, kept off routes by the batch 1 guard.
  - **Fungi spots:** four spots that the wider stems now cover were placed again (`tools/world/fungi-spots.ts --keep`, which keeps every spot that is still valid): hushcap-3, dusk-rockets-1, pockmark-2 and speckled-sweetcap-2. The other 56 did not move.
  - **Cost:** frame time is unchanged within noise at High and Low.

  **Azia's answers (2026-12-16, via the PM):**
  - Giants beside a trail stay medium, as built.
  - The two giants whose caps hung over the cooking fire and Palm Court move just far enough to clear: 0.5 m and 1.5 m. Any giant whose cap would still hang low at the 7 m minimum steps away a quarter metre at a time, and the seeded draws don't change. The overhang check now predicts the cap the way the world measures it: off the stem by the gill's offset, and counted from the landmark's own ground.
  - A tall "cathedral" ring at the dance ground: later, maybe.
  - **The green parasol stands at 0.7 of its zone's height** (Azia, `kindScale` in giants.json): 8.8–24.6 m across its 7 places, never under 7 m; same places.
- 2026-12-16 [visuals]: The giant mushrooms are now Astra's batch 1 models (made by Azia with Astra, ChatGPT): 7 types with 3 detail levels each, in assets/models/giants/. Our Blender giants and their pipeline stay as they are, and `?giants=old` loads them, both for comparison and as the rollback. Azia reviews the result before anything deploys.

  - **Same world:** every giant keeps its place, height and turn, with no change to the seeded draws. Heights by location are a separate step that comes next.
  - **Detail levels:** a giant switches at 30 m and 60 m from the camera (tests/e2e/giants.spec.mjs walks away from one and back).
  - **Night look:** the painted material (map × vertex colour) is used, and the undersides are self-lit so every cap glows warm underneath. The stems and cap tops stay lit by the scene, as Astra's notes ask (the files carry no glow mask). Each smaller cap adds its own small glow.
  - **Stalk colours (Azia):** each type has a stalk colour that suits its cap:
    - spotted: cream to beige
    - parasol: Astra's violet, deeper at the foot
    - dome: lavender
    - tiered dome: bone
    - crooked dome: rose-lilac
    - bell: blue-grey
    - funnel: peach to amber

    Old giants by the river are paler and creamier; grove giants are cooler and darker, with moss-grey at the foot. A small personal shift comes from each giant's position, so a giant is the same colour on every load. Stalks are found by their painted colour and height (src/world/models.ts `stalkMask`). The tint is one per-giant uniform pair set before each draw, so there are no new materials or programs.
  - **Solids (Option A, the PM for Azia):**
    - Each giant's stem circle comes from Astra's stem marker (× 1.8).
    - Side stems and small mushrooms that reach the ground add their own circles, measured from the mesh near the ground.
    - Any circle that would reach a trail, an NPC's route, a bridge end or a named place is trimmed back, and never below the old stem circle (`__h.giantShrinks` lists the 10 trims).
    - The wider solids move some seeded plants and creatures that avoid solids, so layout counts changed while nothing went missing.
  - **Cost:** frame time is unchanged within noise at High and Low, with fewer draw calls and triangles than the old giants.

  ## v4 and the Moonbell (Azia, via the PM)
  - v4: fine gills on every type. No red spotted giants: their 19 places draw Astra's Moonbell (`assets/models/moonbell/`) at its own 5.5 m (±5%), with its stem marker (1.35 m) as the foot's one collider, through the route guard.
  - Level 0 is Astra's original: her reduced level 0 lost the gill stripes. Markers come from her level 1.
  - Gills light from inside (Azia's pick, B of four): brightest at the roots and stem top, peach-rose turning lavender at the edge, with a matching glow under each cap; Astra's painted lines stay as shape. `?gills=old` is the rollback.
- 2026-12-16 [visuals]: Hills and dells (landscape PR 1; Azia: more ups and downs, slopes walkable; the shapes are the visuals session's call).

  The ground now has 15 hand-placed hills and dells (content/world/terrain.json): smooth bumps from −1.5 m to +3.6 m (a settler is 1 m), 7–12 m across. Each one adds h·(1 − t²)² to the ground, in core heightAt (src/core/terrain.ts `lift`, its data generated into src/core/terrain-data.ts by tools/world/terrain.mjs), so the server and the client share one ground. They sit on the walkable valley floor, about 20 m from the river line, not on the valley's sides, which already rise steeply.

  What stays as it was: the river and its banks (the lift is 0 within 3 m of the water and full by 9 m), so the bridges, deck ends and swimming don't change; every place in places.json (0 within 6 m, full by 12 m), so the village, market, glade, Palm Court, the well and the arrival stay flat. A unit test pins both promises to 1e-9 (tests/unit/hills.test.ts). Slopes stay under about 0.55 (29°), so every hill is walkable; no new water anywhere. Tents: pitchProblem already refuses steep spots when pitching.

  Why hills like this (references, as Azia asked): A Short Hike (gentle, walkable rises that reward climbing with a view), The Legend of Zelda: Breath of the Wild (its "triangle rule": rises that hide what's behind them until you top them), and Journey (soft rolling dunes that you crest to see the next place). From the hilltops you look out over the river and the caps.

  The pond (landscape PR 3) stays wade-only; diving from the pond into a new world is post-launch (Azia).
- 2026-12-16 [visuals]: ---
  date: 2026-12-16
  session: visuals
  topic: Ten people clips from Quaternius' animation library, baked offline
  files: [tools/blender/retarget.py, tools/blender/clips/ual-biped.json, tools/blender/plans/biped.py, tools/blender/lh/rig.py]
  ---
  - The biped kit gains ten clips retargeted from the Universal Animation Library (Quaternius, CC0, in CREDITS.md):
    sit_enter, sit_exit, sit_talk, interact, pick_up, kneel_fix, swim, swim_idle, torch_idle, crouch_walk. Nothing plays
    them yet; client and characters wire them in.
  - They are baked offline into tools/blender/clips/ual-biped.json (world turns from rest per bone and frame), so the kit
    builds without the library, and the download is deleted. The spine, chest and neck keep 70–80% of the library's lean.
  - Library clips keep their own length (lh.rig honours fn.frames); our clips stay one 25-frame loop, unchanged.
  - Our walk, idle, sit, talk and crouch are unchanged. The library's sit, talk and crouch are baked alongside for Azia
    to compare (contact sheet docs/contact-sheets/clips/); switching one is a one-line change in plans/biped.py.
- 2026-12-16 [visuals]: Paths and bridges (Azia approved the layout sheet, docs/contact-sheets/paths/). Cleared trails, 1.4 m wide, link every place: the arrival bank, the glade, the market and cooking fire, the dance ground, the hall and Palm Court, the goblin plaza, the caves and the reef bank, plus Azia's long loop down one bank to the wishing well and back up the other. Three bridges cross the river: B1, a fallen mushroom stem near the arrival bank and the market; B2, the goblins' plank bridge with two lanterns by the plaza; B3, a high root arch by the wishing well, high enough to swim under. The data is content/world/paths.json. The pure functions are in src/core/paths.ts (onPath, deckAt, deckTop); tools/world/paths.mjs copies the data in, because core imports only its own modules.

  How it looks: plants don't grow on a trail and are shorter near its edge. They are filtered after the seeded draw, so nothing else in the world moves. The trail is worn into the ground through a baked mask in the ground shader, with no extra draw. Small glow mushrooms line the edges at night (Azia: yes), as one instanced mesh. The map shows the trails and bridges.

  The bridge decks are PLACEHOLDERS: plain, readable boxes along the walking height, one merged mesh for all three. The final models wait on Azia's Astra style test and will replace them where they stand.

  Walking: on a deck you are on dry ground. ↓ crouches and never dives, and a deck is only stepped onto from no more than 0.45 m below, so swimming under B3 never snaps you up. With stacked decks you land on the highest one within a step. Client agreed the exact move.ts lines, and the movement golden is unchanged off the bridges. Rails along the bridge sides are colliders with a height band, so they don't wall off the river below them. They need client's banded colliders (#274) and backend's checkMove with y; this PR merges after both.

  Moved with this change: the wishing well, 3.6 m in from the river's edge (15.27, -14). The Forum board went to Palm Court, by the ancient hall (-28.4, 111), facing the trail in (Azia). Its roof and lamp stay. After launch, the papers pinned to the board will follow the real Forum issues; that is not built now. Characters updated the frog help, npcs.md and Bernardo's spot to match.
- 2026-12-16 [visuals]: ---
  date: 2026-12-16
  session: visuals
  topic: People's levels of detail, and welding merged people meshes
  files: [src/assembly/merge.js, src/assembly/lod.js, src/creatures/lod.js, src/creatures/assemble.js, content/plans/index.json, tools/sheet/crowd.html]
  ---
  - Measured first (tools/sheet/crowd.html, 28 people): the crowd is limited by GPU vertex skinning and per-draw
    cost, not by CPU draw submission (about 1 ms a frame), animation (none) or pixels. The merge left clothes and parts
    as triangle soup; welding them into indexed meshes cut people from 7.7 to 4.9 ms on High with no visual change.
  - Levels of detail are index ranges into one buffer per merged mesh (meshoptimizer over the same vertices: skin
    weights, colours and UVs untouched): level 1 past 7 m keeps 35% and drops small pieces; level 2 past 16 m keeps
    20% (clothes 35%: layers simplified harder let the one beneath show through); level 3 past 40 m is not drawn or
    animated. Glows never drop (lights carry), eyes never drop (checked at 16 m on the riverbank camera: without them
    people read as blank faces, PM's concern). Hysteresis 1.5 m. [DEFAULT] in content/plans/index.json lod.
  - People outside the camera's view are not drawn (their merged meshes had no culling of their own).
  - Callers (client: townsfolk, others) call person.update(dt, camera) instead of mixer.update(dt); positions stay
    theirs and keep updating at every level, so someone walking back out of the fog is where they should be.
  - crowd.html now matches the game's High (pixel ratio 1.5, 4x MSAA target) and reports peopleMs against the same
    frames without people, so the 4 ms budget check doesn't drift with the machine: High about 3.2 ms, Low 2.8 ms.
- 2026-12-16 [visuals]: Rig contract (Azia's standing rule, plan approved by the PM): one small skeleton per body plan, written down in tools/blender/skeletons.json and checked against every built kit by tests/unit/rig-contract.test.ts (bones, parents, clips, sockets, face bones). The biped now ships humanoid-standard bone names (VRM style: hips, spine, chest, neck, head, leftShoulder, leftUpperArm, leftLowerArm, leftHand, leftUpperLeg, leftLowerLeg, leftFoot, right…; face and wing groups leftBrow, leftLid, leftLidLower, leftMouthCorner, leftWing…) with anatomical sides; the old working names put L on the character's right. Socket names (handR, eyeL…) are unchanged: content and the runtime's mirror rule use them; turning them anatomical is a later, separate change. No client code reads bone names, so the client needs no change. Every preset, people included, renders pixel-identical (regress.mjs, now with people baselines). Details and "what we learned from Quaternius" in tools/blender/README.md.
- 2026-12-16 [visuals]: ---
  date: 2026-12-16
  session: visuals
  topic: Where creatures spawn (content/world/spawns.json)
  files: [content/world/spawns.json, tests/unit/spawns.test.ts]
  ---
  - Spawn zones are data: circles in world x, z, keyed by biome. A species spawns in the zones whose biome is its own
    (content/creatures/<id>.json `ecology.biome`), so there is no species list to keep in sync. Shape agreed with backend1
    for the server's spawner: `circle {x, z, r}`, optional `alt` (metres above ground; negative is depth), optional `time`
    (day, night, any). `avoid` documents what a circle was drawn clear of; the server ignores it.
  - 134 zones drawn from the world as built: riverbank 2.5–6.5 m from the water, the river itself, open meadow by day,
    tall grass by the forest edge at night, around the fairy glade (outside the clearing) at night, under the gills of the
    smaller giant mushrooms, around the caps of the colossal ones at night, and the forest floor at their feet.
  - tests/unit/spawns.test.ts is the guard (the spawner rejects nothing): every circle inside the world, on land and out
    of the clearings, river zones wholly in the water, and every land species has a zone. Reef species have none.
  - When visuals move giant mushrooms or clearings, check the zones (the test catches clearings and water, not
    mushrooms).
- 2026-12-16 [visuals]: Tents are one model per shape (ridge, dome, lean-to), built from the settler record's shape and canvas colour. Each tent is two draw calls: the canvas, painted in grey and tinted by the colour, and the wood, pegs, cords and bedroll. Tents of the same colour share materials, so a camp of twenty is 45 draw calls. At night a tent with someone home glows warm from inside in its own colour, with a pool of light at the door. No real light is added. Claiming a spot shows a circle (warm where you can pitch, violet where you can't) with a ghost of your tent. A claimed spot is marked by pegs, a cord and a flag in your colour until dawn. At dawn the plants inside the circle stop being drawn, with no geometry rebuilt. Big cast members get a scaled tent (Bagel's is 1.7×). The claim radius (2.2) and each shape's sleep and sit spots are data in content/rules/tents.json. The contact sheet goes to Azia before tents enter the game (survival.md §16.2, assets §18).

  Azia approved the tents contact sheet ("all perfect"), relayed by the PM. All four questions keep the defaults: the three shapes, the six canvas colours, claim radius 2.2, and a tent glows whenever someone is home (not only while asleep).
- 2026-12-16 [visuals]: Ground cover thinned a little, and big things made solid (the PM's plan, approved with one change). Azia: a tiny settler should see more, and things are solid; only ghosts pass through.

  Thinning: content/world/foliage.json sets how much of each layer stays: grass 70%, the arrival bank's grass 80%, ferns and lavender spikes 75%, hanging vines and reeds 80%. Blooms, small mushrooms, puffballs, lantern flowers, dandelions, bell flowers, the canopy and the river plants are not thinned, because they carry the colour and the glow. A plant stays or goes by a hash of its own position (src/core/thin.ts), after the seeded stream has placed it, so nothing else in the world moves and a rate can be retuned alone.

  Solids: mushrooms and puffballs at least 1.5 m tall (foliage.json solidFrom; a settler is 1 m) get a collider about their stem or body. Smaller ones stay walk-through, as do grass, ferns, flowers, spikes, lantern flowers, dandelions, reeds and pads. Only plants clear of the trails count (near a trail they're drawn shorter). Solid plants are drawn in their own meshes, which the dawn clearing of a claimed camp does not hide, so a camp never holds an invisible wall; tent spots already avoid colliders. Also solid now: the woodpile, the washing-line posts (the line is overhead), the house fences and the lantern posts. Already solid: trunks, rocks, giant mushroom stems, houses, the cauldron, stalls, the bonfire, the Forum board and the bridge rails.

  Tents are not in this change. They are placed by players, so client and backend1 make them solid from the shape boxes in content/rules/tents.json (the back 80% of the depth, the doorway open, sleep through the sleep action).
- 2026-12-16 [visuals]: # Trails you can walk (visuals, 2026-12-16)

  - **Why:** a settler standing on a trail was pushed off it at 160 points (the trail test). Trails crossed or ended on solid things: the dance orb, the brew pot, Bernardo's stand, a goblin house, a giant tree trunk by the plaza, fence and line posts, and five giant mushroom stems.
  - **Trails bend round what stands at a place (content/world/paths.json):**
    - Trails that met at the dance orb or the brew pot now stop at its rim.
    - The village and market trails pass beside Bernardo's stand.
    - The hall trail bends round the big trunk.
    - The wishing-well trail meets the root arch along its axis, so it doesn't clip the rail.
    - The long walk leaves the plaza west of the goblin houses and the trunk.
    - The caves trail has no way through north of the trunk. It now branches off the long walk and goes south of the trunk, between two giants.
    - The map is repainted from the new trails.
  - **Thin solids by a trail aren't solid (src/world/openTrails.ts):** this covers posts and thin stems up to 0.12 m with no height band, whose edge is within 0.6 m of a trail's edge. They are drawn as before. Bridge rails stay solid.
  - **Giant stems (part b):** five giants' stems still stand on trails. They step off with the giant-heights change (#326). Until then tests/e2e/trails.spec.ts lists them as known.
  - **What moved:**
    - colliders.json: 4 thin circles out (2 thin stems on the new trails, the washing line's 2 posts) and 2 thin stems in where the old caves trail was. 946 in all.
    - One fungi spot (candleflame-2) moves 1 m east, off the new village trail.
    - The paths test now asks that a trail reaches each place within 2 m (the orb and the pot are solid at their centres).
  - **Rollback:** revert this change. Nothing else depends on it.
  - **Market to dance ground:** its first bend is at (−6.7, 98.8), so the trail clears Bernardo's stand at its old spot and at props' new one (#376, (−8.9, 99.3)). candleflame-2 moves again, to (−5.0, 101.2), off the new bend.- **After #376 (Astra's landmarks):** three trail points were inside its new solids, so they move to the rim. The village/hall junction moves to (−8.9, 104.3), beside the communing orb stand. The village walk now ends at (−14.1, 97.57), at the cooking fire's rim. The long walk meets the root-arch trail at (16.06, −12.73), at the wishing well's rim. Each is within 2 m of its place.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: Invite codes, as built
  files: [server/core/invites.ts, server/invite-hash.ts, server/migrations/0035_invites.ts, server/admin.ts, server/town.ts]
  ---
  - **Gap (from backend2's v1 audit):** any email that passed Access got an account on first connect.
  - **Decision (plan approved by the PM):** a new account needs an invite code (accounts.md §17), checked and marked used
    in the same transaction that makes the account. Returning players and rebirths never need one.
  - **Secrecy:** only the code's hash is stored. A new code is shown once, in the admin view, and never logged, audited or
    alerted. The audit log records the invite's id, not the code.
  - **Never in a URL (client's point):** query strings end up in edge logs, so the code is typed into `POST /me/invite`
    (a request body) and held for that email for 10 minutes. The socket that follows uses it.
  - **Refusals:** `POST /me/invite` answers 400 `invite_invalid` or 429 `invite_wait` with `retryAt`. A new account's
    socket with no code held closes with 4008 `invite_needed`. Five wrong tries in an hour from
    one email means waiting, even with a good code; 50-bit codes make guessing hopeless anyway. Nothing is stored for a
    refusal, and the 18+ question is checked first.
  - **Switch:** `INVITES=on` in production only. Dev, tests and the gated preview stay off unless a test is about invites.
  - **Client:** an invite screen at sign-up step 3 posts the code, then connects with `adult=1` as before.
- 2026-12-17 [backend1]: ### 2026-12-17 · backend1 · Azia, 2026-12-17: journal off for now
  - **Azia:** "Get rid of the journal for now." It's behind a flag, `JOURNAL.enabled = false` (src/sim/journal.ts),
    which the server and the client both read:
    - no buddy offers a journal (no notebook is given), no daily prompts are made, and no `journal` message is sent;
    - `journalSave` and `journalDelete` are refused (`no_journal`);
    - the client hides the J key and the on-screen journal button.
  - **Kept:** the code and the data (migration 33's tables, export and delete), so turning the flag on brings it back
    as it was. Tests of the journal turn it on for their town.
  - **Parked:** sharing with the buddy (J4, #501, draft). The frog says journals are put away for now.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: The buddy's daily prompt (J3)
  files: [server/core/journal.ts, src/sim/journal.ts, docs/design/arcs.md]
  ---
  - **One per New York day**, made the first time that day's journal is sent; yesterday's pending prompt lapses.
  - **Source:** characters' bank for the buddy.
  - **No repeats** within min(60 days, bank size − 1): a bank of 20 is a shuffled cycle. To get the full 60 days, a bank
    needs more than 60 prompts; characters offered more if wanted.
  - **In the journal only for now.** The buddy raising it in conversation changes the dialogue prompt, so it waits
    until replay fixtures can be recorded again (the API key is at its usage limit until 2027-01-01).
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: Journal storage and messages (J1); drafts are never read
  files: [server/migrations/0033_journal.ts, server/core/journal.ts, shared/messages.ts, shared/protocol.ts, docs/design/arcs.md]
  ---
  - **Drafts are private and unread (Azia):** no AI or code reads a draft: no scoring, no keyword checks, no logging.
    - A draft is only stored, sent back to its owner, exported and deleted.
    - Only a piece the player shares with their buddy is read (J4).
  - **Migration 33:** `journals`, `journal_entries`, `journal_prompts` (the PM's allocation: delete 31, events 32).
  - **Messages, agreed with client:**
    - Server → client: `journal` (whole, to its owner only), `journalSaved {entryId, updatedAt}`.
    - Client → server: `journalSave {entryId?, title, body, promptId?}`, `journalDelete {entryId}`.
    - Refusals: `error journal_refused` (`no_journal`, `not_found`, `too_many`).
    - The buddy's answer to a shared piece is the entry's `response` field (J4).
  - **Limits:** title 120 characters, body 20,000 characters (JS string length), 200 entries.
    - A shared piece can't be edited, but can be deleted.
    - Only `journalSave` may be larger than 4 KB on the wire, up to 64 KB.
  - **Account data:** the export includes all three tables; delete removes them.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: The journal is given (J2) and the buddies' banks schema
  files: [server/core/town-core.ts, src/sim/journal.ts, shared/journal.ts, src/sim/journal-banks.ts, docs/design/arcs.md]
  ---
  - **When it's given:** in a conversation, after a judged turn, if the player has no journal, when both hold:
    - depth (recognition + continuity, averaged over the last 5 judged turns, from 3 on, with no intimacy bonus) ≥ 4;
    - friendship ≥ 40.
    - The first NPC to get there is the buddy for good.
    - Never on a care turn (no judgement) or at the bedside.
  - **How:** the NPC's reply first, then one of its offer lines (a stored line, so it remembers giving it), then the
    `journal` message. Logged as `journal_given` with no text.
  - **Banks:** `shared/journal.ts` `JournalBank` (zod) for characters' `content/cast/journal/<npc>.json`.
    - Each bank has offer lines, at least 20 unique prompts and sit-with-it lines.
    - A test checks every prompt's theme is one of that NPC's `journalThemes`, and that all themes are used.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: Memorial trees shaped like the life that died; tents leave them room
  files: [shared/settler.ts, shared/messages.ts, server/core/town-core.ts, src/sim/tents.ts]
  ---
  - **Shape (agreed with props, PM approved):** each tree in `memorials` carries `shape`: that life's `kin`, `size`,
    `morphs`, `hair`, `parts` and `palette.glow`. Pattern, expression and keepsakes are left out for now.
  - **No migration:** final death keeps the life's players row, and its settler record is never written after death (a
    new life is a new row). So the shape is read by joining the tree to its life: always the shape at death, never a
    later life's.
  - **Fallback:** a missing or unreadable record gives the plain drifter's shape (`defaultLook('drifter')`).
    - **Deleted accounts:** this is also what a deleted account's tree shows. The life's row goes with the account and
      the tree stays, unnamed, as a plain drifter (PM approved: a shape is a personal detail).
    - **Export:** gets the shape for free with the dead life's settler record.
  - **Keep-out:** a tent's edge must stay `TENTS.memorialClear` (1.5 m) from any memorial tree (Azia). Otherwise it's
    refused with characters' line: "too close to a memorial tree; leave it some room".
    - **Client preview:** `memorials` is optional in `pitchProblem`, so the client's preview keeps working until it
      passes the trees.
  - **Frog:** the tent-pitch answer names the new reason, with "memorial" as a keyword.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: New arrivals choose less and have a home from the first frame (first-session brief)
  files: [shared/settler.ts, src/sim/tent-sites.ts, tools/world/tent-sites.ts, server/core/town-core.ts]
  ---
  - Behind `NEW_ARRIVAL = "on"`, off everywhere until the client and the lessons are ready.
  - At creation: drifter only, one build, no face choices, one glow (`#ffc070`), no keepsake or history, no apostrophes.
    Stored records read as before.
  - The server takes the best free site from content/world/tent-sites.json, stands the tent at once and puts the settler
    by its door facing the frog. Room for a mature Dreamseed beside it stays reserved (radius 1.2, height 2.6)
    [DEFAULT, Azia to confirm]. Overhead room isn't checked yet (colliders are ground level).
  - A new life after final death gets the same ready home [DEFAULT, Azia to confirm].
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: Ops alerts in the admin view, and a watchdog cron
  files: [server/core/ops-alerts.ts, server/migrations/0034_ops_alerts.ts, server/worker.ts, wrangler.toml]
  ---
  **Decision.** Ops alerts (§19.10) are rows in `ops_alerts` (migration 34), shown at `/admin/ops-alerts`
  apart from wellbeing alerts. They carry numbers and ids only, never player text. A repeat of an unseen kind
  within 6 hours bumps a count instead of adding a row. A Worker cron every 5 minutes is the watchdog: the
  Durable Object's alarm drives the tick, so it can't report its own stop. Over 3 minutes stale raises
  `tick_stalled` and re-arms the alarm.

  **Why.** One place for everything Azia should know about the running world, cheap (the cron is free), and
  safe to push later because nothing in it is a player's words.

  **Open.** How alerts reach Azia beyond the admin view (a GitHub issue, Cloudflare email, or something else),
  and whether a wellbeing alert sends a text-free "an alert is waiting" push. That is Azia's to decide, via the PM.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: One tent spot each (survival.md §16.2)
  files: [server/core/town-core.ts, content/cast/frog/help.json]
  ---
  The server refuses a second pitch once a settler has a claim or a standing tent: "you already have a tent spot". Moving
  camp isn't in v1. A resend of the same pitch is still answered as done. Final death removes the camp, so a new life can
  pitch.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: The production environment, approval-gated deploys and rollback
  files: [wrangler.toml, .github/workflows/deploy-production.yml, tools/smoke/production.mjs, docs/runbook.md]
  ---
  - **Gap (from backend2's v1 audit):** wrangler.toml had no production environment.
  - **Decision (plan approved by the PM):** `[env.production]` is the Worker `lantern-hollow`, world `hollow`.
    - **Settings:** live AI, `HARD_DAILY_USD = 12`, invites on, R2 backups and the watchdog cron.
    - **Left out:** no dev identity, no restore, no chess.
    - **Fails closed:** with no domain and Access set up yet, identity is refused with a 503.
  - **Deploys:** only through the deploy-production workflow. It is started by hand from main, and its deploy job waits
    for Azia's approval (the GitHub `production` environment). Then the checks, the deploy and the smoke test (everything
    behind Access).
  - **Rollback:** a failed smoke test rolls back to the version before automatically. Migrations stay additive only, so
    the older code runs on the newer schema (its `migrate()` skips). A disaster restore is its own deliberate deploy (the
    runbook).
  - **Rollback drill:** on staging before the first production deploy, using the next real migration, never a made-up
    one, which would push staging's schema version past the real migration with that number.
  - **Azia, before the first deploy:** the domain, the Access app, the R2 bucket, the secrets, the GitHub environment with
    herself as reviewer, a scoped Cloudflare token (not the all-access one), and Actions billing.
- 2026-12-17 [backend1]: ---
  date: 2026-12-17
  session: backend1
  topic: Settler looks on the wire
  files: [shared/settler.ts, shared/messages.ts, server/core/town-core.ts]
  ---
  - **Gap (found by visuals):** settler creation stored each life's look, but the server never sent it, so every player
    was drawn as the default settler.
  - **Decision (plan approved by the PM, shape agreed with client):** one zod schema, `SettlerLook`, for creation,
    storage and the wire. It is sent once per arrival, never in the every-tick `snap`:
    - your own in `welcome.look` and `settled.look`;
    - everyone's on their entry in `welcome.players` and `joined`.
    - A first settler or a rebirth re-sends `joined`, and the client rebuilds that model in place. Embodiment changes no
      look, so nothing is re-sent then.
  - **Safety:** the look holds enums, colours, numbers and catalogue ids only. A stored look is re-checked before it's
    sent; if it fails, none is sent and the client draws the drifter. A deleted account's look is never sent again.
  - **No migration:** the look already lives in each life's `players.settler`.
- 2026-12-17 [backend2]: Newcomers' walks in are planned at build time (living-npcs.md §14, "Arrivals"): `tools/world/arrival-paths.ts` plans each one from its entry to its arrival seat against the world's colliders and writes content/world/arrival-paths.json with a hash of those colliders; the server uses a stored walk only when the hash and both ends match, and otherwise plans it as before. This takes Augie's walk in from the dark grove (about 1 s to plan under load) out of the 19:30 tick. Anyone changing content/world/colliders.json (new giants, caves, landmarks) regenerates the file in the same PR: tests/unit/arrival-paths.test.ts fails with the command until they do. Re-planning only the route legs a new tent touches follows separately.
- 2026-12-17 [backend2]: The NPCs who aren't there at launch arrive one an evening, in a fixed order (Azia, 2026-12-17, faster than the plan's weeks): Lune on the town's first evening, Augie the second, Bernardo the third, at 19:30 New York. The town "opens" at its first settler's sign-up; if that is after 19:30, Lune comes the next evening and the others follow on consecutive evenings. An arrival waits for the one before it and never shares an evening with it; one missed because the server was down happens later that evening (before 23:00) or the next. Each arrival is a pre-written scene with no AI: the newcomer appears at an entry point and walks to the cooking fire (Bernardo steps out of the tent behind his stall to his stand, the shy reveal), the free residents gather, and characters' lines play as overhearable bubbles. Every resident keeps characters' memory note, one episode names who was there, and that night's Forum leads with characters' piece as written. The residents are rebuilt from meta on restart, so who has come survives. Lune carries `companion: "moss"` for clients to draw Moss following her; Augie's and Bernardo's tents are props' world props, shown while their NPC is in the snapshot (Bernardo's from day one). The frog's help hides entries marked `after: <npc>` until that NPC is in town and swaps in the latest arrival's "people" answer. Lune arriving starts the town events chain, so the first gathering is at least two days after opening. Numbers in `ARRIVALS` are [DEFAULT, Azia to confirm] except the order and the one-an-evening pace, which are Azia's.
- 2026-12-17 [backend2]: NPCs react to settlers' public chat (multiplayer.md §12, #8 part A). An NPC within 8 m hears public chat, never whispers (those keep their own overhearing rule). A cheap pass in code scores the last two minutes of lines said near it, at most six: its name 3, a favourite thinker 2, one of its interests 1, a name it knows 1, each counted once. Below 3, nothing happens and nothing calls the AI. At 3 or more, one small decision call (job `overhear`, haiku) gets the lines as nonce records (security.md §15) and answers ignore, approach or eavesdrop, with a line, juiciness and a gossip paraphrase in its own words. An approach walks over through the visit errand, stands about 2 m off within talk range, faces the speaker and says its line. Everyone else close by hears it, and players can answer it, so it becomes a group talk. In part A, eavesdrop keeps only the paraphrase; hiding and being caught come in part B. What it keeps is a tainted `overheard` memory about the speaker, never their words. The Forum never prints one. Limits [DEFAULT, Azia to confirm]: one reaction per area (15 m) every 20 s, 15 minutes per NPC, 6 decision calls an hour for the whole town. Nothing ever reacts to: a settler in their first 10 minutes, a settler who is mid-talk (host or group member), a ghost, an NPC that is busy (talk, bedside, errand, chess, typing hold), lines near which someone may have stated an intent to die (§16.10 pre-filter: nothing is overheard there), or a settler about whom someone nearby has an open report (never revealed to anyone). The decisions are stored in `chat_reactions` (migration 37), included in account export and delete. The decision prompt is new, so its replay recordings are on the re-record list; no recorded prompt changes.
- 2026-12-17 [backend2]: Test builds can see when a conversation first runs deep: `npcSay` carries an optional `deep: true` on that reply (deep as guidance uses it, npcs.md §5.3a: the mean recognition + continuity of the last 3 judged turns ≥ 4), for e2e such as the Hank slice. Only a town with `testSignals` sends it, and the deployed town sets that only when `LLM_MODE` is not live, so players never receive it: depth is a relationship value (#161). In mock mode (no AI) a player turn of 60 or more characters is now judged as recognised and continuing (recognition 3, continuity 2), so three such turns reach deep talk; shorter turns stay unjudged as before. Live, replay and record modes are unchanged, and no recorded prompt changes.
- 2026-12-17 [backend2]: A newcomer's first words are built (living-npcs.md §14, "Arrivals"): for `ARRIVALS.firstWordsDays` (3, [DEFAULT, Azia to confirm]) after Lune, Augie or Bernardo arrives, the first time it meets a settler it has never spoken with (neither has talked to the other), it comes over regardless of its mood, like Hank with the knife, and opens with one of characters' pre-written `firstWords` lines from content/cast/arrivals/<id>.json, the player's name cleaned as in NPC turns. No AI call and no recorded prompt changes; after that first opener, conversation runs as usual. Founders never do this.
- 2026-12-17 [backend2]: Azia confirmed the care moment in a group talk (survival.md §16.10, multiplayer.md §12), as built in #468: a quiet private exchange. A turn that takes the care path is never heard by the other settlers in the group. The speaker stays listed, so the others see no leave and no gap. Their care exchange reaches only them and never enters the group's history. The group size of 4 stays [DEFAULT, Azia to confirm].
- 2026-12-17 [backend2]: Group talk, part B (multiplayer.md §12). After a lull in a group conversation, the NPC's goodbye is written for everyone there, from the group's lines, and every member hears it once. With nobody else listening, the goodbye prompt is exactly the one-to-one one. If the host talks alone after a care turn (§16.10), the host gets their own one-to-one goodbye and the others hear a plain pre-written one, so nothing private reaches them. A settler's line that the group heard is kept like public chat (chat_log, 7 days, report snapshots only), so a report can show what was said in a group talk. Care turns and lines the pre-filter matches are never heard, so they are never kept. The group goodbye is a new recording, on the re-record list. Closing the talk box (Esc or a click outside) sends `talkLeave`: that settler's part in the talk ends at once, one-to-one or group, as if they had walked away, so the others see them leave instead of waiting for the lease (PM, 2026-12-17).
- 2026-12-17 [backend2]: Group conversations (multiplayer.md §12) are built on the server. A settler in talk range of an NPC that is talking with someone else joins that talk instead of getting `npc_busy`, up to 4 people together [DEFAULT, Azia to confirm]. A talk that is private can't be joined: a care exchange (§16.10) or the bedside scene. The first settler (the host) keeps the NPC's conversation lease, and the others are rows in `npc_group` (migration 36). The NPC takes one turn at a time and makes one AI call per turn. The group turn's prompt adds one line naming who is listening and reads everyone's lines since the group formed. The speaker's own notes, deals and journal stay out of what the others hear, and each settler's line is judged for that settler only. With nobody else listening, the prompt is exactly the one-to-one prompt, so recorded fixtures don't move. The other members get `talkHeard` (the speaker's line and the NPC's answer) once the NPC has answered, and `talkGroup` on every join and leave. Members who walk off, log off or die are out. A leaving host hands the talk to the longest-standing member, and a lull's goodbye is said once and heard by everyone. **§16.10 in a group (Azia, 2026-12-17):** a turn that takes the care path, raises an alert or matches the pre-filter is never heard by the others. The speaker then talks with the NPC alone, unseen. They stay listed in the group, so the others see no leave notice and no gap. Their later lines never enter the group's history, and they no longer hear the others' turns. The group recordings (two settlers, a judged group turn, a care turn in a group) are on the re-record list.
- 2026-12-17 [backend2]: NPC routes are re-planned incrementally when tents change (living-npcs.md §14, "Arrivals"): each NPC keeps its planned legs with the cells and straight lines its path search tested, and a collider that comes or goes re-plans only the legs it could reach (its bounding circle within the NPC's radius of a tested cell or line). The routes are exactly those of a full re-plan, which a randomised test over many pitches, strikes and boxes checks. Measured under load, a tent pitched away from an NPC's paths now costs 3–30 ms instead of 50–1200 ms per NPC; a tent along one of Augie's long legs from the dark grove still re-plans that leg (about 0.6–1 s instead of 1.2 s).
- 2026-12-17 [backend2]: NPCs hold still for a talk (npcs.md §5.5g, PM 2026-12-17, from client's Hank slice). When a settler within talk range types to a free NPC, it stops and faces them for 20 s after the last keystroke, or until their line arrives. It isn't claimed, so others may still talk to it, and its route then resumes from where it stopped. An NPC walking home from an errand (after the knife visit, say) stops for anyone typing or talking to it within range, and walks home from that spot once the talk is over. The welcome and knife visits never take an NPC someone is typing to. Routes never snap ahead: the code that repairs a pause nobody holds no longer resumes a route while an errand or a bedside holds the NPC. That repair was why Hank jumped about 41 m mid-talk: his route clock ran on while he walked home, and he snapped to where it had got to. After the bedside scene the NPC also walks back to its route. A visit now stands within talk range of the settler, not just within greeting range (a spot nudged off a tree had left Hank 4.4 m away and unable to hear).
- 2026-12-17 [backend2]: The town events' people layer is built without AI (specs/town-project-v1.md §2, "Built (the people layer)"): characters' words in `content/cast/events/` (one file per kind plus `shared.json`, schemas in shared/cast.ts that reject any slot a field doesn't take) play as written. NPCs mention an event in their own words; at each evening the NPCs there say arrive, beat and leave lines as overhearable bubbles (the reading circle's per-evening lines and its passage, Lune's song verse after her intro at the lantern evening); keepsakes carry dated words; each NPC who came keeps a note naming who came; a fizzle ends with "just us" lines and leaves Lune a private hurt thought and memory (never a bubble, per the PM); that night's Forum leads with Bernardo's written piece. Player names go through the same cleaning as in NPC turns. Recorded prompts are unchanged: nothing changes before an event is planned, and none is before Lune arrives. Lune's proposal, invitations, the steward and the AI song come later and join the re-record list then. Timings (`arriveAfterMs`, `lineGapMs`) are [DEFAULT, Azia to confirm].
- 2026-12-17 [backend2]: The town project's events engine is built without AI (specs/town-project-v1.md §2, "Built"): once Lune lives in town, the lantern evening (at the town cooking fire), the reading circle (three evenings at its own place by Palm Court, `reading-circle` at (−21.1, 112.2)) and the river swim (at `swim-bend`, which visuals adds with the wading beach; until then the swim is passed over) run in turn, each 7–10 days after the last and announced at least 2 days ahead. Evenings start at 19:00 New York and the swim at 06:30. The free residents gather round the place; two players within 15 m at any one evening make it happen, otherwise it fizzles. Players who came get a keepsake (three new `keepsake` items), the NPCs keep a memory naming who came, and a fizzle leaves Lune a hurt thought. Every NPC turn carries a code-made line about the event coming up, and clients get a `townEvents` message. The steward, Lune's proposal, the song and the Forum write-up come with the people layer (PR 2). The state is in migration 32, numbered after backend1's 30 and 31 per the PM. Numbers are [DEFAULT, Azia to confirm]; the places and "two players or it fizzles" are Azia's.
- 2026-12-17 [backend2]: The §16.7 welcome is built (PM-approved plan). Thirty seconds after a new settler first comes in (`WELCOME.afterMs`), if they have no camp and haven't talked with anyone yet, the most active free NPC walks over on the same visit errand Hank's knife uses (survival.md §16.7 step 6), and says one of its pre-written welcome lines. A free NPC is not talking, not at a bedside, and not on an errand; the choice is the most active within `nearM` (80 m), else the most active anywhere, with ties to the nearer. The lines are characters', in each cast file's `welcome` (two per NPC, at most 400 characters, slots {name} and {place} once each, checked by the schema). They point at dry ground near {place}, away from the water, and say the tent stands at dawn so the first night is under the stars; most send you on to Simone (Simone invites a talk instead). They never name keys: in the PM's words, the hint teaches the keys and the townspeople point at the world. The line goes out through the pre-written opener path, so the welcome itself costs no AI; the settler's reply is an ordinary AI turn, with the welcome in the history. Activity counts only rows that exist: distinct days the NPC talked with players in `lines`, plus the director's events it was in, over 7 days. {place} is the nearest named place with no camp within 15 m where a tent can actually be claimed close by (the claim's own checks, tried round the place). It is never water, the arrival bank, a shared clearing or an unbuilt placeholder, since tents are refused on all of those; with none, it is "the trees". Nothing else about any player goes into the line. A settler is welcomed once ever (meta `welcomed:<player>`). A settler with a camp already, one who has talked with an NPC, or one nobody free could reach within 10 minutes is marked as past the welcome. Hank's knife visit now waits for the welcome (at least 60 s after it) and for the settler's claim, as well as 90 s in town. If Hank is the welcomer, his welcome walk carries the knife: his lines hand it over and the gift is given in code with that line. The tent kit is still granted on arrival, so nothing depends on the welcome happening. The tent frog has a "who will welcome me" entry (characters). Numbers are [DEFAULT, Azia to confirm].
- 2026-12-17 [characters]: # Onboarding lines and the special mushroom (characters, 2026-12-17)

  For Azia's first-session brief (docs/design/drafts/first-session-brief.md): all prewritten lines live in
  content/cast/onboarding/ (frog, hank, bagel, simone, objectives, planting, items), keyed by stable beat ids.
  The frog's farewell is Azia's approved copy, word for word; everything else is [DEFAULT, Azia to confirm].
  Simone's special pair is **lacepipe** (PM, 2026-12-17; speckled sweetcap is the backup): it is already
  Simone's, and it leads into the future shared-mushroom scene. Quest specimens spawn outside the season rules.
  Item text stays plain: no effects promised, and the Dreamseed never hints at its mature look.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: Delete my account in ⚙
  files: [docs/design/accounts.md]
  ---
  ⚙ → Privacy and data now has "Delete my account" beside "Export my data" (accounts.md §17, backend.md §20.10, on
  backend1's #433). The screen uses characters' wording (docs/design/drafts/account-delete.md) [DEFAULT, Azia to confirm]:
  what is lost in five plain lines (memorial trees stay, without a name), the export offered first, then one typed
  confirmation: the living settler's name (case and spaces ignored, as the server checks), or DELETE between lives and
  before a first settler. "Keep my account" sits beside it, focused first; Esc does the same. A refusal says nothing was
  deleted. Once the server answers `accountDeleted`, the client stops reconnecting and shows only the closing line, and
  the game is held. Online only: in solo play the screen explains it waits until you're connected.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: Cook in the A menu
  files: [docs/design/survival.md]
  ---
  With backend2's #359 on main: within 3 m of the town's cooking fire (places.json kind "fire"), A offers "Cook {the
  item}" for the first raw thing in your bag that cooks (`cookable`, content/rules/cooking.json), and sends
  `act {type:'cook', slot}`. The server's `cooked` event shows as characters' line "You cook {the raw item} over the
  fire: {what came off it}, hot and fresh." Refusals: rotten "That's gone rotten. Fire won't save it.", not cookable
  "That won't cook."; anything else (e.g. no fire here) reads as the server sent it.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: The painted cursor never turns into the system one
  files: [CLAUDE.md]
  ---
  Azia's playtest (17 Dec): "sometimes the custom mouse, sometimes a regular one". The cause is Chromium's rule for big
  cursors. An image over 32 px is shown only while it fits wholly inside the page; otherwise the browser uses the next
  cursor in the list, the system arrow (blink EventHandler::SelectCursor). Ours are 64, 96 or 128 px, so near the right
  and bottom edges, where the ⚙, fullscreen and bag buttons and the keybar sit, the painted cursor dropped to the plain
  one. Near an edge the set now switches to its painted 32 px images (already in the set). Back inside, it returns to
  the chosen size. The few things the browser styles itself (links, summaries, labels, pickers, checkboxes) now use the
  painted hover cursor too; text fields keep the text cursor. A new e2e sweeps every point of the page for a non-painted
  cursor in the world, map, bag, settings, privacy, fullscreen and creation, and checks the edge switch at each size.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: Group talk in the talk box
  files: [docs/design/multiplayer.md]
  ---
  With backend2's #468 (multiplayer.md §12): Space on an NPC already talking with someone joins you in, through the same
  talk box. Under the NPC's name a small line says who else is there ("with Kip, Mo", from `talkGroup`, leaving you out);
  joins and leaves are plain notes in the box, in characters' words ("{name} joins you." / "{name} leaves.", the same for
  walking away or disconnecting) [DEFAULT, Azia to confirm]. The others' lines and the NPC's answers to them
  (`talkHeard`) show as "Name: text", text only. A line from the NPC to everyone (today the lull goodbye) ends the talk as
  a goodbye does. `npc_busy` (full at four, or a private talk) now reads "{Name} is busy with someone just now. Try again
  a little later.", which never says which. Nothing shows when a turn takes the care path (§16.10). The tent frog's
  answer is characters' (their branch, picked into this PR).
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: The Hank slice, end to end
  files: [CLAUDE.md]
  ---
  tests/game-e2e/hank-slice.spec.ts plays the first milestone (CLAUDE.md §0) against wrangler dev with mock AI, at
  walking pace: arrival, the first settler, the tent, Hank's knife and greeting, a hunt, cooking at the town fire, a
  meal, and five turns of talk with Hank. Each stage runs even if one before it broke, and reports what broke. Fixes it
  found on the client: a local test account's `&create=1` now reaches the socket (it never did, so no first settler could
  be made there); an NPC's opener bubble goes once you open the talk (its line was on screen twice); A offers Hunt only
  within 2.0 m, half a metre inside the server's 2.5 m reach, because a moving creature left reach between the offer and
  the server's check ("Too far.").
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: The journal's writing pages (J1 UI shell)
  files: [docs/design/arcs.md]
  ---
  Built against backend1's J1 shapes (agreed 2026-12-17), behind a mock until their schema is on main:
  - The J panel gains the writing pages once the server's `journal` arrives (no message, no journal): the buddy's
    prompt (with "Write to this"), a new page, and the list newest first with a "shared" mark.
  - A page has a title (≤ 120) and a body (≤ 20,000 characters, as JS counts them), with a quiet count in the last
    thousand. It saves 5 s after you stop typing, on Save, on leaving the page and on closing the journal; one save at
    a time, and what changed meanwhile follows when it lands (the server allows 10 at once, then 1 every 2 s).
  - A shared page is final: read-only, with the buddy's `response` under it. Share (J4; the button shows only when the
    connection can send it) and Delete each ask first.
  - `journal_refused` is one plain line in the page; the draft stays.
  - Private: drafts are only in memory here (never localStorage, the console or a bug report; a test checks the bug
    report and localStorage). The test hook gives a draft's length, never its words.
  The words are characters' ([DEFAULT, Azia to confirm]), in one table (src/ui/journal.ts WORDS).

  On the real messages (J1, #434): `journal`, `journalSaved` and `error journal_refused` drive the page; NetClient
  `journalSave`/`journalDelete`; no Share button until J4. The first journal of a session: arriving straight after
  `welcome` (within 3 s) it is the one you already had, with no line; arriving while you talk with your buddy, characters'
  "{buddy} gives you a journal. Press J to write in it."; any other way, "A journal, yours to keep. Press J to write in it."
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: The map catches up with the world - bridges, the broken plank bridge, townsfolk's tents, caves
  files: [docs/design/hosting.md]
  ---
  The map (M) now also shows, each named on hover like the places:
  - The three bridges, at their middles (the sheet paints them). The goblin plank bridge is drawn broken, as v1 shows
    it, until the world says it's mended (`setMapBridge`, for visuals' #418 `setBridgeState`).
  - Bernardo's and Augie's tents (their routine's tent spot), once each is in the hollow: Augie's appears when he
    arrives.
  - The goblin caves, once the world passes their mouths (`setMapCaves`, for visuals' caves pass).
  Memorial trees now show their name on hover too. The reading circle comes as a place in places.json (visuals'), at
  Palm Court under the palms; the map draws every place on its own.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: Simone, Lune, Augie and Bernardo get their own looks in the 3D town
  files: [docs/design/character-sheets/]
  ---
  Until now only Hank and Bagel had presets; the other four wore the plain settler. Each now has a preset in
  content/creatures/<id>.json taken from the preset sketch on their character sheet, in the current people style
  (Azia rejected Batch 5 v2 as a style), using only parts the biped kit has today. Where a sheet names something the
  kit doesn't have yet, it's left out or swapped for the nearest part (listed in each preset's `about`):
  - Simone: no garden gloves or trowel; dragonfly wings → `wings.fae`; scattered flowers → `hat.flower`.
  - Lune: no travel pack, ukulele or skates; moth ruff → neckcloth; feathered antennae → `feeler.feather`; moth wings →
    `wings.fae`.
  - Augie: no loose pages; long scarf → neckcloth; tuft hair → `combed_forward`; dragonfly wings → `wings.fae`.
  - Bernardo: no spectacles or satchel; cardigan → `coat.long`; his book → `book.huge` in a pocket, as Hank's.
  Every preset gains `brow.soft` in its hair colour (the settler's parts are replaced whole, and the sketches leave
  brows out). The sheets' special animation lists wait for their clips. When the kit gains the missing parts, the
  presets take them.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: Ops alerts in the admin view
  files: [docs/design/engineering.md]
  ---
  Backend1's ops alerts (#444, engineering.md §19.10) get their own admin panel beside Relationships, apart from the
  wellbeing banner (which is about a person, and stays as it is): an "Ops" button, only after `adminWelcome`, that shows
  how many are unseen ("Ops (2)", warm when any wait); the panel lists them unseen first, newest first, each with what it
  means in a line ("The world stopped ticking", "A prompt-injection attempt"…; an unknown kind shows as it is), when, how
  many times, its numbers-and-ids detail as text, and Seen (POST …/:id/seen; a failure says so and keeps it). Fetched on
  adminWelcome, on opening and on Refresh; never stored.
- 2026-12-17 [client]: ---
  date: 2026-12-17
  session: client
  topic: Simpler creation; NPCs never see kin, drifted-from, leaving-behind or the keepsake
  files: [docs/design/accounts.md, docs/design/settler-creation.md, src/ui/creation/flow.ts, src/ui/creation/look.ts]
  ---
  Azia's first-session brief. Creation is five screens: skin and eyes, hair, clothes, tent, name. One body and face for
  everyone; no apostrophes in names; drag to turn the preview.
  NPCs never see a settler's kin, where they drifted from, what they're leaving behind or their keepsake. New settlers
  choose none of these; anything older records hold stays private.
- 2026-12-17 [pm]: # V key in CLAUDE.md §3 (Azia, 2026-12-17)

  Azia approved adding the V = view line to CLAUDE.md §3 (controls): first person stays the
  default; V or ⚙ switches to over the shoulder (visuals' #460). Talking, chess, the
  bedside, the ghost and underwater are always first person.
- 2026-12-17 [pm]: # Client e2e job timeout raised to 40 minutes

  **Date:** 2026-12-17 · **Session:** pm

  The client e2e suite now takes about 20 minutes on GitHub runners (157+ specs on SwiftShader). #359's run was
  cancelled at the old 25-minute limit without any failing test. The limit is raised to 40 minutes so
  slow runners don't cancel green work. If the suite passes 30 minutes, split it into shards instead of
  raising the limit again.
- 2026-12-17 [pm]: # The first session and the first return (Azia, 2026-12-17)

  Azia's implementation brief, now in docs/design/drafts/first-session-brief.md, replaces the first arrival for new
  settlers. It covers the frog at home, Hank, Bagel, Simone's errand, the Dreamseed barter and planting, the frog's
  farewell, and Simone's return visit. It replaces the river arrival, manual campsite choice, dawn wait, rotating
  greeter and timed knife visit. Existing players keep their homes and progress. Its vision line goes into CLAUDE.md §1
  word for word. survival.md §16.7 and drafts/first-hour.md are updated as each part ships; until then, the brief wins.
- 2026-12-17 [pm]: # v1 cuts and the default camera (Azia, 2026-12-17)

  No journal or writing buddy in v1 (the code stays behind a flag). No swimming or underwater reef world in v1 (behind a
  flag). The default camera is high behind the settler, almost bird's-eye like Animal Crossing; V cycles it, over the
  shoulder and first person. CLAUDE.md §0, §2, §3 and §9 are updated to match. The river swim gathering is replaced by
  another event (to be chosen by Azia).
- 2026-12-17 [props]: # Astra's Batch 9 replaces the event stand-ins; three palms frame the reading circle (props)

  Step (c) of the approved event set-dressing plan. The palms are Azia's yes (2026-12-17, via the PM).

  - **Her models:** the 30 files at three levels, built into assets/models/event-props/ with one shared atlas.webp
    (0.73 MB in all).
    - The tool checks every file against her checksums first and reads them only as data. Her sources stay in Drive,
      as for the bridges.
    - Levels switch at her distances: 20 m and 50 m for the small props, and as her manifest gives for the rest.
    - Her `_glow` meshes (the lanterns' paper, the stone's candle, the palms' seeds) are unlit.
    - Her lanterns get only a faint near-white tint each, because her paper is painted warm already. The floated ones
      use her level 1, instanced.
    - Her pole's hook is on its +X side, so the game turns the model a quarter turn to keep the hook facing the fire,
      as the stand-in's did. Strings tie at her `string` socket, lanterns hang from her `hang` socket, and the pages
      lie at the stone's `page` socket.
    - The stand-ins stay only as the fallback if her models can't load.
  - **Palms:** Mooncup (A) south of the reading circle at (−22, 108), Spires (C) north-west at (−22.5, 116.05),
    and Riverfall (B), the widest, on Palm Court's open corner at (−24.29, 109.35). The east side stays open toward
    visuals' pond.
    - Mooncup was first east, at (−16.9, 112.4), until the pond was planned: an ellipse at (−13.5, 112.5),
      semi-axes 3.57 × 2.51 m, with a rim of 1.54 m or more. It now stands 9.6 m from the pond's centre, clear of its
      rim + 1 m + its own trunk whichever way the long axis runs (6.53 m needed).
    - Each is 4.1–4.3 m from the stone, outside the seats and stands (at least 0.73 m clear) and off the trails.
    - Spires and Riverfall are at least 1 m from every solid, the Braid's posts and the orb-keeper's bottle
      included; Mooncup is 1.5 m.
  - **The trunk rule:** each palm is solid round its trunk up to a settler's height (1 m), root flare and lean
    included, as tools/assets/event-props.mjs measures from her mesh (trunks.json): A r 0.42, B r 0.51 (its centre
    0.1 m off the model's origin, kept as `solidAt`), C r 0.42.
    - This is the giants' "stem or body" idea measured directly. Their 1.8× stem rule, applied to her slender
      0.2 m trunks, would miss the 0.42 m root flare and B's 0.43 m lean.
    - The fronds above are passable.
  - **Colliders:** colliders.json 1065 → 1068 (the three trunks). arrival-paths.json was re-run; only its hash
    changed.
  - **`?props=old`:** draws none of it; the stone and the palms stay solid.
  - **Not placed yet:** the sitting rock and the towels, for the swim, wait for visuals' swim-bend beach.
- 2026-12-17 [props]: # Set dressing for the town project's gatherings (props, plan approved by the PM)

  The lantern evening and the reading circle get their props; the river swim's follow once visuals' swim-bend beach
  lands (the place, east bank (10.5, 98), is approved).

  - **Data:** content/world/event-sets.json (schema in shared/event-sets.ts). Per event kind, at its place: the pieces,
    each in a phase, plus lantern strings between poles, lights, the floated lanterns, and `stands`.
    - Phases: `always` (part of the place; the only phase that may be solid), `setup` (from the event day's `setupAt`,
      06:00 New York, until it ends) and `live` (from its start).
    - `stands`: open ground beside the seats for the NPCs who come. The server switch to them is a separate PR, with
      backend2's OK.
  - **Rules:** src/sim/event-sets.ts (pure, unit-tested) reads the server's `townEvents`.
    - An event announced or happening shows its set-up from setupAt to endsAt.
    - Done or fizzled shows nothing.
    - The floated lanterns are let go in the last 20 minutes of a happening lantern evening and drift downstream (−z),
      following the stream's middle.
    - Offline, solo or with an older server, only the `always` pieces show.
  - **Lantern evening, at the cooking fire:**
    - Five lantern poles on a 4.5 m arc round the fire's open side, three sagging strings of paper lanterns, and a
      lantern on each pole's hook.
    - A crate of paper lanterns by Bernardo's stall.
    - 14 lanterns floated from the west bank by the fire, drawn at 1.6× to read beside the lily pads.
    - Spots avoid the giant's stem west of the fire and the bringer's bottle north of it.
  - **Reading circle:**
    - A permanent reading stone at its centre, solid r 0.55, with the ground round it worn bare to 3.4 m (clearClaims),
      so the place reads as a gathering place without palms. Palms are Azia's call.
    - On its days: seven seats on a 2.6 m ring (the tent kit's stools and mats), copied pages on the stone, and two
      small lanterns.
  - **Stand-ins until Astra's Batch 9:** her ids are paper-lantern, lantern-pole, lantern-crate, reading-stone,
    sitting-rock, towel-pile, towel-line and palm-small. They swap in place.
  - **Lights:** each set's lights join the light pool's anchors only while it shows, so nothing changes on an ordinary
    night. Nothing draws from the seeded stream or adds to glowPts.
  - **Colliders:** event-only pieces are walk-through, so an event never changes the world's solids. The reading stone
    is the only new circle.
  - **`?props=old`:** draws none of it, but the stone stays solid.
- 2026-12-17 [visuals]: The two chess boards have their own cleared sites, kept as data in content/world/clearings.json (src/core/clearings.ts). Each site is a rectangle or a ring with an edge, a keep-out for giant stems and a height limit for caps reaching over it. Inside a site the ground is level, easing back into the hills over the edge; the levelling fades out near the water so the river shallows keep their shape. Nothing grows there: plants, flowers, their glows and fungi spots are all kept out, and nobody can pitch a tent.

  - **The Bone Garden** is at (26, −72): 23 × 28 m, board turned π/2. It sits 4 m east of the first plan (x 22), because nearer the water the river's shallows would override the levelling. It is flat to 0.000 m.
  - **The Heartwood** is at (14.7, 131.9): a 3 m ring facing the water, with the giant's stem as its back wall. The giant does not move. The backup spot (z 145.9) lay outside the world (|z| ≤ 140). Flat to 0.12 m.

  Giants, trees and boulders in a site's way move to the nearest good spot (src/world/sites.ts): dry, 2 m off the trails and arrival paths, clear of places, and clear of every big solid, including things already moved. The search has no randomness. Three giants, five trees and four boulders moved, and no moved trunks overlap. Tree roots stop short of a site. Two fungi spots inside the sites were placed again with `fungi-spots.ts --keep`.

  The world's seeded stream must not shift, so everything after a move draws as if nothing had moved:
  - tree pairs and their bridging branches use where the tree was drawn;
  - vine counts use the drawn branch length;
  - the small mushrooms under a moved cap scatter around where it was drawn;
  - the levelling fades out before the water, where plants check the water line.

  The seeds were compared at every init stage against #326, and they match. Colliders changed only near the two sites.

  Azia approved, relayed by the PM ("doesn't need pictures first").
- 2026-12-17 [visuals]: # Flora drawn in map tiles (visuals, 2026-12-17)

  For frame rate (Azia: performance first):
  - Heavy instanced land flora is split into 64 m map tiles, so three.js skips what is out of view, both in the main
    view and in the river's reflection. Meshes under 150k triangles stay whole. Placement is unchanged.
  - The ground-cover kit has fewer polygons (blooms, spike, puffball, small cap). `tools/blender/groundcover.py`.
- 2026-12-17 [visuals]: ---
  date: 2026-12-17
  session: visuals
  topic: Third-person camera - V switches first person (default) and over the shoulder; the boom stops short of solid things
  ---
  - **Decision:** V, or ⚙ › View, switches between first person and "over the shoulder". The choice is remembered on this device (`lh_view`).
    - **First person stays the default** (Azia, via the PM).
    - **Over the shoulder:** the camera sits up to 2.2 m behind you, from a pivot 0.5 m above your eye, along your view.
    - Talking, chess, sleep, the final card, the ghost and underwater are always first person, because they have their own cameras.
  - **Who:** the PM approved the plan as written; client reviews the adapter files (move.ts, input.ts, settings.ts, main.ts).
  - **How:**
    - **Core:** `src/core/boom.ts` is pure. Along the boom it stops 0.25 m short of colliders (circles, boxes, banded bridge rails), giant caps (`shroomTops`, solid to 0.45 r above the underside), and the ground and decks (0.2 m above).
    - With under 0.9 m of room, it's first person.
    - **Adapter:** `src/player/view.ts` places the camera. Pulling in is instant, so the camera never passes through something; letting out eases over about 0.15 s, and reduced motion is instant.
    - It draws your body with `buildPerson` (the default settler), turned to face your view. The body shows whenever the boom is out.
  - **Your own look:** the client isn't sent its own settler preset yet, so you see the default settler, as others see you today. `setSelfLook(look)` switches it when backend1 and client send each settler's look (the PM has asked them).
  - **Not yet:** dragging the mouse turns the view about the camera, not around you; an orbiting drag can come later. Bridge rails above your head block the boom (it's first person under them).
  - **Tests:**
    - tests/unit/boom.test.ts: open ground, yaw and pitch, a stem, too close, a rail's band, a cap, a slope, a box.
    - tests/e2e/view.spec.mjs: V and the default; a walk round a giant stem keeps the camera out of it; ⚙ and V agree.
  - **Frog help:** `third-person`, and the settings answer names the view.
  - **Rollback:** revert this change. Nothing else reads `lh_view`.
- 2026-12-17 [visuals]: ---
  date: 2026-12-17
  session: visuals
  topic: Wing parts with their own look - Lune's dusky moth wings, Augie's smoked glass, folded
  ---
  - **Decision:** a wing part (`wings.*`) can carry its own look. Its `colour` (root), `edge`, `ring` (eyespots) and `lead` (leading edge) win over the palette's. `opacity` < 1 makes it glassy. `fold` 0..1 lays it down the back. `spots: false` drops its glowing eyespots.
  - **Who:** PM after client's #429 (Lune's wings came out white: the wing shader read only the palette). Augie follows his sheet (2026-12-16: no longer a bat), so he gets no bat wings. PM confirmed.
  - **Presets:**
    - Lune (lune.md): dusty grey-gold #b8a888, pale crescent edge #efe0c0, dusky eyespots #6a5a7a, folded like a cape to about the knee.
    - Augie (augie.md): smoked glass #6a5a70 at 45%, an amber leading edge #e0a060, folded tight down his back, no glowing spots.
  - **How:**
    - src/creatures/schema.js keeps these fields, clamped, on wing parts only.
    - src/creatures/assemble.js passes them to src/assembly/materials.js wingMaterial. Glass blends without depth writes and cuts its painted shape itself (alpha test would lose it). It has its own program key.
    - src/assembly/sockets.js turns a folded wing about its own y, mirrored on the left.
  - **Not yet:** the kit's fae wing is the round moth wing, so Augie's are moth-shaped smoked glass rather than Simone's long dragonfly blades (the sheet's `wings.dragonfly` isn't in the kit). A narrow wing shape is a kit job for later.
  - **Tests:** tests/unit/creatures-wings.test.ts covers sanitising, own colours over the palette, glass vs solid, and both presets.
  - **Rim (PM, after #456):** a wing with its own colours takes its rim light 75% from its edge colour (the night's teal keeps the rest) at 0.3 instead of 0.5. Edge-on, a thin wing is almost all rim, and Lune's read pale blue-white. Wings without their own colours are unchanged.
  - **Rollback:** revert this change. Presets without the new fields look exactly as before.
- 2026-12-19 [backend1]: ---
  date: 2026-12-19
  session: backend1
  topic: NPC talk sticks to what the game has, and agreeing to walk together makes the NPC follow or lead (Azia; §15)
  files: [src/sim/in-game.ts, src/sim/prompts/npc.v4.ts, server/core/town-core.ts, server/core/dialogue.ts]
  ---
  - Dialogue prompt v5: a trusted note of what can be done (built from src/sim/features.ts); nothing else is offered.
  - The reply may carry `go`: lead (to one of a closed list of places), follow, or stop. Only the model's reply can; it is
    ignored on a flagged turn, a turn that may state an intent, a care turn, or when the NPC is busy.
  - A walk ends when the settler is 25 m behind, after 3 minutes, or 30 s after arriving. [DEFAULT]

  **20 Dec:** the first re-record showed Hank still teaching hunting, because his sheet says it is his job. The note now
  says it overrides the sheet, for every cast member: a switched-off trade is theirs alone, never taught, suggested or
  tipped. `npm run test:talk -- --check` fails on hunting, cooking or trade advice (`adviceOnWhatIsOff`).
- 2026-12-19 [backend1]: ---
  date: 2026-12-19
  session: backend1
  topic: The v1 tutorial on the server (first-session-v1.md): frog, Simone, one offer (behind NEW_ARRIVAL)
  files: [src/sim/first-session.ts, server/core/town-core.ts, server/core/item-requests.ts, shared/messages.ts, content/cast/onboarding/v1.json]
  ---
  - Steps: move, view, map, find Simone, pick, bag, the pair (0/2), offer, the frog's farewell. No Hank or Bagel.
  - Tutorial mushrooms are private to the learner (one glowcap at Simone's feet, two lacepipes 6–9 m off), so they are
    always there to find and the shared patches are untouched. [DEFAULT] species and distances.
  - Offering needs a recorded request (`item_requests`): once, nothing in return, no friendship score.
  - "Take mushrooms together" gives one line from Simone and uses nothing [DEFAULT, Azia to confirm].
  - After the farewell, two free townsfolk walk to each other (a `meet` errand) and talk as they would anyway.
  - Lines the brief doesn't have yet are placeholders in content/cast/onboarding/v1.json, for characters.

  **20 Dec (Azia, via PM):**
  - The dawn swim is off for v1 and nothing replaces it: `river-swim` is out of the chain in
    `content/rules/town-events.json`; its kind, lines and rules stay.
  - Characters is paused, so backend1 wrote the tutorial's lines in `content/cast/onboarding/v1.json`
    (the farewell is Azia's text) [DEFAULT, Azia to confirm].
  - The goblins' lantern walk and the glade vendors are removed from v1: `lanternWalk` and `gladeVendors` are off in
    `src/sim/features.ts` and named in `welcome.off`; the client stops drawing them. The code stays.
- 2026-12-19 [backend1]: ---
  date: 2026-12-19
  session: backend1
  topic: v1 cut - hunting, cooking and eating, hunger, spoilage, deals and intro visits are switched off (Azia)
  files: [src/sim/features.ts, server/core/town-core.ts, server/core/survival-store.ts, content/cast/frog/help.json]
  ---
  - Code, content and tests stay. `src/sim/features.ts` has one switch each; all are off in v1.
  - The server refuses eat, cook, hunt and every deal action; hunger doesn't fall online or away and arrivals read full.
  - No welcome or knife visit. Creatures still live and can be watched. Mushroom picking stays.
  - Planting and the Dreamseed have no switch: neither can be done yet.
  - `welcome.off` tells the client what to hide. Test servers set `DEFERRED_SYSTEMS = "on"`; production never does.
- 2026-12-19 [client]: ---
  date: 2026-12-19
  session: client
  topic: The client hides what v1 leaves out
  files: [src/ui/features.ts]
  ---
  - Actions and HUD for hunting, cooking and eating, hunger, spoilage and deals are hidden when `welcome.off` names them.
  - Underwater has no server switch: the client doesn't dive unless the page has `?underwater` (the reef's tests use it).
    The code and the reef stay.
  - Mushroom picking stays. The cooking fire stays on the map and in the world (PM, 2026-12-19).
- 2026-12-19 [pm]: ---
  date: 2026-12-19
  session: pm
  topic: V1 scope cut - no onboarding world; hunting, cooking, hunger, spoilage, barter, gardening and the Dreamseed deferred; new tutorial
  ---
  - **Decision:** Azia replaced the first-session brief (17 Dec). There is no private onboarding world: the player enters the shared world, the server picks the tent site, the tent stands at once and the frog starts the tutorial. Hunting and tracking, cooking and eating, hunger and starvation, spoilage, all bartering, gardening and planting, and the Dreamseed storyline are deferred (code and assets kept; systems switched off, interfaces and objectives removed). The tutorial is the frog (move, V, clock and map, find Simone) and Simone (pick, bag, a special pair 0/2, offer one), then the frog's farewell and two NPCs meeting. No Hank or Bagel introductions.
  - **Why:** focus v1 on foraging, exploration, autonomous NPCs, conversation, memory and friendship.
  - **Where:** `docs/design/drafts/first-session-v1.md` (supersedes `first-session-brief.md`); CLAUDE.md §0; LAUNCH-PLAN Stage B.
  - **Consequences:** backend1's private-instance, trade and planting plans are cancelled; the creation, tent-from-the-first-frame and lesson-engine work stays.
- 2026-12-20 [client]: ---
  date: 2026-12-20
  session: client
  topic: Astra's UI look, part 1
  files: [src/ui/theme.css, src/ui/art]
  ---
  - Astra's approved art (panel, wildthings, wordmark; webp) and her three OFL fonts live in `src/ui/art/`, licences beside them.
  - `src/ui/theme.css` loads after `style.css` and only paints: nine-sliced leaf panels, amber Fraunces headings, ivory Lora text. Layout stays in `style.css`.
  - Title: lantern, wordmark, "Come in" (the existing entry), a privacy link. The controls line stays until the shortcut bar (part 2) replaces it.
  - Daytime (Azia, 2026-12-20): the dark panels stay as they are over a day world.
  - The lantern walk and the glade vendors are skipped when `welcome.off` names `lanternWalk` / `gladeVendors` (backend1's #525).
- 2026-12-20 [pm]: ---
  date: 2026-12-20
  session: pm
  topic: Daytime look, warm golden late morning, following New York time
  ---
  - **Decision (Azia, 2026-12-20):** the world look follows New York time. Daytime is warm golden late morning; dusk and night in the evenings keep the glowing palette of `docs/reference/look.png`. Visuals builds day as the daytime palette and drives palettes from the world clock.
  - **Where:** CLAUDE.md §4 (Time of day).
- 2026-12-20 [pm]: ---
  date: 2026-12-20
  session: pm
  topic: Vision premise, mushroom expeditions next, field guide in v1 (J), deadly mushrooms make death reachable, voice chat to be costed
  ---
  - **Decision (Azia, 2026-12-20):** the premise "a strange forest where you and your friends discover extraordinary mushrooms, meet eccentric inhabitants, get into ridiculous situations, and gradually become part of a community that remembers everything" joins CLAUDE.md §1. Mushroom expeditions are the next thing built after the tutorial. The field guide is in v1, opened with J. A mix of mushrooms or a single deadly one can kill, so near death, bedside, ghost and memorial are reachable in v1. Proximity voice chat is planned and costed before any decision. A dawn swim event is off and not replaced.
  - **Where:** `docs/design/drafts/mushroom-effects-idea.md`, `field-guide.md`; backend1 owes the plans.
- 2026-12-20 [visuals]: # The look follows New York time (visuals, 2026-12-20)

  Azia: the look is daytime, warm golden late morning, and it follows the real New York hour; dusk and night in the evenings.
  - **Data:** content/world/look.json holds three whole-look palettes (night = the old look, exactly; dusk; day) and keyframes by
    hour: night until 5, dusk 6.5, day 8.5 to 17, dusk 19, night from 20.5. Between keys every value blends smoothly.
  - **Core:** src/sim/daylight.ts (`lookAt(hour)`, `etHour(date)`), pure, with unit tests. Adapter: src/render/daylight.ts paints sky,
    moon/sun light, hemisphere, haze, river, exposure, bloom, god rays and the glow-prop point lights (`lamps`: a small accent by day).
  - **Shaders:** sky, haze and water read shared uniforms instead of baked numbers; night is pixel-identical (riverbank baseline unchanged).
  - **Tuning panel:** its look values scale the palette about where they started.
  - **Tests and shots:** ?shot holds hour 23 (night), so every picture and baseline stays; `?hour=11` (or `__h.lookHour(11)`) shows the day.
  - **Client clock:** the browser's own time, converted to New York; nothing needed from the server.
  - Self-lit flora and emissive props are not yet dimmed by day (only their point lights are): a later pass.
- 2026-12-20 [visuals]: # Azia's world fixes (visuals, 2026-12-20)

  Playtest fixes, one change. Everything is moved or dropped after the world's random draws, so the seeded stream and
  everything else placed stays as it was.
  - **Removed:** the little code-made fairies, goblin wanderers and village workers, moths, puffballs, dandelions, orb pods
    and little mushrooms taller than 1.2 m (orbs on sticks). Kept: the lantern walk, the Upper Years. Lantern flowers
    became low amber glow mushrooms.
  - **Paths:** 2.4 m wide and cobbled (in the ground shader); nothing stands on them: giants, trunks and rocks step
    aside (`besidePath`), two goblin houses are not built, the walk goes round Bernardo's stall. Tests: paths-clear.
  - **Rocks:** 1.2 m and bigger stand only at the world's edge (38.5 m from the river's middle, plus their radius).
  - **Grass:** half as much, 60% as tall (foliage.json). Small mushrooms keep 1.2 m from a giant's stem.
  - **Camera (P8):** the default is high behind: 6 m back, 4.5 m up, 35° down (src/core/boom.ts HIGH). V cycles high,
    shoulder, first person. Under ?shot the default stays first person (the tests' fixed eye). Tags, labels, sound and
    lights measure from you, not the camera (`eyePos`).
- 2026-12-21 [backend1]: # The field guide on J (backend1, plan B2)

  - Opens on **J**, as a page of the same panel as Promises (a journal still wins the title if one exists). Hidden until there is something in it.
  - One entry per mushroom species found, or heard of (a friend told you). It always shows what the mushroom looks like; its **name** shows by the rule in `content/rules/field-guide.json` (`names`): `hank` (only after Hank has named it for you; the default) or `find` (as soon as you find one). A data switch for Azia to flip.
  - Facts are made from what you do and are stored with how you learned them: using one (`effect:<id>`, experiment), where you picked it (`place:<place>`, observation), the time of day (`time:<phase>`, observation). Facts are words from data, never free text, so nothing a player writes reaches another player or a prompt.
  - **Tell**: stand within 10 m of another settler and press Tell on a fact; at most 8 new tellings an hour. You can pass on only what you found out yourself; the friend keeps it as *heard* (marked with who told them) until they see or try it themselves, which confirms it. Hearsay cannot be passed on further.
  - Migration 40: `field_guide` (found or heard-of) and `field_guide_facts` (fact, how, who told, confirmed). Owner data: in the account export and removed on account deletion. A fact someone told you keeps the teller's id; after the teller's account is deleted it shows without a name.
  - Not in this PR: NPCs telling you facts through conversation (plan B2's "show to Hank" flow for other NPCs); it waits for B5 where the NPCs' memory of effects comes in, so their lines are written once.
- 2026-12-21 [backend1]: # Mushroom conditions: weather, neighbours, shyness, flushes (backend1, plan B3)

  - **Weather** (`src/sim/weather.ts`): rain or not, in three-hour blocks drawn from a seeded stream per New York day (22% of blocks, a default for Azia), so everyone and every restart agree and nothing is stored. `wet` is raining now or in the block before. The server sends `weather` on arrival and each new hour; the client may draw rain from it. Before this, `rainFlush` could never be true.
  - **`needs`** on a species in `content/rules/fungi.json`, all of which must hold: `weather` (`rain` or `dry`), `near` (another species showing within some metres; hides the spot until then), `alone` (shy: pick refused while another settler is within that many metres), `flush` (only during a mycelium flush of its species). Data only.
  - First uses (defaults for Azia): velvet trumpet needs rain (the draft says it comes up after rain), veil lace is shy (10 m). `near` and `flush` are built and tested but no species uses them yet: a species that needs a flush would be found only once a season, which is a design call.
  - `rain` and `weather` in rules read `wet`, so a species that "needs rain" is up in the hours after it as well.
- 2026-12-21 [backend1]: # Mushroom effects: Use on yourself (backend1, plan B1)

  Azia approved plan B (mushroom expeditions) on 20 Dec; this is its first batch.

  - `content/rules/effects.json`: effects are a few primitives from a closed set (scale, speed, jump, gravity, tint, glow, trail, mute, voice range, sway, dance, laugh, reveal), each at most 10 minutes; `uses` maps a mushroom item to the effects it can give (one is picked, seeded by the action message). The first set: pockmark giggles, veil lace shows hidden things (private), violet shelf stretches or shrinks, glowcap glows, beadtuft leaves beads, nettlecrown fizzes (faster, higher), jellylamp floats. Numbers are defaults for Azia to adjust.
  - A new act, `use` (bag, Use): uses up one mushroom, on yourself only, one effect at a time. It is not eating: no hunger, no poison. Eating stays as it was (off in v1).
  - Migration 39 `player_effects`: one row per player (effect, mushroom, started, ends, place). In the account export and removed with the account.
  - The server sends `effect` to you (with the line) and, if the effect is visible, to everyone connected (without the line); a new arrival gets the ones in force. Clients end an effect themselves at `endsAt`. The server's speed cap moves with the effect's `speed`. Reach, talk and tent distances do not change with size; colliders stay on the client.
  - The client draws the primitives later (visuals); this PR carries the data, the rules, the bag button and the frog's help answer.
  - Held back until Azia answers: death by mushroom (B4); built so toxin conditions can plug in.
- 2026-12-21 [backend1]: # The frog's farewell when no tent is standing (backend1)

  - A new arrival is given a ready-made tent when a site is free (giveHome). If none is, they keep their tent kit and pitch it themselves; the tutorial state now records `homeless`, and the frog's farewell uses `frog.farewellNoTent` instead of "go up to your tent". Nothing else in the tutorial mentions the tent.
  - New line, written by backend1 while Characters is paused, **for Characters to review** in the frog's voice: "find yourself a quiet spot, press **A** and pitch your tent. Then **A** again to rest." It names the real action labels, not "Save and Quit" (the open label question from the gap list).
  - No migration: the lesson state is JSON with an optional flag.
- 2026-12-21 [backend1]: # Simone's tip (backend1, plan B6)

  - Once you have found a mushroom, when Simone opens a conversation she would have opened anyway (never a forced one), she may add a tip: where something you haven't found grows, and what it looks like, never its name. At most one every 20 hours, never a species you have found or been pointed at.
  - The spot is **real and showing now** (the server chooses it from the spots you can see, seeded by the day). The words are prewritten in `content/cast/tips/v1.json` (backend1, while Characters is paused) with the place and time from `content/rules/field-guide.json`. No AI call.
  - The tip is also written into your field guide as told by Simone, unconfirmed, until you pick it yourself.
  - Migration 42 `tips` (who, species, spot, place, when, followed). In the export; removed with the account.
  - Not built: Simone offering to lead you there. NPC walks already exist (errands `lead`), but agreeing needs a reply, and a prewritten opener has none; a player who asks her in conversation can already get a walk to a place she knows.
- 2026-12-21 [backend1]: # Voice moderation: blocks, bans, the report timeline (backend1, plan A4)

  See 2026-12-21-backend1-voice.md for the rules and media server.
  - **Block a voice** (`voiceBlock`): both ways, in the database, applied at the next tick; the other person is not told. You get `voiceBlocks` (names, yours alone) on arrival and after each change. Text chat is unaffected. There is no per-listener "mute" on the server: muting someone for now is the client's own volume control.
  - **Voice ban** (Azia only): `POST /admin/voice/ban {playerId, hours?}` (for good if no hours), `/admin/voice/unban`, `GET /admin/voice/log?player=`; each is audit-logged. A ban closes voice only. The banned are let go at the next tick and cannot rejoin. It is a separate call from the report decision, so a report can end in a voice ban without a site ban, and without changing the report statuses.
  - **Reports** now carry a voice timeline in their snapshot: only the two people's own entries (joined, left, started and stopped talking) and, on each start, whether the other was in earshot. No audio, no one else's ids. Reports made before voice have none. The reporter-side clip stays out, as Azia decided.
- 2026-12-21 [backend1]: # Proximity voice: rules and media server (backend1, plan A1 and A2)

  Azia said go on 20 Dec: voice in v1 at about $0, push to talk by default, no clip for reporters, NPCs ignore voice, a one-line "voice is not recorded or monitored" notice.

  - **Media server:** Cloudflare Realtime SFU, audio only, relay-only TURN. Each settler has a publishing session and a receiving session. The browser never talks to Cloudflare's API: it calls our `/voice/start`, `/publish`, `/pull`, `/renegotiate`, `/leave` (Worker → Town DO), so the app secret and TURN key stay on the server and the server decides who may pull whom.
  - **Who hears whom** (`src/sim/voice.ts`): within 12 m, staying until 15 m, at most 6 voices, nearest first; recomputed every second by the Town. Ghosts and the dead neither speak nor hear; a block hides both ways; a voice ban removes you. The client is told `voice { hear }` and may pull only those; a pull of anyone else is refused, and a track the server no longer allows is closed on the media server (so a modified client cannot keep listening).
  - **Push to talk:** `voiceTalk` messages; those who hear you get `voiceTalking` (a speaking ring). Nothing is recorded.
  - **What is written down** (migration 43): `voice_log` (join, leave, talk, stop; on talk, the ids in earshot) for 14 days, for reports; `voice_blocks`; `voice_bans`. Blocks and log rows about you are in your export and removed with your account. No audio is stored or listened to, so the notice stays true.
  - **Off by default:** `VOICE=on` and four secrets (docs/runbook.md). The Permissions-Policy now allows the microphone for the page itself; camera and location stay off.
  - **Cost:** checked Cloudflare's pricing on 21 Dec 2026: $0.05/GB egress after 1,000 GB a month, shared by SFU and TURN. Usage alert at 100 GB (runbook).
  - **Still open for Azia (§16.10):** someone saying aloud that they will hurt themselves reaches nobody, because voice is neither recorded nor monitored. The text path (care lines, alert) is unchanged. A5's notice says so plainly; whether anything more is wanted is Azia's call.
  - **Next:** A4 moderation (mute, block, voice ban, the report timeline), A5 copy and docs, then the client (A3) once this has merged.
- 2026-12-21 [backend1]: # NPCs notice what a mushroom did to you (backend1, plan B5)

  - When a settler uses a mushroom whose effect others can see, every NPC within 15 m (and not on an errand) **saw it**: it writes an episode ("Saw them glowing for a while.", code-made: no name, no player text, §15) and **owes the settler one line** the next time they meet.
  - The line is **prewritten**, one per NPC per kind of sight (size, light, giddy, trail), in `content/cast/witness/v1.json`, written by backend1 while Characters is paused (Characters may rewrite in each voice). No AI call. It is said once, in the NPC's opener, mood or not, within 24 hours; a second sight inside two hours of the first adds no second line. A private effect (veil lace) is seen by nobody.
  - Nobody explains the mushroom: they only say what they saw. This keeps §15 and means no NPC teaches mushroom effects before the field guide does.
  - Migration 41: `effect_events` (who, effect, mushroom, when, where) and `follow_ups`. In the export, removed with the account.
  - Field-guide facts told by NPCs (B2's open item) arrive with B6's tip, so those lines are written once.
- 2026-12-21 [client]: ---
  date: 2026-12-21
  session: client
  topic: Astra's UI part 2: clock, minimap, objective card, what people say, shortcut pill
  files: [src/ui/clock.ts, src/ui/lesson.ts, src/ui/theme.css]
  ---
  - The clock is New York time with a sun from 6 am to 6 pm and a moon otherwise; the round minimap (north up, 42 m to the rim) sits under it, and clicking it or M opens the whole map.
  - The minimap and the map pulse what the lesson `marker` points at (an NPC, a place id, or `home`); on the minimap a far target stays on the rim.
  - The server's `lesson` card is drawn top left (title, **bold** and {key:X} as elements, move ticks, count, ✕ leaves the lessons); each `say` plays once in a leaf panel at the bottom, the frog with its portrait; the farewell stays until closed, then `dialogueClosed` is reported. V, M and I are reported on the current step.
  - A → Offer (when someone within 3 m asked for what you carry) and A → Take mushrooms together (open per `requests.together`) send `offer` / `together`. `npcLines` show as that NPC speaking.
  - The shortcut pill is bottom left and hides while someone is talking. The settings button is bottom right.
  - Follow and lead errands need nothing new: they are the same wire errand the client already walks (it re-plans from where the NPC is, so the pose is continuous).
  - NPCs on the minimap are initials on amber discs until there is portrait art for them.
- 2026-12-21 [client]: ---
  date: 2026-12-21
  session: client
  topic: Effects drawn on bodies, and the field guide as a book of cards
  files: [src/player/effectLook.ts, src/ui/effectMods.ts, src/ui/guide.ts]
  ---
  - Effect primitives are drawn client-side on everyone's bodies (and yours over the shoulder): size, tint and glow (on copies of the body's materials, the originals put back), sway and dance, a trail of beads, sparks or lace, and a laugh bubble now and then.
  - On you: `speed`, `jump` and `gravity` change how you move (the server's cap already moves with `speed`); `mute` quietens the world's sound; a private tint washes your view faintly.
  - `reveal` (hidden things showing through) is not drawn: it needs art from visuals. `voiceRange` is reserved. Laughing has no sound yet, only a bubble.
  - The field guide (J) is a card per mushroom: its name only when the server sends one (an empty outline until then), what it looks like, and three slots, what it does, where and when. Each shows what you found out and how you know it, or an empty outline with no words in it. Tell stays on facts you found out yourself.
  - The weather message needs no client view for now: the rain is visuals' to draw.
- 2026-12-21 [client]: ---
  date: 2026-12-21
  session: client
  topic: The Hank slice follows the v1 first session
  files: [tests/game-e2e/hank-slice.spec.ts, playwright.game.config.mjs]
  ---
  - The live game test (tests/game-e2e/hank-slice.spec.ts) now runs the v1 flow against a v1 server: the game e2e config sets `NEW_ARRIVAL:on` and no longer sets `DEFERRED_SYSTEMS:on`, so hunting, cooking, hunger and deals are off as they are for players.
  - Steps: arrive, settle, the tent that already stands, the frog (move, view, map), Simone (pick, bag, the pair, one offer), the frog's farewell, then the deep talk with Hank. The knife, hunt, cook and eat steps are gone; their code and unit tests stay.
  - The first session found a real bug: the speech panel covered the actions menu, so Pick could not be clicked. Menus and the bag now sit above it (tests/e2e/lesson-layers.spec.mjs).
- 2026-12-21 [client]: ---
  date: 2026-12-21
  session: client
  topic: Proximity voice, the client (plan A3)
  files: [src/voice/rules.ts, src/voice/controller.ts, src/voice/browser.ts, src/ui/voice.ts]
  ---
  - Voice is offered only when the server's welcome says `voice: true` (and "voice" is not in `welcome.off`), on a desktop (not a coarse pointer) whose browser has the microphone API, WebRTC and Web Audio.
  - Push to talk only, hold **B** (V, T, Enter, A, I, J, M, N, F, Space are taken). The key is released by key-up, window blur, or focusing a text field. It does nothing before you have joined.
  - A "Join voice" button by the quality button asks for the microphone (a click, so the browser may ask) and joins; clicking again leaves. First join says "Voice is not recorded or monitored." Settings has the microphone choice (remembered on this device, swapped under a live call).
  - The browser calls our `/voice/start|publish|pull|renegotiate|leave` (relay-only TURN), pulls only who `voice { hear }` lists, never itself or someone blocked, and lets go of those who leave earshot.
  - Sound: Web Audio per voice, full volume inside 2.5 m, fading smoothly to nothing at 14 m, panned left/right by where they stand relative to where you face. Voices play whether or not the game's own sound (N) is on.
  - Speaking marker: a ring and ♪ on the name of whoever the server says is talking. Right-click menu: "Mute their voice" (for you only, this visit) and "Block their voice" (the server's, both ways, kept); the block label follows the server's list.
  - A reconnect while joined starts the call again with the same open microphone. Closing the page leaves.
  - Not done: reconnecting audio after a media-server drop that the page cannot see (the browser's connection state is not watched yet); a mute that is remembered between visits.
- 2026-12-21 [pm]: ---
  date: 2026-12-21
  session: pm
  topic: CLAUDE.md §3 names the J field guide page and the Bag Use action
  ---
  - **Decision (PM, from backend1's docs pass):** §3 now says J is a page of the same panel as the bag, and that Bag → Use applies a mushroom to yourself only.
  - **Where:** CLAUDE.md §3; docs/design/survival.md §16.12.
- 2026-12-21 [visuals]: # The veil lace: the `reveal` effect's look (visuals, 2026-12-21)

  The veil (content/rules/effects.json, `reveal`, tint #e8d9ff, 180 s) is drawn here; the effect state comes from the client (#539).
  - **Lace on the edges of the view:** a scalloped doily of fine perforations, in the final composite (src/render/post.ts, `laceU`),
    made in code, no art asset. It eases in and out (src/world/veil.ts, about a second); the effect's own end ends it.
  - **Reduced motion:** the lace stays off (its edge breathes); the hidden things still show, without their shimmer.
  - **Things you hadn't noticed:** 28 static things (content/world/veil.json, from tools/world/veil-spots.ts, kinds lacecap,
    veilbloom, whisper-ring) drawn as pale outlines with a slow shimmer, seen through leaves, fading with distance. They are
    always there but only drawn under the veil. Never solid, never on the map (first-session §3), not in the seeded world
    (plain meshes on layer 1, so the river does not reflect them and the layout golden is untouched).
  - **Tests:** tests/unit/veil.test.ts (spots on open ground, off trails and places), tests/e2e/veil.spec.mjs (shows, eases away,
    reduced motion). Regenerate the spots after any world change: `npx tsx tools/world/veil-spots.ts`.
  - **For characters:** the frog's help may want a line about the veil's lace (they write the words).
