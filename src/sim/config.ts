// Server/sim tunables. Client feel and look values go in src/config.js (P2) and the tuning panel; these are
// read by the Town DO and the fast-forward runner. Budget figures from hosting.md §13.4.

export type JobKind =
  | 'dialogue'
  | 'npcTalk'
  | 'chronicle'
  | 'reflection'
  | 'background'
  | 'admin'
  | 'adminPrompt'
  | 'eval'
  /** An NPC decides whether to react to settlers' chat it overheard (multiplayer.md §12). */
  | 'overhear';

export const SIM_CONFIG = {
  tickMs: 5_000,
  /** Quiet mode (§20.5): slower ticks when nobody is online. */
  quietTickMs: 60_000,

  budget: {
    monthUsd: 100,
    /** Daily town allowance; unused budget carries forward within the month (§13.4). */
    townDailyUsd: 4,
    /** Carry-forward is capped so one evening can't spend a fortnight's savings (Azia confirmed). */
    carryForwardMaxDays: 3,
    playerHourlyUsd: 0.5,
    npcDailyUsd: 1.5,
    alertFractions: [0.5, 0.8],
    /** Below this fraction of today's allowance left, only high-priority jobs run (§20.6). */
    degradeBelow: 0.2,
    /** Azia's Well-keeper conversations: their own monthly line, inside monthUsd (Azia confirmed, 2026-12-15). */
    adminMonthUsd: 15,
  },

  /** Model per job is config, not code (§19.4). Use the cheapest model that passes the calibration tests. */
  models: {
    dialogue: 'claude-haiku-5-5',
    npcTalk: 'claude-haiku-5-5',
    chronicle: 'claude-haiku-5-5',
    reflection: 'claude-haiku-5-5',
    background: 'claude-haiku-5-5',
    /** The Well-keeper: listens to Azia and relays her requests; cheap on purpose (Azia, 2026-12-15). */
    admin: 'claude-haiku-5-5',
    /** Writes the final Claude Code prompt from Azia's planning with the Well-keeper (Azia: Opus, for rigour). */
    adminPrompt: 'claude-opus-5-5',
    /** Offline evals (the blind voice-attribution judge, §14.9): never in the game. [DEFAULT] */
    eval: 'claude-sonnet-5-5',
    overhear: 'claude-haiku-5-5',
  } satisfies Record<JobKind, string>,

  /** USD per million tokens. Check against current Anthropic pricing when changing models. */
  pricing: {
    // Haiku 5.5 has a long-prompt tier: every price is 5× when a request's total input (including cache reads
    // and writes) is over 100,000 tokens (Anthropic pricing page).
    'claude-haiku-5-5': {
      input: 0.1,
      output: 0.5,
      cacheRead: 0.01,
      cacheWrite: 0.125,
      longPrompt: { overTokens: 100_000, multiplier: 5 },
    },
    'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
    'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  } as Record<
    string,
    {
      input: number;
      output: number;
      cacheRead: number;
      cacheWrite: number;
      longPrompt?: { overTokens: number; multiplier: number };
    }
  >,

  ai: {
    /** Per-attempt timeouts (§20.7). The SDK retries 429/5xx itself, honouring retry-after. */
    timeoutMs: {
      dialogue: 15_000,
      npcTalk: 60_000,
      chronicle: 60_000,
      reflection: 60_000,
      background: 60_000,
      admin: 60_000,
      adminPrompt: 300_000,
      eval: 180_000,
      overhear: 20_000,
    } satisfies Record<JobKind, number>,
    maxRetries: 2,
    /** Includes thinking tokens (Haiku 5.5 thinks adaptively), so leave room above the visible reply. */
    maxOutputTokens: {
      dialogue: 1500,
      npcTalk: 3000,
      chronicle: 4000,
      reflection: 3000,
      background: 3000,
      admin: 4000,
      // Includes thinking. Kept under ~21k so a non-streaming call stays allowed by the SDK.
      adminPrompt: 20_000,
      eval: 12_000,
      overhear: 1200,
    } satisfies Record<JobKind, number>,
    /** Circuit breaker: this many failures inside the window opens it for coolDownMs. */
    breaker: { failures: 5, windowMs: 60_000, coolDownMs: 120_000 },
    /** Max AI calls running at once from the job queue (§20.6). Live dialogue has its own lane. */
    concurrency: 3,
    /** Thinking effort per job; low keeps live replies quick. */
    effort: {
      dialogue: 'low',
      npcTalk: 'low',
      chronicle: 'medium',
      reflection: 'low',
      background: 'low',
      admin: 'low',
      adminPrompt: 'high',
      eval: 'medium',
      overhear: 'low',
    } satisfies Record<JobKind, 'low' | 'medium' | 'high'>,
  },

  jobs: { leaseMs: 90_000, maxAttempts: 4, backoffBaseMs: 5_000 },

  /** The shared chess game (docs/design/chess.md, Azia's rules). [DEFAULT] where not hers. */
  chess: {
    /** On your turn, this long without a move lets the opponent end it (`claim`, 'timeout'). */
    claimMs: 5 * 60_000,
    /** A game with an NPC left idle this long is abandoned. */
    npcIdleMs: 10 * 60_000,
    /** A disconnected player's seat (game, waiting or choosing) is held this long. */
    graceMs: 2 * 60_000,
    /** An NPC walking over must arrive within this, else the game is called off ('npc_left'). */
    arriveMs: 3 * 60_000,
    /** An ended game stays on the boards this long (the result), then `chess.game` is null. */
    lingerMs: 2 * 60_000,
    /** The "waiting to play" announcement: at most once per player in this long. [DEFAULT] */
    announceEveryMs: 10 * 60_000,
  },

  rate: {
    // Token buckets per player per message type (§20.3): capacity, refill per second.
    move: { capacity: 30, perSec: 15 },
    talk: { capacity: 3, perSec: 0.2 },
    chat: { capacity: 5, perSec: 1 },
    typing: { capacity: 3, perSec: 0.5 },
    talkLeave: { capacity: 3, perSec: 0.5 },
    act: { capacity: 5, perSec: 1 },
    deal: { capacity: 5, perSec: 1 },
    /** Chess (docs/design/chess.md): a move a second is plenty for a person, with room for a quick NPC reply. */
    chess: { capacity: 6, perSec: 1 },
    report: { capacity: 2, perSec: 0.02 },
    /** Journal drafts: autosave every few seconds while writing. */
    journalSave: { capacity: 10, perSec: 0.5 },
    journalDelete: { capacity: 5, perSec: 0.2 },
    /** Delete my account: a few tries (a mistyped name), not a flood. */
    deleteAccount: { capacity: 3, perSec: 0.01 },
    bugReport: { capacity: 2, perSec: 0.02 },
    noticesSeen: { capacity: 3, perSec: 0.1 },
    lessonReport: { capacity: 10, perSec: 1 },
    lessonSkip: { capacity: 2, perSec: 0.1 },
    offer: { capacity: 5, perSec: 1 },
    /** Push to talk: down and up, a few a second at most. */
    voiceTalk: { capacity: 10, perSec: 4 },
    voiceBlock: { capacity: 5, perSec: 0.5 },
    /** The voice HTTP calls (join, publish, pull, answer): a handful when someone joins or walks about. */
    voice: { capacity: 20, perSec: 2 },
    together: { capacity: 3, perSec: 0.5 },
    /** A first settler: a few tries (a taken name), like rebirth. */
    settle: { capacity: 5, perSec: 0.1 },
    /** Between lives: a few tries at a new settler (a taken name), not a flood. */
    rebirth: { capacity: 5, perSec: 0.1 },
    hello: { capacity: 3, perSec: 0.1 },
    ping: { capacity: 5, perSec: 1 },
    adminSay: { capacity: 3, perSec: 0.1 },
    adminConfirm: { capacity: 10, perSec: 1 },
    /** Asking Hank what a mushroom is: a few at once, then slow (a sack of twenty gets his "sack" line). */
    ask: { capacity: 3, perSec: 0.2 },
  },

  /** The lease outlasts the idle goodbye (src/sim/conversation.ts idleMs), so a crash can't hold an NPC for long but
   *  a quiet player still gets a goodbye rather than a silent ending. */
  npc: { conversationLeaseMs: 200_000 },

  /** §16.10 alerts for Azia: how many earlier lines go with one, and how long its text is kept after she has seen it. */
  wellbeing: {
    alertContextLines: 4,
    /** Azia confirmed, 2026-12-16. */
    alertKeepDays: 30,
  },
} as const;

/**
 * The Well-keeper's doc lookup (living-npcs.md §14.12a, server/core/doc-sections.ts): it carries CLAUDE.md and an
 * index, and asks for sections by id. One lookup round per question. [DEFAULT, Azia to confirm]
 */
export const DOC_LOOKUP = {
  /** Sections per lookup: the Well-keeper (Haiku) and the prompt writer (Opus). */
  maxSections: 8,
  writerMaxSections: 10,
  /** Characters of section text per lookup; the longest are dropped first, with a note. */
  maxChars: 40_000,
  /** A section longer than this is split into parts at paragraph breaks. */
  sectionMaxChars: 12_000,
  summaryChars: 100,
} as const;

/**
 * NPC–NPC talk written by the AI (7b-2, src/sim/npcTalk.ts, server/core/npc-talk.ts). Code checks every output.
 * [DEFAULT, Azia to confirm]
 */
export const NPC_TALK = {
  /** docs/design/voices/chatter-rules.md §4, §6: two to four lines, most under twelve words. */
  lines: { min: 2, max: 4, maxChars: 300 },
  chatter: {
    /** No line over this many words. */
    maxWords: 50,
    /** The median line, over a batch of talks (the recorded cases check it); one talk may run to `+ slack`. */
    medianWords: 12,
    slack: 3,
    /** Sentences in one line: two quick fragments are one chat turn, never more (chatter-rules §4, §6). */
    maxSentences: 2,
    /** Filler openers (Hm, Mm, Ah, Okay, Listen, Well) per talk; Hank never says "Hm". */
    fillers: 1,
  },
  /** The most one talk moves how either feels about the other (−100…100 scale). */
  maxBondDelta: 6,
  /** What each NPC brings to the talk: their last talks together, and their own recent untainted thoughts. */
  episodesTogether: 3,
  thoughtsEach: 3,
  summaryMax: 300,
  thoughtMax: 200,
  rumourMax: 200,
} as const;

/**
 * Ambient chatter (CLAUDE.md §0, src/sim/ambient.ts): pre-written exchanges played when there's no live NPC–NPC
 * talk. [DEFAULT, Azia to confirm]
 */
export const AMBIENT = {
  /** The same exchange isn't played to the same listener again within this many days (ambient README). */
  noRepeatDays: 7,
  /** The client shows one line, then the next after this long. */
  gapMs: 3_500,
} as const;

/**
 * The director (living-npcs.md §14.6, src/sim/director.ts): the town's storyteller in code. Paces NPC–NPC talk and
 * shared moments, keeps pairs fair, nudges quiet NPCs, damps runaways and picks what The Forum prints. Hooks for
 * later features are declared here, off in v1. [DEFAULT, Azia to confirm] every number below (approved plan,
 * 2026-12-16). Hours are New York hours.
 */
export const DIRECTOR = {
  talk: {
    /** While anyone is online: about this many NPC–NPC talks an hour (a chance per tick, not a timer). */
    perHourOnline: 1,
    /** Overnight with nobody online, for The Forum: between min and max talks. */
    overnight: { fromHour: 0, toHour: 6, min: 2, max: 3 },
    /** A pair waits this long before talking again; an NPC is in at most this many talks a day. */
    pairCooldownH: 6,
    npcPerDay: 4,
    /** No pair holds more than this share of the last `of` talks. */
    pairShare: { of: 20, max: 0.3 },
    /** A player within this distance of either NPC can overhear. */
    overhearM: 25,
    /** A confidence is said quietly: heard only this close. */
    confideM: 6,
    /** While players are online, two NPCs talk only if they're this close (their routines bring them together); with
     *  nobody online (overnight, for The Forum) distance doesn't matter. */
    meetM: 20,
    weights: { near: 3, eveningNear: 6, reason: 2, quiet: 3 },
    /** Reasons to talk: a bond at or below `tension` (a disagreement), at or above `close` (a confidence), or news:
     * either NPC did something notable in the last `newsH` hours. Quiet NPCs catch up. */
    tension: -20,
    close: 40,
    newsH: 24,
  },
  /** Big events (shared moments and the later hooks) across all kinds, per New York day. */
  bigPerDay: 3,
  /** The evening slot: one overhearable talk near online players and at most one shared moment. */
  evening: { fromHour: 18, toHour: 23, momentsPerEvening: 1 },
  /** An NPC with no talk or conversation for this long is quiet: boosted, and hinted to seek someone out. */
  quietAfterH: 48,
  runaway: {
    /** If at least `share` of the others are at or below `grudge` towards one NPC, damp tension with them. */
    grudge: -50,
    share: 0.5,
    damp: 0.2,
  },
  forum: { items: 5, perNpc: 2, noveltyIssues: 3, minScore: 1 },
  /** Later features ask allow(kind) and get these limits. Off in v1. */
  hooks: {
    duel: { enabled: false, big: true, max: 1, perDays: 7, perActor: false },
    birth: { enabled: false, big: true, max: 1, perDays: 21, perActor: false },
    meeting: { enabled: false, big: true, max: 1, perDays: 7, perActor: false },
    /** Per player; never in a new player's first week (survival.md §16.8). */
    attack: { enabled: false, big: true, max: 1, perDays: 30, perActor: true, graceDays: 7 },
    /** At most `laterShare` of NPCs in the later stages; awareness spreads at most once per cooldown. */
    awakening: { enabled: false, big: true, max: 1, perDays: 3, perActor: false, laterShare: 0.3 },
  },
} as const;

/** Job priorities (§20.6): live dialogue > overhearing > NPC–NPC near players > Chronicle > reflections > background. */
export const PRIORITY = {
  live: 100,
  overhear: 80,
  npcNearPlayers: 60,
  chronicle: 40,
  reflection: 20,
  background: 0,
} as const;

/**
 * Gates that open on how people get on (src/sim/gates.ts). [DEFAULT, Azia to confirm] every number below
 * (2026-12-16); there is deliberately no target time to friendship 100.
 */
/**
 * What's on an NPC's mind and the town news it passes on (src/sim/mind.ts, src/sim/gossip.ts) go into the dialogue
 * turn only once the v5 prompt is recorded: any change to the turn's text makes every recorded talk stale. The v5
 * prompt PR turns this on and re-records once (Azia, 2026-12-16).
 */
export const TURN_EXTRAS: { enabled: boolean; readonly news: number; readonly newsMaxAgeMs: number } = {
  enabled: false,
  /** At most this many pieces of town news a turn, newest first. */
  news: 3,
  /** News older than this isn't news any more. */
  newsMaxAgeMs: 3 * 86_400_000,
};

export const GATES = {
  /**
   * Conversation depth (arcs.md §6.1, npcs.md §5.3a): recognition + continuity (each 0–3) averaged over the last
   * `window` judged player turns, plus `intimacyBonus` when the player shared something personal and genuine in them.
   * Scale 0–7. No depth before `minTurns` judged turns.
   */
  depth: {
    window: 5,
    minTurns: 3,
    intimacyBonus: 1,
    /** Guidance off for the rest of the conversation (§5.3a): e.g. recognition 2 + continuity 1, or recognition 3. */
    deep: 3,
    /** The journal is offered (§6.1) at this depth and friendship ≥ UNLOCKS.story (40) with that NPC. */
    journal: 4,
  },
  /**
   * Bernardo starts the paper (npcs.md §5.7) when town-wide involvement with him reaches `start`:
   * conversations with him + gossip shared with him · gossipWeight + Σ players' friendship with him · friendshipWeight.
   * E.g. 30 conversations, 5 pieces of gossip and five players at 30.
   */
  forum: { start: 60, conversationWeight: 1, gossipWeight: 3, friendshipWeight: 0.1 },
  /**
   * NPC hostility towards a player, 0–100 (survival.md §16.8). Past `wronged`: a grievance (can be the bedside's
   * wronged visitor, §16.2). At `danger` for `dangerSustainH` hours: code may allow an attack (other checks apply).
   */
  hostility: { wronged: 25, danger: 60, dangerSustainH: 48, wrongedVisitorChance: 0.3 },
} as const;

/**
 * Survival basics (survival.md §16.2–16.5, living-npcs.md §14.5e), all in code, no AI. Azia kept these defaults
 * (2026-12-16), to be tuned in the alpha.
 */
export const SURVIVAL = {
  /** Slots in a new settler's bag and in the tent pantry (inventions may raise them later). */
  bag: { capacity: 16, pantryCapacity: 24 },
  hunger: {
    max: 100,
    /** Online, a full stomach empties in this many real hours. */
    onlineEmptyH: 7.2,
    /** Offline hunger runs at this fraction of the online rate: full lasts 7.2 / 0.1 = 72 h (§16.2). */
    offlineFactor: 0.1,
    /** Warning bands (the client draws slowing and blur; NPCs notice). */
    bands: { peckish: 40, hungry: 20, starving: 5 },
    /** Online at 0 for this long: death (→ the ghost state, §16.6). Offline never kills. */
    starveAfterMin: 30,
  },
  pantry: {
    /** Offline, the tent pantry feeds you whenever hunger drops below this. */
    eatBelow: 40,
    /** Catch-up step for time away. */
    stepH: 1,
  },
  food: {
    /** Stale food restores this fraction of its hunger; rotten is never eaten. */
    staleValue: 0.5,
    /** Stale food is this many times as risky. */
    staleRisk: 2,
  },
  skills: {
    maxLevel: 100,
    /** XP for level L is xpBase · L^xpExp (level 10 ≈ 560 XP, 50 ≈ 7,000, 100 ≈ 20,000). */
    xpBase: 20,
    xpExp: 1.45,
    /** Decay starts after this many days without practice, at decayPerDay levels a day... */
    decayAfterDays: 7,
    decayPerDay: 0.5,
    /** ...and never below this fraction of the peak level (§14.5c). */
    decayFloor: 0.5,
    /** Coming back from the ghost state costs this share of each skill's level (survival.md §16.6). */
    returnLoss: 0.2,
  },
  /** Embodiment, the ghost's one skill (survival.md §16.6, living-npcs.md §14.5e): practice attempts walk it through
   *  touch → nudge → hold → use → embodied. [DEFAULT, Azia to confirm] about 2 hours of play at one attempt per
   *  ~20 s: 360 attempts; each step begins at this share of the way. It never decays (a ghost has 5 days). */
  embodiment: {
    attempts: 360,
    attemptEveryS: 20,
    steps: { touch: 0, nudge: 0.15, hold: 0.4, use: 0.7, embodied: 1 },
  },
  scavenging: {
    /** Base chance of each tier for a level-0 scavenger (sums to 1). */
    tierOdds: { common: 0.7, uncommon: 0.22, rare: 0.06, very_rare: 0.018, legendary: 0.002 },
    /** At level 100, the non-common tiers' weights are multiplied by (1 + levelBoost) (linear in level). */
    levelBoost: 2,
    /** Items per search: 1 + floor(level / extraItemEvery). */
    extraItemEvery: 25,
    /** Gardening level 100 multiplies seed and mushroom entry weights by (1 + gardenBoost). */
    gardenBoost: 1,
    gardenTags: ['seed', 'mushroom'],
    respawnH: 6,
    /** ±jitter on the respawn, seeded. */
    respawnJitter: 0.25,
    /** Daily world-wide limits per tier (New York day, all players); a capped tier falls to the next one down. */
    dailyCap: { rare: 20, very_rare: 4, legendary: 1 },
    xp: { search: 10, perTier: { common: 0, uncommon: 5, rare: 15, very_rare: 40, legendary: 100 } },
  },
  gathering: { regrowH: 12, xp: 4 },
  gardening: {
    waterEveryH: 24,
    /** Untended this long after the last watering: wilting; this long again: dead. */
    wiltAfterH: 48,
    deadAfterH: 96,
    /** Gardening level needed per seed rarity; below it, planting may fail. */
    levelFor: { common: 0, uncommon: 10, rare: 30, very_rare: 55, legendary: 80 },
    /** Failure chance per level missing (capped at 0.9). */
    failPerLevel: 0.05,
    /** Chance a harvest gives a seed back. */
    seedBack: 0.5,
    xp: {
      tend: 3,
      harvest: 15,
      perTier: { common: 0, uncommon: 10, rare: 30, very_rare: 60, legendary: 120 },
    },
  },
  hunting: {
    /** The tool action a knife has (shared/items.ts). */
    action: 'butcher',
    xp: 20,
  },
} as const;

/** Creatures out in the world near players (positions are ephemeral; individuals live in population/DNA state). */
export const CREATURES = {
  /** Creatures kept out within each player's interest radius. */
  outPerPlayer: 10,
  interestRadiusM: 60,
  /** All players together. */
  maxOutTotal: 60,
  /** A player closer than this makes a creature flee, this far, at this speed. fleeRadiusM is for a running player
   *  (or one whose speed isn't known); slower players get closer first (fleeBands). */
  fleeRadiusM: 6,
  /** Stalking (PM decision 2026-12-16, [DEFAULT, Azia to confirm]): the flee radius by the player's speed as the server
   *  measures it, first band that fits. Crouch-walking is ~1.2 m/s, walking 2.6, running 6 (src/config.ts), so a
   *  crouching hunter can get inside the 2.5 m reach; a walker scares them at 3 m, a runner at 6. */
  fleeBands: [
    { belowMps: 1.9, radiusM: 1.5 },
    { belowMps: 4.3, radiusM: 3 },
  ],
  /** A player whose last move is older than this is standing still (speed 0). */
  stillAfterMs: 500,
  fleeDistM: 12,
  fleeSpeedMps: 4,
  /** Flee as dash, freeze, scan (how small animals move, "intermittent locomotion"; agreed with visuals): dashes of
   *  fleeDistM / fleeDashes, each followed by an `alert` freeze facing the threat; it dashes on while a player is
   *  still inside fleeRadiusM, else grazes again. */
  fleeDashes: 3,
  freezeMs: [400, 1200],
  /** Share of the in-place pauses that are a watchful `alert` (a head turn) instead of graze. */
  alertShare: 0.25,
  wanderSpeedMps: 0.8,
  /** A wander leg goes at most this far inside the creature's zone. */
  wanderLegM: 8,
  /** Seconds between paths when idle or grazing (seeded within the range). */
  repathEveryS: [4, 10],
  /** When each role is out and about (a spawn zone's `time` overrides it); otherwise asleep. */
  activeByRole: {
    grazer: 'day',
    predator: 'any',
    scavenger: 'day',
    pollinator: 'night',
    decomposer: 'any',
    symbiont: 'day',
  },
} as const;

/** Simple deals with NPCs (agreements.md §21.3, §21.7), the rules code applies. [DEFAULT, Azia to confirm] */
/**
 * Mushrooms on the server (docs/design/drafts/mushrooms.md) [DEFAULT]: how close you must be to pick, and how many asks
 * Hank answers in a window before "that's a whole sack".
 */
/** NPC errands (chess; src/sim/errand.ts) [DEFAULT]: a brisk walk, a little faster than the routine's stroll. */
export const ERRAND = { speedMps: 1.8 } as const;

/** Cooking (src/sim/cooking.ts, content/rules/cooking.json). [DEFAULT, Azia to confirm] */
export const COOKING = {
  /** How near a fire you must stand to cook (the town's fire places). */
  reachM: 3,
  /**
   * Cooking at your own standing tent: OFF (Azia, 2026-12-16: for now only the town fire). Later a story unlocks a
   * fire by your tent per player (docs/design/decisions/2026-12-16-backend2-own-fires.md); the server asks
   * TownDeps.tentFire, which defaults to this.
   */
  tentFire: false,
} as const;

/**
 * Hank walks to a new settler with the knife (survival.md §16.7 step 6) [DEFAULT, Azia to confirm]. A welcome gift
 * owed (src/sim/gifts.ts) and the giver free: after `afterMs` in town (the welcome and the tent first), he walks over
 * and stands `standOffM` from them. If they move more than `retargetM` from where he's heading, he re-plans, at most
 * every `retargetEveryMs` and `maxReplans` times. His first walk always finishes; chasing someone who keeps moving, he
 * gives up after `giveUpMs`, goes home and tries again after `retryAfterMs`,
 * which is also how long after they last talked he waits before coming over.
 */
/**
 * The town project's events (specs/town-project-v1.md) [DEFAULT, Azia to confirm; "2 players or it fizzles" and
 * "nothing before Lune arrives" are Azia's]. One event every `spacingDays` (seeded within the range) after the last
 * one ended, announced at least `announceDays` ahead. It happens if `minPlayers` players were within `presentM` of the
 * place at some point in one of its evenings; otherwise it fizzles. Set-up shows from `setupHour` on the day.
 */
export const TOWN_EVENTS = {
  startsWith: 'lune',
  spacingDays: [7, 10],
  announceDays: 2,
  minPlayers: 2,
  presentM: 15,
  setupHour: 6,
  /** How far round the place the NPCs who come stand. */
  ringM: 3,
  /** The NPCs say their arrive lines this long after an evening starts (they've walked over); the beat at mid-evening. */
  arriveAfterMs: 2 * 60_000,
  /** Characters' lines at a gathering go out this far apart, to players within presentM. */
  lineGapMs: 6_000,
} as const;

/**
 * The NPCs who aren't there at launch arrive one an evening, in this order (Azia, 2026-12-17: Lune the town's first
 * evening, Augie the second, Bernardo the third). The town opens when its first settler signs up; the first evening is
 * that day's `hour` (New York), or the next day's if they signed up later. An arrival waits for the one before it and
 * never shares an evening with it; one missed (the server was down) happens on a later tick that evening, before
 * `lastHour`, or the next evening. `firstWordsDays`: how long the newcomer greets each settler with a pre-written line.
 */
export const ARRIVALS = {
  founders: ['hank', 'bagel', 'simone'] as readonly string[],
  order: ['lune', 'augie', 'bernardo'] as readonly string[],
  /** Where each scene plays (a places.json id): the cooking fire, but Bernardo comes out at his own stand. */
  stage: { lune: 'cooking-fire', augie: 'cooking-fire', bernardo: 'bernardo-stand' } as Readonly<
    Record<string, string>
  >,
  hour: 19.5,
  lastHour: 23,
  firstWordsDays: 3,
  /** Who walks at an NPC's heels (drawn by clients; no server entity): Lune's six-legged dog. */
  companions: { lune: 'moss' } as Readonly<Record<string, string>>,
  /** The scene: seconds between its lines, and who counts as there. */
  lineGapMs: 6_000,
  witnessM: 20,
} as const;

/**
 * The welcome (survival.md §16.7 step 2) [DEFAULT, Azia to confirm]. `afterMs` after a new settler (no camp) comes in,
 * the most active free NPC within `nearM` (else anywhere) walks over and says its pre-written welcome; then talk goes
 * on as usual. Activity: the last `activityDays` of talks with players and the director's log. No free NPC by
 * `giveUpMs` after arriving: no welcome this time. Hank's knife visit waits `knifeGapMs` after a welcome, and for the
 * settler's claim. {place} in a line: the nearest named place with no camp within `placeFreeM`.
 */
export const WELCOME = {
  afterMs: 30_000,
  nearM: 80,
  activityDays: 7,
  giveUpMs: 10 * 60_000,
  knifeGapMs: 60_000,
  placeFreeM: 15,
} as const;

export const KNIFE_VISIT = {
  afterMs: 90_000,
  standOffM: 1.5,
  retargetM: 4,
  retargetEveryMs: 10_000,
  /** Each re-plan is a path search: a visit that needs more than this gives up (CPU in the Durable Object). */
  maxReplans: 8,
  giveUpMs: 3 * 60_000,
  retryAfterMs: 10 * 60_000,
} as const;

export const FUNGI = {
  pickM: 3,
  ask: { windowMs: 10 * 60_000, max: 2 },
} as const;

export const DEALS = {
  /** Trust per player–NPC, −100..100, from kept and broken deals only. Never shown to players (#161). */
  trust: {
    min: -100,
    max: 100,
    /** A kept deal earns up to this, in full once the deal is worth keptFullValue (tiny promises earn little). */
    kept: 8,
    keptFullValue: 6,
    /** Settled after the due date but within the grace. */
    late: -6,
    broken: -25,
    /** Settling a broken deal after all earns back a share of `kept`. */
    mendedShare: 0.5,
  },
  /** Below this trust the NPC won't lend; below noDeals it won't deal at all. */
  noLends: -20,
  noDeals: -50,
  /** Low trust adds to the NPC's margin: +strictness per 100 points below 0. */
  strictness: 1,
  /** Lend and promise terms shrink with trust: at trust ≤ −20 the longest term is this share of the NPC's maximum. */
  shortestTermShare: 0.34,
  /** Longest promise, in days. */
  maxPromiseDays: 7,
  /** At most this many open (unsettled) deals per player with one NPC. */
  maxOpenPerNpc: 2,
  /** Items per side. */
  maxStacks: 4,
  /** Deals happen face to face: within this many metres of the NPC (talking is ~3 m; a little slack for the card). */
  rangeM: 5,
  /** A reminder this long before the due date; broken this long after it. */
  remindBeforeH: 24,
  graceH: 24,
  /** Friendship nudges (affinity) on kept / broken, clamped by the bond code. */
  bond: { kept: 1, broken: -3 },
  /**
   * Azia, 2026-12-16: a broken deal travels NPC to NPC in real talks, by each teller's gossip thresholds (cast
   * gossip.shareAt/subjects, `players`). Hearers get stricter by heardShare of the break; never in The Forum.
   */
  gossip: true,
  heardShare: 0.5,
  /** Heard broken deals stop counting after this long. [DEFAULT, Azia to confirm] */
  heardDays: 30,
} as const;
