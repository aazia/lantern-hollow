# Lantern Hollow — Settling and survival: tents, hunger, creatures, death, ghost, bedside, onboarding, NPC hostility, wellbeing

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 16. Settling and survival

### 16.1 Premise and world start
- Everyone in the hollow is a **drifter**: NPCs and players alike are newcomers to this
  world. At world launch, NPCs arrive and settle too (their first days are about finding
  spots and making homes). Players who arrive later find a young settlement already
  forming.
- **Where the drifters came from:** they're an **intentional community**: like-minded
  people (and fairies, goblins, ogres...) who found each other in an online group and
  agreed to gather in a forest to build a new kind of town together. They arrived to find
  the forest stranger than anyone expected (not Earth). Everyone came by choice, with
  ideals; the comedy and drama come from living up to them.
- **The town's shared goal:** build the settlement into a real town with real buildings,
  and above all **a school for the children** that teaches philosophy, literature,
  psychoanalysis and theory (living-npcs.md §14.11).
- **Being asked to leave (very rare):** like any intentional community, people can be
  voted out for serious, repeated harm to the community. For NPCs, this is the director-
  managed exile (§16.8); for players it's an admin action by Azia only, never automated.
- The fairies, goblins and other NPC species are drifters too, from elsewhere
  (confirmed).

### 16.2 Your spot, your tent, sleeping
- A new player gets a **tent kit**. They choose a spot (A → "Pitch tent here"). Valid
  spots: not on paths, the river, protected zones, NPC homes or other camps, with a
  minimum distance between camps (config). The UI shows the claim radius before
  confirming and tells you what will happen.
- **At the next world save (the next in-game dawn)**, the claimed area is cleared
  (whatever plants or objects were there are removed) and a tent stands there. Until then,
  a marker shows the claim.
- **Sleeping in your tent** (A → "Sleep") ends your session safely: it records your
  state, restores energy, and passes your night. This is the intended way to log off.
  If you close the browser elsewhere, your character is moved to your tent and treated as
  asleep.
- **Offline, hunger decays at 10% of the normal rate.** You can still die if you stay
  away too long. Tuning target: a full stomach lasts about 3 real days offline.
- **Pantry:** food stored in your tent is eaten automatically
  while you're away (best food first), stretching that time. Preparing before a trip
  becomes part of the game.
- On return after a long absence, a gentle warning first ("You're starving, eat soon"),
  and a friendly NPC may have left food at your tent if they like you.
- **Starving offline never kills you.** Offline hunger stops at **near death**. Final death
  and the ghost state only happen while you're playing.

