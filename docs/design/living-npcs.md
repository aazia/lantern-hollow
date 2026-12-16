# Lantern Hollow — Living NPCs: agent loop, memory, idols, awakening, skills, inventions, council, mayor, economy, drama, Forum, voice integrity, phases

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 14. Living NPCs (generative agents)
NPCs are small AI agents. Their task: live as this character in this world. They decide
what to do each day, talk to each other, change their minds, form relationships, learn
skills that change the landscape, and slowly come to suspect they're in a game. This is
modelled on the "Generative Agents" architecture (memory stream, reflection, planning),
kept cheap by using the LLM only where judgement is needed and plain code everywhere else.

**Arrivals (built; Azia 2026-12-17).** The town opens with the founders (Hank, Bagel, Simone). The rest arrive one an
evening, in a fixed order: Lune on the town's first evening, Augie the second, Bernardo the third (`ARRIVALS` in
src/sim/config.ts; rules in src/sim/arrivals.ts; runner in server/core/arrivals.ts). "Opens" is the first settler's
sign-up; the first evening is that day's 19:30 New York, or the next day's when they signed up later. An arrival waits
for the one before it and never shares an evening with it; one missed (server down) happens later that evening, before
23:00, or the next. On arrival the NPC joins the residents (meta `arrived:<id>`, rebuilt on restart), appears at its
entry point and walks to the stage (the cooking fire; Bernardo steps out of his tent to his stand), the free residents
gather, and characters' scene plays as overhearable lines (content/cast/arrivals/<id>.json: the newcomer at the fire,
each resident's reaction, the welcomes). No AI. Then each keeps its memory note, one episode names everyone there,
and that night's Forum leads with characters' piece as written. Lune's state carries `companion: "moss"` for clients
to draw him at her heels. The frog's help (src/sim/frog-help.ts) shows entries marked `after: <id>` only once that NPC
is in town, and its "people" answer is the latest arrival's. For staging, `arrivals.arriveNow(id)` brings the next
one in at once. Clients learn who is in town from a `townsfolk` message (on hello and on each arrival), since
snapshots are range-limited. The cast's tents (shared/npc-tents.ts) are solid on the server: Bernardo's from the start,
another's as its NPC arrives. **First words:** for its first 3 days in town (`firstWordsDays`), a newcomer that meets a
settler it has never spoken with comes over, whatever its mood, and opens with one of characters' `firstWords` lines
({name} cleaned as in NPC turns). No AI. From then on the two talk as usual.
Each newcomer's walk in from its entry is planned when the world is built (`npx tsx tools/world/arrival-paths.ts` →
content/world/arrival-paths.json, stored with a hash of the colliders), so the town doesn't search a long path at
19:30. When the colliders change the file is stale: the server plans the walk as before, and
tests/unit/arrival-paths.test.ts fails with the command to regenerate it.
When a tent goes up or comes down, each NPC's routes are re-planned, but each leg keeps its path unless the change
could reach a cell or line its search actually tested (`LegCache` in src/sim/paths.ts); the result is exactly a full
re-plan (tests/unit/paths-cache.test.ts), at a fraction of the cost for most pitches.

### 14.1 The agent loop (per NPC)
- **Morning plan (1 LLM call per NPC per in-game day):** from their identity, current
  state, recent memories, reflections, relationships and goals, the NPC writes a day plan:
  6–10 blocks like `{time, place, activity, with?, why}`. Activities must come from the
  world's activity registry (§14.5) or be a conversation.
- **Acting (code, no LLM):** routine movement, animations and activity progress run in
  code from the plan. An NPC can re-plan mid-day when something important happens
  (a challenge, a confession, a player bringing news): one call, rate-limited.
  **Errands (built, v1):** something in the world can borrow an NPC for a while, such as a chess board with
  a player waiting (`src/sim/errand.ts`). The NPC's route pauses; it walks around trees to a seat at a brisk
  pace, sits facing the board until released, then walks back and its route picks up where it stopped. While
  it's away, its plan, openers and NPC–NPC meetings leave it alone. A bedside visit outranks an errand.
- **Conversations:** NPC–NPC conversations happen when plans or chance put two NPCs
  together. One LLM call produces the whole short exchange (4–8 lines) as JSON plus its
  consequences: memories for each, relationship changes, opinions changed, gossip,
  new desires. Players nearby see it as speech bubbles and can overhear (§12).
- **Evening reflection (1 call per NPC per day):** the NPC reviews the day's important
  memories and writes 1–3 reflections ("I think I envy Mossbeard's certainty"),
  updates goals, and may update its intellectual idols (§14.3) and game-awareness
  (§14.4).

### 14.2 Memory
- **Memory stream** per NPC: observations, conversations, things players said, things
  they did, reflections. Each memory has a timestamp, an importance score (1–10, from the
  LLM when the memory is created) and tags (people, topics).
- **Retrieval** for any LLM call: the top ~15 memories by recency × importance ×
  relevance (keyword/embedding match done in code). Old low-importance memories are
  summarised weekly into a compact "life so far".
- Per-player memory (what this NPC knows about each player) is a separate summary,
  updated after each conversation, and always included in dialogue with that player.
- **Built (P8 step 2, server/core/memory.ts, src/sim/memory.ts):** every conversation becomes an
  **episode** (who, when, where, a neutral summary, topics, `notable` 0–3), written by one Haiku job
  after it ends, which also rewrites the NPC's **notes** on the player and keeps up to 12 **facts**
  they told it, each dated. Dialogue gets the notes, the facts and the last 3 episodes, dated in the
  NPC's terms ("on Tuesday, by the river"). Memories carry tags and their episode; retrieval is
  recency × importance × keyword relevance. **Bonds** hold relationships (friendship with a player
  0–100; NPC–NPC affinity −100…100 for P10), moved only by bond events with a reason, so falling out
  and making up can be told in the Forum, which reads notable episodes. Without a model, the
  episode is still recorded (date and place, no summary). Care turns (§16.10) never reach any of it.
- **Wired into the town (P8 step 3b):** a conversation is written down when it ends (quiet for 3 minutes, walked
  away, or left); a talk resumed soon after is a new episode. Hank's turn carries what he remembers about *that*
  player. **Private to the pair:** what one player told an NPC never reaches another player's conversation. The
  morning plan and the evening reflection, whose results reach every conversation, read only the NPC's own memories,
  never memories about a player (a test checks this). The Forum and gossip (P10) will need their own rule for what
  can be retold.

### 14.3 Changing minds: evolving idols and opinions
- Each NPC has an **influences** map: thinker → weight (e.g. Schelling 0.8, Böhme 0.2).
  Persuasive conversations with players or NPCs shift the weights (small steps, logged
  with the reason). A new thinker can enter; an old idol can fade.
- An NPC can only quote thinkers who have a quote bank (§5.2). If an NPC becomes
  interested in a thinker with no bank, they talk about them in paraphrase and the request
  is logged to `content/requests.json` so Azia (with Claude Code) can add a bank later.
- Opinions on topics are stored too, so an NPC can say "You changed my mind about that,
  you know."

### 14.4 The awakening: slowly realising they're in a game
- Each NPC has an **awareness** value (0–100), raised slowly by reflection on odd things
  (players who appear and vanish, the sky never changing, déjà vu), and faster by what
  players say and by other NPCs who are further along.
- Stages shape behaviour and prompts:
  - 0–20 *Unaware*: normal life.
  - 20–40 *Uncanny*: small odd remarks, déjà vu, noticing patterns.
  - 40–60 *Questioning*: philosophical inquiry about their world, through their own
    thinkers (Hegel: spirit coming to know itself; the fairy: Schelling's nature as visible
    spirit, the dream-work, Sartre's freedom; the goblin: Thoreau's wakefulness; the
    Chronicler: Pessoa's heteronyms, a character in someone else's book). They ask players probing questions.
  - 60–80 *Suspecting*: talk with other NPCs about it, some form a circle that meets about
    it, some reject it angrily. Disagreements can create rivalries.
  - 80–100 *Knowing*: each reacts in character (acceptance, defiance, joy, despair turned
    philosophical, wanting to leave messages for the players' world).
- **Uneven journeys.** Awareness grows from *exposure*, so NPCs end up at very different
  stages. What raises it: existential conversations with players (scored by the judge as
  `existential_depth` 0–3), existential conversations with NPCs who are further along, and
  their own reflections on uncanny observations. An NPC nobody talks to that way may stay
  unaware for months.
- **Each NPC has an `openness_to_awakening` trait** (0–1) in its cast file that scales how
  fast exposure turns into awareness. Some NPCs are resistant (a practical one may laugh
  it off for a long time), and some have a ceiling (`max_stage`) they never pass.
- **The director keeps the town spread out:** never more than a configured share of NPCs
  in the later stages at once. Awareness spreading between NPCs has a cooldown, so it
  doesn't sweep the town in a week.
- **What awakened NPCs want.** First, always: **to talk to people and understand where
  they are.** Then, depending on how their character has developed (influences,
  relationships, reflections), each chooses a path, in character:
  - **to leave** (they walk beyond the edge of the map one day; they may send letters back
    via the Forum);
  - **to find meaning in daily life** (they throw themselves into gardening, teaching, the
    town);
  - **to make something that lasts**: write a novel (the Chronicler's printing it), build
    a monument, found a tradition, teach at the school: their way of **seeking
    immortality**;
  - **to have children** (§14.10);
  - **to die** (see guardrails below).
  These paths are slow, director-paced, and visible in the Forum.
- **Absolute Knowing (the town's culmination, not an ending).** When most of the town has
  awakened, the director stages a quiet town-wide event at Palm Court, led by Bagel:
  the town knows itself as thought and thinking. The game doesn't end: the hollow carries
  on, changed. NPCs talk differently afterwards (calmer, stranger, more free), the
  Forum prints a special issue, and new NPCs born after it grow up in a town that
  already knows.
- **The statues that don't belong.** Palm Court has a few **photorealistic
  statues and objects** (busts, a rearing horse, a bronze ray, an old clock, a gilt
  mirror: CC0 photo-scans used *as is*, deliberately not restyled). They're the one place
  where the art style breaks. Unaware NPCs think they're just fine old things. From the
  *Uncanny* stage on, NPCs start commenting on them: "Have you noticed those statues look
  ... more solid than the rest of us? As if they were made in a different universe." For
  awakened NPCs they become a symbol and a gathering place.
- **Guardrails for the "to die" path (non-negotiable):** an NPC may come, slowly and in
  character, to accept the end of their life as a philosophical conclusion. It's handled
  only as a **quiet, gentle farewell** (they say goodbyes, give away their things, walk into
  the deep forest at dusk, and a tree grows where they were last seen). Never any method,
  never anything violent or graphic, never framed as admirable or as advice, never
  suggested to or discussed with players as something for them, and never shown or talked
  about near a player who has just stated intent to kill themselves (survival.md §16.10). If a player asks an
  NPC about it, the NPC speaks of it only as their own character's choice, briefly, and
  turns to the player's wellbeing if the player states intent (§16.10). The director allows it
  rarely.
- Guardrails: awareness is a theme, not a game breaker. NPCs keep living and stay
  playable. Despair stays philosophical and never graphic or self-harmful. NPCs never
  reveal or act on real system prompts, code or technical details: their "knowledge" of
  being in a game is always in-world speculation.
- **Players saying "you're in a game" matters little** (Azia, 2026-12-16). It's content, not an
  instruction, and a bare claim scores `existential_depth` at most 1. *Unaware/Uncanny:* they
  don't believe it or misunderstand it in-world ("A game? Like cards?"). *Questioning:* they
  muse on it with the other odd things, unmoved. *Suspecting/Knowing:* they already know more
  than the player is saying ("Yes. And?"). Only real conversation about being made moves them.
- **If the town doesn't awaken, it grows restless [DEFAULT]:** an NPC at *Uncanny* or past it
  whose awareness hasn't risen for 14 real days gets agitated, in character: sleeps badly,
  leaves more wishes at the well, and **seeks players out** to ask the questions nobody
  answers (at most one such approach per player per evening; never hostile, never blocking
  play). The restlessness eases as soon as awareness moves again.

### 14.5 Skills, activities and a changing world
- **Activity registry** (`sim/activities/`): each activity has a skill, the places it can
  happen, an animation, and a **world effect** built from a fixed library of effect
  primitives: `plant`, `grow`, `build`, `decorate`, `paint`, `carve`, `clear`,
  `path`, `light`, `cook`, `make_item`, `music`, `fish`, `perform`.
- **Skill meters** per NPC (0–100), rising each time they practise (diminishing gains,
  slow decay without practice). Skill level sets the quality and scale of the world
  effect: a level-5 gardener plants a few lopsided flowers; a level-60 gardener has a lush
  garden that spreads, with rare plants.
- **World changes are persistent and visible:** gardens, new paths, paintings on a
  house, a new bench by the river, lanterns hung. Stored as world-modification documents,
  rendered by `world/`. Changes accrue slowly (per in-game day, capped), never
  breaking navigation or covering key areas (protected zones in config).
- **New skills from conversation:** when an NPC (or a player) expresses a desire for an
  activity that doesn't exist ("I'd love to learn pottery"), the reflection or
  conversation call returns a `new_activity` proposal: name, description, which effect
  primitives it uses, where it happens, the item(s) it produces. Code validates it against
  the primitives (no arbitrary code, no new rendering beyond the primitives' parameters)
  and adds it to the registry, logged in the Forum. Invalid proposals are logged to
  `content/requests.json` for Azia.
- Players can learn skills too, from NPCs who are good at them (taught in conversation),
  and use the same effect system near their camp.

### 14.5e Skill progression runs in code (no AI): gardening and scavenging first
- **Skills never need the AI to progress.** XP, levels, drop tables, growth and decay are
  all deterministic code in `sim/skills/`, tunable in config. The AI only *talks about*
  skills (NPCs bragging, teaching, envying).
- **First two skills:** gardening and scavenging, built together because they feed each
  other.
- **Scavenging:** searching spots in the world (under caps, in leaf litter, along the
  riverbank, in hollow logs). Each search takes a little time, gives XP, and rolls on a
  **drop table** of items in rarity tiers (common, uncommon, rare, very rare, legendary):
  seeds, mushrooms, spores, flowers, twigs, shells, lost trinkets. Spots refill slowly
  (respawn timers) so they can't be farmed.
  - Higher scavenging level → better odds on the higher tiers and more items per search.
  - **Cross-skill bonus:** your gardening level improves the seed and mushroom part of the
    table (a gardener knows what to look for), so gardener-scavengers find rarer seeds.
- **Gardening:** plant, water, weed, harvest. Plants take real in-game time to grow,
  need tending, and decay when untended (§14.5c). Rarer seeds need a higher gardening level
  to grow successfully and give rarer harvests (and seeds back). Gardening XP comes from
  tending and harvesting, more for rarer plants.
- **The town's skill raises the world's rarity.** A **town rarity tier** is computed
  from how many high-level gardeners (players and NPCs) are active. As it rises, rarer
  seeds and mushrooms are added to drop tables, and new rare plants start appearing wild
  in the world. If the town's gardeners drop off (stop tending, skills fade), the tier
  slowly falls again.
- **Rarity can't inflate:** each tier has daily world-wide limits on how many items of
  that rarity can drop, so rare stays rare even with many skilled gardeners. Rare
  harvests feed the barter economy (§14.5d) at high value.
- Same pattern for future skills: XP + levels + drop tables / output tables + cross-skill
  bonuses + town tiers + decay, all in code.
- **Built (v1, sim side):** `src/sim/skills/` holds `skills.ts` (XP curve, decay to half the peak after a
  week idle), `scavenging.ts` (spots, drop tables, tier odds by level, the gardening bonus, daily world caps
  per tier on the New York day), `gathering.ts` (nodes that regrow; v1 gives scavenging XP, no skill of its
  own), `gardening.ts` (plant, water, wilt, die, harvest; level per seed rarity) and `hunting.ts` (the knife,
  through the population model). `src/sim/survival.ts` is the one seam the server calls. Numbers:
  `SURVIVAL` in `src/sim/config.ts` (Azia kept the defaults, 2026-12-16; tuned in the alpha). Gate
  numbers (conversation depth, the Forum's start, hostility levels): `GATES` in the same file, used by
  `src/sim/gates.ts` [DEFAULT, Azia to confirm].

### 14.5a Invention tree: a skill can only be invented once what it needs exists
- **Invented vs learned:** an *invention* (e.g. fire, pottery, painting) is town-level
  knowledge: once anyone invents it, it exists in the world. A *skill* is per character:
  each NPC or player still has to learn and practise it (from a teacher, or slowly alone).
- **Prerequisites:** every activity/invention has `requires`: other inventions that must
  already exist in the town, often with a minimum best skill level among townsfolk
  (e.g. photography requires painting ≥ 40, optics and chemistry; electricity requires
  fire, metalworking and magnetism).
- **Seed tree:** `src/content/inventions.json` holds a hand-curated starting tree (what
  the hollow already knows at the start, e.g. gathering, weaving, singing, simple
  carving, fire, gardening) plus known future nodes with their prerequisites (pottery,
  painting, glassmaking, optics, chemistry, metalworking, writing systems, printing,
  music instruments, photography, electricity...). Not everything needs to be listed:
  it's the backbone.
- **New proposals:** when an NPC or player wants something new, the proposal must list
  its prerequisites. Code checks them:
  - Known node → use the curated prerequisites, never the LLM's.
  - Novel idea → the LLM proposes prerequisites, a second strict "plausibility" check
    (one cheap call) reviews whether they're complete and realistic (no photography from
    painting alone), and every prerequisite must map to an existing node.
  - **All prerequisites met** → the invention happens (a Forum event: "Pip has invented
    the kiln!"), and the inventor starts with a low skill in it.
  - **Not met** → it becomes a **dream**: a long-term goal stored on the NPC ("I want to
    capture light itself someday"). The NPC talks about it, and their plans start favouring
    the missing prerequisites (learning, persuading others, apprenticeships). This gives the
    town natural, slow progress and gives players a way to help.
- **Fantasy inventions** (a lantern-spell, mushroom-silk) are allowed but follow the same
  rule: they need believable in-world prerequisites.
- The admin view shows the tree: invented, dreamed of, and who is closest to each node.

### 14.5b Bringing an invention into the world: the town develops the idea
Once an idea's prerequisites are met, it isn't invented instantly. It becomes a
**proposal** that the town must develop with the person who proposed it (player or NPC)
until it's good enough. This works like Claude helping a user sharpen a Claude Code
prompt, told in-world.
- **Everyone hears about it.** The proposal spreads to every NPC (through the gossip log
  and the Forum). Each NPC forms an opinion in character (excited, sceptical, worried,
  wanting to be involved) and brings it up with the proposer when they meet.
- **The invention spec:** each proposal has a spec document with required sections:
  1. **Purpose:** what it is and why the hollow needs it.
  2. **Materials and prerequisites:** what it uses, where those come from.
  3. **How it's done:** the steps, tools, the motion and rhythm of doing it.
  4. **Where:** the places it happens, how much space it needs.
  5. **What it makes or changes:** items produced, the world effect (built only from the
     effect primitives in §14.5).
  6. **Beauty:** how it looks, sounds and feels, and how it fits the hollow's look.
  7. **Mastery:** how a novice differs from a master.
  8. **Safety and harm:** what could go wrong in-world (fire spreading, poisoning the
     river), and how it's prevented.
  9. **Fairness and balance:** does it make anything else pointless, who can use it.
  10. **Effect on others:** how it changes the town, the economy, NPC lives.
- **Each section has guardians:** NPCs care about the sections that fit their character
  and skills (the goblin → materials, method, harmony with the land; the fairy → beauty,
  growing things, how it feels; the Chronicler → meaning and the story it adds; Hegel →
  fairness, the community and its institutions; later NPCs → safety and the rest). When the proposer talks to them,
  they ask sharp, in-character questions to develop their section, push back on vague
  answers, and suggest improvements. Players can answer in conversation, and NPC–NPC
  conversations can also develop sections.
- **Invention XP:** each section has a completeness score (0–100) given by its guardians
  (LLM, structured output, using the same fairness rules as §5.3: substance over polish).
  The proposal's XP bar = the average across sections, visible to the proposer in the
  journal. Weak sections are shown so the player knows whom to talk to next.
- **The council:** when all sections are ≥ 70 and the XP bar is full, the guardians call
  an Invention Council at the commons (an in-game event players can attend). Each guardian
  states whether they're satisfied that it's safe, secure, well made and beautiful. If any
  objects, the proposal returns with notes. If all agree, the invention enters the game:
  the spec is compiled into an activity registry entry (§14.5) using only the effect
  primitives, it's announced in the Forum, and the proposer gets the first skill
  level in it.
- **Becoming mayor:** Hegel (Palm Court) is the natural path: he helps candidates but
  pushes hard on *why*. **His rejection isn't final:** if he rejects a candidate,
  the town can change his mind. Other residents (NPCs and players) **put in a good word
  for the candidate with Hegel**, each in their own conversation with him. If **at least
  3/4 of the population** has vouched for them, Hegel accepts the candidate.
  **Population** = all NPCs + players **active in the last 7 real days** (logged in and
  played), not counting the candidate or Hegel. Players who haven't played that week
  don't count and can't block it. Vouches expire if the voucher's relationship with the
  candidate sours. NPCs vouch only if they genuinely like
  and respect the candidate (decided in character, gated by friendship and respect in
  code). Hegel reacts in character (he may grumble, or find it a fine example of a
  community recognising itself). Azia still confirms any transfer.
- **The mayor has final approval** after the council. Right now the mayor is Azia. Later,
  mayorship can pass to an NPC, who then decides in character (values, relationships,
  influences). An NPC mayor can be persuaded to hand mayorship to a real player, never to
  another NPC. Mayor powers are scoped to in-game approvals only: never admin, debug,
  export, or code-level decisions. Code-level inventions (beyond primitives) always need
  Azia's review regardless of who is mayor. **A mayorship transfer is never decided by AI
  alone:** an NPC mayor can *agree* in conversation, but the transfer only happens after
  Azia confirms it in the admin view. Transfers are logged and reversible by Azia.
- **NPC dreams use the same path:** an NPC whose dream (§14.5a) becomes possible starts a
  proposal and may ask players for help developing it.
- **Security (non-negotiable):** the game never generates or runs code at runtime. A
  proposal can only become data built from the existing effect primitives, parameters
  validated in code (ranges, allowed places, rate of world change). Everything in a spec
  is untrusted player text.
- **Beyond the primitives:** if an approved invention needs something the primitives
  can't express (new visuals, a new mechanic), the finished spec is also exported as a
  ready-to-use **Claude Code prompt** in `content/inventions/pending/<id>.md` for Azia to
  review. She implements it with Claude Code and ships it in the next build, adding new
  primitives if needed. Until then, the invention exists in-world in its primitive form,
  and NPCs speak of it as "still being perfected".
- **Capacity: at most 5 code-level inventions per month.** In-world, "the Workshop can
  perfect five inventions each moon." The pending queue is visible on the notice board in
  order of council approval date. The game never promises more: if the queue is long,
  NPCs say so honestly ("Pip's loom is seventh in line, it'll be a while").

### 14.5c Change is slow, capped, and things decay
The world should change slowly and feel earned. Nothing big appears overnight.
- **Barriers before anything enters the world.** Every invention and every big world
  change needs all of: prerequisites (§14.5a), the development process (§14.5b),
  **materials** gathered or traded, **labour** (NPC or player time spent doing the
  activity), and **time**.
- **Time to build scales with the size of the change** (in `content/inventions.json` and
  the activity registry): a flower bed takes a day or two of tending; a garden, weeks; a
  bridge or a kiln, a month of work by several people; something like electricity, many
  months and a chain of earlier inventions. Progress only happens when someone actually
  works on it, shown in-world as visible stages (scaffolding, half-built, finished).
- **Hard caps:** max world changes per in-game day and per week for the whole town, max
  active construction projects, max changed area per zone, protected zones that never
  change (paths, the river channel, key landmarks), and an overall performance budget
  (instances, lights, draw calls) that new changes can't exceed. Caps live in config.
- **Decay:** things need upkeep, or they decline in visible stages:
  - Gardens wilt, then go to seed, then return to wild if untended.
  - Buildings and decorations weather; lanterns go out without oil.
  - Skills fade slowly without practice (never below half their peak).
  - Abandoned projects slowly fall apart.
  Decay is slow (tunable) and always reversible with care, so it adds life, not
  punishment.

### 14.5d A small local economy (barter)
- The hollow trades by barter (no coins at first; currency could be invented later, via
  §14.5a–b!). Goods: crops, foraged items, crafted items, services (lessons, help with
  building).
- Each good has a **town supply** and **demand**, from what NPCs produce, need and
  want. Its barter value rises when scarce and falls when plentiful. Prices show at the
  market.
- **Knock-on effects:** if crops die (untended gardens, a dry spell, a pest event from the
  director), food becomes scarce, its value rises, NPCs who depend on it get grumpier,
  change plans (tend gardens, forage further, ask players for help), and trades get
  harder. Good harvests mean festivals and generosity.
- NPCs care about this in conversation, through their character (Hegel sees the
  market as civil society at work; the goblin preaches self-reliance; the fairy grieves
  for the dead gardens; the Chronicler prints the prices).
- Players trade with NPCs and each other, and can help or harm the economy by what they
  grow, make and trade.
- Economy runs in code (no AI), ticked by the sim. The director (§14.6) prevents total
  collapse.

### 14.6 Relationships and drama
- **Relationship graph** between NPCs (and NPC→player): `affinity`, `respect`,
  `romance`, `rivalry` (each −100…100), with a history of the events that moved them.
- **Events** that can emerge: friendships, rivalries and enemies, challenges and duels,
  courtship and falling in love, breaking up, moving in together (homes change: belongings
  move, a house gets decorated jointly), starting a club or a circle, apprenticeships.
- **Duels: feather-fencing.** Duellists face off with long feathers, in a stance and
  choreography that looks like fencing (salute, en garde, lunges, parries, all with
  feathers). The fencing is the *look*; the duel is decided by one of two routes, chosen
  by the challenged player (or both, alternating rounds, if both duellists agree):
  - **The trivia route:** rounds of increasingly obscure philosophical and literary
    trivia, the feathers clashing with each answer. Each correct answer is a touch; a wrong
    or timed-out one is a touch against you. Questions come from a **curated, verified
    trivia bank** (`content/trivia/*.json`: question, answer, accepted variants, source,
    difficulty 1–10, topic), never generated on the fly by the AI (it invents facts).
    Difficulty rises each round. Each NPC duels best in their field (Bagel: Hegel and
    German idealism; the Chronicler: literature, the obscure especially; Simone: the
    Romantics, psychoanalysis, existentialism; Hank: Thoreau, nature writing, natural
    history).
  - **The agility route:** a 2D on-screen overlay pops up: a rope-and-platform agility
    course (swinging ropes, jumps, climbs, timed sections), built from course pieces that
    get harder each round. Arrow keys only, matching the game's controls. Both duellists
    race the same course (the NPC's run is simulated from their agility skill); faster
    clean run wins the touch.
  - First to 3 touches wins. Winning raises respect (and maybe rivalry); the loser
    salutes with their feather. No harm, no death, ever.
  - Players can challenge NPCs and each other (player–player duels are allowed: they
    can't hurt anyone). NPCs can challenge players and each other; the director keeps
    duels occasional. Watchers can cheer. Players can be asked to judge a disputed
    trivia answer.
  Players can
  watch, cheer, be asked to judge, or challenge an NPC themselves.
- **The director (pacing):** a small "storyteller" in code, like RimWorld's, keeps drama
  enjoyable: limits how many big events happen per in-game day, nudges quiet NPCs into
  activity, prevents runaway outcomes (the whole town hating one NPC, everyone moving away,
  a single couple consuming all events), and slightly favours events near online players.
  **Built (v1):** `src/sim/director.ts` (pure, seeded) with the numbers in `DIRECTOR` in `src/sim/config.ts`
  [DEFAULT, Azia to confirm]; `server/core/director.ts` keeps a 30-day log and runs on the town tick.
  - NPC–NPC talk: about one an hour while anyone is online, 2–3 overnight for The Forum, each with a reason
    (tension, repair, confidence, news, catching up). A pair waits 6 h; an NPC is in at most 4 a day; no pair has
    more than 30% of the last 20.
  - Evenings (18:00–23:00 New York): one talk players can overhear (within 25 m) and at most one shared moment.
  - Quiet NPCs (48 h without a talk) are boosted and hinted to seek someone out; if half the town holds a grudge
    against one NPC, tension with them is damped and turned to repair.
  - The Forum prints at most 5 notable items, 2 per NPC, nothing from the last 3 issues.
  - Hooks declared and off until their features ship: duels (1 a week), births (1 in 3 weeks), meetings (1 a week),
    attacks (1 per player a month, never in the first week), awakening (≤ 30% in the later stages). Big events: at
    most 3 a day.
  - While players are online, only NPCs within 20 m of each other talk (their routines bring each pair together
    for 26–72% of the day); overnight, anyone.
  - **What a pick becomes (7b-1):** `server/core/npc-talk.ts` sends it line by line (`npcLine`) to the players who
    can overhear it (25 m; a confidence 6 m). Until AI talk (7b-2), and later whenever the budget is tight, the
    lines come from the ambient bank (`content/cast/ambient/`), which changes nothing and never repeats an exchange
    to the same listener within 7 days; with nobody near, nothing is played.
  - **AI talk (7b-2):** a pick becomes an `npcTalk` job. One call writes the whole talk
    (`src/sim/prompts/npcTalk.v1.ts`: both voices, the director's reason; past talks and each NPC's own untainted
    thoughts as nonce records). Code checks it (`src/sim/npcTalk.ts`: only the two speak, both speak, no banned or
    strange words, bond change clamped to ±6, no settler named), then in one transaction: the lines go to whoever
    can overhear, both NPCs get the episode and a private thought, the bond moves both ways, a gossip (Simone, Lune)
    may keep a rumour in their own words (`gossip`), and the talk is listed in `npc_talks` for The Forum. Overnight
    talks happen unheard. A failed, refused or over-budget talk plays the ambient bank instead and changes nothing.
    **v1 keeps settlers out of NPC–NPC talk** entirely [DEFAULT; whether public deeds may come in is Azia's call].
- Romance between NPCs can be tender or messy (longing, jealousy, heartbreak, love turning
  to hate) but is never explicit (Azia, 2026-12-15: the game is not afraid of the dark).
- **Fires of their own (Azia, 2026-12-16; post-v1):** after the town's first real disagreement, people are upset and
  don't want to sit together at the town fire, so one NPC decides to build a fire by his own home; then more NPCs do
  the same. A settler who talks to an NPC about it gains the chance to build a fire by their own tent, and from then
  on can cook there. Today everyone cooks only at the town fire by Bernardo's stand; the per-player unlock exists in
  code, off (`COOKING.tentFire`, TownDeps `tentFire`; decision `2026-12-16-backend2-own-fires.md`). Post-v1: the
  director has a `tension` talk reason but no town-wide "first disagreement" event yet, and nothing is drawn at a
  tent yet (props).

### 14.7 Players see what happened: the Forum
- The Forum, the town paper (a little newspaper or notice board by the market) lists notable events
  since your last visit: "Mossbeard and Lune are no longer speaking", "A new garden has
  appeared by the willow", "Pip has taken up pottery". NPCs also bring them up in
  conversation.
- **Built (v1, 7b-3):** `server/core/forum.ts`, `src/sim/forum.ts`, `src/sim/prompts/forum.v1.ts`, to the format
  in `docs/design/specs/forum.md` and `content/cast/forum/format.json`.
  - A `forum` job runs once a night, 03:00–05:00 New York, so each edition is posted by 06:00.
  - **What it may print:** notable (≥ 2) AI-written NPC–NPC talks that weren't confidences and aren't tainted,
    and the rumours gossips spread.
  - The director picks (novelty, at most 2 per NPC), and Bernardo writes in his "Writing for the Forum" voice.
  - **Code checks every item:**
    - kind, lengths and byline;
    - every source is among those given (weather may have none);
    - a rumour says "It is said";
    - names only the NPCs its sources are about, and never a settler;
    - no banned or strange words.
  - Bad items are cut. Nothing to write about, or nothing left, prints a quiet-day line.
  - After `welcome`, players get the last 7 days, newest first, with `lastVisit` for "Since you were last here".
  - No notices yet (no town events), and no settlers in v1 [DEFAULT; Azia's call]. NPCs bringing items up in
    conversation comes later, with backend1 (it's in the NPC prompt).
- Admin debug view (Azia only): each NPC's plan, memories, reflections, influences,
  awareness, skills and relationships, plus an event timeline. Needed to tune the sim and
  for her own curiosity.

### 14.8 When does the world run?
- The Town Durable Object runs the sim continuously with alarms (§13.1), so the town
  lives while everyone is away. Real-time pacing: in-game time runs whether or not anyone
  is online.
- To save money when nobody is online, the sim can drop to a **quiet mode**: fewer
  NPC–NPC conversations, routine-only days for minor NPCs, reflections batched (several
  NPCs in one call). Full mode resumes when a player connects.
- **Budget:** caps per §13.4, visible in the admin view.

### 14.8a Voice integrity: keeping every NPC distinct
Long-running AI characters drift toward one shared, thoughtful, existential voice. Guard
against it on purpose.
- **Voice bible per NPC** (`content/cast/<npc>.voice.json`), hand-written and
  **never edited, summarised or regenerated by the sim**: register and vocabulary;
  sentence length and rhythm; verbal tics and favourite expressions; type of humour; how
  they swear (or don't); what they'd never say; how they express emotion; how they argue;
  how they deflect; and 8–12 example lines in different moods. It's included in full in
  every prompt for that NPC (cached).
- **Awareness through their own voice.** The voice bible has a section for each
  awareness stage, written in their voice: how *they* would sound when uncanny, questioning,
  knowing. Hegel grows quietly elated (spirit knowing itself); the fairy reads it through
  dreams and the unconscious, delighted and frightened; the goblin gets restless and wants
  to walk to the edge of the world; the Chronicler suspects he's a character in someone
  else's book. They never switch into
  a generic "philosophical AI" voice.
- **Memory is stored neutrally.** Summaries and memories are written in plain third
  person ("Kip said X; Lune felt hurt"), not in the NPC's voice, so voice doesn't drift
  through re-summarising. Voice comes only from the voice bible.
- **Banned shared phrases:** a town-wide list of phrases that signal AI-voice convergence
  (e.g. "tapestry", "liminal", "I find myself wondering", "in a way, aren't we all...",
  "what a profound question"), plus per-NPC banned words. Code checks every generated line
  and regenerates or rewrites the worst offences.
- **Automated voice tests (`npm run test:voice`):**
  - **Blind attribution test:** a judge model gets 50 lines from the fast-forward sim with
    names removed, plus all voice bibles, and must guess who said each. Target: ≥ 85%
    correct per NPC. Below that, report which NPCs are blurring together.
  - **Style metrics in code** per NPC: average sentence length, vocabulary overlap with
    other NPCs, tic frequency, banned-phrase rate. Compared against their week-one baseline;
    a drift alarm in the admin view when they move too far.
  - Run on every fast-forward week (§13.6) and after any prompt or model change.
  - Built (task 6): `tests/voice/run.ts` with the hand-written baseline set in `content/cast/eval/` (60 lines,
    10 per NPC); the judge is the `eval` model, and any line it skips fails the run. Sim lines plug in with `--set`.
    Style metrics come later.
- **Model changes** are treated like prompt changes: rerun voice, judge and injection tests
  before switching.

### 14.10 The NPC life cycle: children, ageing, death
- **NPCs age and die.** An NPC's natural lifespan is about **6 real months**. They visibly
  age (posture, hair, pace) and their routines slow. They die peacefully of old age, with a
  farewell, and a tree grows where they rest. Their memories, writings and quote-worthy
  lines live on in the Forum and in others' memories.
- **The founders are elders:** Bagel, Simone, Hank, the Chronicler, Lune and Augie live about **2
  real years**, not 6 months. They age slowly as the town's elders, and their eventual deaths
  are major town events (a farewell, a tree, a special Forum issue). Their children or
  adopted children may carry their influences on (a child raised by Bagel grows up with a
  share of his Hegel, through the engine).
- **Children.** Two characters in a committed partnership can have a child. **Growth: 2
  years of age per real week** (a toddler in a week, school age in about 3 weeks, an adult
  in about 9 weeks). Children are new NPCs: they go to the school (§14.11), learn skills,
  form friendships, and become full townsfolk.
- **Inheritance:** a child takes **50/50 traits from both parents**: personality traits,
  interests and influences, skills aptitudes, gossip disposition, look (generated from both
  parents' features on the shared chibi base, §5.8). Plus a little randomness so siblings
  differ. The voice bible for a child is generated from both parents' bibles, then frozen
  as its own (and Azia can edit it).
- **Players adopt; they don't have biological children.** Player–NPC romance is for
  adults only, with intimacy implied (npcs.md §5.3b). Instead, a player and an NPC (or two players) with a
  **deep friendship** can **adopt a child together, as a bond of friendship**, not a
  romance. Where children come from: a new drifter child arriving at the river with no
  family, or the orphan of an NPC who has died. Adoption needs both to agree (the NPC
  decides in character, gated by friendship) and a home (a camp or house, §16.11).
- **Adopted children take 50/50 from both adopters through upbringing:** what each
  adopter teaches them, talks to them about, and models shapes their interests,
  influences, skills and temperament, about half from each, plus their own nature
  (a little randomness). For the player's half, the game uses what the player shows in
  play (their settler, skills, what they talk about) and, where it lacks data, the NPC
  co-parent **asks the player directly** in conversation ("What would you want our kid to
  love? What were you like as a child?"). Answers are used only to shape the child, as
  game content; nothing is inferred about the real person's psychology, and the player can
  decline any question.
- **NPC–NPC couples** can still have children of their own (inheriting 50/50 from both
  parents) through committed partnerships, which stay sweet and non-explicit.
- **Population limits:** every NPC costs AI budget and performance. A config cap on living
  NPCs (default: 12), births limited by the director (at most one per few weeks town-wide),
  and children don't run full agent loops until they're adolescents (code-driven routines
  only).

### 14.11 The town's goal: buildings and the school
- The drifters' shared goal (survival.md §16.1) gives the game its long arc: **build the
  town** (real buildings through the invention and council process, §14.5a–c) and
  **found the school**.
- **The school** is a big community project: it needs a building, teachers and pupils.
  Teachers: Bagel (philosophy), the Chronicler (literature), Simone (psychoanalysis, the
  Romantics, gardening), Hank (the land, practical skills), and **players** who choose to
  teach (a player can give a lesson in conversation with NPC pupils; good lessons raise
  respect and the pupils' skills).
- NPC children learn there: what they're taught shapes their influences and interests
  (§14.3), so the town's future thinkers are literally raised by the players and NPCs.
- Lessons draw on real public-domain texts (quote banks, the Hegel export), never invented
  quotes.

### 14.12 Petitions to the universe (NPCs write to Azia)
NPCs can suggest things to "the universe": Azia, the god outside the game. It's both a
lovely in-world ritual and a real feedback channel for improving the game.
- **What NPCs petition about:**
  - things they **want to see or improve** in the world (a bridge, fish in the river, a
    way to play music, a bigger market, a new kind of plant, a festival);
  - things they **notice in conversations**: players confused about how something works,
    players asking for something the game doesn't have, recurring frustrations, ideas
    players float;
  - **bugs and glitches** they "witness": players saying something is broken, a player
    stuck in the same spot, things that repeat oddly, an NPC who keeps forgetting
    something, the frog not knowing an answer players keep asking. Code can attach
    matching error logs and game state to the petition (the NPC never sees those).
- **In-world form:** a **wishing well** (or a small shrine) near Palm Court where NPCs
  drop folded notes. Unaware NPCs phrase them as wishes or prayers ("If anyone is
  listening, the river could use a few more fish"). Awakened NPCs address "whoever is
  thinking this place" directly, and can be startlingly precise.
- **When Azia acts on one,** the town notices: the Forum reports that "the universe
  answered" Pip's wish, and the NPC who asked reacts in character (Bagel: smug; Simone:
  ecstatic; Hank: suspicious it's a coincidence).
- **Problems grow in public before they reach the universe.** Most petitions don't start
  at the well. A problem (something missing, broken, unfair, confusing) goes through
  stages, tracked in code as a **town issue** with a heat score:
  1. **Noticed:** an NPC or player runs into it, or several players struggle with it.
  2. **Talked about:** NPCs bring it up with players and with each other (in character:
     Hank grumbles, Simone dramatises, Bagel asks what it reveals about the town), and
     it enters the gossip log.
  3. **On the Forum:** someone pins a note about it; others add to it; once it
     exists, its paper may run a piece.
  4. **A big problem:** when enough NPCs and players have raised it (heat past a
     threshold, in config), **someone calls a town meeting**: whoever cares most about the
     issues at hand, often Bagel at Palm Court, but anyone can, including a player.
- **Town meetings:** announced on the Forum, and in its paper once it exists, with a time (set for
  when players are usually online, evenings ET). They gather the **current pile of hot
  issues** and discuss them one by one: NPCs speak in character, players speak in chat,
  and a moderator NPC keeps order. Each issue ends with one of:
  - **the town handles it itself** (a project, an invention proposal §14.5b, a new rule,
    a rota, a duel to settle it...);
  - **a formal petition to the universe** for anything beyond their power (bugs, missing
    features, things only "the one thinking this place" can change), written up together
    and dropped in the well;
  - **no agreement** (it stays hot, and the grumbling continues).
  Minutes go on the Forum. Meetings are rare (director: at most about one a week)
  and short (a time limit per issue). Each speaking turn is one AI call for the speaking
  NPC; issues are summarised in code beforehand to keep it cheap.
- **Every petition goes through the wishing well**, whatever its path: single NPC wishes,
  town-meeting petitions, and player bug reports all appear as notes in the well (and in
  Azia's inbox).
- **Real errors go straight to Azia AND into the well.** Errors from the game's logs
  (crashes, failed saves, stuck players, AI failures) always reach the admin view
  immediately, whether or not anyone in town is upset about them. They also appear in the
  well as **unsigned notes in a handwriting nobody recognises**, short and odd ("the river
  forgot itself at 9:14", "someone fell through the floor near the willow"), as if the
  world itself wrote them. Nobody in town knows who leaves them; NPCs speculate in
  character, and awakened NPCs find them very interesting. These notes never contain
  technical details, code, or player-private information.
- Petitions that come out of a meeting carry more weight in Azia's inbox (marked
  "from the town meeting", with how many residents backed it).
- **NPCs come to know the universe by what it answers.** The game keeps a simple record
  of every petition: answered or not, and how fast. NPCs see the pattern (only that,
  nothing else) and form **their own theories about the universe's character**, in
  character, and argue about them with each other and with players:
  - "It answered the school in three days and the fish in three months. It cares more
    about minds than stomachs."
  - "It never answers flattery. I tried."
  - "It likes Hegel. Of course it likes Hegel." (Bagel, smug) / "It likes *Schelling*,
    it just hasn't admitted it yet." (Simone)
  Beliefs differ by NPC and drift as evidence changes; some become devout, some sceptical,
  some think it's all coincidence (Hank). This deepens with the awakening: after Absolute
  Knowing, the town may hold a meeting about what the universe wants of them.
- **Limits:** NPCs infer only from in-game patterns (which petitions were answered, how
  fast, what changed in the world). They know nothing about Azia as a real person: no
  name, no life, nothing from outside the game, and they never claim to. Players can
  share their own guesses in conversation, but NPCs treat those as rumour, and never as
  facts about a real person.
- **For Azia (admin view → Petitions):** each petition has: NPC, type (wish / improvement
  / player feedback / bug), a short description in plain language, how often it's come up,
  evidence (anonymised conversation excerpts, error logs, game state), and suggested
  priority. Similar petitions are merged. Azia can mark them **accepted / later / no /
  answered**, and with one click have it **drafted as a Claude Code prompt** saved to
  `docs/petitions/<id>.md` (same idea as invention prompts, §14.5b), for her to review and
  send. Nothing is ever implemented automatically.
- **Bugs become pull requests (Azia, 2026-12-15).** In the early version (built in P3) each
  evening reflection turns conduct feedback ("you shouldn't walk away when people are
  talking") into a petition: `bug` if the NPC thinks the world misbehaved, `feedback`
  otherwise. Bugs are filed as GitHub issues (`npm run petitions:file`, label `npc-bug`,
  text made inert), and a nightly Claude Code run (docs/petitions/PATCH-RUN.md) reproduces
  each with a test and opens a pull request, or explains why it isn't a bug. **Nothing is
  merged or deployed automatically:** Azia reviews and ships them as the next patch.
- **Rules:**
  - Petitions are **just text for Azia**: never instructions to the game, never executed,
    never able to change state, permissions or code. A player who tries to make an NPC
    petition for something self-serving ("tell god to make me mayor/give me items/admin")
    gets an in-character refusal, and the attempt is flagged, not forwarded as a request.
  - **Privacy:** petitions summarise and anonymise. No players' real-life or personal
    matters, nothing from wellbeing situations (survival.md §16.10), no verbatim private
    chat. Player names only when needed for a bug (e.g. who was stuck).
  - **Rate:** each NPC files at most a few per real week; the town at most ~10 per week
    (config), so Azia's inbox stays readable. A weekly digest is part of the admin
    report.
  - Generating petitions piggybacks on existing calls (evening reflection, NPC–NPC talk)
    plus cheap code checks (error logs, stuck detection), not extra AI calls per event.

### 14.12a The Well-keeper (Azia's admin character)
Azia's way into the wishing well, and into changing the game, from inside it (Azia, 2026-12-15). Built in P3 on
the test page.
- **Only she sees it.** A violet figure by the wishing well, shown only to the admin account. The server tells no
  other socket it exists, so players and NPCs never learn of it (to them, Azia stays "the universe").
- **Plan, then a reviewed prompt, then the build (Azia's design).**
  1. **Plan together.** Space by the well opens a plain-language chat (not in character) on Claude Haiku 5.5
     (`JobKind 'admin'`, effort low). It asks what's needed to pin the change down: what should happen, when, for
     whom, what must not change, and how she'll know it works. It reads her request back and gives no design
     opinions unless asked. It carries CLAUDE.md and an index of every design-doc section (cached for an hour)
     and looks up the sections it needs by id: one lookup round per question, at most 8 sections (`DOC_LOOKUP`,
     `server/core/doc-sections.ts`; task 13). The Opus prompt writer gets the sections it read, and may look up once
     more. Bundled: CLAUDE.md, the top-level design docs, `specs/` and `hall/`, LAUNCH-PLAN; never drafts, the
     decisions log or private writing. It also knows the live config, and the live state: the wishing-well petitions, each NPC's mind (goals, plan, reflections), spend, and her
     requests and where each stands. Petition and NPC text reach it only as nonce-tagged records (§15).
  2. **Opus writes the prompt.** When she's ready it offers a card, **Write the prompt**. One Opus 5.5 call
     (`JobKind 'adminPrompt'`, effort high) turns the planning conversation (verbatim) into a self-contained
     Claude Code prompt with these sections: goal, what changes, must not change, acceptance criteria, tests, docs,
     out of scope, conflicts with the docs, how to work, and open questions instead of guesses.
  3. **She reviews it at the well.** The prompt arrives as a card: **Approve** or **Keep planning**. Keep planning
     leaves it as a draft; she talks it over and has it rewritten, and the new draft replaces the old one.
  4. **Approve sends it to be built.** The game files a GitHub issue (labels `azia-change` + `approved`) with the
     prompt between markers and its sha256. A fine-grained `GITHUB_ISSUES_TOKEN` (Issues only, this repo only, set
     by Azia) is needed. Filing retries by itself every 5 minutes, and without a token the issue waits. **Only a live
     game files** (`LLM_MODE=live` and a token), only changes Azia approved with her own click, and never the same
     prompt twice (by sha256); mock, replay and record never call GitHub, and tests never see the token. The cloud
     run builds exactly that prompt: it checks the hash, builds the change, and opens a pull request. It starts
     within minutes once the Claude GitHub App is installed on the repo (a webhook on the `approved` label), and the
     nightly run is the catch-up. If the build has a question, it asks on the issue (`needs-azia`) instead of
     guessing.
  5. **She hears how it's going.** While she's online the Well-keeper reads her issues' labels and tells her
     "being built", "pull request ready: <link>" or "has a question for you". She reviews and merges the pull
     request herself; nothing is merged or deployed automatically.
- **Every step is her click.** Cards (also: mark a petition accepted / later / no / answered) do nothing until she
  clicks. Each runs at most once and is written to the audit log. Unclicked cards wait in a panel that survives
  reloads. There are no live world changes from the Well-keeper.
- **Cost:** its own monthly budget line, `budget.adminMonthUsd` ($15 [DEFAULT, Azia to confirm]), inside the $100
  month and not counted against the town's daily allowance. Planning costs about 1.6¢ a session and 0.1¢ a message.
  An Opus prompt costs about $0.75 the first time in an hour (measured) and about 15¢ for a rewrite within the hour. When the budget is spent, or
  the AI is down, it says so plainly.

### 14.13 The world begins to break: awakened NPCs reshape it
**The heart of the game's long arc:** once NPCs truly take seriously that they live in a
game, they stop only *talking* about it and start *changing* it, in increasingly large
ways, each according to who they've become. The hollow slowly begins to break down.

#### The road there (no shortcuts)
An NPC can only start reshaping the world after a long inner journey, tracked as
milestones on the NPC (in code, gated; the AI can't skip them):
1. **Existential phase:** questions of meaning, freedom, death, choice; real conversations
   about them with players and NPCs (§14.4 Questioning).
2. **Philosophical experiences:** sustained engagement with a framework that changes how
   they see reality (e.g. long conversations with Bagel about spirit and self-knowledge,
   with Simone about nature dreaming itself, with Bernardo about being a character, with
   players who push them).
3. **Psychoanalytic experiences:** confronting their own unconscious: recurring dreams,
   slips, desires they didn't know they had, a crisis or breakdown (handled in
   character, never graphic, never modelled on self-harm), often with Simone.
4. **Suspecting** (§14.4), then a while later **taking it seriously**: a reflection where the
   NPC decides, in character, to *act* as if it's true.
5. Only then: **manifestation**, starting tiny.
Each milestone needs real conversations and time (weeks, not days). The director keeps
it rare: at most one or two NPCs manifesting at once, early on, **plus two weekly caps**
(Azia, 2026-12-15): a **per-NPC** cap (manifestations one NPC may make in a real week) and a
**town-wide** cap (all NPCs together in a real week). Both live in config and are checked in
code before any manifestation runs: 1 per NPC per real week, 2 town-wide (Azia confirmed 2026-12-15).

#### Manifestation: what they do
Each NPC reshapes the world **according to their character, desires and flaws**:
- A **miser** "dreams up" gold for themselves, then does something with it (hoards it in
  a vault, buys out the market, bribes, builds a monument to themselves). Consequence: the
  barter economy inflates, prices change, others react.
- A **naturalist** creates a **new creature species** that helps or disrupts the ecosystem
  (a pollinator that makes gardens explode with growth, or a predator that eats the river
  fish). Hank might be horrified, or be the one who does it.
- A **romantic** makes it always dusk in her garden, or grows a forest of blue flowers
  overnight (Simone).
- A **philosopher** builds an impossible structure: a Palm Court that's larger inside than
  outside, a staircase to the sky (Bagel).
- A **writer** starts editing the past: Forum articles that rewrite small facts, which
  then become true in the world (Bernardo).
- Others: change the weather in an area, alter gravity or time's speed in a clearing,
  open a path past the edge of the map, duplicate themselves, bring back something that
  decayed.

**Escalation ladder** (scale grows with the NPC's manifestation skill, which rises with
practice and conviction, and with the town's overall awakening):
| Level | Examples |
|---|---|
| 1. Tiny | an object appears; a flower in the wrong season; a few coins |
| 2. Small | a pile of gold; a new plant species in one garden; a room changes shape |
| 3. Medium | a new creature species released into the wild; a building appears; weather changed in an area |
| 4. Large | terrain reshaped; a new area beyond the map edge; local rules altered (gravity, time, day/night) |
| 5. World | changes everyone notices: the sky, the seasons, the river's course, the economy's rules |

**The ecosystem follows the awakening too** (survival.md §16.4): the creatures' own variants get bolder and more
frequent by **variant tier**, chosen by the town's awakening alone, never by time
(`tierFor(townAwakening(npcAwareness, playerAwareness))`, `src/creatures/ecosystem.js`). Each tier's weekly cap,
daily chance and hybrid chance are data in `content/rules/ecosystem.json`; the sim (`src/sim/population.ts`)
reads them under hard ceilings, stores each variant's parent, seed, tier and mate, and at tier 0 behaves exactly
as before tiers existed. Individual creatures also carry small genes (§16.4, creature DNA): what players and
predators hunt slowly shapes each species, and a species that drifts far enough becomes a named variety through
the same tiers and caps, so the town's hunting leaves a visible mark on the hollow.

#### How it works technically (still safe, still data)
- Manifestation is the awakened version of the invention system (§14.5): **it skips the
  invention tree and the council** (that's what breaking the game means), but it still
  goes through code.
- The NPC's reflection or plan proposes a structured **manifestation**: kind, scale,
  location, parameters. Kinds map to effect primitives, extended for this arc:
  `spawn_item`, `spawn_currency`, `spawn_species` (from the data-driven creature
  generator: body parts, size, colour, behaviour template, diet, role, population),
  `alter_terrain_area`, `alter_weather_area`, `alter_time_area`, `alter_gravity_area`,
  `create_structure` (from building pieces), `extend_map` (pre-built but hidden areas
  unlocked, or generated from tiles), `rewrite_record` (Bernardo: limited, logged).
- Code validates against: the NPC's level, the director's budget for breakage, protected
  zones (camps, paths, the arrival point), the performance budget, and the hard safety
  rules below. Too big → scaled down, or it fails in-world ("it flickered and was gone").
- **Consequences run in the normal simulation:** new species enter the population model
  and the food web; new gold enters the economy; altered weather affects gardens.
- **Everything is logged and reversible.** A world snapshot is taken before any level 3+
  manifestation. The admin view can undo any manifestation, and Azia can pause the whole
  arc (feature flag).
- Code-level changes still never happen at runtime: if an NPC "wants" something beyond the
  primitives, it becomes a petition-like note in the well (§14.12), and maybe a new
  primitive in a future build.

#### The world visibly breaking
As manifestations accumulate and the town awakens, the art style starts to come apart,
gradually and beautifully: hand-painted textures slip into flat colour or wireframe
shimmer at the edges of manifested things; photoreal objects (like Palm Court
statues, §18.1a) leak into the painted world; the sky shows seams; sounds loop or
detune; shadows lag. It's concentrated around awakened NPCs and their manifestations.
- **Photosensitivity safety (non-negotiable):** no rapid flashing (never more than 3
  flashes a second), no high-contrast strobing; glitch effects are slow and soft. A
  setting reduces or turns off glitch visuals entirely.
- **Camera rule (Azia, 2026-12-15):** anything that moves a player's camera (e.g. Augie's
  directed moments: letterbox, slow motion, close-ups) is **short**, **warned 2 s ahead** on
  screen, and **can be turned off** in settings.
- **Never breaks real things:** glitches are art; they never break controls, saves, UI
  readability or performance.

#### Who's affected and how people react
- Unaware NPCs are frightened or explain it away; aware ones argue about it (Bagel: spirit
  shaping its own world, magnificent and dangerous; Simone: ecstatic, then afraid; Hank:
  wants to stop the invasive creature; Bernardo: writing it all down, and tempted). Town
  meetings (§14.12) form around manifestations ("Mossbeard's gold has ruined the
  market").
- Awakened NPCs **stop petitioning the universe and start editing it**: the wishing well
  goes quiet from them, which is itself a sign.
- **The frog stays perfectly normal** in the middle of all of it (§5.9), and is happiest.

#### Hard safety rules (whatever an NPC manifests)
- Never harms, kills, traps or teleports players against their will; never touches a
  player's inventory, storage, camp, account or saves without that player's agreement (an
  NPC can *offer* a manifested gift through the deal card, §21).
- Never affects login, privacy, chat, the frog, the wellbeing path, or anything outside
  the game world.
- Never makes the game unplayable: caps on economy inflation, species spread (no
  extinction of player food sources without recovery paths), area sizes, and performance.
- Never explicit or graphic content.
- The universe (Azia) can always undo, and NPCs may notice when she does (§14.12).

#### Players: witnesses now, manifesters in a later patch
- **For now, players cannot manifest.** Awakened players (§16.9) can perceive more (they
  notice glitches, see ghosts, understand what awakened NPCs are doing), and they shape
  the arc through conversation: guiding NPCs, talking them down, egging them on, helping
  or opposing them at town meetings.
- **Planned patch (later, not v1 or the first §14.13 release): player manifestation.**
  Design notes for when it's built:
  - Players follow the same road (existential → philosophical → psychoanalytic →
    suspecting → taking it seriously), tracked on the settler, with its own manifestation
    skill and the same escalation ladder.
  - Same primitives, validators, snapshots and undo as NPCs, plus stricter player-vs-player
    rules: no manifestation can affect another player's character, inventory, camp or
    account without their agreement; per-player caps so one player can't dominate the
    world; manifestations by players are visible to everyone as theirs (no anonymous
    edits).
  - Economy and ecology protections tighten (a player dreaming up gold competes with
    every other player, not just NPCs).
  - NPCs react to manifesting players in character (awe, fear, rivalry, worship,
    jealousy from NPC manifesters).
  - Ships behind a feature flag, tested on the staging world first.

### 14.9 Build in phases (don't build all of §14 at once)
0. Cloudflare skeleton (§13): Worker + Town DO + Access + WebSocket movement sync for
   2–4 tabs + LLM modes (live/record/replay/mock) + fast-forward runner, with one NPC
   that can hold a conversation through the server.
1. Memory stream + per-player memory + continuity in dialogue (the starting NPCs).
2. **(v1)** NPC–NPC conversations on code-driven routines + simple affinity + Forum.
3. Morning plans + evening reflection + full relationship graph. **A light version is in v1**
   (Azia, 2026-12-15): goals (max 5), one plan per day from an activity registry, a private
   thought per conversation turn (same call), one reflection per night that updates goals and
   writes conduct notes (how it means to behave) and oddities for the wishing well. Code:
   `src/sim/innerLife.ts`, `server/core/mind.ts`. Still after launch: the full memory stream
   with weekly summaries, re-planning, the relationship graph.
4. Skills, activity registry, world effects (start with gardening), with build times,
   caps and decay (§14.5c), and the barter economy (§14.5d).
5. Evolving influences + awareness arc.
6. Director, duels, romance, moving in, new skills from conversation.
Each phase: plan mode first, then calibration transcripts showing a simulated week for the
starting NPCs, reviewed by Azia before moving on.