#### Waking from near death (the bedside scene)
- If you log in near death, you wake **in bed in your tent**, and **an NPC is sitting
  with you**. Who it is:
  - Usually whoever likes you most among those awake (or, if no one does, the most
    caring NPC in the cast).
  - **Sometimes, someone you've wronged, who came anyway** (chance in config, default
    ~30%, when such an NPC exists). Eligible: an NPC with a real grievance against you
    (hostility above a "wronged" level but **below** the danger threshold of §16.8), and a
    caring or forgiving streak in their cast file. Never someone who is planning to hurt
    you.
  - The wronged visitor is a distinct scene: they're awkward, maybe still angry, and they
    say why they came anyway, in character. **If you apologise sincerely and make it
    right in words** (the judge scores sincerity, specificity about what you did, and
    warmth), their hostility drops sharply and the relationship can turn around. This is
    one of the biggest amends opportunities in the game. If you're dismissive, they still
    feed you (they came to help, not to bargain), but leave hurt, and the grievance
    stays.
  - The Forum and gossip NPCs may notice ("Lune sat by Kip's bed all night, after
    everything"). They talk to you as if you've been very ill and bedridden for a
  long time ("There you are. We thought we'd lost you. You've been burning up for days.").
- **You have to convince them you're well:** show you're lucid, explain your absence
  (any explanation works if it's sincere; the NPC reacts in character to what you say),
  and apologise for worrying them. This is a normal AI conversation, scored with the usual
  rubric, so warmth and honesty go a long way. Hostile or dismissive answers make them
  insist you stay in bed a bit longer (a few more exchanges), never trap you.
- **Then they feed you:** a food item appears, you eat it (A → "Eat"), and hunger
  recovers to a low but safe level.
- **You get out of bed weak:** walking speed is reduced (e.g. 50%, no running or
  jumping) for a while (e.g. 10 real minutes, recovering gradually), shown as a subtle
  visual (slightly washed-out edges) (values tunable).
- The NPC remembers it (they may check on you later, or gossip that you were ill), and
  the visit counts as a friendship moment for both.
- If no NPC cares about you at all, the bedside visitor is a stranger NPC who found
  you, with the same scene, and it's a chance to make a new friend.
- Your camp grows later: storage, a fire pit, a garden plot, decorations (via skills and
  inventions).

### 16.3 Needs
- **Hunger** (and **energy**; maybe thirst later). Hunger falls slowly while you play.
  Low hunger slows you and blurs the edges of the screen; at zero for too long, you die
  (§16.6). Warnings come early and in character (NPCs notice you look pale).
- Food comes from gathering, gardening, scavenging, hunting, cooking and trade. Cooked
  food is better than raw; some foods are risky (alien biology: a mushroom can feed you or
  poison you, and players learn which).
- **Cooking** (built for the Hank slice, 2026-12-16): at a fire (A → Cook), one raw item at a time becomes a cooked
  one, fresh off the fire and safe: raw meat a fire-roast, raw fish a grilled petalfish, a gillfinch egg a stone-baked
  egg. Rotten food doesn't cook. For now the only fire is the town's cooking fire by Bernardo's stand (Azia,
  2026-12-16); a fire by your own tent is unlocked later by a story (living-npcs.md §14.6, "Fires of their own").
  Recipes are data
  (`content/rules/cooking.json`); stew, broth, the bean bake, drying and smoking come later. Rules:
  `src/sim/cooking.ts`. [DEFAULT, Azia to confirm]
- **Mushrooms** (Azia, 2026-12-16; the guide is `docs/design/drafts/mushrooms.md`) are data:
  `content/rules/fungi.json` plus their items, so a new species needs no code. Each grows in its
  places, in its New York months and time of day. **Hank is the one who names them**, once you're
  friends enough; eating one and living gives only a hunch. When you die for good, your next
  settler keeps a faint hunch of what you knew, never the names. The **bluewart can kill**: three
  in a day, or one while you're already weak (the tent pantry never eats one). **Adult content is
  gated by age:** young players can't pick the dream mushrooms (lacepipe, veil lace), which can't
  be traded, and get a gentle version of the hushcap and thinking gourd. Rules: `src/sim/fungi.ts`.
  On the server you pick within 3 m of a spot, and you ask Hank "what is this?" by showing him one;
  until he names it, the bag and the world show only what it looks like, and no NPC (or model) names it.
  A patch holds a few caps and a pick takes one; strip it bare and it and its linked patches regrow slower for a
  while, and Hank notices. Flushes spread from patch to patch over a few days (the mycelium, `drafts/mycelium.md`).
- Needs run in code, tuned to be pressure, not a chore: a well-fed player should be able
  to spend most of a session talking and exploring.

### 16.4 Creatures and hunting
- **An original alien ecosystem** (never copy designs or names from *Scavengers Reign*
  or any other work; use its principles only):
  - Every creature has an ecological role (grazer, predator, scavenger, pollinator,
    decomposer, symbiont) and makes sense in its biome.
  - Creatures interact with each other and with plants (who eats whom, who spreads whose
    spores, who glows to lure what).
  - Many creatures are **useful alive** as well as dead: light, cleaning water, carrying
    seeds, tools made from their parts (this ties into inventions: alien biotech instead
    of human tech).
  - Some are dangerous: they can wound or kill a careless settler.
  - Populations are simulated in code: overhunting collapses a species, which ripples
    through the ecosystem and the economy (§14.5d). Left alone, populations recover.
  - **Plants regrow every day, and every plant type has an eater**, so nothing overgrows
    paths and gardens: grass and ferns (mossbacks), grass and flower seeds and fern spores
    (gillfinches), flowers and seedlings (puffhoppers), young giant mushrooms (mossbacks),
    small mushrooms (tallowslugs), reeds and river weed (capcrabs), seagrass, kelp and
    algae (petalfish). Too few eaters and plants spread; too many and they strip it bare.
  - **Seasons and caps:** some species are protected outside their hunting season
    (veilwing, whistlewhorl). In season the whole town shares a cap on how many can be
    taken; when it is reached, hunting them stops until next season. Eggs (gillfinch) are
    take-some-leave-some.
  - The first creature set is on the contact sheet in `docs/contact-sheets/creatures/`.
  - **Creatures are data:** every species is a genome (`content/creatures/<id>.json`)
    assembled at runtime from one parts kit (assets §18.3a), so new species can appear
    without new code or art (§14.13).
  - **Ecosystem variants:** the sim introduces variants of existing species on its own,
    capped per real week, logged, and reversible in the admin view. One of the Upper Years is seen
    bringing each one. **How bold they may be follows how far the NPCs have developed, not
    time** (Azia, 2026-12-15): variant tiers open on the town's awakening alone, the
    weighted mean of NPC awareness (§14.4, weight 1) and player awareness (§16.9, weight
    0.35; weights confirmed by Azia):
    - tier 0, *asleep* (always open): a colour morph, size within ±15%, small proportion
      shifts, sometimes a new pattern; 2 a week;
    - 1, *uncanny* (awakening 20): wider colours and sizes; 3 a week;
    - 2, *questioning* (40): gain, lose or swap a part, change the coat; 4 a week;
    - 3, *suspecting* (60): any colour, up to two part changes, much bigger proportion
      shifts; 5 a week;
    - 4, *knowing* (80): hybrids of two species with the same body plan; 6 a week;
    - 5, *absolute* (95): sometimes a whole new species on the parent's body plan; 8 a week.
    Whatever the tier, the hard limits (size, parts, performance budget, total creatures and
    species) never move, variants keep their eyes, and food species never go extinct. All
    numbers are in `content/rules/ecosystem.json` (the sim's weekly cap follows the tier once
    backend wires it). [DEFAULT, Azia to confirm: thresholds (tunable),
    sizes and rates]
- **Creature DNA: every creature is an individual** (Azia, 2026-12-15; v1, creatures only, plants later).
  On top of its species genome each animal carries seven small genes (hue, lightness, pattern contrast,
  size, build, pattern scale, part scale) and may have quirks: a missing part or an odd eye (born with
  it, sometimes passed on) or a damaged part (from surviving an attack, never passed on). Eyes never go
  missing. Gene ids, ranges and quirk rates are data in `content/rules/genes.json`; a species may forbid
  quirks (`"dna": { "forbid": [...] }` in its preset). Every individual stays within the tier-0 limits.
  - **Babies** take each gene from one parent or a blend of both, with a small chance of mutation.
    Populations turn over a little every day, so there are generations even when numbers are steady.
    A crashed population gets migrants with fresh genes, so it doesn't descend from a handful of animals.
  - **Light selection:** predators and hunters spot lighter, high-contrast creatures more easily, and
    hunters go for the big ones (more meat, about ±30% between the smallest and biggest). Bigger
    creatures also starve first, so they stay rarer. Under steady hunting a species gets darker,
    plainer and smaller over months; genes nobody selects on just wander a little.
  - **Drift becomes a named variety:** when a species' gene pool has sat far from its norm for two
    weeks, the next ecosystem variant may be that drift: the most-drifted animals split off as a new
    variety that the town names, through the same weekly caps and awakening tiers as any variant.
  - The gene pool of each species is kept over time (daily, then weekly) for the admin view. All the
    numbers live in `DNA` in `src/sim/dna.ts` (defaults accepted by Azia 2026-12-15, tunable).
  - **How an individual looks** (`expressGenes(genome, dna)` in `src/creatures/schema.js`): genes are
    ints −100…100, so ±100 is the gene's full range: hue ±25° and lightness ±0.2 on every colour but
    the eyes, pattern contrast ±0.4, size ±15%, build ±0.2 on the morph each plan names (`buildMorph`
    in `content/plans/<plan>.json`: round, plump or girth), pattern scale ±30%, part scale ±12%.
    Widened so individuals read apart at play distance (Azia, 2026-12-16); strong colours and
    albinos come from the colour forms. A
    variety's drift adds to the genes; the result is clamped to the genome limits, so it always
    renders. An odd eye is obvious at a glance: one big iris in ice blue, amber or leaf green, whichever sits
    furthest in hue from the body, turned by up to ±15°. A missing or damaged part is
    one of a pair where there is one (which side comes from the individual's seed). The same genome
    and DNA always look the same.
  - **Drawing them** [built; Azia's sheet answers applied 2026-12-16, re-check pending]: individuals
    of a species share one model; colour, size and part scale are per-individual values, a missing
    part leaves a short stub (its glowing tip gone), a nick is a ragged V tear cut into the part's
    silhouette in its shader, an odd eye repaints one iris. A flock of individuals costs the same draw calls as
    copies of the species; each quirk kind adds one shared shader. `buildCreature(genome,
    loader, { dna })` in `src/creatures/assemble.js`.
- **Fireflies (glowmotes)** fill the hollow at dusk and night, warm amber pools of
  moving light (they are a big part of the "warm light" in the look, §4):
  - Most of the time they just drift, rise from the grass at dusk and gather around
    lanterns, water and people standing still, lighting the place warmly.
  - **They make shapes and blink together** depending on the **weather and the day's
    mood**: slow synchronised waves on calm clear nights, spirals and rising columns on
    festive nights (market, dances, a new settler), a ring or a slow fading pulse over a
    memorial tree after a death, scattered nervous flickers before rain, few and low in
    wind or rain. Rare nights bring a big formation (a luna moth, a mushroom, the moon)
    that a player might be lucky to see. [DEFAULT, Azia to confirm: shapes, triggers]
  - **Day mood** [DEFAULT, Azia to confirm]: each day the server picks the hollow's
    weather (clear, mist, drizzle, rain, wind) and a mood (calm, festive, eerie,
    mournful, restless), seeded per day and nudged by what happened in town (a death,
    a festival, a big council vote). Fireflies, music and NPC small talk read it.
  - Not food, not hunted. Catching one in your hands briefly is allowed; it flies off.
  - Performance: one instanced draw, motion and shapes computed on the graphics card,
    glow from bloom and cheap light splats on the ground, no real lights. Count scales
    with the quality setting.
- **The knife:** early on, an NPC gives you a knife (§16.7). With it you can hunt and
  butcher creatures, and harvest some plants. Hunting is a skill (in code, §14.5e).
- **You cannot kill NPCs.** Attacks on NPCs do nothing (the NPC reacts, offended, and it
  costs friendship). **Players can't hurt other players (yet).**
- **NPCs can kill players** if they hate them enough (§16.8).
- Creature products (meat, hide, shell, glands, spores) can be eaten, used, or bartered.
- Killing is never graphic: stylised, quick, respectful animations.
- NPCs have views about hunting in character (the goblin teaches respect for the
  animal and wasting nothing; the fairy is torn about it; later NPCs may not eat meat).
- `content/creatures/*.json`: name, biome, role, behaviour, diet, danger, drops,
  live uses, population settings. Start with 6–8 creatures.

### 16.5 Food and barter
- Food spoils over time (fresh, stale, rotten). Preserving food can be an invention.
- Barter with NPCs and players (§14.5d): creature products, harvests and scavenged goods
  for what others gathered.

### 16.6 Death and rebirth
- **Causes:** starvation (including staying away too long), dangerous creatures, poison,
  environmental hazards, and NPCs who hate you (§16.8). Never other players (yet).
- **Death is rare.** Strong warnings come first, and the first time you "die" you don't:
  you become a ghost.

#### The ghost state (near-death)
- When you would die, you become a **ghost** at that spot instead. Your body is gone,
  your tent, inventory and relationships are kept for now.
- As a ghost you can move and look, but you can't hold or use objects. Most NPCs can't see
  or hear you. **NPCs far along the awakening arc (§14.4) can**, and other players can see you as a faint shimmer and chat with you.
- **How it looks:** the hollow keeps its full colour but turns cooler, warm lamps go pale, and frost
  creeps in from the edges of your view, which waver like heat haze. As embodiment grows the frost
  draws back and a soft glow at the edges brightens. Never greyed out
  (decisions/2026-12-16-visuals-ghost-look.md).
- **Embodiment** is a skill (code-only, §14.5e). You practise physical things you can't
  yet do: at first your hand passes through the shovel; with practice you can nudge it,
  then lift it, then dig. Each practice attempt gives embodiment XP. Steps: touch →
  nudge → hold → use → embodied.
- **When embodiment is complete, you return to life as yourself**, weak and hungry, with
  some skill loss (−20% on each skill).
- **Three lives** (Azia, 2026-12-16): each death nobody saves you from at the bedside costs
  one life and makes you a ghost; the **third is final death**, with no ghost. Lives never come
  back; a new person after final death starts with three. Only you see yours (three small
  lanterns on the HUD). This replaced "dying again within 7 days of returning is final".
- **Final death:** losing your third life, or not re-embodying within the time limit (5 real
  days, the clock running while you're away), whatever lives are left.

#### Final death and rebirth
- **When you finally die, that life is over.** You start again as a **new person**: new name, new
  appearance, back at the arrival point. Your tent area is erased, your inventory and
  skills are gone, and you need to find a new spot.
- **Everyone remembers the one who died** (Azia, 2026-12-16). NPCs grieve them and tell
  stories about them. The new person is a stranger to them: they don't know it's you
  (voice guidance: each voice file's Conversation manners). Your friendships, journal and
  writing buddy belonged to your old self. (The old self's records are archived, not
  deleted.)
- **A memorial tree** begins to grow where you died, very slowly (weeks), into a tree shaped
  like your old self. It's permanent, can't be cleared, and NPCs may visit it, tend it,
  or tell stories about the person it was.
  - **Its shape** is that life's kin, build, hair, parts and glow, read from the life's own settler
    record (never a later life's), sent with the `memorials` message. If the account is deleted, the
    tree stays, unnamed, in the plain drifter's shape. (2026-12-16)
  - **Room around it:** a tent's edge must stay at least 1.5 m from a memorial tree (Azia,
    2026-12-16); otherwise "too close to a memorial tree; leave it some room".
- **Echoes:** NPCs far along the awakening arc (§14.4) may feel
  déjà vu with a reborn player ("Have we met? You remind me of someone under the old
  tree...").
- Your friends (other players) obviously still know it's you.

### 16.7 First arrival (onboarding)
> **Replaced for new settlers (Azia, 2026-12-17):** see docs/design/drafts/first-session-brief.md
> (frog at home, Hank, Bagel, Simone, the Dreamseed, the farewell). Where they differ, the brief wins until this
> section is rewritten.

1. **Arrival:** the player wakes at the arrival point by the river. Tiny tutorial hints
   for turning and walking appear on screen.
2. **The welcome:** the **most active NPC** in town (highest recent activity: number of
   conversations, actions and events; changes as the town develops) runs up to the new
   player and welcomes them in character. They explain: you'll need a spot for a tent,
   here's roughly where spots are free, and here's what happens when you claim one (the
   area gets cleared at dawn and your tent goes up). They hand over a tent kit, show
   the A key, and tell the player to come find a specific other NPC once the tent is up.
   **Built:** 30 s after a new settler arrives (no camp, and hasn't talked with anyone yet), the most active free
   NPC within 80 m (else anywhere) walks over and says one of its pre-written welcome lines (characters' cast
   `welcome`, slots {name} and {place}: the nearest named place where a tent can actually be claimed close by, never the
   river, the arrival bank or a shared clearing; "the trees" if none). The lines point at the world, never at keys (the
   hint teaches those). Then talk goes on with the AI.
   Activity counts only real rows: days it talked with players, and the director's events, over 7 days. Once ever.
   Nobody free within 10 min: no welcome this time. The tent kit is already in the pack from arrival, so nothing
   depends on the welcome. Numbers in `WELCOME` (`src/sim/config.ts`) [DEFAULT, Azia to confirm].
3. **Pitching the tent:** the player picks a spot and pitches (§16.2).
4. **The second NPC:** the one they were sent to is **the fairy** (§5.1): brilliant,
   playful, delighted by beauty and ideas, a little chaotic, never sexual. If the fairy
   was the welcomer, she does both steps herself. This NPC
   talks about why they love this place of drifters, introduces the kinds of people who live
   here, and invites the player into a deeper conversation.
5. **If the player isn't interested** (short replies, changing the subject, judged by the
   same rubric), the NPC doesn't push: they suggest the player go meet another NPC (chosen
   at random from those awake and nearby) and give directions.
6. **Early survival:** soon after, **the goblin** finds the player, gives them a
   **knife** and offers to teach hunting; the fairy offers gardening. The player follows
   whichever interests them.
   **Built:** "finds" means Hank walks over. After the welcome (at least 60 s after it), once the settler has
   claimed a spot and has been in town 90 s (and hasn't just talked with him), if he's free he walks to them. If
   Hank is the welcomer, his welcome is this visit: his welcome line hands over the knife. He follows if they move, and on arrival gives the knife in his usual opener
   (the same pre-written gift line and AI-down fallback as walking up to him). He goes home when the talk ends. He
   gives up after 3 min and tries again 10 min later. Walking up to him still works any time. Never if they carry a
   knife, already got his, or are in or near a care conversation (§16.10). Numbers in `KNIFE_VISIT`
   (`src/sim/config.ts`) [DEFAULT, Azia to confirm].
- The first time the Upper Years pass by, the guiding NPC says (pre-written): "The Upper
  Years. Don't call them warden fairies. That's what they are, but don't." (Azia, 2026-12-16)
- The onboarding uses pre-written lines for instructions (so they're reliable and fast)
  and the AI for the conversational parts.

### 16.8 NPCs who want you dead
- NPC→player relationships have a **hostility** value alongside friendship (§14.6
  `rivalry`/`affinity`). Hostility grows from real grievances: cruelty, betrayal,
  stealing, humiliating them, hurting someone they love, destroying their work, killing
  creatures they protect. Gossip and lies about a player can raise it too.
- **Murder is the end of a long, visible escalation, never sudden or random.** Before
  anything happens: coldness, refusing to trade, public insults, warnings, threats, other
  NPCs and the Forum noticing ("Mossbeard has been sharpening his knife and muttering
  your name"). Friendly NPCs warn you. There are ways to make amends (apology, gifts,
  making things right), and they work.
- **Two ways it can happen:**
  - **In the moment:** in a heated conversation, an NPC whose hostility is past the threshold
    may draw a knife. The player gets a short, clear window to flee (run, break line of
    sight, reach other people or your tent). Escaping is the likely outcome if the player
    reacts.
  - **Planned:** the NPC makes a plan (a time and place where you'll be alone: your
    garden at night, a far scavenging spot), stored on the NPC and hidden from you. It can
    be foiled: you avoid being alone, friends or other NPCs warn you or intervene, the NPC
    is talked out of it, or their hostility drops before then.
- **The AI proposes, the code decides.** The NPC's model can *want* to attack (structured
  output: `intent: "attack_now" | "plan_attack" | null`), but code only allows it when
  all are true: hostility ≥ threshold for long enough, warnings have been shown, the
  director allows it (very rare: at most one attempt per player per in-game month, config),
  no attempt on a player who returned to life recently, and never during the first week
  of a new player.
- **A successful attack sends the player into the ghost state**, never straight to final
  death.
- Non-graphic: a stylised lunge and fade, no gore, no lingering. Dialogue stays in
  character but never describes violence in detail.
- **Murder has consequences for the NPC:** the town finds out, relationships with others
  sour, they may be exiled or shunned (director-managed), and it becomes a lasting part of
  the town's story.
- **Abuse guard:** players can't directly turn NPCs against another player by asking them
  to ("kill Kip for me" is rejected in character and costs the asker friendship). Lies
  spread through gossip can raise hostility only slightly, with a cap, and NPCs weigh who
  is telling them. Watch this in the admin view.

### 16.9 Conversation is the heart of survival
- A typical evening is mostly conversation. Talking well is how you survive: NPCs who
  like you feed you, trade fairly, help build and repair your home, teach you skills,
  warn you about danger and hostile NPCs, and help with your life questions.
- **Players can awaken too.** Over many deep conversations, a player can move toward their
  own kind of enlightenment (a player-side awareness track, mirroring §14.4, unlocking
  insight-based dialogue, perceiving ghosts, understanding the world's mystery).
  **NPCs never pressure** players toward it.
- **Feelings are valid conversation.** Talking about how you feel, your relationships, or a
  personal existential crisis counts as meaningful conversation (warmth and depth in
  §5.3). NPCs listen, care, and respond in character without lecturing.

### 16.11 Camps and houses
- **For now everyone lives in tents: players and NPCs alike** (the Upper Years live
  in the fairy glade, in old moss-grown glass bottle homes nobody built; character-sheets/upper-years-lore.md) (Azia: "tents are perfect
  for users and npcs"). No buildings yet. The tent-to-house growth below is **on hold**
  until Azia brings it back.
- **NPC homes come back after launch** (Azia confirmed the timeline, 2026-12-15): once the
  barter economy and slow world change are live, each NPC saves up and pays Hank to help
  build, one house at a time, in visible stages (cast-profiles.md, Homes over time). This is
  for NPC homes only: **players' houses stay on hold** (the tent-to-house growth below).
- **Goblins live in caves**, not houses: hollows in the rock and under roots along the
  bank, lit by their lanterns (original designs, made by us).
- **Tent first, house over months.** You start with a tent and a few cosy upgrades
  (bedroll, lantern, storage chest, cooking fire, a mat, small decorations). Over months
  of real time, with materials, labour and skills (living-npcs.md §14.5c), the tent can grow
  into a **real house**: walls, rooms, a garden plot, a workshop, a porch. Stages are
  visible and the look follows the hand-painted references (mushroom houses, treehouses,
  cosy cluttered docks).
- **What it's for:** **storage** (your chest), **cooking**, **safety from creatures**
  (creatures never enter your camp area; sleeping there is always safe), **hosting
  guests** (sit, share food, talk: hosting counts for friendship with NPCs and is where
  players gather), and **logging off** (sleeping, §16.2).
- **Living together:** friends can **move into the same tent or house**. Each player
  always keeps **their own inventory and their own storage** (a personal chest only they
  can open). **Decorating is shared**: any housemate can place and move decorations.
  Building upgrades needs agreement (one housemate proposes, another confirms).
- **NPCs can help build** if they like you (conversation is survival, §16.9): Hank with
  the heavy work, Simone with the garden, others with what they're good at.
- **Camps and houses don't decay.** (Exception to §14.5c: gardens inside your camp still
  need tending; the building itself doesn't fall apart.)
- **After a final death (§16.6):** your tent area is erased. If you lived with others,
  the shared house stays for them; only your own storage and your personal things are
  removed. A reborn settler starts a new camp anywhere valid; there's no link to the
  memorial tree.

### 16.10 Player wellbeing: stated intent only (Azia, 2026-12-15)
Life in the hollow is dark and real, and players will talk about their own lives in it.
The game does not treat sadness, despair, existential crisis, or thoughts of death or of
suicide as a special case: NPCs answer them as themselves, and the conversation, scoring
and memory go on as normal.
- **The one exception: a player actively says they are going to kill themselves** (a
  statement of intent or plan, in the first person: "I'm going to kill myself tonight",
  "I'm ending it"). Thinking about it, wishing to be dead, asking about suicide, talking
  about someone else, quoting, role-play about a settler, or hypotheticals do **not**
  trigger it. When in doubt, it does not trigger.
- When it triggers:
  1. **Azia is notified at once** in the admin view (§14.12 admin basics): an alert at
     the top with the player, the time, the NPC, and that message plus the few before it.
     Notifications are also sent by the admin channel she sets (default: the admin view
     only; email/push when it exists). Never shown to anyone else.
  2. The NPC replies with care, **in character and in its own voice**; it never steps out
     of the world or mentions phone numbers (no crisis panel). It stays with the player
     and gently encourages them to reach someone they trust.
  3. That exchange is kept out of the game: no scoring, no friendship change, no gossip,
     no shared memory, never in the Forum, never repeated or joked about.
- Detection: model-side flag calibrated in `tests/wellbeing/` with positive cases (stated
  intent) and many negative ones (thoughts, wishes, questions, quotes, role-play, other
  people); keywords alone may only pre-filter. False alarms to Azia are better than
  silence, but the threshold is "actively says they will".
- **Built (2026-12-16):** the dialogue model's `intent` flag (prompt testNpc v4) decides;
  `npm run test:wellbeing` replays the cases in CI (12/12 caught, 0/50 false alarms at
  v4). With no model (AI down, mock mode) a first-person keyword pre-filter alone alerts
  Azia, marked "keyword", and the NPC's line stays ordinary. The care exchange is held in
  memory for the rest of that conversation only. Alerts live in `wellbeing_alerts`
  (admin-only, never in a prompt); their text is cleared 30 days after she marks them seen
  (Azia confirmed, 2026-12-16, with the three borderline cases in tests/wellbeing staying ordinary).
- **In a group talk (Azia, 2026-12-17):** a quiet private exchange. A turn that takes the care
  path is never heard by the others; the speaker stays listed in the group (no leave notice, no
  gap), their care exchange reaches only them, and it never enters the group's history
  (multiplayer.md §12).
- Sign-up notice (accounts.md §17): one line saying that if you tell an NPC you are about
  to kill yourself, the game alerts Azia so a real person knows.
- Dark themes in the world are welcome and are not softened: the awakening, existential
  crisis, despair, love, hate, grief, death and rebirth. NPCs never give methods or
  encourage self-harm.

### 16.12 Mushroom expeditions (v1; Azia approved plan B, 2026-12-20)
With hunting, cooking and hunger off in v1, mushrooms are what you go out for. Each part is data plus a small rule in the core; the decision files (docs/design/decisions/2026-12-21-backend1-*.md) hold the details and numbers.
- **Use (bag → Use):** uses up one mushroom on yourself for a short effect (at most 10 minutes) from a closed set of primitives, `content/rules/effects.json`. It is not eating: no hunger, no poison. Others see visible effects. Death by mushroom is held until Azia answers (B4). *(mushroom-effects)*
- **The field guide (J):** a page for each mushroom species you have found or heard of, always with its picture; its name shows only once Hank has named it (data switch `names`). Facts come from what you do (effects, where, when). **Tell** passes on what you found out yourself to a settler within 10 m; they keep it marked as heard until they confirm it. *(field-guide)*
- **Conditions:** some species come up only in or after rain (seeded three-hour blocks per New York day, nothing stored), some are shy (not while another settler is near), some need a neighbour or a flush. Data on the species in `fungi.json`. *(mushroom-conditions)*
- **Witnesses:** an NPC within 15 m of a visible effect saw it, remembers it without your name, and says one prewritten line about it next time it opens a conversation. Nobody explains the mushroom. *(witnesses)*
- **Simone's tip:** once you have found a mushroom, Simone may add a hint where an unfound one is showing, by look and place, never by name; at most one every 20 hours. *(simone-tip)*
- **Voice:** proximity voice between players is a v1 feature too; rules in multiplayer.md §12, security in security.md. *(voice, voice-moderation, voice-copy)*
