// The Town: authoritative state and rules for one world (§13.1, §20). Platform-free; the Durable Object in
// server/town.ts feeds it sockets and alarms, and tools/sim/run.ts feeds it a fake clock.
import type {
  ClientMessage,
  EntityState,
  NpcState,
  ServerMessage,
  ServerPayload,
} from '../../shared/messages.ts';
import {
  ARRIVALS,
  COOKING,
  CREATURES,
  DEALS,
  ERRAND,
  FUNGI,
  KNIFE_VISIT,
  WELCOME,
  PRIORITY,
  SIM_CONFIG,
  TOWN_EVENTS,
  TURN_EXTRAS,
} from '../../src/sim/config.ts';
import type { DealProposal, DealTerms, Refusal } from '../../shared/deals.ts';
import { hollowTime, startOfHollowDay, type Clock } from '../../src/sim/clock.ts';
import { checkMove, distance2d, type Pose } from '../../src/sim/movement.ts';
import {
  CONVERSATION,
  nudgeLine,
  shouldNudge,
  shouldWrapUp,
  type BusyWith,
} from '../../src/sim/conversation.ts';
import { coin } from '../../src/sim/guidance.ts';
import { onMindToday } from '../../src/sim/mind.ts';
import { sharesGossip } from '../../src/sim/gossip.ts';
import { decideOpener, Encounters, OPENER, type Temperament } from '../../src/sim/openers.ts';
import tipsJson from '../../content/cast/tips/v1.json' with { type: 'json' };
import { tipLine, TipsFile } from '../../src/sim/tips.ts';
import { Tips } from './tips.ts';
import { VoiceHub } from './voice.ts';
import type { Sfu } from './voice-sfu.ts';
import { VOICE } from '../../src/sim/voice.ts';
import witnessJson from '../../content/cast/witness/v1.json' with { type: 'json' };
import { sightSummary, WITNESS, WitnessFile, witnessLine } from '../../src/sim/witness.ts';
import { Witness } from './witness.ts';
import { FieldGuide } from './field-guide.ts';
import { FieldGuideFile, factId, guideView, type FieldGuideRules } from '../../src/sim/field-guide.ts';
import fieldGuideJson from '../../content/rules/field-guide.json' with { type: 'json' };
import { effectMaxSpeed, parseEffects, pickEffect, type EffectDef } from '../../src/sim/effects.ts';
import { createRng, type Rng, type RngState } from '../../src/sim/rng.ts';
import { cleanName, linesFor, temperamentOf } from '../../src/sim/npcTurn.ts';
import { ALL_CAST, FIRST_NPC, type Npc } from '../../src/sim/cast.ts';
import type { Llm } from '../llm/llm.ts';
import { getMeta, migrate, setMeta } from '../migrations/index.ts';
import type { Sql } from '../sql.ts';
import { Conversation } from './conversation.ts';
import { TalkGroups, type GroupMember } from './talk-group.ts';
import { Mind } from './mind.ts';
import { standing } from '../../src/sim/standing.ts';
import { band as hungerBand } from '../../src/sim/needs.ts';
import { newPlayer, type PlayerSurvival } from '../../src/sim/survival.ts';
import {
  finalDeath as fungiAfterFinalDeath,
  hankLine,
  hankNames,
  inventoryLabels,
  noFungi,
  spotsFor,
  labelFor,
  litNow,
  unnamedItems,
  UNNAMED_LINE,
  hankExtra,
  type AskOutcome,
  type Conditions,
} from '../../src/sim/fungi.ts';
import { weatherAt } from '../../src/sim/weather.ts';
import {
  creatureFell,
  daysWord,
  flushOf,
  noteDue,
  OVERPICK_NOTE,
  overpickDue,
  placeWord,
  seasonFlushes,
  spotState,
  capsNow,
  stressLevel,
  tidy,
} from '../../src/sim/mycelium.ts';
import type { GhostCause } from '../../shared/messages.ts';
import { giftDue, giftFallback, giftLine, WELCOME_GIFTS } from '../../src/sim/gifts.ts';
import { chooseWelcomer, fillWelcome, freePlace, WELCOME_PLACEHOLDER } from '../../src/sim/welcome.ts';
import { SurvivalStore } from './survival-store.ts';
import { CampStore } from './camps.ts';
import { Lessons } from './lessons.ts';
import { Wildlife } from './wildlife.ts';
import { ReportStore } from './reports.ts';
import { BugReports } from './bugs.ts';
import { FEATURES, offFeatures, type Features } from '../../src/sim/features.ts';
import { JournalStore } from './journal.ts';
import { JOURNAL_BANKS } from '../../src/sim/journal-banks.ts';
import { JOURNAL, journalDepth } from '../../src/sim/journal.ts';
import { journalReady } from '../../src/sim/gates.ts';
import { deleteAccount, type DeleteReport } from './account-delete.ts';
import { accountIds } from './account-data.ts';
import { BedsideStore } from './bedside.ts';
import { GhostStore } from './ghosts.ts';
import { GHOST, GHOST_REFUSAL, LIVES, loseLife, onLastDay, plainName } from '../../src/sim/ghost.ts';
import { memorialGrowth } from '../../src/sim/memorial.ts';
import { loseSkills } from '../../src/sim/skills/skills.ts';
import {
  BEDSIDE,
  BEDSIDE_PLACEHOLDER,
  BEDSIDE_SCENE,
  chooseVisitor,
  recovery,
  sitSpot,
  weakMaxSpeed,
} from '../../src/sim/bedside.ts';
import { type Collider, nearestOpen, type XZ } from '../../src/core/collide.ts';
import { bedPose, doorPose, tentColliders } from '../../src/core/tents.ts';
import { npcTentColliders } from '../../shared/npc-tents.ts';
import { heightAt } from '../../src/core/terrain.ts';
import { REPORTS } from '../../src/sim/reports.ts';
import { CreatureFile, zonesFromSpawns } from '../../src/sim/species.ts';
import SPAWNS_JSON from '../../content/world/spawns.json' with { type: 'json' };
import { parseGeneRules } from '../../src/sim/dna.ts';
import GENES_JSON from '../../content/rules/genes.json' with { type: 'json' };
import { CREATURE_FILES } from '../creature-names.ts';
import type { PlayerPos } from '../../src/sim/creatures.ts';
import { isOpen } from '../../src/core/collide.ts';
import {
  atCamp,
  canPitch,
  groundOk,
  pitchProblem,
  TENTS,
  TentsFile,
  tentReach,
} from '../../src/sim/tents.ts';
import TENT_SITES_JSON from '../../content/world/tent-sites.json' with { type: 'json' };
import {
  arrivalPose,
  DREAMSEED,
  reservedGardens,
  TentSitesFile,
  type TentSite,
} from '../../src/sim/tent-sites.ts';
import TENTS_JSON from '../../content/rules/tents.json' with { type: 'json' };
import { PLACES } from '../../shared/places.ts';
import effectsJson from '../../content/rules/effects.json' with { type: 'json' };
import townEventsJson from '../../content/rules/town-events.json' with { type: 'json' };
import { TownEventsFile } from '../../src/sim/town-events.ts';
import { TownEvents } from './town-events.ts';
import augieArrival from '../../content/cast/arrivals/augie.json' with { type: 'json' };
import bernardoArrival from '../../content/cast/arrivals/bernardo.json' with { type: 'json' };
import luneArrival from '../../content/cast/arrivals/lune.json' with { type: 'json' };
import { ArrivalFile, EventLinesFile, EventSharedFile } from '../../shared/cast.ts';
import { Arrivals } from './arrivals.ts';
import arrivalPathsJson from '../../content/world/arrival-paths.json' with { type: 'json' };
import { ArrivalPathsFile, collidersHash, storedPath } from '../../src/sim/arrival-paths.ts';
import { fillFirstWords, firstWordsDue } from '../../src/sim/arrivals.ts';
import lanternEveningLines from '../../content/cast/events/lantern-evening.json' with { type: 'json' };
import readingCircleLines from '../../content/cast/events/reading-circle.json' with { type: 'json' };
import riverSwimLines from '../../content/cast/events/river-swim.json' with { type: 'json' };
import eventsShared from '../../content/cast/events/shared.json' with { type: 'json' };
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';
import { EVENT_SETS } from '../../shared/event-sets.ts';
import { WORLD } from '../../shared/world.ts';
import { mayStateIntent } from '../../src/sim/wellbeing.ts';
import {
  buildOverhear,
  CHAT_REACT,
  interestScore,
  mockOverhear,
  OverhearOutput,
  reactionAllowed,
  type HeardLine,
} from '../../src/sim/chat-react.ts';
import { dropBanned } from '../../src/sim/repeats.ts';
import { TOWN_BANNED } from '../../shared/cast.ts';
import { ChatReactions } from './chat-react.ts';

/** A decision an NPC is asked for about chat it overheard (multiplayer.md §12). */
interface ChatReactJob {
  id: string;
  npcId: string;
  playerId: string;
  lines: HeardLine[];
}
import { type LegCache, newLegCache, NPC_RADIUS, planRoutes, type Routes } from '../../src/sim/paths.ts';
import {
  errandPose,
  errandState,
  etaMs,
  setOut,
  standPoint,
  visitStep,
  wireErrand,
  type Errand,
  type ErrandState,
} from '../../src/sim/errand.ts';
import { ErrandStore } from './errands.ts';
import { ChessTable } from './chess.ts';
import { chessBusyLine } from './chess-lines.ts';

/** Visuals' tent shapes and claim radius (content/rules/tents.json), validated once. */
/** The meeting after the tutorial: how long they stay talking, and when a walk that never ends is given up. */
/** How near you must be to offer or suggest something (talking is ~3 m, CLAUDE.md §3). */
const REACH_M = 3.5;
/** Walking with a settler: how long at most, how long it waits once there, and how far is left behind. [DEFAULT] */
const WALK = { maxMs: 180_000, waitMs: 30_000, loseM: 25, followM: 4, everyMs: 4_000 };
const MEET = { talkMs: 90_000, giveUpMs: 300_000 };

const TENT_SITES = TentSitesFile.parse(TENT_SITES_JSON).sites;
const TENT_RULES = TentsFile.parse(TENTS_JSON);
import { DealStore } from './deals-store.ts';
import { dealBanks, dealRules, hankFungiLines, survivalContent } from './survival-content.ts';

/** How often online players' hunger is brought up to date (survival.md §16.3); the band is sent when it changes. */
const SURVIVAL_TICK_MS = 10_000;
import { TELLS } from '../../src/sim/tells.ts';
import { deepTalk, guidanceOn, guidanceSection } from '../../src/sim/guidance.ts';
import { pickQuotes, quotesSection } from '../../src/sim/quotes.ts';
import { BANK_LINES } from './quote-bank.ts';
import { capDailyGain, friendshipDelta, rFor } from '../../src/sim/friendship.ts';
import type { Judgement } from '../../shared/judge.ts';
import { MemoryStore, type Person, type SummariseJob } from './memory.ts';
import { conversationStart, insertLine } from './dialogue.ts';
import type { LifeContext } from '../../src/sim/npcTurn.ts';
import { ARRIVAL } from '../../shared/places.ts';
import V1_LINES from '../../content/cast/onboarding/v1.json' with { type: 'json' };
import {
  LESSONS,
  pairCandidates,
  WITH_SIMONE,
  type LessonEvent,
  type LessonSpot,
} from '../../src/sim/first-session.ts';
import { placeById } from '../../shared/places.ts';
import { ItemRequests } from './item-requests.ts';
import type { Go } from '../../src/sim/in-game.ts';
import {
  defaultLook,
  lookOf,
  memorialShape,
  newArrivalProblems,
  parseSettler,
  type SettlerDraft,
  type SettlerLook,
} from '../../shared/settler.ts';
import { KEEPER, KEEPER_RANGE_M, WELL, Wellkeeper } from './wellkeeper.ts';
import { TownDirector } from './director.ts';
import { NpcTalks, type TalkJob } from './npc-talk.ts';
import { ForumDesk } from './forum.ts';
import { purgeSeenAlerts, recordAlert, unseenAlerts } from './alerts.ts';
import type { TextRecord } from '../../src/sim/records.ts';
import type { Github } from '../github.ts';
import {
  applyFarewell,
  lastContact,
  open,
  talk,
  writeFarewell,
  type FarewellPayload,
  type TalkDeps,
} from './dialogue.ts';
import { OPS_BOOT_GAP_MS, OPS_STALE_MS, OpsAlerts } from './ops-alerts.ts';
import { Invites, type InviteRefusal } from './invites.ts';
import { JobQueue, type JobHandler } from './jobs.ts';
import { Outbox, type Transmit } from './net.ts';

export interface TownDeps {
  sql: Sql;
  clock: Clock;
  llm: Llm;
  tx: Transmit;
  /** Chess open (docs/design/chess.md)? Off until Azia places the boards on staging and production. Default on. */
  chess?: boolean;
  /** May this player cook at their own standing tent? Default COOKING.tentFire (off); a later story unlocks it. */
  tentFire?: (playerId: string) => boolean;
  /** New accounts make their first settler before they play (welcome.needsSettler, `settle`). The platform turns it
   *  on; tests leave it off unless they're about it. Accounts made before it was first on are never held. */
  firstSettler?: boolean;
  /** A new account needs an invite code (accounts.md §17). Production turns it on; dev, tests and the gated preview
   *  leave it off unless they're about it. */
  invites?: boolean;
  /** The first-session brief's arrival: stricter settler choices, and a tent standing from the first frame. Off until
   *  the client and the lessons are ready. */
  newArrival?: boolean;
  /** The newcomers arrive one an evening (ARRIVALS). The platform turns it on; tests leave it off unless they're about
   *  it (each arrival plans routes and walks), so a test that ticks through evenings keeps the founders' town. */
  /** Test builds only (LLM_MODE not live): extra signals e2e can read, such as npcSay `deep`. Never in production,
   *  since they show relationship state (#161). */
  testSignals?: boolean;
  arrivals?: boolean;
  worldName: string;
  /** Override every NPC's temperament (tests). */
  temperament?: Temperament;
  /** The design docs, for the Well-keeper (bundled by the DO; empty in Node). */
  docs?: string;
  /** The journal on or off (default JOURNAL.enabled: off for now, Azia 2026-12-17). Tests of the journal turn it on. */
  journal?: boolean;
  /** The media server for voice (plan A); null or missing: voice is off. */
  sfu?: Sfu | null;
  /** Which deferred systems run (default FEATURES: none, v1's cut). */
  features?: Partial<Features>;
  /** GitHub (Issues only), if Azia set a token: approved prompts are filed and followed there. */
  github?: Github;
  /** Override what the NPC is busy with by time of day (tests). */
  busy?: BusyWith;
  log?: (e: Record<string, unknown>) => void;
}

/** `speed`: metres per second from accepted moves, smoothed (creatures flee sooner from a fast player). */
type Live = Pose & { atMs: number; name: string; dirty: boolean; speed?: number };

const POSE_SAVE_MS = 60_000;

/** The town project's events (a kind whose place isn't on the map yet is skipped until it is). */
const TOWN_EVENTS_FILE = TownEventsFile.parse(townEventsJson);
/** Mushroom effects (content/rules/effects.json). */
const EFFECTS = parseEffects(effectsJson);
/** Simone's tip (content/cast/tips/v1.json). */
const TIPS = TipsFile.parse(tipsJson);
/** What an NPC says after it saw an effect (content/cast/witness/v1.json). */
const WITNESS_LINES = WitnessFile.parse(witnessJson).lines;
/** The field guide's rules (content/rules/field-guide.json). */
const GUIDE: FieldGuideRules = FieldGuideFile.parse(fieldGuideJson);
/** Newcomers' walks in, planned at build time (tools/world/arrival-paths.ts), and the world they were planned in. */
const ARRIVAL_PATHS = ArrivalPathsFile.parse(arrivalPathsJson);
const COLLIDERS_HASH = collidersHash(COLLIDERS);
/** Characters' arrival scenes (content/cast/arrivals/), checked at load. */
const ARRIVAL_FILES: ReadonlyMap<string, ArrivalFile> = new Map(
  [luneArrival, augieArrival, bernardoArrival].map((f) => {
    const a = ArrivalFile.parse(f);
    return [a.id, a];
  }),
);
/** Characters' words for them (content/cast/events/), checked at load. */
const EVENT_LINES: ReadonlyMap<string, EventLinesFile> = new Map(
  [lanternEveningLines, readingCircleLines, riverSwimLines].map((f) => {
    const l = EventLinesFile.parse(f);
    return [l.kind, l];
  }),
);
const EVENT_SHARED = EventSharedFile.parse(eventsShared);

/** Speed from the last accepted pose to this one, smoothed over moves (their timing jitters). Very close moves keep
 *  the last value. After standing still for a while (CREATURES.stillAfterMs) it starts from zero. */
function measuredSpeed(prev: Live, next: Pose, now: number): number {
  const dt = (now - prev.atMs) / 1000;
  const before = now - prev.atMs > CREATURES.stillAfterMs ? 0 : (prev.speed ?? 0);
  if (dt < 0.03) return before;
  const inst = Math.hypot(next.x - prev.x, next.z - prev.z) / dt;
  return before * 0.5 + inst * 0.5;
}

/** One cast NPC living in the town: who it is, its conversation state, its inner life. */
export interface Resident {
  npc: Npc;
  conv: Conversation;
  mind: Mind;
}

export class TownCore {
  readonly sql: Sql;
  readonly clock: Clock;
  readonly outbox: Outbox;
  readonly jobs: JobQueue;
  /** Ops alerts for Azia (engineering.md §19.10). */
  readonly ops: OpsAlerts;
  private deadSeen = 0;
  readonly rng: Rng;
  /** Every cast NPC, by id (src/sim/cast.ts). */
  readonly residents: ReadonlyMap<string, Resident>;
  private readonly routeChanged: () => void;
  /** The NPCs who come after launch, one an evening (src/sim/arrivals.ts). */
  readonly arrivals: Arrivals;
  readonly keeper: Wellkeeper;
  readonly memory: MemoryStore;
  readonly survival: SurvivalStore;
  readonly camps: CampStore;
  readonly lessons: Lessons;
  private readonly requests: ItemRequests;
  private readonly guide: FieldGuide;
  private readonly witness: Witness;
  private readonly tips: Tips;
  /** Proximity voice (plan A). Public: the DO's /voice routes call it. */
  readonly voice: VoiceHub;
  private voiceAt = 0;
  /** What stops a living body: the world's colliders and every standing tent (back 80%; src/core/tents.ts). */
  private solid: readonly Collider[] = COLLIDERS;
  /** Each NPC's legs planned so far: a tent re-plans only the legs whose search it can reach (src/sim/paths.ts). */
  private readonly legCaches = new Map<string, LegCache>();
  /** Test builds: the conversations whose first deep turn was already marked on the wire (npcSay `deep`). */
  private readonly deepSignalled = new Set<string>();
  readonly deals: DealStore;
  readonly wildlife: Wildlife;
  readonly reports: ReportStore;
  readonly invites: Invites;
  readonly chatReact: ChatReactions;
  /** Public chat of the last few minutes, in memory only (whispers never): what NPCs nearby may have overheard. */
  private recentSay: HeardLine[] = [];
  readonly bugs: BugReports;
  readonly journal: JournalStore;
  private readonly features: Readonly<Features>;
  readonly bedside: BedsideStore;
  /** NPC errands (chess): walking to a seat, sitting, walking home. */
  readonly errands: ErrandStore;
  /** The one shared chess game on the two linked boards (docs/design/chess.md). */
  readonly chessTable: ChessTable;
  /** The last errand state each NPC was sent in (a change sends a fresh snap). Memory only. */
  private readonly errandSeen = new Map<string, ErrandState>();
  /** Visits arrived: the greeting under way, or given and talking (by NPC). Memory: after a restart, a gift still
   *  owed is offered again, and one already given just sends the NPC home. */
  private readonly visitGreeted = new Map<string, 'greeting' | 'greeted'>();
  /** Re-plans in the visit under way (by NPC). Memory: a restart allows a few more. */
  private readonly visitReplans = new Map<string, number>();
  /** A visit given up (`npc:player`): not again before this time. Memory: a restart means one early retry at most. */
  private readonly visitRetryAt = new Map<string, number>();
  /** When each player came into town on this connection (a visit waits KNIFE_VISIT.afterMs). Memory. */
  private readonly joinedAt = new Map<string, number>();
  readonly ghosts: GhostStore;
  /** Paces NPC–NPC talk and the rest (living-npcs.md §14.6). */
  readonly director: TownDirector;
  /** The town project's events: lantern evening, reading circle, river swim (specs/town-project-v1.md). */
  readonly townEvents: TownEvents;
  /** NPC–NPC talk, overheard by players near (7b). */
  readonly talks: NpcTalks;
  /** The Forum, Bernardo's morning edition (7b-3). */
  readonly forum: ForumDesk;
  /** §16.10 care exchanges, per player, for the current conversation only. Memory, never SQL. */
  private readonly care = new Map<string, TextRecord[]>();
  /** Group conversations (multiplayer.md §12): who talks with which NPC together. */
  private readonly groups: TalkGroups;
  /** One turn at a time per NPC (group talk): each player turn waits for the one before it. */
  private readonly turnChain = new Map<string, Promise<void>>();
  /** A free NPC held in place while a settler types their first line to it (npcs.md §5.5g): who, until when, and
   *  whether the hold paused a walking route (then the hold resumes it). In memory: a restart just lets it walk on. */
  private readonly typingHold = new Map<string, { playerId: string; until: number; paused: boolean }>();
  /** When each player last used a deal (an act or a suggested card): a card may be open, so no silence nudge. */
  private readonly dealAt = new Map<string, number>();
  private readonly depth = new Map<string, number[]>();
  /** Players whose identity is the admin (Azia). Only they see and hear the Well-keeper. */
  private readonly admins = new Set<string>();
  private readonly live = new Map<string, Live>();
  private readonly encounters = new Encounters();
  private readonly log: (e: Record<string, unknown>) => void;

  constructor(private readonly d: TownDeps) {
    this.sql = d.sql;
    this.clock = d.clock;
    this.log = d.log ?? (() => {});
    migrate(d.sql);
    if (d.firstSettler && getMeta(d.sql, 'settle_since') === undefined)
      setMeta(d.sql, 'settle_since', String(d.clock.now()));
    const saved = getMeta(d.sql, 'rng');
    this.rng = createRng(saved ? (JSON.parse(saved) as RngState) : `${d.worldName}:${d.clock.now()}`);
    this.outbox = new Outbox(d.sql, d.tx);
    const routeChanged = () => {
      if (this.d.tx.connected().length > 0)
        this.outbox.unsequenced(null, {
          type: 'snap',
          tick: this.tickNo(this.clock.now()),
          ...this.snapshot(),
        });
    };
    this.routeChanged = routeChanged;
    // In town: the founders, and whoever has arrived since (ARRIVALS; meta `arrived:<id>`), in that order.
    const inTown = new Set<string>([
      ...ARRIVALS.founders,
      ...ARRIVALS.order.filter((id) => getMeta(d.sql, `arrived:${id}`) !== undefined),
    ]);
    this.residents = new Map(
      ALL_CAST.filter((npc) => inTown.has(npc.id) || !ARRIVALS.order.includes(npc.id)).map(
        (npc): [string, Resident] => [npc.id, this.makeResident(npc, COLLIDERS)],
      ),
    );
    this.memory = new MemoryStore(d.sql, d.clock, this.rng);
    this.features = { ...FEATURES, ...d.features };
    this.survival = new SurvivalStore(d.sql, d.clock, survivalContent(), this.log, this.features);
    this.reports = new ReportStore(d.sql, d.clock);
    this.groups = new TalkGroups(d.sql);
    this.invites = new Invites({ sql: d.sql, clock: d.clock });
    this.chatReact = new ChatReactions(d.sql, d.clock);
    this.journal = new JournalStore({
      sql: d.sql,
      clock: d.clock,
      nameOf: (id) => this.residents.get(id)?.npc.name ?? id,
    });
    this.bugs = new BugReports({ sql: d.sql, clock: d.clock, log: (e) => this.log(e) });
    this.bedside = new BedsideStore(d.sql, d.clock);
    this.errands = new ErrandStore(d.sql);
    this.chessTable = new ChessTable({
      sql: d.sql,
      clock: d.clock,
      rng: this.rng,
      player: (id) => {
        const p = this.live.get(id);
        return p && !this.notAlive(id) ? { x: p.x, z: p.z, name: p.name } : undefined;
      },
      nearestFreeNpc: (at, skip) => this.nearestFreeNpc(at, skip),
      sendNpc: (id, seat, face) => this.sendNpc(id, seat, face),
      errandOf: (id) => this.errandOf(id),
      releaseNpc: (id) => this.releaseNpc(id),
      all: (m) => void this.outbox.reliable(null, m, this.clock.now()),
      one: (id, m) => this.outbox.unsequenced(id, m),
      log: (e) => this.log(e),
    });
    this.ghosts = new GhostStore(d.sql, d.clock);
    const creatures = CREATURE_FILES.map((f) => CreatureFile.parse(f));
    this.wildlife = new Wildlife(
      d.sql,
      d.clock,
      creatures,
      new Set(survivalContent().hunt.keys()),
      parseGeneRules(GENES_JSON),
      zonesFromSpawns(SPAWNS_JSON, creatures),
      this.log,
    );
    this.camps = new CampStore(d.sql, d.clock);
    this.lessons = new Lessons(d.sql, d.clock);
    this.requests = new ItemRequests(d.sql, d.clock);
    this.guide = new FieldGuide(d.sql);
    this.witness = new Witness(d.sql, d.clock);
    this.tips = new Tips(d.sql);
    this.voice = new VoiceHub({
      sql: d.sql,
      clock: d.clock,
      sfu: d.sfu ?? null,
      poseOf: (id) => this.live.get(id),
      canVoice: (id) => this.live.has(id) && !this.notAlive(id),
      send: (id, m) => this.outbox.unsequenced(id, m),
    });
    this.refreshTents(false);
    this.deals = new DealStore(
      d.sql,
      d.clock,
      survivalContent().defs,
      dealRules(),
      this.memory,
      dealBanks(),
      this.log,
      // Mushrooms the player can't name are refused (`unnamed`), so their names never reach a deal or a prompt.
      (playerId) => this.unnamed(playerId),
    );
    const bonds = this.memory;
    this.director = new TownDirector({
      sql: d.sql,
      clock: d.clock,
      seed: d.worldName,
      bond: (a, b) => bonds.bond(a, { kind: 'npc', id: b }),
      log: this.log,
    });
    this.townEvents = new TownEvents({
      sql: d.sql,
      clock: d.clock,
      rng: this.rng,
      file: TOWN_EVENTS_FILE,
      place: (id) => PLACES.find((p) => p.id === id),
      residents: () => [...this.residents.keys()],
      npcFree: (id) => {
        const r = this.residents.get(id);
        return (
          !!r && !r.conv.with(this.clock.now()) && !this.bedside.sittingWith(id) && !this.errands.get(id)
        );
      },
      sendNpc: (id, seat, face) => void this.sendNpc(id, seat, face),
      stands: (placeId) =>
        (EVENT_SETS.find((e) => e.place === placeId)?.stands ?? []).map(([x, z]) => ({ x, z })),
      open: (at) => nearestOpen(at.x, at.z, PLAYER_RADIUS, this.solid),
      npcAt: (id, seat) => {
        const e = this.errands.get(id);
        return !!e && e.kind === 'seat' && e.leg === 'out' && distance2d(e.seat, seat) < 0.01;
      },
      releaseNpc: (id) => this.releaseNpc(id),
      playersNear: (at, r) =>
        [...this.live.entries()]
          .filter(([id, p]) => !this.notAlive(id) && distance2d(p, at) <= r)
          .map(([id, p]) => ({ id, name: p.name })),
      playerName: (id) => this.playerPerson(id).name,
      npcName: (id) => this.residents.get(id)?.npc.name ?? id,
      give: (playerId, item, note) => {
        if (this.survival.give('town', playerId, item) === null) return;
        if (this.live.has(playerId)) {
          this.sendBody(playerId, this.survival.get(playerId));
          this.outbox.unsequenced(playerId, {
            type: 'survival',
            events: [{ kind: 'gift', item, ...(note !== undefined && { note }) }],
          });
        }
      },
      lines: EVENT_LINES,
      shared: EVENT_SHARED,
      say: (at, talkId, lines) => {
        for (const [id, p] of this.live.entries()) {
          if (this.notAlive(id) || distance2d(p, at) > TOWN_EVENTS.presentM) continue;
          lines.forEach((l, i) =>
            this.outbox.unsequenced(id, {
              type: 'npcLine',
              talkId,
              npcId: l.npcId,
              toNpcId: l.toNpcId,
              text: l.text,
              i,
              n: lines.length,
              gapMs: TOWN_EVENTS.lineGapMs,
              ambient: false,
            }),
          );
        }
      },
      rememberGathering: (npcIds, players, summary) => {
        const now = this.clock.now();
        const people = [
          ...npcIds.flatMap((id) => {
            const r = this.residents.get(id);
            return r ? [this.npcPerson(r.npc)] : [];
          }),
          ...players.map((p) => ({ kind: 'player' as const, id: p.id, name: p.name })),
        ];
        if (people.length < 2) return;
        this.memory.recordEpisode({
          kind: 'gathering',
          startedAt: now,
          endedAt: now,
          place: null,
          people,
          summary,
          topics: ['town event'],
          notable: 2,
          taint: false,
        });
      },
      remember: (npcId, kind, text, importance) =>
        this.residents.get(npcId)?.mind.remember(kind, text, importance, null, false),
      directorLog: (actors, at) =>
        this.director.logEvent({ kind: 'moment', actors: [...actors], at, nearPlayers: true }),
      broadcast: (m) => this.outbox.unsequenced(null, m),
      log: this.log,
    });
    this.talks = new NpcTalks({
      sql: d.sql,
      clock: d.clock,
      outbox: this.outbox,
      seed: d.worldName,
      log: this.log,
      ai: {
        llm: d.llm,
        memory: bonds,
        cast: () => [...this.residents.values()].map((r) => r.npc),
        mind: (id) => this.residents.get(id)?.mind,
        where: () => ({
          // An NPC on an errand (sitting at a board) doesn't meet others.
          npcs: [...this.residents.keys()]
            .filter((id) => (this.errands.get(id)?.kind ?? 'meet') === 'meet')
            .map((id) => ({
              id,
              x: this.npcPose(id).x,
              z: this.npcPose(id).z,
            })),
          players: this.snapshot().players.map((p) => ({ id: p.id, x: p.x, z: p.z })),
        }),
        // A broken deal travels by the teller's threshold for news about settlers, at its affinity with the listener.
        dealsHeard: (a, b, now) =>
          this.deals.onNpcTalk(a, b, now, (teller, listener) => {
            const cast = this.residents.get(teller)?.npc.cast;
            return (
              !!cast &&
              sharesGossip(cast, { kind: 'player' }, bonds.bond(teller, { kind: 'npc', id: listener }))
            );
          }),
        playerNames: () => this.sql.all<{ name: string }>('SELECT name FROM players').map((p) => p.name),
      },
    });
    this.arrivals = new Arrivals({
      sql: d.sql,
      clock: d.clock,
      files: ARRIVAL_FILES,
      place: (id) => PLACES.find((p) => p.id === id),
      addResident: (id) => this.addResident(id),
      residents: () => [...this.residents.keys()],
      npcFree: (id) => {
        const r = this.residents.get(id);
        return (
          !!r && !r.conv.with(this.clock.now()) && !this.bedside.sittingWith(id) && !this.errands.get(id)
        );
      },
      sendNpc: (id, seat, face, from) => this.sendNpc(id, seat, face, from),
      releaseNpc: (id) => this.releaseNpc(id),
      playersNear: (at, r) =>
        [...this.live.entries()]
          .filter(([id, p]) => !this.notAlive(id) && distance2d(p, at) <= r)
          .map(([id, p]) => ({ id, name: p.name })),
      send: (playerId, m) => this.outbox.unsequenced(playerId, m),
      thought: (npcId, text) => this.residents.get(npcId)?.mind.remember('thought', text, 6, null, false),
      episode: (npcIds, players, summary) => {
        const now = this.clock.now();
        const people = [
          ...npcIds.flatMap((id) => {
            const r = this.residents.get(id);
            return r ? [this.npcPerson(r.npc)] : [];
          }),
          ...players.map((p) => ({ kind: 'player' as const, id: p.id, name: p.name })),
        ];
        if (people.length >= 2)
          this.memory.recordEpisode({
            kind: 'gathering',
            startedAt: now,
            endedAt: now,
            place: null,
            people,
            summary,
            topics: ['arrival'],
            notable: 3,
            taint: false,
          });
      },
      directorLog: (actors, at) =>
        this.director.logEvent({ kind: 'moment', actors: [...actors], at, nearPlayers: true }),
      log: this.log,
    });
    this.forum = new ForumDesk({
      sql: d.sql,
      clock: d.clock,
      llm: d.llm,
      director: this.director,
      seed: d.worldName,
      pinned: (since) => [...this.arrivals.forumPieces(since), ...this.townEvents.forumPieces(since)],
      playerNames: () => this.sql.all<{ name: string }>('SELECT name FROM players').map((p) => p.name),
      log: this.log,
    });
    this.keeper = new Wellkeeper({
      sql: d.sql,
      clock: d.clock,
      rng: this.rng,
      llm: d.llm,
      minds: () => [...this.residents.values()].map((r) => r.mind),
      docs: d.docs ?? '',
      ...(d.github && { github: d.github }),
      facts: () => ({
        online: this.d.tx.connected().length,
        jobs: this.jobs.depth(),
        director: this.director.summary([...this.residents.keys()], this.lastWithPlayers()),
      }),
      log: this.log,
    });
    this.ops = new OpsAlerts({ sql: d.sql, clock: d.clock, log: (e) => this.log(e) });
    // A long gap since the last tick means the alarm stopped (or the world was down): Azia should know.
    const lastAt = Number(getMeta(d.sql, 'last_tick_at') ?? 0);
    if (lastAt && d.clock.now() - lastAt > OPS_BOOT_GAP_MS)
      this.ops.raise('tick_stalled', { onBoot: true, gapMin: Math.round((d.clock.now() - lastAt) / 60_000) });
    this.jobs = new JobQueue(d.sql, d.clock, this.rng, {
      plan: this.perNpc((r) => r.mind.planHandler(d.llm)) as JobHandler<never, never>,
      reflect: this.perNpc((r) => r.mind.reflectHandler(d.llm)) as JobHandler<never, never>,
      npcTalk: this.talks.handler() as JobHandler<never, never>,
      forum: this.forum.handler() as JobHandler<never, never>,
      farewell: this.farewellHandler() as JobHandler<never, never>,
      summarise: this.memory.summariseHandler(d.llm) as JobHandler<never, never>,
      chatReact: this.chatReactHandler() as JobHandler<never, never>,
    });
  }

  /** A cast NPC by id (the first one when none is named: tests, the dev page). Throws for an unknown id. */
  private makeResident(npc: Npc, colliders: readonly Collider[]): Resident {
    this.d.sql.run('INSERT OR IGNORE INTO npc_state (id, name) VALUES (?, ?)', npc.id, npc.name);
    return {
      npc,
      conv: new Conversation(
        this.d.sql,
        npc.id,
        this.routesOf(npc.id, npc.cast.spots, colliders),
        this.routeChanged,
      ),
      mind: new Mind(this.d.sql, this.d.clock, this.rng, npc),
    };
  }

  /** A newcomer joins the town (ARRIVALS): from now on it has a day, talks, and is in every snapshot. */
  private addResident(npcId: string): void {
    if (this.residents.has(npcId)) return;
    const npc = ALL_CAST.find((n) => n.id === npcId);
    if (!npc) return this.log({ ev: 'arrival', npc: npcId, step: 'no_cast' });
    // Its tent goes up as it arrives (if it has one that isn't already standing): the others walk round it from now.
    const solid = this.solids(npcId);
    const pitched = solid.length !== this.solid.length;
    this.solid = solid;
    if (pitched)
      for (const r of this.residents.values())
        r.conv.reroute(this.routesOf(r.npc.id, r.npc.cast.spots, solid), true);
    (this.residents as Map<string, Resident>).set(npcId, this.makeResident(npc, this.solid));
    this.routeChangedNow();
    this.outbox.unsequenced(null, { type: 'townsfolk', npcIds: [...this.residents.keys()] });
  }

  resident(npcId: string = FIRST_NPC.id): Resident {
    const r = this.residents.get(npcId);
    if (!r) throw new Error(`unknown npc ${npcId}`);
    return r;
  }

  /** A job handler per NPC: the payload names which NPC (jobs queued before P8 name none: the first NPC). */
  private perNpc<P, R>(make: (r: Resident) => JobHandler<P, R>): JobHandler<P & { npcId?: string }, R> {
    const h = (p: P & { npcId?: string }) => make(this.resident(p.npcId));
    return {
      run: (p, job) => h(p).run(p, job),
      apply: (out, p) => h(p).apply(out, p),
      fallback: (p, e) => h(p).fallback(p, e),
    };
  }

  /** A verified identity opens a connection: find or create the player. */
  /**
   * An account's connection. Adults only (Azia, 2026-12-16): a NEW account is made only when the player has said
   * they're 18 or older (`adult`; the client asks before it connects). Otherwise nothing is stored at all and the
   * answer is `adults_only`. Existing accounts are all adults.
   */
  connect(
    email: string,
    name: string,
    adult: boolean,
  ): { playerId: string; pose: Pose } | { refused: 'adults_only' | InviteRefusal } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const p = this.sql.one<{ id: string; x: number; y: number; z: number; rot_y: number }>(
        'SELECT id, x, y, z, rot_y FROM players WHERE email = ?',
        email,
      );
      if (p) {
        // A settler made in creation keeps their own name; older rows follow the account's.
        this.sql.run(
          'UPDATE players SET name = CASE WHEN settler IS NULL THEN ? ELSE name END, last_seen = ? WHERE id = ?',
          name,
          now,
          p.id,
        );
        return { playerId: p.id, pose: { x: p.x, y: p.y, z: p.z, rotY: p.rot_y } };
      }
      if (!adult) return { refused: 'adults_only' as const };
      const invite = this.d.invites ? this.invites.check(email) : null;
      if (invite && 'refused' in invite) return invite;
      const id = `p_${now.toString(36)}${this.rng.int(2 ** 30).toString(36)}`;
      // New arrivals appear by the arrival area until onboarding (P6) places them properly.
      // The arrival bank (content/world/places.json), within a metre or so, so arrivals don't stack.
      const pose = {
        x: ARRIVAL.x - 1 + this.rng.next() * 2,
        y: 0,
        z: ARRIVAL.z - 1 + this.rng.next() * 2,
        rotY: 0,
      };
      this.sql.run(
        'INSERT INTO players (id, email, name, x, y, z, rot_y, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        email,
        name,
        pose.x,
        pose.y,
        pose.z,
        pose.rotY,
        now,
        now,
      );
      if (invite) this.invites.use(invite.id, id); // in the same transaction: a code makes one account
      return { playerId: id, pose };
    });
  }

  /** Rebuild the in-memory cache after the DO wakes from hibernation (§20.2: memory is only a cache). */
  restore(playerId: string, name: string, pose: Pose, admin = false): void {
    if (admin) this.admins.add(playerId);
    if (!this.joinedAt.has(playerId)) this.joinedAt.set(playerId, this.clock.now());
    if (!this.live.has(playerId))
      this.live.set(playerId, { ...pose, name, atMs: this.clock.now(), dirty: false });
  }

  /** First message on a connection. Sends a snapshot, then any reliable messages missed since seqAck. */
  hello(
    playerId: string,
    name: string,
    pose: Pose,
    seqAck: number,
    firstSocket: boolean,
    admin = false,
  ): void {
    const now = this.clock.now();
    if (admin) this.admins.add(playerId);
    if (!this.joinedAt.has(playerId)) this.joinedAt.set(playerId, now);
    this.live.set(playerId, { ...(this.live.get(playerId) ?? pose), name, atMs: now, dirty: false });
    const missed = seqAck > 0 ? this.outbox.since(playerId, seqAck) : null;
    const snap = this.snapshot({ looks: true });
    this.outbox.unsequenced(playerId, {
      type: 'welcome',
      off: offFeatures(this.features),
      playerId,
      serverTime: now,
      tick: this.tickNo(now),
      ...snap,
      resumed: missed !== null,
      ...this.lookOrNone(playerId),
      noticesSeen:
        this.sql.one<{ n: number | null }>('SELECT notices_seen AS n FROM players WHERE id = ?', playerId)
          ?.n ?? null,
      ...(this.needsSettler(playerId) && { needsSettler: true as const }),
      ...(this.dead(playerId) && { between: true as const }),
      ...(this.voice.on && { voice: true as const }),
      you: {
        canWhisper: this.canWhisper(playerId), // adults only (Azia, 2026-12-16): everyone may whisper
        lives: { left: this.livesLeft(playerId), of: LIVES },
      },
    });
    for (const m of missed ?? []) this.d.tx.deliver(playerId, m);
    // The creatures out near you (survival.md §16.4), in your own snapshot.
    this.creatureStep(true);
    this.outbox.unsequenced(playerId, this.snapFor(playerId, now));
    // Azia's warnings, once, on arrival (specs/trials.md §2).
    for (const n of this.reports.takeNotices(playerId))
      this.outbox.reliable(playerId, { type: 'notice', from: n.from, text: n.text }, now);
    if (this.admins.has(playerId)) this.keeper.checkSoon();
    if (this.admins.has(playerId))
      this.outbox.unsequenced(playerId, {
        type: 'adminWelcome',
        keeper: { ...KEEPER },
        well: { ...WELL },
        pending: this.keeper.pending(),
        alerts: unseenAlerts(this.sql),
      });
    this.outbox.unsequenced(playerId, { type: 'forum', ...this.forum.forPlayer(playerId) });
    if (this.d.chess !== false) this.chessTable.back(playerId); // the game on the boards, and your seat if you had one
    this.arrive(playerId, firstSocket);
    this.sendAgreements(playerId);
    this.sendLesson(playerId);
    this.sendEffects(playerId);
    this.sendGuide(playerId);
    this.sendWeather(playerId);
    if (this.voice.on) this.sendVoiceBlocks(playerId);
    if (firstSocket) {
      const me = snap.players.find((p) => p.id === playerId);
      if (me) this.outbox.reliable(null, { type: 'joined', player: me }, now, playerId);
    }
  }

  /**
   * Apply a move. If it brings the player into an NPC's range, the NPC may start a conversation: the returned
   * promise settles when that's done (the DO awaits it; nothing else waits on it).
   */
  move(
    playerId: string,
    m: Extract<ClientMessage, { type: 'move' }>,
  ): { pose: Pose; opener?: Promise<boolean> } | undefined {
    const cur = this.live.get(playerId);
    if (!cur) return undefined;
    const now = this.clock.now();
    const v = checkMove(cur, m, now, {
      // Nothing solid stops a ghost (Azia, 2026-12-16): no colliders, but the world's edge and the speed cap still hold.
      colliders: this.ghosts.isGhost(playerId) ? [] : this.solid,
      radius: PLAYER_RADIUS,
      // weak after the bedside scene or coming back; a mushroom effect may speed or slow you (B1)
      maxSpeed: effectMaxSpeed(weakMaxSpeed(this.weakSince(playerId), now), this.effectOf(playerId, now)),
    });
    this.live.set(playerId, {
      ...v.pose,
      name: cur.name,
      atMs: now,
      dirty: true,
      speed: measuredSpeed(cur, v.pose, now),
    });
    if (v.corrected)
      this.outbox.unsequenced(playerId, { type: 'snap', tick: this.tickNo(now), ...this.snapshot() });
    this.creatureStep(false);
    this.lessonMoved(playerId, cur, v.pose);
    const opener = this.maybeOpen(playerId, cur.name, v.pose, now);
    return opener ? { pose: v.pose, opener } : { pose: v.pose };
  }

  /** Where an NPC is now (stands still facing its partner while talking). */
  npcPose(npcId: string = FIRST_NPC.id): Pose {
    const now = this.clock.now();
    const { conv } = this.resident(npcId);
    // Sitting by a settler's bed (survival.md §16.2): there, facing the bed, until the visit ends.
    const visit = this.bedside.sittingWith(npcId);
    if (visit)
      return {
        x: visit.seat_x,
        y: 0,
        z: visit.seat_z,
        rotY: Math.atan2(visit.bed_x - visit.seat_x, visit.bed_z - visit.seat_z),
      };
    const errand = this.errands.get(npcId);
    if (errand) return errandPose(errand, now);
    const partner = conv.with(now) ?? this.typingHold.get(npcId)?.playerId;
    return conv.pose(now, partner ? this.live.get(partner) : undefined);
  }

  // ---- Errands (chess: backend1's matching calls these; src/sim/errand.ts) ---------------------------------------

  /**
   * The NPC nearest `at` that is free to come: not in a conversation, not at a bedside, not on any errand, not in
   * `skip` (the caller's own leases). With how long the walk would take.
   */
  nearestFreeNpc(
    at: { x: number; z: number },
    skip: ReadonlySet<string> = new Set(),
  ): { npcId: string; distM: number; etaMs: number } | null {
    const now = this.clock.now();
    const free = [...this.residents.values()]
      .filter(
        (r) =>
          !skip.has(r.npc.id) &&
          !r.conv.with(now) &&
          !this.bedside.sittingWith(r.npc.id) &&
          !this.errands.get(r.npc.id),
      )
      .map((r) => ({ npcId: r.npc.id, pose: this.npcPose(r.npc.id) }))
      .map((x) => ({ ...x, distM: distance2d(x.pose, at) }))
      .sort((a, b) => a.distM - b.distM || (a.npcId < b.npcId ? -1 : 1))[0];
    if (!free) return null;
    return {
      npcId: free.npcId,
      distM: free.distM,
      etaMs: etaMs(free.pose, at, COLLIDERS, ERRAND.speedMps),
    };
  }

  /**
   * Send an NPC to sit at `seat` facing `faceTo` (a board). Its route pauses as for a talk. Asking again for the same
   * seat while it's on its way or seated changes nothing (restarts re-ask). Returns when it arrives.
   */
  sendNpc(
    npcId: string,
    seat: { x: number; z: number },
    faceTo: { x: number; z: number },
    /** Where the walk starts, when not where the NPC is (a newcomer appearing at the map's edge). */
    start?: { x: number; z: number },
  ): { arriveAt: number } {
    const r = this.resident(npcId);
    const now = this.clock.now();
    const had = this.errands.get(npcId);
    const same = (a: { x: number; z: number }, b: { x: number; z: number }) =>
      Math.abs(a.x - b.x) < 0.01 && Math.abs(a.z - b.z) < 0.01;
    if (had?.leg === 'out' && same(had.seat, seat) && same(had.face, faceTo))
      return { arriveAt: had.arriveAt };
    const from = start ?? this.npcPose(npcId);
    const pausedRoute = had ? had.pausedRoute : r.conv.pauseRoute(now);
    // A newcomer walking in: its path was planned when the world was built, if the world hasn't changed since.
    const planned = start ? storedPath(ARRIVAL_PATHS, COLLIDERS_HASH, from, seat) : undefined;
    if (start) this.log({ ev: 'arrival_path', npc: npcId, stored: !!planned });
    const e = setOut(
      { npcId, kind: 'seat', leg: 'out', speedMps: ERRAND.speedMps, seat, face: faceTo, pausedRoute },
      from,
      seat,
      COLLIDERS,
      now,
      planned,
    );
    this.errands.put(e);
    this.errandSeen.set(npcId, 'walking');
    this.log({ ev: 'errand', npc: npcId, leg: 'out', arriveAt: e.arriveAt });
    this.routeChangedNow();
    return { arriveAt: e.arriveAt };
  }

  npcArrived(npcId: string): boolean {
    const e = this.errands.get(npcId);
    return !!e && errandState(e, this.clock.now()) === 'seated';
  }

  /** The NPC's errand now, if any: walking out, seated, or walking home. */
  errandOf(
    npcId: string,
  ): { seat: { x: number; z: number }; arriveAt: number; state: ErrandState } | undefined {
    const e = this.errands.get(npcId);
    return e && { seat: e.seat, arriveAt: e.arriveAt, state: errandState(e, this.clock.now()) };
  }

  /** Done (game over, abandoned, the player stood up): walk back to where the route paused. Safe to call twice. */
  /**
   * A player's account is going (backend.md §20.10): any NPC on a visit to them walks home, and its errand stops naming
   * them. Call before deleting their rows; afterwards no npc_errands row carries their id. Deleting the row alone would
   * leave the NPC's route paused, standing still.
   */
  forgetPlayerErrands(playerId: string): void {
    const now = this.clock.now();
    for (const e of this.errands.all()) {
      if (e.playerId !== playerId) continue;
      if (e.leg === 'out') this.endVisit(e, now, 'gone');
      const back = this.errands.get(e.npcId);
      if (back?.playerId === playerId) {
        const rest: Errand = { ...back };
        delete rest.playerId;
        this.errands.put(rest);
      }
    }
    for (const k of [...this.visitRetryAt.keys()])
      if (k.endsWith(`:${playerId}`)) this.visitRetryAt.delete(k);
  }

  releaseNpc(npcId: string): void {
    const e = this.errands.get(npcId);
    if (!e || e.leg === 'home') return;
    const r = this.resident(npcId);
    const now = this.clock.now();
    // A visit's talk ended and its route walked on (conversation.end resumes it): hold it again while it walks back,
    // so it picks up where it stopped instead of jumping ahead.
    const pausedRoute = e.pausedRoute || (e.kind !== 'seat' && !r.conv.with(now) && r.conv.pauseRoute(now));
    const home = r.conv.pose(now); // the route, paused where it was
    const back = setOut(
      {
        npcId,
        kind: e.kind,
        ...(e.playerId !== undefined && { playerId: e.playerId }),
        leg: 'home',
        speedMps: e.speedMps,
        seat: home,
        face: home,
        pausedRoute,
      },
      errandPose(e, now),
      home,
      COLLIDERS,
      now,
    );
    this.errands.put(back);
    this.errandSeen.set(npcId, 'home');
    this.log({ ev: 'errand', npc: npcId, leg: 'home' });
    this.routeChangedNow();
  }

  /**
   * Walk back to the route from somewhere off it (rule, PM 2026-12-17: a route never snaps to where it would be now).
   * The route stays paused where it stopped until it arrives; a talk then holds it as for any errand home.
   */
  private walkHome(r: Resident, from: { x: number; z: number }): void {
    const now = this.clock.now();
    if (this.errands.get(r.npc.id)) return;
    const pausedRoute = r.conv.pauseRoute(now);
    const home = r.conv.pose(now);
    if (distance2d(from, home) < 0.5) {
      if (pausedRoute && !r.conv.with(now)) r.conv.resume(now);
      return;
    }
    this.errands.put(
      setOut(
        {
          npcId: r.npc.id,
          kind: 'seat',
          leg: 'home',
          speedMps: ERRAND.speedMps,
          seat: home,
          face: home,
          pausedRoute,
        },
        from,
        home,
        COLLIDERS,
        now,
      ),
    );
    this.errandSeen.set(r.npc.id, 'home');
    this.log({ ev: 'errand', npc: r.npc.id, leg: 'home', from: 'bedside' });
    this.routeChangedNow();
  }

  /** The bedside needs this NPC (bedside wins over chess): the errand just ends, and the NPC sits by the bed. */
  private dropErrand(npcId: string): void {
    if (!this.errands.get(npcId)) return;
    this.errands.delete(npcId);
    this.errandSeen.delete(npcId);
    this.log({ ev: 'errand', npc: npcId, leg: 'dropped' });
  }

  /** On the tick: arrivals (seated, or home: the route walks on) go out as a fresh snapshot. */
  private stepErrands(now: number): void {
    let changed = false;
    for (const e of this.errands.all()) {
      const r = this.residents.get(e.npcId);
      if (!r) {
        this.errands.delete(e.npcId);
        continue;
      }
      if (e.leg === 'home' && now >= e.arriveAt) {
        this.errands.delete(e.npcId);
        this.errandSeen.delete(e.npcId);
        // Walk on, unless something else holds it still now (a talk, its plan): that resumes it in its own time.
        if (e.pausedRoute && !r.conv.with(now) && r.conv.row().plan_still !== 1) r.conv.resume(now);
        changed = true;
        continue;
      }
      const state = errandState(e, now);
      if (this.errandSeen.get(e.npcId) !== state) {
        this.errandSeen.set(e.npcId, state);
        changed = true;
      }
    }
    if (changed) this.routeChangedNow();
  }

  // ---- Visits: Hank walks to a new settler with the knife (survival.md §16.7 step 6) --------------------------------

  /** On the tick: visits under way follow their player, greet on arrival and go home when done; then new ones start. */
  private visitTick(now: number): void {
    for (const e of this.errands.all())
      if (e.kind === 'visit' && e.leg === 'out' && !(e.playerId !== undefined && this.learning(e.playerId)))
        this.stepVisit(e, now);
    this.lessonTick(now);
    this.meetTick(now);
    this.walkTick(now);
    for (const npcId of [...this.visitGreeted.keys()]) {
      const e = this.errands.get(npcId);
      if (!e || e.kind !== 'visit' || e.leg !== 'out') this.visitGreeted.delete(npcId); // dropped (bedside), or home
    }
    this.startVisits(now);
  }

  private stepVisit(e: Errand, now: number): void {
    const r = this.residents.get(e.npcId);
    const playerId = e.playerId;
    const p = playerId !== undefined ? this.live.get(playerId) : undefined;
    if (!r || playerId === undefined || !p || this.notAlive(playerId)) return this.endVisit(e, now, 'gone');
    const greeted = this.visitGreeted.get(e.npcId);
    if (greeted === 'greeting') return; // the line is on its way
    if (greeted === 'greeted') {
      // The talk is over (and they're not typing to it): home.
      if (!this.inTalk(r, playerId, now) && this.typingHold.get(e.npcId)?.playerId !== playerId)
        this.endVisit(e, now, 'done');
      return;
    }
    // Walking over to chime in on chat it overheard (multiplayer.md §12): its line, no gift, no welcome.
    const chime = this.chatReact.approaching(e.npcId, playerId);
    const owed = chime ? null : this.giftFor(r.npc, playerId, now);
    const welcoming = !chime && this.welcomedAt(playerId) === null; // a welcome walk (and Hank's carries the knife)
    if (!chime && !owed && !welcoming) return this.endVisit(e, now, 'not_owed'); // picked one up, care, or welcomed
    const since = e.since ?? e.startedAt;
    const replans = this.visitReplans.get(e.npcId) ?? 0;
    const step = visitStep(
      {
        arrived: errandState(e, now) === 'seated',
        chasing: e.startedAt !== since,
        visitMs: now - since,
        walkMs: now - e.startedAt,
        // Where he stands may sit a little off (nudged clear of a tree): greeted within the opener's reset range.
        gapM: distance2d(p, errandPose(e, now)),
        // `face` is where the player was when this walk was planned.
        movedM: distance2d(p, e.face),
        replans,
      },
      { greetM: OPENER.resetRange, ...KNIFE_VISIT },
    );
    if (step === 'give_up') return this.endVisit(e, now, 'gave_up');
    if (step === 'replan') {
      this.visitReplans.set(e.npcId, replans + 1);
      return this.planVisit(r, playerId, p, now, e);
    }
    if (step === 'greet') {
      this.visitGreeted.set(e.npcId, 'greeting');
      this.log({ ev: 'visit', npc: e.npcId, player: playerId, step: 'arrived', welcome: welcoming });
      const stillNear = () => {
        const q = this.live.get(playerId);
        return !!q && distance2d(q, this.npcPose(e.npcId)) <= OPENER.resetRange;
      };
      const line = chime ?? (welcoming ? this.welcomeLine(r, p, playerId) : undefined);
      void this.greet(r, playerId, p.name, owed, stillNear, line).then((sent) => {
        if (sent && welcoming) this.markWelcomed(playerId, this.clock.now());
        if (chime) {
          this.chatReact.done(e.npcId);
          if (sent) this.chimeHeard(r, playerId, chime);
        }
        const cur = this.errands.get(e.npcId);
        if (!cur || cur.kind !== 'visit' || cur.leg !== 'out') return void this.visitGreeted.delete(e.npcId);
        if (sent) this.visitGreeted.set(e.npcId, 'greeted');
        else this.endVisit(cur, this.clock.now(), 'not_greeted');
      });
    }
  }

  /** Free NPCs who owe a settler a welcome gift set out to them, once the settler has been in town a while. */
  private startVisits(now: number): void {
    if (!this.features.introVisits) return;
    const visiting = new Set(
      this.errands
        .all()
        .filter((e) => e.kind === 'visit')
        .map((e) => e.playerId),
    );
    const players = [...this.live.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    for (const [playerId, p] of players) {
      const came = this.joinedAt.get(playerId);
      if (came === undefined || visiting.has(playerId) || this.notAlive(playerId)) continue;
      if (this.learning(playerId)) continue; // the lessons bring Hank themselves
      if ([...this.residents.values()].some((r) => this.inTalk(r, playerId, now))) continue; // talking: not now
      if (this.welcomedAt(playerId) === null) {
        // The welcome first (§16.7 step 2); the knife waits for it. Settled already, or already talking with the
        // town on their own: past the welcome. Nobody free to come in time: no welcome this time.
        if (this.camps.of(playerId) || this.hasTalked(playerId) || now - came > WELCOME.giveUpMs)
          this.markWelcomed(playerId, 0);
        else {
          if (now - came >= WELCOME.afterMs) this.startWelcome(playerId, p, now);
          continue;
        }
      }
      if (now - came < KNIFE_VISIT.afterMs) continue;
      // The knife after the welcome: once they've claimed a spot, and not straight after the welcome walk.
      const welcomed = this.welcomedAt(playerId) ?? 0;
      if (!this.camps.of(playerId) || now - welcomed < WELCOME.knifeGapMs) continue;
      for (const r of this.residents.values()) {
        const id = r.npc.id;
        if (!WELCOME_GIFTS.byNpc[id]) continue;
        if (
          r.conv.with(now) ||
          this.bedside.sittingWith(id) ||
          this.errands.get(id) ||
          this.typingHold.has(id)
        )
          continue;
        if ((this.visitRetryAt.get(`${id}:${playerId}`) ?? 0) > now) continue;
        if (distance2d(p, this.npcPose(id)) <= OPENER.range) continue; // right here: walking up does it
        // Just talked with them: they've met, and he doesn't come looking straight after. Later, if still owed.
        const met = lastContact(this.sql, id, playerId);
        if (now - Math.max(met.talk, met.opener) < KNIFE_VISIT.retryAfterMs) continue;
        if (!this.giftFor(r.npc, playerId, now)) continue;
        this.log({ ev: 'visit', npc: id, player: playerId, step: 'out' });
        this.planVisit(r, playerId, p, now);
        visiting.add(playerId);
        break;
      }
    }
  }

  /** When this player was welcomed (0: settled before any welcome), or null if not yet. */
  private welcomedAt(playerId: string): number | null {
    const v = getMeta(this.sql, `welcomed:${playerId}`);
    return v === undefined || v === null ? null : Number(v);
  }

  /** Has this player ever said anything to an NPC? */
  private hasTalked(playerId: string): boolean {
    return !!this.sql.one(
      "SELECT 1 AS x FROM lines WHERE player_id = ? AND source = 'player' LIMIT 1",
      playerId,
    );
  }

  private markWelcomed(playerId: string, at: number): void {
    setMeta(this.sql, `welcomed:${playerId}`, String(at));
  }

  /**
   * The most active free NPC (near the settler if any are) sets out to welcome them (§16.7 step 2). Activity counts only
   * rows that exist: days with a player in `lines`, and the director's events (talks, moments) in the window.
   */
  private startWelcome(playerId: string, p: { x: number; z: number }, now: number): void {
    const since = now - WELCOME.activityDays * 86_400_000;
    const cands = [...this.residents.values()]
      .filter(
        (r) =>
          !r.conv.with(now) &&
          !this.bedside.sittingWith(r.npc.id) &&
          !this.errands.get(r.npc.id) &&
          !this.typingHold.has(r.npc.id) && // someone's typing to it
          (this.visitRetryAt.get(`${r.npc.id}:${playerId}`) ?? 0) <= now,
      )
      .map((r) => ({
        id: r.npc.id,
        distM: distance2d(p, this.npcPose(r.npc.id)),
        score: this.activity(r.npc.id, since),
      }));
    const id = chooseWelcomer(cands, WELCOME.nearM);
    const r = id ? this.residents.get(id) : undefined;
    if (!r) return; // nobody free: next tick
    this.log({ ev: 'visit', npc: r.npc.id, player: playerId, step: 'out', welcome: true });
    this.planVisit(r, playerId, p, now);
  }

  /** Recent activity: distinct (player, day) pairs it talked with, plus the director's events it was in. */
  private activity(npcId: string, since: number): number {
    const talks =
      this.sql.one<{ n: number }>(
        `SELECT COUNT(DISTINCT player_id || ':' || CAST(at / 86400000 AS INTEGER)) AS n FROM lines
           WHERE npc_id = ? AND source = 'player' AND at >= ?`,
        npcId,
        since,
      )?.n ?? 0;
    const events =
      this.sql.one<{ n: number }>(
        `SELECT COUNT(*) AS n FROM director_log WHERE at >= ? AND actors LIKE ?`,
        since,
        `%"${npcId}"%`,
      )?.n ?? 0;
    return talks + events;
  }

  /** The welcomer's pre-written line, filled: the settler's name, and a named place with free ground near them. */
  private welcomeLine(r: Resident, p: Live, playerId: string): string {
    const lines = r.npc.cast.welcome?.lines ?? WELCOME_PLACEHOLDER.lines;
    const camps = this.camps
      .all()
      .map((c) => c.tent ?? c.claim)
      .filter((c): c is NonNullable<typeof c> => !!c);
    // Only somewhere a tent can actually go (the same checks as a claim, without the search for a nearby spot).
    const occupied = this.camps.occupied();
    const shape = Object.keys(TENT_RULES.shapes)[0] ?? '';
    const fits = (x: number, z: number) =>
      canPitch({
        at: { x, z },
        shape,
        playerId,
        camps: occupied,
        places: PLACES,
        rules: TENT_RULES,
        colliders: COLLIDERS,
      });
    const place = freePlace(p, PLACES, camps, WELCOME.placeFreeM, fits);
    return fillWelcome(this.rng.pick([...lines]), p.name, place);
  }

  /** Walk (or re-plan the walk) to stand a little short of the player, facing them. */
  private planVisit(
    r: Resident,
    playerId: string,
    p: { x: number; z: number },
    now: number,
    had?: Errand,
  ): void {
    const npcId = r.npc.id;
    const from = this.npcPose(npcId);
    const spot = standPoint(from, p, KNIFE_VISIT.standOffM);
    const to = standClear(spot, p);
    const e = setOut(
      {
        npcId,
        kind: 'visit',
        playerId,
        since: had?.since ?? now,
        leg: 'out',
        speedMps: ERRAND.speedMps,
        seat: to,
        face: { x: p.x, z: p.z },
        pausedRoute: had ? had.pausedRoute : r.conv.pauseRoute(now),
      },
      from,
      to,
      COLLIDERS,
      now,
    );
    this.errands.put(e);
    this.errandSeen.set(npcId, errandState(e, now));
    this.routeChangedNow();
  }

  /**
   * Public chat near NPCs (multiplayer.md §12): a cheap pass in code; only a line that touches what a free NPC cares
   * about becomes a decision job, within the limits. Most chat stops here. Overhearing is a surprise: nothing tells
   * the settlers, and a settler never learns why an NPC didn't react.
   */
  private overheard(
    playerId: string,
    me: { x: number; z: number; name: string },
    text: string,
    now: number,
  ): void {
    const C = CHAT_REACT;
    this.recentSay = [
      ...this.recentSay.filter((l) => now - l.at < C.windowMs),
      { at: now, playerId, name: me.name, x: me.x, z: me.z, text },
    ].slice(-50);
    if (!this.chatReactAllowed(playerId, me, now)) return;
    const past = this.chatReact.past(now);
    let best: { r: Resident; lines: HeardLine[]; score: number } | null = null;
    for (const r of this.residents.values()) {
      const id = r.npc.id;
      const at = this.npcPose(id);
      if (distance2d(me, at) > C.hearM) continue;
      if (
        r.conv.with(now) ||
        this.bedside.sittingWith(id) ||
        this.errands.get(id) ||
        this.chessTable.npcBusy(id)
      )
        continue;
      const lines = this.recentSay.filter((l) => distance2d(l, at) <= C.hearM).slice(-C.maxLines);
      // §16.10: nothing is overheard where someone may have said they mean to die (as for whispers).
      if (lines.some((l) => mayStateIntent(l.text))) return;
      if (reactionAllowed(past, id, me, now) !== 'ok') continue;
      const others = [...this.residents.values()].filter((o) => o !== r).map((o) => o.npc.name);
      const score = interestScore(r.npc, lines, others);
      if (score >= C.threshold && (!best || score > best.score)) best = { r, lines, score };
    }
    if (!best) return;
    const id = this.chatReact.start(best.r.npc.id, playerId, me);
    this.log({ ev: 'chat_react', npc: best.r.npc.id, step: 'deciding', score: best.score });
    this.jobs.enqueue(
      'chatReact',
      { id, npcId: best.r.npc.id, playerId, lines: best.lines } satisfies ChatReactJob,
      {
        priority: PRIORITY.overhear,
        dedupeKey: `react:${id}`,
      },
    );
  }

  /**
   * Who may set off a reaction (the hook a block feature would fill): not a ghost, not in their first minutes, not
   * mid-talk with an NPC, and not someone a settler nearby has an open report about [DEFAULT, Azia to confirm].
   * Never tells anyone why.
   */
  private chatReactAllowed(playerId: string, me: { x: number; z: number }, now: number): boolean {
    if (this.notAlive(playerId)) return false;
    const created = this.sql.one<{ c: number }>(
      'SELECT created_at AS c FROM players WHERE id = ?',
      playerId,
    )?.c;
    if (created === undefined || now - created < CHAT_REACT.newPlayerMs) return false;
    if ([...this.residents.values()].some((r) => this.inTalk(r, playerId, now))) return false; // host or group member
    const near = [...this.live.entries()]
      .filter(([id, p]) => id !== playerId && distance2d(p, me) <= CHAT_REACT.hearM * 2)
      .map(([id]) => id);
    return !(
      near.length &&
      this.sql.one(
        `SELECT 1 AS x FROM reports WHERE reported = ? AND status = 'open' AND reporter IN (${near.map(() => '?').join(', ')})`,
        playerId,
        ...near,
      )
    );
  }

  private chatReactHandler(): JobHandler<ChatReactJob, OverhearOutput | null> {
    return {
      run: async (j) => {
        const r = this.resident(j.npcId);
        const req = buildOverhear(r.npc, j.lines, this.rng);
        const res = await this.d.llm.call({
          job: 'overhear',
          system: req.system,
          user: req.user,
          nonce: req.nonce,
          schema: OverhearOutput,
          priority: PRIORITY.overhear,
          playerId: j.playerId,
          npcId: j.npcId,
          mock: () => mockOverhear(r.npc, j.lines),
        });
        return res.ok ? res.value : null;
      },
      apply: (out, j) => this.chatReacted(j, out),
      fallback: (j) => this.chatReacted(j, null), // AI trouble: it simply didn't react
    };
  }

  /** The NPC decided: keep what it took from it (its own paraphrase, tainted), and maybe walk over. */
  private chatReacted(j: ChatReactJob, out: OverhearOutput | null): void {
    const now = this.clock.now();
    const r = this.residents.get(j.npcId);
    if (!r) return;
    if (!out) return this.chatReact.decided(j.id, { action: 'ignore', juiciness: 0, line: '' }, false);
    const name = cleanName(j.lines.find((l) => l.playerId === j.playerId)?.name ?? 'someone');
    const gossip = out.gossip.trim();
    // Never their words: the NPC's own one-line take, about the settler, untrusted (it only reaches a prompt as a
    // record in that settler's own talks; the Forum and NPC–NPC talk read untainted thoughts only).
    if (gossip) r.mind.remember('overheard', `Overheard ${name} talking: ${gossip}`, 3, j.playerId, true);
    const line = dropBanned(out.line, [...r.npc.voice.banned, ...TOWN_BANNED]).text.trim();
    const p = this.live.get(j.playerId);
    const go =
      out.action === 'approach' &&
      !!line &&
      !!p &&
      !this.notAlive(j.playerId) &&
      !r.conv.with(now) &&
      !this.bedside.sittingWith(j.npcId) &&
      !this.errands.get(j.npcId) &&
      distance2d(p, this.npcPose(j.npcId)) <= CHAT_REACT.hearM * 2;
    this.chatReact.decided(j.id, { action: out.action, juiciness: out.juiciness, line }, go);
    this.log({ ev: 'chat_react', npc: j.npcId, step: out.action, go });
    if (go && p) this.planVisit(r, j.playerId, p, now);
  }

  /** Everyone else close by hears the line it walked over with: it says it aloud (once group talk is in, they join). */
  private chimeHeard(r: Resident, playerId: string, line: string): void {
    const now = this.clock.now();
    const at = this.npcPose(r.npc.id);
    for (const [id, q] of this.live)
      if (id !== playerId && !this.notAlive(id) && distance2d(q, at) <= CHAT_REACT.hearM)
        this.outbox.reliable(
          id,
          {
            type: 'npcSay',
            npcId: r.npc.id,
            toPlayerId: playerId,
            replyTo: `chime:${now}`,
            text: line,
            fallback: false,
            care: false,
          },
          now,
        );
  }

  /** Home again. Given up or turned away: not again for a while. */
  private endVisit(e: Errand, now: number, why: string): void {
    this.visitGreeted.delete(e.npcId);
    this.visitReplans.delete(e.npcId);
    // A chime that didn't happen holds nothing back: a gift owed may still come.
    const chime = e.playerId !== undefined && this.chatReact.approaching(e.npcId, e.playerId) !== null;
    this.chatReact.done(e.npcId);
    if (e.playerId !== undefined && why !== 'gone' && why !== 'done' && !chime)
      this.visitRetryAt.set(`${e.npcId}:${e.playerId}`, now + KNIFE_VISIT.retryAfterMs);
    this.log({ ev: 'visit', npc: e.npcId, player: e.playerId, step: 'home', why });
    this.releaseNpc(e.npcId);
  }

  /** For NpcState: the walk and the seat, so clients draw it with the same walker (wireErrandPose). */
  private errandView(npcId: string): { errand?: NonNullable<NpcState['errand']> } {
    const e = this.errands.get(npcId);
    return e ? { errand: wireErrand(e) } : {};
  }

  private routeChangedNow(): void {
    if (this.d.tx.connected().length > 0)
      this.outbox.unsequenced(null, {
        type: 'snap',
        tick: this.tickNo(this.clock.now()),
        ...this.snapshot(),
      });
  }

  /** What an NPC is busy with right now, if anything: from its plan (tests may override by phase). */
  busyWith(npcId: string = FIRST_NPC.id): string | undefined {
    if (this.d.busy) return this.d.busy[hollowTime(this.clock.now()).phase];
    return this.resident(npcId).mind.current().busy ?? undefined;
  }

  /** Any NPC the player just walked up to may start a conversation. Settles true if one did. */
  private maybeOpen(playerId: string, name: string, pose: Pose, now: number): Promise<boolean> | undefined {
    if (this.notAlive(playerId)) return undefined; // nobody greets a ghost, or the dead
    const started = [...this.residents.values()]
      .map((r) => this.maybeOpenWith(r, playerId, name, pose, now))
      .filter((p): p is Promise<boolean> => p !== undefined);
    if (started.length === 0) return undefined;
    return Promise.all(started).then((xs) => xs.some(Boolean));
  }

  private maybeOpenWith(
    r: Resident,
    playerId: string,
    name: string,
    pose: Pose,
    now: number,
  ): Promise<boolean> | undefined {
    if (this.errands.get(r.npc.id)) return undefined; // on an errand (a chess game): it doesn't come over
    const npcAt = () => this.npcPose(r.npc.id);
    if (!this.encounters.entered(`${playerId}:${r.npc.id}`, distance2d(pose, npcAt()))) return undefined;
    const talkingWith = r.conv.with(now);
    const last = lastContact(this.sql, r.npc.id, playerId);
    // A welcome gift owed (Hank's knife, survival.md §16.7 step 6): he comes over to give it, mood or not.
    const owed = talkingWith ? null : this.giftFor(r.npc, playerId, now);
    // A newcomer's first words to a settler it hasn't met (its first days in town): it comes over, mood or not.
    const first = talkingWith || owed ? undefined : this.firstWordsFor(r.npc.id, name, last, now);
    // It saw a mushroom do something to them (plan B5): it comes over and says so, mood or not, once.
    const sight = talkingWith || owed || first ? undefined : this.witness.due(r.npc.id, playerId);
    const saw = sight ? witnessLine(WITNESS_LINES, r.npc.id, sight, cleanName(name)) : undefined;
    const verdict =
      owed || first || saw
        ? { open: true as const }
        : decideOpener(
            this.d.temperament ?? temperamentOf(r.npc),
            {
              phase: hollowTime(now).phase,
              npcBusyWithOther: !!talkingWith && talkingWith !== playerId,
              msSinceLastOpener: now - last.opener,
              msSinceLastTalk: now - last.talk,
            },
            this.rng,
          );
    this.log({
      ev: 'encounter',
      npc: r.npc.id,
      player: playerId,
      open: verdict.open,
      ...(!verdict.open && { why: verdict.why }),
    });
    if (!verdict.open) return undefined;
    // Simone's tip rides on an opener she'd have made anyway (plan B6), never on a forced one.
    const tip =
      !owed && !first && !saw && r.npc.id === TIPS.giver ? this.tipFor(playerId, name, now) : undefined;
    const stillNear = () => {
      const p = this.live.get(playerId);
      return !!p && distance2d(p, npcAt()) <= OPENER.resetRange;
    };
    if (first) this.log({ ev: 'first_words', npc: r.npc.id, player: playerId });
    return this.greet(r, playerId, name, owed, stillNear, first ?? saw ?? tip);
  }

  /**
   * A tip for this settler, if one is due: once they have found a mushroom, at most one every `cooldownH`, never a
   * species they have found or been pointed at. The spot is real and showing now (server-chosen, seeded by the day).
   * Gives it (records it, and puts the place in their field guide as told by her) and returns the line.
   */
  private tipFor(playerId: string, name: string, now: number): string | undefined {
    if (now - this.tips.lastAt(playerId) < TIPS.cooldownH * 3_600_000) return undefined;
    const found = new Set(
      this.guide
        .rows(playerId)
        .filter((g) => g.foundAt !== null)
        .map((g) => g.species),
    );
    if (found.size === 0) return undefined;
    const skip = new Set([...found, ...this.tips.given(playerId)]);
    const fg = survivalContent().fungi ?? noFungi();
    const k = this.survival.get(playerId).fungi;
    const seen = spotsFor(
      fg,
      now,
      { adult: this.adult(), ...(k && { knowledge: k }) },
      survivalContent().defs,
      (id) => this.survival.ready(id),
      this.conditionsFor(playerId),
    ).filter((s) => !skip.has(s.species) && s.caps !== 0);
    const pick = createRng(`tip:${playerId}:${hollowTime(now).dayKey}`).pick(
      seen.length ? seen : [undefined],
    );
    const spot = pick && fg.spots.find((s) => s.id === pick.id);
    const f = pick && fg.species.get(pick.species);
    if (!pick || !spot || !f) return undefined;
    const where = (GUIDE.place as Record<string, string>)[spot.place];
    if (!where) return undefined;
    const timed = f.time !== 'any';
    const when = timed ? GUIDE.time[hollowTime(now).phase] : undefined;
    this.tips.give(
      {
        id: `tip:${playerId}:${now}`,
        playerId,
        npcId: TIPS.giver,
        species: f.id,
        spotId: spot.id,
        place: spot.place,
      },
      now,
    );
    this.guide.told(playerId, TIPS.giver, f.id, factId('place', spot.place), now);
    if (timed) this.guide.told(playerId, TIPS.giver, f.id, factId('time', hollowTime(now).phase), now);
    this.sendGuide(playerId);
    return tipLine(TIPS, { name: cleanName(name), where, look: f.unknown, ...(when && { when }) });
  }

  /** The newcomer's own first words to this settler, if they're due (src/sim/arrivals.ts firstWordsDue). */
  private firstWordsFor(
    npcId: string,
    name: string,
    contact: { talk: number; opener: number },
    now: number,
  ): string | undefined {
    const lines = ARRIVAL_FILES.get(npcId)?.firstWords;
    if (!lines?.length || !firstWordsDue(this.arrivals.arrived().get(npcId), now, contact)) return undefined;
    return fillFirstWords(this.rng.pick(lines), cleanName(name));
  }

  /** The NPC opens a conversation, handing over a welcome gift if one is owed (`owed`). True if a line was sent. */
  private greet(
    r: Resident,
    playerId: string,
    name: string,
    owed: string | null,
    stillNear: () => boolean,
    line?: string,
  ): Promise<boolean> {
    let gave = false;
    const item = owed ? survivalContent().defs.get(owed) : undefined;
    const gift =
      owed && item
        ? {
            line: giftLine(item.name),
            fallback: giftFallback(item.name),
            give: () => {
              gave = this.survival.give(r.npc.id, playerId, owed) !== null;
            },
          }
        : undefined;
    return open(
      this.talkDeps(r),
      { playerId, playerName: name, ...(gift && { gift }), ...(line !== undefined && { line }) },
      stillNear,
    )
      .then((sent) => {
        if (gave && owed) {
          this.sendBody(playerId, this.survival.get(playerId));
          this.outbox.unsequenced(playerId, {
            type: 'survival',
            from: r.npc.id,
            events: [{ kind: 'gift', item: owed }],
          });
          this.log({ ev: 'gift', npc: r.npc.id, player: playerId, item: owed });
        }
        return sent;
      })
      .catch((e: unknown) => {
        this.log({ ev: 'opener_error', error: e instanceof Error ? e.message : String(e) });
        return false;
      });
  }

  private talkDeps(r: Resident): TalkDeps {
    return {
      npc: r.npc,
      sql: this.sql,
      clock: this.clock,
      rng: this.rng,
      llm: this.d.llm,
      outbox: this.outbox,
      conv: r.conv,
      poseOf: (id) => this.live.get(id),
      busyWith: () => this.busyWith(r.npc.id),
      life: (playerId) => {
        const player = this.playerPerson(playerId);
        return {
          ...r.mind.context(playerId),
          standing: standing(
            r.npc,
            {
              friendship: this.memory.bond(r.npc.id, player),
              ...this.memory.bondHistory(r.npc.id, player),
              now: this.clock.now(),
              conversationKey: this.conversationKey(r.npc.id, playerId),
              name: player.name,
            },
            TELLS.get(r.npc.id),
          ),
          remembered: this.memory.context(this.npcPerson(r.npc), player),
          ...(TURN_EXTRAS.enabled ? this.turnExtrasFor(r.npc, playerId, player) : {}),
          ...this.townEventLine(r.npc.id),
        };
      },
      judged: (playerId, j, lineId) => this.befriend(r.npc, playerId, j, lineId),
      ...(this.d.testSignals && {
        deepSignal: (playerId: string) => {
          const key = this.conversationKey(r.npc.id, playerId);
          if (this.deepSignalled.has(key) || !deepTalk(this.depth.get(key) ?? [])) return false;
          this.deepSignalled.add(key);
          return true;
        },
      }),
      injected: (playerId) => this.ops.raise('injection_hit', { player: playerId, npc: r.npc.id }),
      npcAt: () => this.npcPose(r.npc.id),
      fallbackLine: (playerId) => {
        const v = this.bedside.open(playerId);
        if (!v || v.npc_id !== r.npc.id) return undefined;
        const lines = r.npc.cast.bedside?.lines ?? BEDSIDE_PLACEHOLDER.lines;
        return lines[Math.min(v.said + 1, lines.length - 1)];
      },
      go: (playerId, go) => this.startGo(r.npc.id, playerId, go),
      proposed: (playerId, p) => {
        if (this.features.deals) this.suggestDeal(playerId, r.npc.id, p);
      },
      mindRaised: (playerId) => this.mindHeard(r.npc, playerId),
      dealNotesDelivered: (_playerId, ids) => this.deals.delivered(ids),
      turnDone: (playerId, j: Judgement | null, msgId) => {
        if (j) this.maybeGiveJournal(r, playerId, msgId);
        const v = this.bedside.open(playerId);
        if (!v || v.npc_id !== r.npc.id) return;
        if (this.bedside.turn(playerId, j)) this.feed(playerId, r.npc.id);
      },
      turnExtras: (playerId, about) => {
        const key = this.conversationKey(r.npc.id, playerId);
        const before =
          this.sql.one<{ n: number }>(
            "SELECT COUNT(*) AS n FROM episode_people WHERE kind = 'player' AND who = ?",
            playerId,
          )?.n ?? 0;
        const on = guidanceOn({
          conversationsBefore: before,
          conversationKey: key,
          depth: this.depth.get(key) ?? [],
        });
        const lines = pickQuotes(BANK_LINES, r.npc.id, about);
        const bedside = this.bedsideNote(r.npc.id, playerId);
        return {
          quotes: quotesSection(lines),
          guidance: bedside ?? guidanceSection(r.npc, on, about),
          quoteIds: lines.map((l) => l.id),
          // Never at the bedside: a broken deal waits for an ordinary talk (Azia, 2026-12-16).
          ...(!bedside && {
            deals: this.deals.notes(r.npc.id, playerId, (id) => this.residents.get(id)?.npc.name ?? id),
          }),
          // Hank names mushrooms only through `ask`; in talk he's told they carry some he mustn't name.
          ...(r.npc.id === 'hank' && this.hankMushroomNote(playerId)),
        };
      },
      remember: (playerId, thought, importance) =>
        r.mind.remember('thought', thought, importance, playerId, true),
      alert: ({ lineId, ...a }) => {
        const alert = recordAlert(this.sql, this.clock, this.rng, a, lineId);
        // Reliable, to every one of Azia's sockets; if she is offline she gets it with adminWelcome on arrival.
        for (const admin of this.admins)
          this.outbox.reliable(admin, { type: 'adminAlert', alert }, this.clock.now());
      },
      care: this.care,
      group: {
        members: () => this.groups.members(r.npc.id),
        join: (playerId, name, hostId, now) => {
          // Never into a private talk (§16.10 care, the bedside scene); never past the cap.
          const bed = this.bedside.open(hostId);
          const members = this.groups.members(r.npc.id);
          if (
            (this.care.get(hostId)?.length ?? 0) > 0 ||
            (bed && bed.npc_id === r.npc.id) ||
            members.some((m) => m.id === hostId && m.privateSince !== null)
          )
            return 'private';
          if (Math.max(members.length, 1) >= CONVERSATION.groupMax) return 'full';
          const host = { id: hostId, name: this.live.get(hostId)?.name ?? 'someone' };
          this.groups.add(r.npc.id, host, { id: playerId, name }, now);
          return 'joined';
        },
        markPrivate: (playerId, now) => this.groups.markPrivate(r.npc.id, playerId, now),
        changed: () => this.groupChanged(r.npc.id, []),
        heard: (playerId, text) => {
          const me = this.live.get(playerId);
          if (me) this.reports.logChat(playerId, me.x, me.z, text); // report snapshots, as for chat
        },
      },
      log: this.log,
    };
  }

  /** Relay batched movement to everyone (§20.4). Returns false if nothing moved. */
  flushMoves(): boolean {
    let any = false;
    for (const p of this.live.values()) if (p.dirty) any = true;
    if (!any) return false;
    this.outbox.unsequenced(null, { type: 'snap', tick: this.tickNo(this.clock.now()), ...this.snapshot() });
    for (const p of this.live.values()) p.dirty = false;
    return true;
  }

  /**
   * A player says something to other players (multiplayer.md §12): to everyone, for the chat log, with where they
   * stood so clients can draw a bubble within ~10 m. Reliable, so it survives a reconnect; a retried msgId is sent
   * once. Not stored beyond the outbox's resume window, and never logged (player text).
   */
  /** Coming in: survival state created or caught up over the time away, then the bag and the body sent. */
  private arrive(playerId: string, firstSocket: boolean): void {
    this.outbox.unsequenced(playerId, { type: 'memorials', memorials: this.memorials() });
    this.sendJournal(playerId);
    // The ghost's window ran out while they were away: this life is over (survival.md §16.6).
    if (
      firstSocket &&
      this.ghosts.isGhost(playerId) &&
      this.ghosts.expired().some((g) => g.player_id === playerId)
    )
      this.finalDeath(playerId);
    if (this.dead(playerId)) return this.sendFinal(playerId);
    const { awayMs, player } = firstSocket
      ? this.survival.arrive(playerId)
      : { awayMs: 0, player: this.survival.get(playerId) };
    // A new settler's tent kit (§16.2). The onboarding welcomer will hand it over (§16.7); until then it's in the bag.
    if (firstSocket && this.survival.carries(playerId, 'tent-kit') === 0 && !this.camps.of(playerId))
      this.survival.give('arrival', playerId, 'tent-kit');
    this.sendBody(playerId, this.survival.get(playerId));
    this.sendFungi(playerId);
    this.outbox.unsequenced(playerId, { type: 'townEvents', events: this.townEvents.view() });
    this.outbox.unsequenced(playerId, { type: 'townsfolk', npcIds: [...this.residents.keys()] });
    this.outbox.unsequenced(playerId, { type: 'camps', camps: this.camps.all() });
    if (firstSocket) {
      this.wakeAtDoor(playerId);
      this.sql.run('UPDATE players SET asleep_at = NULL WHERE id = ?', playerId);
    }
    if (awayMs > 0) this.outbox.unsequenced(playerId, { type: 'survival', events: [], awayMs });
    // Near death while away: you wake in bed and someone is sitting with you (survival.md §16.2).
    if (firstSocket && this.ghosts.isGhost(playerId)) {
      // Still a ghost (survival.md §16.6): the clock and the practice so far.
      this.ghosts.arrived(playerId);
      this.sendGhost(playerId);
      return;
    }
    if (firstSocket && player.needs.nearDeath && !this.bedside.open(playerId)) this.wakeAtBedside(playerId);
  }

  /** The bedside scene begins: in bed at your tent (or the arrival bank), with a visitor who speaks first. */
  private wakeAtBedside(playerId: string): void {
    const now = this.clock.now();
    const me = this.live.get(playerId);
    if (!me) return;
    const camp = this.camps.of(playerId);
    const bed = camp?.tent ?? camp?.claim ?? { x: ARRIVAL.x, z: ARRIVAL.z };
    const person = { kind: 'player' as const, id: playerId };
    const npcId = chooseVisitor(
      [...this.residents.values()].map((r) => ({
        id: r.npc.id,
        bond: this.memory.bond(r.npc.id, person),
        // Bedside wins over an errand (PM): an NPC at a chess board can still be the one who comes.
        free: (!!this.errands.get(r.npc.id) || !r.conv.with(now)) && !this.bedside.sittingWith(r.npc.id),
        ...(r.npc.cast.caring !== undefined && { caring: r.npc.cast.caring }),
      })),
    );
    // In bed: moved there, and the snap tells the client (as with any correction).
    this.live.set(playerId, { ...me, x: bed.x, z: bed.z, atMs: now, dirty: true });
    this.outbox.unsequenced(playerId, { type: 'snap', tick: this.tickNo(now), ...this.snapshot() });
    const r = npcId ? this.residents.get(npcId) : undefined;
    if (!r) {
      // Everyone is busy: someone left food by your bed. [DEFAULT]
      this.feed(playerId, 'bedside');
      this.bedside.end(playerId);
      return;
    }
    const seat = nearestOpen(sitSpot(bed).x, sitSpot(bed).z, PLAYER_RADIUS, COLLIDERS) ?? sitSpot(bed);
    this.dropErrand(r.npc.id); // the game's owner sees errandOf go and ends it (npc_left)
    this.bedside.start(playerId, r.npc.id, bed, seat);
    this.outbox.unsequenced(playerId, { type: 'bedside', npcId: r.npc.id });
    this.log({ ev: 'bedside', npc: r.npc.id, player: playerId });
    const lines = r.npc.cast.bedside?.lines ?? BEDSIDE_PLACEHOLDER.lines;
    void open(this.talkDeps(r), { playerId, playerName: me.name, line: lines[0] ?? '' }, () => true).then(
      (sent) => {
        if (!sent) this.endBedside(r, playerId); // couldn't sit with you after all: the food is left by the bed
      },
    );
  }

  /** They hand you the meal (or leave it by the bed); you eat it yourself (A → Eat). Weakness starts now. */
  private feed(playerId: string, from: string): void {
    const now = this.clock.now();
    const given = this.survival.give(from, playerId, BEDSIDE.food) !== null;
    this.bedside.fed(playerId);
    this.sendBody(playerId, this.survival.get(playerId));
    if (given)
      this.outbox.unsequenced(playerId, {
        type: 'survival',
        from,
        events: [{ kind: 'gift', item: BEDSIDE.food }],
      });
    this.log({ ev: 'bedside_fed', player: playerId, from, at: now });
  }

  /** Weak after the bedside scene or after coming back from being a ghost: since when, while it lasts. */
  private weakSince(playerId: string): number | null {
    const now = this.clock.now();
    const back = GHOST.weakAfterReturn ? this.ghosts.lastReturn(playerId) : null;
    const fromGhost = back !== null && now - back < BEDSIDE.weakMs ? back : null;
    const fromBed = this.bedside.weakSince(playerId);
    return fromGhost === null ? fromBed : fromBed === null ? fromGhost : Math.max(fromGhost, fromBed);
  }

  /** Dying while you play (survival.md §16.6): a ghost where you fell. Talks end; your things stay yours. */
  private becomeGhost(playerId: string, cause: GhostCause): void {
    const me = this.live.get(playerId);
    if (!me || this.ghosts.isGhost(playerId)) return;
    const now = this.clock.now();
    for (const r of this.residents.values()) this.finish(r, playerId, now);
    // Three lives (Azia): this death costs one; the last one is final, with no ghost.
    const life = loseLife(this.livesLeft(playerId));
    this.sql.tx(() => {
      this.ghosts.die(playerId, cause, me);
      this.sql.run('UPDATE players SET lives_left = ? WHERE id = ?', life.livesLeft, playerId);
    });
    this.log({ ev: 'died', player: playerId, cause, livesLeft: life.livesLeft }); // ids only; names in /admin/deaths
    if (life.final) return this.finalDeath(playerId);
    this.sendGhost(playerId);
    me.dirty = true; // the shimmer goes out with the next snap
  }

  /** Lives left (three to start; survival.md §16.6). */
  livesLeft(playerId: string): number {
    return (
      this.sql.one<{ n: number }>('SELECT lives_left AS n FROM players WHERE id = ?', playerId)?.n ?? LIVES
    );
  }

  /** Died for good (survival.md §16.6). */
  private dead(playerId: string): boolean {
    return !!this.sql.one<{ d: number | null }>('SELECT died_at AS d FROM players WHERE id = ?', playerId)?.d;
  }

  private notAlive(playerId: string): boolean {
    return this.ghosts.isGhost(playerId) || this.dead(playerId);
  }

  /**
   * This life is over (survival.md §16.6; Azia, 2026-12-16). The settler stays as a row, so everything the NPCs know of
   * them stays: they remember someone who died. Tent, things and skills go; open promises lapse; a memorial tree starts
   * where they fell. The player begins again as a new person (beginAgain).
   */
  private finalDeath(playerId: string): void {
    if (this.dead(playerId)) return;
    const now = this.clock.now();
    const g = this.ghosts.of(playerId);
    const at = g ?? this.live.get(playerId);
    const name =
      this.sql.one<{ name: string }>('SELECT name FROM players WHERE id = ?', playerId)?.name ?? 'someone';
    const place = at ? nearestPlace(at) : null;
    // Who knew them: a bond, or a talk together.
    const knew = new Set(
      this.sql
        .all<{ npc: string }>(
          `SELECT npc_id AS npc FROM bonds WHERE other_kind = 'player' AND other_id = ?
           UNION SELECT p2.who AS npc FROM episode_people p1 JOIN episode_people p2
             ON p2.episode_id = p1.episode_id AND p2.kind = 'npc' WHERE p1.kind = 'player' AND p1.who = ?`,
          playerId,
          playerId,
        )
        .map((r) => r.npc),
    );
    this.sql.tx(() => {
      this.ghosts.final(playerId);
      this.sql.run('UPDATE players SET died_at = ? WHERE id = ?', now, playerId);
      this.sql.run('DELETE FROM camps WHERE player_id = ?', playerId);
      // Things and skills go; a faint hunch of their mushroom knowledge waits here for the new person (Azia, rebirth).
      const fg = survivalContent().fungi ?? noFungi();
      const old = this.survival.get(playerId);
      this.survival.save(
        playerId,
        { ...newPlayer(), fungi: fungiAfterFinalDeath(old.fungi, fg.species, survivalContent().defs) },
        now,
      );
      this.sql.run("DELETE FROM deals WHERE player_id = ? AND status IN ('open', 'late')", playerId);
      if (at)
        this.sql.run(
          'INSERT INTO memorials (id, player_id, name, x, z, died_at) VALUES (?, ?, ?, ?, ?, ?)',
          `tree_${playerId}`,
          playerId,
          name,
          at.x,
          at.z,
          now,
        );
      // They remember (Azia): a lasting memory for everyone who knew them, about nobody in particular so it can come
      // up anywhere (grief, stories). A name that isn't plainly a name is passed as an untrusted record (§15).
      for (const r of this.residents.values())
        if (knew.has(r.npc.id))
          r.mind.remember(
            'thought',
            `${name} died${place ? ` near ${place}` : ''}. A tree is growing where they fell.`,
            9,
            null,
            !plainName(name),
          );
    });
    this.refreshTents();
    this.log({ ev: 'final_death', player: playerId });
    const me = this.live.get(playerId);
    if (me) me.dirty = true; // gone from everyone's view
    this.sendFinal(playerId);
    this.outbox.unsequenced(null, { type: 'camps', camps: this.camps.all() });
    this.outbox.unsequenced(null, { type: 'memorials', memorials: this.memorials() });
  }

  /**
   * Between lives, the new person (survival.md §16.6; shared/settler.ts): a new row with a new id for this account, so
   * nothing of the old life carries over, and the old settler stays as the one who died, remembered. True if made: the
   * platform then closes the socket (4004) and the client comes back as the new person.
   */
  rebirth(playerId: string, msg: Extract<ClientMessage, { type: 'rebirth' }>): boolean {
    const refuse = (reason: 'not_between' | 'bad_settler' | 'name_taken') => {
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'rebirth_refused',
        replyTo: msg.msgId,
        reason,
      });
      return false;
    };
    const old = this.sql.one<{ email: string; name: string; died_at: number | null }>(
      'SELECT email, name, died_at FROM players WHERE id = ?',
      playerId,
    );
    if (!old?.died_at) return refuse('not_between');
    const p = parseSettler(msg.settler);
    if (!p.ok || !this.arrivalAllows(p.settler)) return refuse('bad_settler');
    const name = p.settler.name.replace(/\s+/g, ' ').trim();
    const taken =
      name.toLowerCase() === old.name.toLowerCase() ||
      !!this.sql.one(
        'SELECT 1 AS x FROM players WHERE died_at IS NULL AND lower(name) = lower(?) AND id != ?',
        name,
        playerId,
      );
    if (taken) return refuse('name_taken');
    const now = this.clock.now();
    const id = `p_${now.toString(36)}${this.rng.int(2 ** 30).toString(36)}`;
    this.sql.tx(() => {
      this.sql.run(
        "UPDATE players SET archived_email = email, email = 'laid-to-rest:' || id WHERE id = ?",
        playerId,
      );
      this.sql.run(
        'INSERT INTO players (id, email, name, x, y, z, rot_y, created_at, last_seen, settler) VALUES (?, ?, ?, ?, 0, ?, 0, ?, ?, ?)',
        id,
        old.email,
        name,
        ARRIVAL.x - 1 + this.rng.next() * 2,
        ARRIVAL.z - 1 + this.rng.next() * 2,
        now,
        now,
        JSON.stringify(p.settler),
      );
      // The faint hunch the last life left (finalDeath): the new person starts from it.
      // updated_at = now: the new person isn't caught up over the days between lives (they arrive fed).
      this.sql.run(
        'UPDATE survival_players SET player_id = ?, updated_at = ? WHERE player_id = ?',
        id,
        now,
        playerId,
      );
      // [DEFAULT, Azia to confirm] A new life gets the same ready home (no lessons).
      this.giveHome(id, p.settler.look.tent);
    });
    this.log({ ev: 'reborn', player: playerId, as: id });
    this.homeUp(id);
    this.outbox.unsequenced(playerId, { type: 'reborn', replyTo: msg.msgId, playerId: id });
    return true;
  }

  /** The tutorial card, when this settler has one, and what they've been asked for. */
  private sendLesson(playerId: string): void {
    const lesson = this.lessons.view(playerId);
    if (lesson) this.outbox.unsequenced(playerId, { type: 'lesson', lesson });
    if (this.requests.open(playerId).length || this.requests.givenTo(playerId).length)
      this.sendRequests(playerId);
  }

  private sendRequests(playerId: string): void {
    this.outbox.unsequenced(playerId, {
      type: 'requests',
      open: this.requests.open(playerId),
      together: this.requests.givenTo(playerId),
    });
  }

  private lessonStep(playerId: string, e: LessonEvent): void {
    const had = this.lessons.get(playerId);
    if (!had) return;
    const lesson = this.lessons.apply(playerId, e);
    if (lesson !== undefined) this.outbox.unsequenced(playerId, { type: 'lesson', lesson });
    const now = this.lessons.get(playerId);
    if (!now || now === had) return;
    this.lessonGrow(playerId);
    if (this.lessons.get(playerId)?.spots !== had.spots) this.sendFungi(playerId);
    // The frog's last word heard (not skipped): two townsfolk go to each other, for them to happen upon.
    if (had.step === 'farewell' && now.step === 'done' && e.kind === 'report') this.meetUp(playerId);
  }

  /** Put their tutorial mushrooms in the ground when a step needs them: private to them, so never picked bare. */
  private lessonGrow(playerId: string): void {
    const s = this.lessons.get(playerId);
    const me = this.live.get(playerId);
    if (!s || !me) return;
    const at = (id: string, species: string, p: { x: number; z: number }): LessonSpot => ({
      id,
      species,
      x: p.x,
      z: p.z,
    });
    if (s.step === 'pick' && !s.spots.length) {
      const her = this.npcPose('simone');
      const feet = { x: (me.x + her.x) / 2, z: (me.z + her.z) / 2 };
      this.lessonStep(playerId, { kind: 'grew', spots: [at('lesson-demo', LESSONS.demoSpecies, feet)] });
    }
    if (s.step !== 'pair') return;
    this.requests.ask('simone', playerId, LESSONS.pairSpecies, 1);
    this.sendRequests(playerId);
    const there = s.spots.filter((x) => x.species === LESSONS.pairSpecies);
    const need = 2 - s.pair - there.length;
    if (need <= 0) return;
    const spots: LessonSpot[] = [];
    for (const { key: i, ...p } of pairCandidates(me)) {
      if (spots.length >= need) break;
      if (!groundOk(p.x, p.z, 0.3) || !isOpen(p.x, p.z, 0.3, this.solid)) continue;
      if ([...there, ...spots].some((o) => distance2d(o, p) < 3)) continue;
      spots.push(at(`lesson-pair-${this.clock.now()}-${i}`, LESSONS.pairSpecies, p));
    }
    if (spots.length) this.lessonStep(playerId, { kind: 'grew', spots });
  }

  /** How many of the pair they carry. */
  private pairCarried(playerId: string): number {
    return this.survival.bagCounts(playerId)[LESSONS.pairSpecies] ?? 0;
  }

  /** Pick one of their own tutorial mushrooms. */
  private lessonPick(playerId: string, msgId: string, spotId: string): void {
    const spot = this.lessons.get(playerId)?.spots.find((x) => x.id === spotId);
    const me = this.live.get(playerId);
    if (!spot || !me) return this.refuse(playerId, msgId, 'no such spot');
    if (distance2d(me, spot) > LESSONS.pickM) return this.refuse(playerId, msgId, 'too far');
    const items = [{ item: spot.species, qty: 1 }];
    const r = this.survival.exchange(playerId, [], items, () => {}); // act() has the msgId already
    if ('error' in r) return this.refuse(playerId, msgId, 'your bag is full');
    this.sendBody(playerId, r.player);
    this.outbox.unsequenced(playerId, {
      type: 'survival',
      replyTo: msgId,
      events: [{ kind: 'found', items }],
    });
    this.lessonStep(playerId, { kind: 'picked', spotId, pair: this.pairCarried(playerId) });
  }

  /** Give an NPC what they asked for (A → Offer): once, for nothing in return. */
  offer(playerId: string, m: Extract<ClientMessage, { type: 'offer' }>): void {
    const me = this.live.get(playerId);
    if (!me || this.notAlive(playerId)) return;
    if (this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, m.msgId))
      return this.sendRequests(playerId);
    const asked = this.requests.open(playerId).find((r) => r.npcId === m.npcId && r.item === m.item);
    if (!asked) return this.refuse(playerId, m.msgId, 'they haven’t asked for that');
    if (distance2d(me, this.npcPose(m.npcId)) > REACH_M) return this.refuse(playerId, m.msgId, 'too far');
    if (this.lessons.get(playerId)?.step === 'pair') return this.refuse(playerId, m.msgId, 'find both first');
    const r = this.survival.exchange(playerId, [{ item: asked.item, qty: asked.qty }], [], () => {
      this.requests.fulfil(m.npcId, playerId, m.item);
      this.sql.run(
        "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
        playerId,
        m.msgId,
        this.clock.now(),
      );
    });
    if ('error' in r) return this.refuse(playerId, m.msgId, 'you don’t have it');
    this.sendBody(playerId, r.player);
    this.outbox.unsequenced(playerId, {
      type: 'npcLines',
      replyTo: m.msgId,
      npcId: m.npcId,
      lines: [V1_LINES.simone.thanks, V1_LINES.simone.suggest],
    });
    this.sendRequests(playerId);
    this.lessonStep(playerId, { kind: 'offered' });
  }

  /** "Take mushrooms together": the scene isn't designed yet, so one line and nothing used [DEFAULT]. */
  together(playerId: string, m: Extract<ClientMessage, { type: 'together' }>): void {
    const me = this.live.get(playerId);
    if (!me || !this.requests.givenTo(playerId).includes(m.npcId)) return;
    if (distance2d(me, this.npcPose(m.npcId)) > REACH_M) return this.refuse(playerId, m.msgId, 'too far');
    this.outbox.unsequenced(playerId, {
      type: 'npcLines',
      replyTo: m.msgId,
      npcId: m.npcId,
      lines: [V1_LINES.simone.together],
    });
  }

  /** The move lesson: from accepted moves only (the server's poses, not the client's word). */
  private lessonMoved(playerId: string, from: Pose, to: Pose): void {
    if (this.lessons.get(playerId)?.step !== 'move') return;
    const d = to.rotY - from.rotY;
    // Forward is -(sin yaw, cos yaw) (src/core); left turns yaw up.
    const forwardM = -(to.x - from.x) * Math.sin(to.rotY) - (to.z - from.z) * Math.cos(to.rotY);
    this.lessonStep(playerId, { kind: 'moved', forwardM, turnRad: Math.atan2(Math.sin(d), Math.cos(d)) });
  }

  lessonReport(playerId: string, m: Extract<ClientMessage, { type: 'lessonReport' }>): void {
    if (this.live.has(playerId)) this.lessonStep(playerId, { kind: 'report', step: m.step, what: m.what });
  }

  lessonSkip(playerId: string): void {
    if (this.live.has(playerId)) this.lessonStep(playerId, { kind: 'skip' });
  }

  /** In the tutorial: nobody else walks up to welcome them meanwhile. */
  private learning(playerId: string): boolean {
    const step = this.lessons.get(playerId)?.step;
    return step !== undefined && step !== 'done';
  }

  /** Simone in the tutorial: notices them, walks over, and stands with them while they learn. */
  private lessonTick(now: number): void {
    const simone = this.residents.get('simone');
    if (!simone) return;
    for (const [playerId, p] of this.live) {
      const step = this.lessons.get(playerId)?.step;
      if (step === undefined || this.notAlive(playerId)) continue;
      const e = this.errands.get('simone');
      const mine = e?.kind === 'visit' && e.playerId === playerId && e.leg === 'out' ? e : undefined;
      const gap = distance2d(p, this.npcPose('simone'));
      if (step !== 'findSimone' && !WITH_SIMONE.has(step)) {
        if (mine) this.endVisit(mine, now, 'done');
        continue;
      }
      if (step === 'findSimone' && gap <= LESSONS.meetM) {
        this.lessonStep(playerId, { kind: 'met' });
        continue;
      }
      // Waiting while they search, or offering: she stays where she is.
      if (step === 'pair' || step === 'offer') continue;
      // Come over (or keep up). Busy with someone else: she finishes first, and this tries again.
      if (step === 'findSimone' && !mine && gap > LESSONS.noticeM) continue;
      if (e && !mine) continue;
      if (simone.conv.with(now) || this.bedside.sittingWith('simone') || this.typingHold.has('simone'))
        continue;
      if (gap <= (mine ? LESSONS.followM : LESSONS.meetM)) continue;
      if (mine && now - mine.startedAt < LESSONS.followEveryMs) continue;
      this.planVisit(simone, playerId, p, now, mine);
      if (step === 'findSimone') this.lessonStep(playerId, { kind: 'noticed' });
    }
  }

  /** Two free townsfolk walk to each other and talk, as the town does on its own; nothing to do but watch. */
  private meetUp(playerId: string): void {
    const me = this.live.get(playerId);
    const now = this.clock.now();
    if (!me) return;
    const free = [...this.residents.values()].filter(
      (r) =>
        !r.conv.row().busy_with &&
        !this.errands.get(r.npc.id) &&
        !this.typingHold.has(r.npc.id) &&
        !this.bedside.sittingWith(r.npc.id),
    );
    const pairs = free.flatMap((a, i) =>
      free.slice(i + 1).map((b) => {
        const [pa, pb] = [this.npcPose(a.npc.id), this.npcPose(b.npc.id)];
        const mid = { x: (pa.x + pb.x) / 2, z: (pa.z + pb.z) / 2 };
        return { a, b, pa, pb, mid, far: distance2d(pa, pb) + distance2d(mid, me) };
      }),
    );
    const pick = pairs.sort((x, y) => x.far - y.far)[0];
    if (!pick) return;
    const len = distance2d(pick.pa, pick.pb) || 1;
    const half = { x: ((pick.pa.x - pick.pb.x) / len) * 0.8, z: ((pick.pa.z - pick.pb.z) / len) * 0.8 };
    const spotA = standClear({ x: pick.mid.x + half.x, z: pick.mid.z + half.z }, pick.pb);
    const spotB = standClear({ x: pick.mid.x - half.x, z: pick.mid.z - half.z }, pick.pa);
    for (const [r, partner, from, seat, face] of [
      [pick.a, pick.b, pick.pa, spotA, spotB],
      [pick.b, pick.a, pick.pb, spotB, spotA],
    ] as const) {
      const e = setOut(
        {
          npcId: r.npc.id,
          kind: 'meet',
          with: partner.npc.id,
          since: now,
          leg: 'out',
          speedMps: ERRAND.speedMps,
          seat,
          face,
          pausedRoute: r.conv.pauseRoute(now),
        },
        from,
        seat,
        COLLIDERS,
        now,
      );
      this.errands.put(e);
      this.errandSeen.set(r.npc.id, errandState(e, now));
    }
    this.routeChangedNow();
  }

  /** An NPC agreed, in its reply, to walk with this settler (or to stop). Only one that's free does. */
  private startGo(npcId: string, playerId: string, go: Go): void {
    const r = this.residents.get(npcId);
    const me = this.live.get(playerId);
    const had = this.errands.get(npcId);
    const walking = had && (had.kind === 'follow' || had.kind === 'lead') && had.playerId === playerId;
    if (!r || !me || this.notAlive(playerId)) return;
    if (go.mode === 'stop') {
      if (walking) this.releaseNpc(npcId);
      return;
    }
    // Busy with a board, a visit, a meeting, someone else's walk or a bedside: it stays put.
    if ((had && !walking && had.leg !== 'home') || this.bedside.sittingWith(npcId)) return;
    const now = this.clock.now();
    let to: { x: number; z: number } | undefined = me;
    if (go.mode === 'lead')
      to = go.place === 'their-tent' ? this.camps.of(playerId)?.tent : placeById(go.place);
    if (!to) return;
    const from = this.npcPose(npcId);
    const spot = standClear(standPoint(from, to, go.mode === 'follow' ? KNIFE_VISIT.standOffM : 1.5), me);
    this.walkWith(
      {
        npcId,
        kind: go.mode,
        playerId,
        since: now,
        ...(go.mode === 'lead' && { place: go.place }),
        leg: 'out',
        speedMps: ERRAND.speedMps,
        seat: spot,
        face: { x: to.x, z: to.z },
        pausedRoute: had ? had.pausedRoute : r.conv.pauseRoute(now),
      },
      from,
      now,
    );
    this.log({
      ev: 'walk',
      npc: npcId,
      player: playerId,
      mode: go.mode,
      ...(go.mode === 'lead' && { place: go.place }),
    });
  }

  private walkWith(e: Omit<Errand, 'path' | 'startedAt' | 'arriveAt'>, from: Pose, now: number): void {
    const next = setOut(e, from, e.seat, COLLIDERS, now);
    this.errands.put(next);
    this.errandSeen.set(e.npcId, errandState(next, now));
    this.routeChangedNow();
  }

  /** Walks under way: over when they're left behind or it's gone on long enough; a follow keeps up. */
  private walkTick(now: number): void {
    for (const e of this.errands.all()) {
      if ((e.kind !== 'follow' && e.kind !== 'lead') || e.leg !== 'out') continue;
      const me = e.playerId === undefined ? undefined : this.live.get(e.playerId);
      const at = this.npcPose(e.npcId);
      const gap = me ? distance2d(me, at) : Infinity;
      const long = now - (e.since ?? now) > WALK.maxMs;
      const there = e.kind === 'lead' && now - e.arriveAt > WALK.waitMs;
      if (!me || this.notAlive(e.playerId as string) || long || there || gap > WALK.loseM) {
        this.releaseNpc(e.npcId);
        continue;
      }
      if (e.kind !== 'follow' || gap <= WALK.followM || now - e.startedAt < WALK.everyMs) continue;
      const seat = standClear(standPoint(at, me, KNIFE_VISIT.standOffM), me);
      this.walkWith({ ...e, seat, face: { x: me.x, z: me.z } }, at, now);
    }
  }

  /** A meeting: when both have arrived they talk; a while later they go their ways. */
  private meetTick(now: number): void {
    for (const e of this.errands.all()) {
      if (e.kind !== 'meet' || e.leg !== 'out') continue;
      const other = e.with === undefined ? null : this.errands.get(e.with);
      const together = other?.kind === 'meet' && other.leg === 'out' && other.with === e.npcId;
      if (!together || now - (e.talkedAt ?? e.since ?? now) > (e.talkedAt ? MEET.talkMs : MEET.giveUpMs)) {
        this.releaseNpc(e.npcId);
        continue;
      }
      if (e.talkedAt || e.npcId > other.npcId || now < e.arriveAt || now < other.arriveAt) continue;
      this.errands.put({ ...e, talkedAt: now });
      this.errands.put({ ...other, talkedAt: now });
      const pick = { a: e.npcId, b: other.npcId, reason: 'catch-up' as const, nearPlayers: true, at: now };
      this.jobs.enqueue('npcTalk', pick satisfies TalkJob, {
        priority: NpcTalks.priority(pick),
        dedupeKey: `talk:${pick.a}|${pick.b}:${now}`,
      });
    }
  }

  private arrivalAllows(settler: SettlerDraft): boolean {
    return !this.d.newArrival || newArrivalProblems(settler).length === 0;
  }

  /**
   * A new arrival's home (first-session brief): the best ready-made site still free gets their tent, standing at once,
   * and they stand by its door facing their frog. Its garden stays reserved (reservedGardens). Call inside the
   * transaction that makes the settler. No site left: they keep their tent kit and pitch it themselves.
   */
  private giveHome(playerId: string, tent: { shape: string; canvas: string }): void {
    if (!this.d.newArrival) return;
    const camps = this.camps.occupied();
    const memorials = this.sql.all<{ x: number; z: number }>('SELECT x, z FROM memorials');
    const reserved = reservedGardens(TENT_SITES, camps);
    const reach = tentReach(TENT_RULES, tent.shape);
    const free = (s: TentSite) =>
      camps.every(
        (c) =>
          Math.hypot(c.x - s.garden.x, c.z - s.garden.z) >= DREAMSEED.radius + tentReach(TENT_RULES, c.shape),
      ) &&
      memorials.every(
        (m) => Math.hypot(m.x - s.garden.x, m.z - s.garden.z) >= DREAMSEED.radius + TENTS.memorialClear,
      ) &&
      reserved.every((g) => Math.hypot(g.x - s.x, g.z - s.z) >= g.r + reach) &&
      canPitch({
        at: s,
        shape: tent.shape,
        playerId,
        camps,
        places: PLACES,
        memorials,
        rules: TENT_RULES,
        colliders: COLLIDERS,
      });
    const site = TENT_SITES.find(free);
    if (!site) return this.log({ ev: 'no_tent_site', player: playerId });
    this.camps.stand(playerId, { x: site.x, z: site.z, shape: tent.shape, colour: tent.canvas });
    const pose = arrivalPose(site, tent.shape);
    this.sql.run(
      'UPDATE players SET x = ?, y = ?, z = ?, rot_y = ? WHERE id = ?',
      pose.x,
      heightAt(pose.x, pose.z),
      pose.z,
      pose.rotY,
      playerId,
    );
  }

  /** Where a new arrival's home puts them, for `settled`. */
  private homePose(playerId: string): { pose?: Pose } {
    const tent = this.d.newArrival ? this.camps.of(playerId)?.tent : undefined;
    if (!tent) return {};
    const at = arrivalPose(tent, tent.shape);
    return { pose: { x: at.x, y: heightAt(at.x, at.z), z: at.z, rotY: at.rotY } };
  }

  /** After the transaction: the tent is solid and seen by everyone, and its owner is at its door. */
  private homeUp(playerId: string): void {
    const { pose } = this.homePose(playerId);
    if (!pose) return;
    const me = this.live.get(playerId);
    if (me) this.live.set(playerId, { ...me, ...pose, atMs: this.clock.now(), dirty: false });
    this.refreshTents();
    this.outbox.unsequenced(null, { type: 'camps', camps: this.camps.all() });
  }

  private readonly settledCache = new Map<string, boolean>();

  /** A new account (made since first-settler was on), alive, with no settler yet. Cached; `settle` clears it. */
  needsSettler(playerId: string): boolean {
    if (!this.d.firstSettler) return false;
    const known = this.settledCache.get(playerId);
    if (known !== undefined) return !known;
    const since = Number(getMeta(this.sql, 'settle_since') ?? Infinity);
    const row = this.sql.one<{ settler: string | null; died_at: number | null; created_at: number }>(
      'SELECT settler, died_at, created_at FROM players WHERE id = ?',
      playerId,
    );
    const needs = !!row && row.settler === null && row.died_at === null && row.created_at >= since;
    this.settledCache.set(playerId, !needs);
    return needs;
  }

  /** A local test account (bots, e2e) skips creation: the default look under the name it came with. */
  defaultSettler(playerId: string): void {
    if (!this.needsSettler(playerId)) return;
    const row = this.sql.one<{ name: string }>('SELECT name FROM players WHERE id = ?', playerId);
    this.sql.run(
      'UPDATE players SET settler = ? WHERE id = ?',
      JSON.stringify({ name: row?.name ?? '', look: defaultLook(), default: true }),
      playerId,
    );
    this.settledCache.set(playerId, true);
  }

  /**
   * What a player waiting for their first settler may send: `ok`, `drop` (moves: they wait at the arrival bank) or
   * `refuse` (told `settle_first`). Everyone else: always `ok`.
   */
  gate(playerId: string, type: ClientMessage['type']): 'ok' | 'drop' | 'refuse' {
    if (!this.needsSettler(playerId)) return 'ok';
    if (type === 'move') return 'drop';
    return ['hello', 'ping', 'settle', 'noticesSeen', 'bugReport', 'typing'].includes(type) ? 'ok' : 'refuse';
  }

  /**
   * A new account's first settler (settler creation, shared/settler.ts): their name and look on the same row, the same
   * person. A retry of the same message gets the same answer.
   */
  settle(playerId: string, msg: Extract<ClientMessage, { type: 'settle' }>): void {
    const refuse = (reason: 'bad_settler' | 'name_taken' | 'already_settled') =>
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'settle_refused',
        replyTo: msg.msgId,
        reason,
      });
    const row = this.sql.one<{ name: string }>('SELECT name FROM players WHERE id = ?', playerId);
    if (!row) return;
    const settled = () =>
      this.outbox.unsequenced(playerId, {
        type: 'settled',
        replyTo: msg.msgId,
        playerId,
        name: row.name,
        ...this.lookOrNone(playerId),
        ...this.homePose(playerId),
      });
    if (
      this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, msg.msgId)
    )
      return settled();
    if (!this.needsSettler(playerId)) return refuse('already_settled');
    const p = parseSettler(msg.settler);
    if (!p.ok || !this.arrivalAllows(p.settler)) return refuse('bad_settler');
    const name = p.settler.name.replace(/\s+/g, ' ').trim();
    if (
      this.sql.one(
        'SELECT 1 AS x FROM players WHERE died_at IS NULL AND lower(name) = lower(?) AND id != ?',
        name,
        playerId,
      )
    )
      return refuse('name_taken');
    const now = this.clock.now();
    this.sql.tx(() => {
      this.sql.run(
        'UPDATE players SET name = ?, settler = ? WHERE id = ?',
        name,
        JSON.stringify(p.settler),
        playerId,
      );
      this.sql.run(
        "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
        playerId,
        msg.msgId,
        now,
      );
      // With the settler in one transaction: two arriving together can't be given the same site.
      this.giveHome(playerId, p.settler.look.tent);
      if (this.d.newArrival) this.lessons.start(playerId, !this.camps.of(playerId));
    });
    this.settledCache.set(playerId, true);
    this.looks.delete(playerId);
    row.name = name;
    const me = this.live.get(playerId);
    if (me) me.name = name;
    this.log({ ev: 'settled', player: playerId });
    this.homeUp(playerId);
    settled();
    this.sendLesson(playerId);
    const mine = this.snapshot({ looks: true }).players.find((x) => x.id === playerId);
    if (mine) this.outbox.reliable(null, { type: 'joined', player: mine }, now, playerId);
  }

  /** The final card's facts: the life that ended and where its tree stands. */
  private sendFinal(playerId: string): void {
    const tree = this.sql.one<{ name: string; x: number; z: number; died_at: number }>(
      'SELECT name, x, z, died_at FROM memorials WHERE player_id = ?',
      playerId,
    );
    this.outbox.unsequenced(playerId, {
      type: 'ghost',
      state: 'final',
      ...(tree && { name: tree.name, diedAt: tree.died_at, at: { x: tree.x, z: tree.z } }),
    });
  }

  private memorials(): Extract<ServerMessage, { type: 'memorials' }>['memorials'] {
    const now = this.clock.now();
    // The shape is the dead life's own settler record (memorials.player_id is that life): a life's record is never
    // written after it dies, so this is the shape at death. A deleted account's tree has no record: the drifter's.
    return this.sql
      .all<{ id: string; name: string; x: number; z: number; died_at: number; settler: string | null }>(
        'SELECT m.id, m.name, m.x, m.z, m.died_at, p.settler FROM memorials m LEFT JOIN players p ON p.id = m.player_id ORDER BY m.died_at',
      )
      .map((m) => ({
        id: m.id,
        name: m.name,
        x: m.x,
        z: m.z,
        diedAt: m.died_at,
        growth: memorialGrowth(m.died_at, now),
        shape: memorialShape(m.settler),
      }));
  }

  private sendGhost(
    playerId: string,
    practice?: { step: string; stepUp: boolean; progress: number },
    replyTo?: string,
  ): void {
    const g = this.ghosts.of(playerId);
    if (!g) return;
    const now = this.clock.now();
    const clock = { diedAt: g.died_at, spentMs: g.spent_ms, onlineSince: g.online_since };
    this.outbox.unsequenced(playerId, {
      type: 'ghost',
      state: 'ghost',
      cause: g.cause,
      diedAt: g.died_at,
      msLeft: this.ghosts.timeLeft(g),
      lastDay: onLastDay(clock, now),
      livesLeft: this.livesLeft(playerId),
      ...(practice && {
        step: practice.step as 'touch' | 'nudge' | 'hold' | 'use' | 'embodied',
        stepUp: practice.stepUp,
        progress: practice.progress,
      }),
      ...(replyTo && { replyTo }),
    });
  }

  /** A ghost reaches for something: embodiment practice (rate-limited in the rule). Embodied: back to life. */
  private reach(playerId: string, msgId: string): void {
    const r = this.ghosts.practise(playerId);
    if (!r) return this.refuse(playerId, msgId, 'nothing to practise');
    if (r.step === 'embodied') return this.returnToLife(playerId, msgId);
    this.sendGhost(playerId, r, msgId);
  }

  /** Back in your body (survival.md §16.6): where you stand, weak and hungry, each skill down a fifth. */
  private returnToLife(playerId: string, msgId: string): void {
    const now = this.clock.now();
    this.sql.tx(() => {
      const p = this.survival.get(playerId);
      this.survival.save(
        playerId,
        {
          ...p,
          needs: { hunger: GHOST.returnHunger },
          skills: loseSkills(p.skills, now, GHOST.skillLoss),
        },
        now,
      );
      this.ghosts.returned(playerId);
    });
    this.log({ ev: 'returned', player: playerId });
    const me = this.live.get(playerId);
    if (me) me.dirty = true;
    this.outbox.unsequenced(playerId, { type: 'ghost', state: 'returned', replyTo: msgId });
    this.sendBody(playerId, this.survival.get(playerId));
  }

  /** The scene's talk closed (or never started): unfed, they leave the food by your bed with a word. */
  private endBedside(r: Resident, playerId: string): void {
    const visit = this.bedside.open(playerId);
    if (!visit || visit.npc_id !== r.npc.id) return;
    if (visit.fed_at === null) {
      const leave = r.npc.cast.bedside?.leave ?? BEDSIDE_PLACEHOLDER.leave;
      this.outbox.reliable(
        playerId,
        {
          type: 'npcSay',
          npcId: r.npc.id,
          toPlayerId: playerId,
          replyTo: `bedside:${visit.started_at}`,
          text: leave,
          fallback: true,
          care: false,
        },
        this.clock.now(),
      );
      this.feed(playerId, r.npc.id);
    }
    this.bedside.end(playerId);
    this.walkHome(r, { x: visit.seat_x, z: visit.seat_z }); // from the bedside, never a snap back to its route
    r.mind.remember(
      'thought',
      `Sat with ${this.live.get(playerId)?.name ?? 'a settler'} while they were very ill.`,
      6,
      playerId,
      false,
    );
  }

  private sendBody(playerId: string, p: PlayerSurvival): void {
    // Unnamed mushrooms go out as what they look like, never their item names (docs/design/drafts/mushrooms.md).
    const labels = inventoryLabels(p.bag.items, p.fungi, survivalContent().fungi ?? noFungi());
    this.outbox.unsequenced(playerId, {
      type: 'inventory',
      ...p.bag,
      ...(Object.keys(labels).length > 0 && { labels }),
    });
    const now = this.clock.now();
    const weakSince = this.weakSince(playerId);
    this.outbox.unsequenced(playerId, {
      type: 'needs',
      hunger: p.needs.hunger,
      stomach: hungerBand(p.needs.hunger),
      ...(weakSince !== null && {
        weak: {
          recovery: recovery(weakSince, now),
          speed: BEDSIDE.weakSpeed,
          endsAt: weakSince + BEDSIDE.weakMs,
        },
      }),
    });
  }

  /** Online players get hungry (survival.md §16.3); the body is sent when the band changes. */
  private hungerTick(now: number): void {
    if (now - Number(getMeta(this.sql, 'hunger_at') ?? 0) < SURVIVAL_TICK_MS) return;
    setMeta(this.sql, 'hunger_at', String(now));
    // Ghosts whose window ran out, online or away: this life is over (survival.md §16.6).
    for (const g of this.ghosts.expired()) this.finalDeath(g.player_id);
    // Mushrooms come and go with the hour (night ones, dawn ones): everyone's spots, once an hour.
    const hourKey = `${hollowTime(now).dayKey}T${hollowTime(now).hour}`;
    const newHour = getMeta(this.sql, 'fungi_hour') !== hourKey;
    if (newHour) {
      setMeta(this.sql, 'fungi_hour', hourKey);
      // The mycelium: a species' season opening starts a flush; what's over is dropped.
      const fg = survivalContent().fungi ?? noFungi();
      this.survival.updateMycelium((m, t) => tidy(seasonFlushes(m, fg, t), fg, t));
    }
    for (const playerId of new Set(this.d.tx.connected())) {
      if (newHour && this.live.has(playerId) && !this.notAlive(playerId)) {
        this.sendFungi(playerId);
        this.sendWeather(playerId);
      }
      if (!this.live.has(playerId) || this.notAlive(playerId)) continue; // a ghost doesn't hunger
      if (!this.features.hunger) continue;
      const r = this.survival.tick(playerId);
      if (r.changed)
        this.outbox.unsequenced(playerId, { type: 'needs', hunger: r.player.needs.hunger, stomach: r.band });
      if (r.died) this.becomeGhost(playerId, 'starved'); // survival.md §16.6: not dead, a ghost
    }
  }

  /** A survival action (eat, drop, pantry). Rules are backend2's (src/sim/survival.ts); a retry resends the state. */
  act(playerId: string, msg: Extract<ClientMessage, { type: 'act' }>): void {
    if (!this.live.has(playerId)) return;
    const needs = ({ eat: 'cooking', cook: 'cooking', hunt: 'hunting' } as const)[msg.action.type as 'eat'];
    if (needs && !this.features[needs]) return this.refuse(playerId, msg.msgId, 'not now');
    const now = this.clock.now();
    const seen = this.sql.tx(() => {
      if (
        this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, msg.msgId)
      )
        return true;
      this.sql.run(
        "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
        playerId,
        msg.msgId,
        now,
      );
      return false;
    });
    if (seen) {
      // Already done: resend the state, and answer the msgId so the client stops retrying.
      this.sendBody(playerId, this.survival.get(playerId));
      this.outbox.unsequenced(playerId, { type: 'survival', replyTo: msg.msgId, events: [] });
      return;
    }
    const a = msg.action;
    // A ghost can't hold or use anything (survival.md §16.6); reaching for things is how they practise.
    if (this.dead(playerId)) return this.refuse(playerId, msg.msgId, 'this life is over');
    if (a.type === 'reach') return this.reach(playerId, msg.msgId);
    if (this.ghosts.isGhost(playerId)) return this.refuse(playerId, msg.msgId, GHOST_REFUSAL);
    if (a.type === 'use') return this.useMushroom(playerId, msg.msgId, a.slot);
    if (a.type === 'tell') return this.tellFact(playerId, msg.msgId, a);
    if (a.type === 'pitch') return this.pitch(playerId, msg.msgId, a);
    if (a.type === 'sleep') return this.sleep(playerId, msg.msgId);
    if (a.type === 'hunt') return this.hunt(playerId, msg.msgId, a.creatureId);
    if (a.type === 'pick' && a.spotId.startsWith('lesson-'))
      return this.lessonPick(playerId, msg.msgId, a.spotId);
    // The pantry is in the tent: you have to be at your standing tent to use it.
    if ((a.type === 'pantryPut' || a.type === 'pantryTake') && !this.atOwnTent(playerId))
      return this.refuse(playerId, msg.msgId, 'not at your tent');
    if (a.type === 'pick') {
      const spot = (survivalContent().fungi ?? noFungi()).spots.find((s) => s.id === a.spotId);
      const me = this.live.get(playerId);
      // Unplaced and reef spots aren't shown, so they can't be reached either.
      if (!spot?.at || spot.at.world !== 'land' || !me)
        return this.refuse(playerId, msg.msgId, 'no such spot');
      if (distance2d(me, spot.at) > FUNGI.pickM) return this.refuse(playerId, msg.msgId, 'too far');
    }
    if (a.type === 'cook') {
      const fire = this.fireNear(playerId);
      if (fire !== true) return this.refuse(playerId, msg.msgId, fire);
    }
    const r = this.survival.act(playerId, msg.msgId, a, undefined, {
      adult: this.adult(),
      conditions: this.conditionsFor(playerId),
    });
    if ('error' in r) return this.refuse(playerId, msg.msgId, r.error);
    this.sendBody(playerId, r.player);
    this.outbox.unsequenced(playerId, { type: 'survival', replyTo: msg.msgId, events: r.events });
    // Every pick changes a patch's cap count (and a bare one dims its links): everyone who can see it is told.
    if (a.type === 'pick') {
      this.sendFungiAll();
      this.guideAfterPick(playerId, a.spotId);
    }
    if (a.type === 'pick' || a.type === 'drop')
      this.lessonStep(playerId, { kind: 'picked', pair: this.pairCarried(playerId) });
    // A lethal meal (the bluewart): a ghost, as starving is (survival.md §16.6).
    if (r.events.some((e) => e.kind === 'ate' && e.died)) this.becomeGhost(playerId, 'poisoned');
  }

  /** The effect this player is under now, if any. */
  private effectOf(playerId: string, now: number): EffectDef | undefined {
    const row = this.sql.one<{ effect: string; ends: number }>(
      'SELECT effect, ends FROM player_effects WHERE player_id = ?',
      playerId,
    );
    return row && row.ends > now ? EFFECTS.byId.get(row.effect) : undefined;
  }

  /** What `effect` says about someone: the visible part to everyone, the line only to them. */
  private effectMessage(playerId: string, def: EffectDef, endsAt: number, toSelf: boolean): ServerPayload {
    const prims: Record<string, number | string | boolean> = {};
    for (const [k, v] of Object.entries(def))
      if (!['id', 'name', 'seconds', 'line', 'visible'].includes(k))
        prims[k] = v as number | string | boolean;
    return {
      type: 'effect',
      playerId,
      effect: def.id,
      endsAt,
      ...(toSelf && { line: def.line }),
      prims,
    };
  }

  /** NPCs close enough saw it: each remembers it, and owes the settler a line the next time they meet. */
  private npcsSaw(
    playerId: string,
    def: EffectDef,
    species: string,
    at: { x: number; z: number },
    now: number,
    msgId: string,
  ): void {
    if (!def.witness) return;
    const sight = def.witness;
    const near = [...this.residents.values()].filter(
      (r) => !this.errands.get(r.npc.id) && distance2d(at, this.npcPose(r.npc.id)) <= WITNESS.rangeM,
    );
    if (!near.length) return;
    const owed = this.witness.saw(
      {
        id: `fx:${playerId}:${msgId}`,
        playerId,
        effect: def.id,
        species,
        place: nearestPlace(at),
        x: at.x,
        z: at.z,
      },
      near.map((r) => ({ npcId: r.npc.id })),
      sight,
    );
    for (const r of near) {
      if (!owed.includes(r.npc.id)) continue;
      this.memory.recordEpisode({
        kind: 'sight',
        startedAt: now,
        endedAt: now,
        place: nearestPlace(at),
        people: [this.npcPerson(r.npc), this.playerPerson(playerId)],
        summary: sightSummary(sight),
        topics: ['mushroom'],
        notable: 1,
        taint: false,
      });
    }
  }

  /** Your field guide, to you only. */
  private sendGuide(playerId: string): void {
    const fg = survivalContent().fungi ?? noFungi();
    const defs = survivalContent().defs;
    const k = this.survival.get(playerId).fungi;
    const entries = guideView(
      GUIDE,
      this.guide.rows(playerId),
      this.guide.facts(playerId),
      (id) => {
        const f = fg.species.get(id);
        return f && { label: f.unknown, name: defs.get(f.item)?.name ?? f.unknown };
      },
      (id) => !!k?.known.includes(id),
      (id) => EFFECTS.byId.get(id)?.line,
      (id) =>
        this.sql.one<{ name: string }>('SELECT name FROM players WHERE id = ?', id)?.name ??
        this.residents.get(id)?.npc.name,
    );
    this.outbox.unsequenced(playerId, { type: 'guide', entries });
  }

  /** You picked one: it's found, and where and when go in the guide as what you saw. */
  private guideAfterPick(playerId: string, spotId: string): void {
    const spot = (survivalContent().fungi ?? noFungi()).spots.find((s) => s.id === spotId);
    if (!spot) return;
    const now = this.clock.now();
    this.guide.found(playerId, spot.species, now);
    this.tips.followed(playerId, spot.species, now);
    this.guide.learn(playerId, spot.species, factId('place', spot.place), 'observation', now);
    this.guide.learn(playerId, spot.species, factId('time', hollowTime(now).phase), 'observation', now);
    this.sendGuide(playerId);
  }

  /** Tell a settler near you a fact you know (plan B2): within range, a few an hour, only what's in your guide. */
  private tellFact(
    playerId: string,
    msgId: string,
    a: { toPlayerId: string; species: string; fact: string },
  ): void {
    const now = this.clock.now();
    const me = this.live.get(playerId);
    const you = this.live.get(a.toPlayerId);
    if (!me || !you || a.toPlayerId === playerId || this.notAlive(a.toPlayerId))
      return this.refuse(playerId, msgId, 'they are not here');
    if (distance2d(me, you) > GUIDE.tell.rangeM) return this.refuse(playerId, msgId, 'too far to tell them');
    if (!this.guide.confirmed(playerId, a.species, a.fact))
      return this.refuse(playerId, msgId, 'you have not found that out yourself');
    if (this.guide.toldSince(playerId, now - 3_600_000) >= GUIDE.tell.perHour)
      return this.refuse(playerId, msgId, 'you have told enough for now');
    if (this.guide.told(a.toPlayerId, playerId, a.species, a.fact, now)) this.sendGuide(a.toPlayerId);
    this.outbox.unsequenced(playerId, { type: 'survival', replyTo: msgId, events: [] });
  }

  /** On arrival: your own effect, and the visible ones on others. */
  private sendEffects(playerId: string): void {
    const now = this.clock.now();
    const rows = this.sql.all<{ player_id: string; effect: string; ends: number }>(
      'SELECT player_id, effect, ends FROM player_effects WHERE ends > ?',
      now,
    );
    for (const r of rows) {
      const def = EFFECTS.byId.get(r.effect);
      if (!def || (r.player_id !== playerId && !def.visible)) continue;
      if (r.player_id !== playerId && !this.live.has(r.player_id)) continue;
      this.outbox.unsequenced(
        playerId,
        this.effectMessage(r.player_id, def, r.ends, r.player_id === playerId),
      );
    }
  }

  /**
   * Use a mushroom on yourself (plan B1): one is used up, an effect from its list (seeded by the message, so a retry
   * is the same) lasts a few minutes. One at a time. Never on anyone else. No hunger, no poison here: that is eating.
   */
  private useMushroom(playerId: string, msgId: string, slot: number): void {
    const now = this.clock.now();
    const stack = this.survival.get(playerId).bag.items[slot];
    if (!stack || !EFFECTS.uses.has(stack.item)) return this.refuse(playerId, msgId, 'nothing happens');
    if (this.effectOf(playerId, now)) return this.refuse(playerId, msgId, 'it is still working');
    const def = pickEffect(EFFECTS, stack.item, createRng(`${playerId}:${msgId}:use`));
    if (!def) return this.refuse(playerId, msgId, 'nothing happens');
    const r = this.survival.act(playerId, msgId, { type: 'use', slot });
    if ('error' in r) return this.refuse(playerId, msgId, r.error);
    const endsAt = now + def.seconds * 1000;
    const me = this.live.get(playerId);
    this.sql.run(
      'INSERT OR REPLACE INTO player_effects (player_id, effect, species, started, ends, place) VALUES (?, ?, ?, ?, ?, ?)',
      playerId,
      def.id,
      stack.item,
      now,
      endsAt,
      me ? nearestPlace(me) : null,
    );
    this.sendBody(playerId, r.player);
    this.outbox.unsequenced(playerId, { type: 'survival', replyTo: msgId, events: r.events });
    this.outbox.unsequenced(playerId, this.effectMessage(playerId, def, endsAt, true));
    const sp = (survivalContent().fungi ?? noFungi()).byItem.get(stack.item);
    if (sp) {
      this.guide.found(playerId, sp.id, now);
      this.guide.learn(playerId, sp.id, factId('effect', def.id), 'experiment', now);
      this.sendGuide(playerId);
    }
    if (def.visible && def.witness && me) this.npcsSaw(playerId, def, stack.item, me, now, msgId);
    if (def.visible)
      for (const other of new Set(this.d.tx.connected()))
        if (other !== playerId && this.live.has(other))
          this.outbox.unsequenced(other, this.effectMessage(playerId, def, endsAt, false));
  }

  /** Adult content: everyone in the hollow is an adult (adults only, Azia, 2026-12-16; new accounts need the 18+
   *  answer, TownCore.connect). Kept as one place in case that ever changes. */
  private adult(): boolean {
    return true;
  }

  /** Mushrooms in this player's bag that Hank hasn't named for them. */
  private unnamed(playerId: string): Set<string> {
    const p = this.survival.get(playerId);
    return unnamedItems(p.bag.items, p.fungi, survivalContent().fungi ?? noFungi());
  }

  /** What the weather, the mycelium and the company around say about mushrooms, for this player (plan B3). */
  private conditionsFor(playerId: string): Conditions {
    const now = this.clock.now();
    const fg = survivalContent().fungi ?? noFungi();
    const m = this.survival.mycelium();
    return {
      rain: weatherAt(now).wet,
      flushing: (species) => !!flushOf(m, fg, species, now),
      peopleNear: (at, metres) =>
        [...this.live.entries()].some(
          ([id, p]) => id !== playerId && !this.notAlive(id) && Math.hypot(p.x - at.x, p.z - at.z) <= metres,
        ),
    };
  }

  /** Whose voice you have blocked (shown only to you). */
  private sendVoiceBlocks(playerId: string): void {
    this.outbox.unsequenced(playerId, { type: 'voiceBlocks', blocked: this.voice.blocks(playerId) });
  }

  /** Block or unblock someone's voice (plan A4). Both directions, until you undo it. */
  voiceBlock(playerId: string, msg: Extract<ClientMessage, { type: 'voiceBlock' }>): void {
    if (!this.voice.on || !this.live.has(playerId)) return;
    if (this.voice.block(playerId, msg.playerId, msg.blocked)) this.sendVoiceBlocks(playerId);
  }

  /** The weather, to one player (the client may draw rain from it). */
  private sendWeather(playerId: string): void {
    const w = weatherAt(this.clock.now());
    this.outbox.unsequenced(playerId, { type: 'weather', raining: w.raining, wet: w.wet });
  }

  /** The mushroom spots this player sees now (`fungi`). */
  private sendFungi(playerId: string): void {
    const p = this.survival.get(playerId);
    const m = this.survival.mycelium();
    const now = this.clock.now();
    const fg = survivalContent().fungi ?? noFungi();
    const refills = this.survival.refills();
    const spots = spotsFor(
      fg,
      now,
      { adult: this.adult(), knowledge: p.fungi },
      survivalContent().defs,
      (id) => this.survival.ready(id),
      this.conditionsFor(playerId),
      (id, f) => ({ ...spotState(m, fg, id, now), caps: capsNow(m, fg, f, id, refills, now) }),
    );
    for (const s of this.lessons.get(playerId)?.spots ?? []) {
      const f = fg.species.get(s.species);
      if (!f) continue;
      spots.push({
        id: s.id,
        species: f.id,
        at: { x: s.x, z: s.z },
        label: labelFor(f, p.fungi, survivalContent().defs),
        caps: 1,
        ...(f.lit && { lit: litNow(f, now) }),
      });
    }
    this.outbox.unsequenced(playerId, { type: 'fungi', spots });
  }

  private sendFungiAll(): void {
    for (const id of new Set(this.d.tx.connected()))
      if (this.live.has(id) && !this.notAlive(id)) this.sendFungi(id);
  }

  /**
   * Hank's trusted, code-made notes for a talk turn (§15; no names, no ids): they carry mushrooms they can't name;
   * they've been stripping patches (once a day, marked as given).
   */
  private hankMushroomNote(playerId: string): { mushrooms?: string } {
    const now = this.clock.now();
    const notes: string[] = [];
    if (this.unnamed(playerId).size > 0) notes.push(UNNAMED_LINE);
    if (noteDue(this.survival.get(playerId).fungi, now)) {
      notes.push(OVERPICK_NOTE);
      this.survival.learn(playerId, (k) => ({ known: [], hunch: {}, ...k, notedAt: now }));
    }
    return notes.length ? { mushrooms: notes.join(' ') } : {};
  }

  /** Recent asks per player (for Hank's "a whole sack" line): times in ms, memory only. */
  private readonly asks = new Map<string, number[]>();

  /**
   * "What is this?" (docs/design/drafts/mushrooms.md): show Hank a mushroom you carry. He names it if he knows you
   * well enough (src/sim/fungi.ts hankNames), in characters' banked words; no AI. Past a couple of asks in a few
   * minutes he says it's a whole sack and names nothing.
   */
  ask(playerId: string, msg: Extract<ClientMessage, { type: 'ask' }>): void {
    const me = this.live.get(playerId);
    if (!me) return;
    if (this.notAlive(playerId)) return this.refuse(playerId, msg.msgId, GHOST_REFUSAL);
    if (!this.residents.has(msg.npcId) || distance2d(me, this.npcPose(msg.npcId)) > WORLD.talkRange)
      return void this.outbox.unsequenced(playerId, { type: 'error', code: 'too_far', replyTo: msg.msgId });
    const p = this.survival.get(playerId);
    if (!p.bag.items.some((s) => s.item === msg.itemId))
      return this.refuse(playerId, msg.msgId, "you're not carrying that");
    const now = this.clock.now();
    const recent = (this.asks.get(playerId) ?? []).filter((t) => now - t < FUNGI.ask.windowMs);
    recent.push(now);
    this.asks.set(playerId, recent);
    const fg = survivalContent().fungi ?? noFungi();
    const f = fg.byItem.get(msg.itemId);
    let outcome: AskOutcome;
    if (!f) outcome = { kind: 'notMushroom' };
    else if (recent.length > FUNGI.ask.max) outcome = { kind: 'sack' };
    else {
      const friendship = this.memory.bond('hank', { kind: 'player', id: playerId });
      const r = hankNames(p.fungi, f, friendship);
      if (r.named) {
        const player = this.survival.learn(playerId, () => r.knowledge);
        this.sendBody(playerId, player);
        this.sendFungi(playerId);
        this.sendGuide(playerId);
        this.log({ ev: 'hank_named', player: playerId, species: f.id });
      }
      outcome = r.named ? { kind: 'named', species: f.id } : { kind: 'notYet', species: f.id };
    }
    const rng = createRng(`${playerId}:${msg.msgId}`);
    const lines = hankFungiLines();
    let text = hankLine(lines, outcome, !this.adult(), rng.next());
    // The mycelium (one extra at most): he noticed you stripping patches; or this kind is resting near here; or a
    // flush of it is on, and where it began.
    if (f && outcome.kind !== 'sack') {
      const k = this.survival.get(playerId).fungi;
      const due = overpickDue(k, now);
      const m = this.survival.mycelium();
      const flush = flushOf(m, fg, f.id, now);
      const origin = flush && fg.spots.find((s) => s.id === flush.origin)?.at;
      const resting = fg.spots.some(
        (s) =>
          s.species === f.id &&
          s.at?.world === 'land' &&
          stressLevel(m, s.id, now) > 0 &&
          distance2d(me, s.at) <= fg.network.linkM,
      );
      if (due) {
        text += ` ${hankExtra(lines, due, rng.next())}`;
        this.survival.learn(playerId, (cur) => ({ known: [], hunch: {}, ...cur, toldAt: now }));
      } else if (resting) text += ` ${hankExtra(lines, 'recovering', rng.next())}`;
      else if (flush && origin)
        text += ` ${hankExtra(lines, 'flush', rng.next(), {
          place: placeWord(origin, PLACES),
          days: daysWord(now - flush.startedAt),
        })}`;
    }
    this.outbox.reliable(
      playerId,
      {
        type: 'npcSay',
        npcId: 'hank',
        toPlayerId: playerId,
        replyTo: msg.msgId,
        text,
        fallback: false,
        care: false,
      },
      now,
    );
  }

  /**
   * A deal from the deal card (agreements.md §21.3, §21.7): rules in src/sim/deals.ts, storage in DealStore. Face to
   * face only: an NPC who has walked off (or a player across the map) is out of range. A retried msgId resends the
   * player's agreements and nothing else.
   */
  /**
   * A chess action (docs/design/chess.md). A retried msgId does nothing (a move is never played twice); a refusal is
   * `error chess_refused` with the reason.
   */
  chess(playerId: string, msg: Extract<ClientMessage, { type: 'chess' }>): void {
    const now = this.clock.now();
    const fresh = this.sql.tx(() => {
      if (
        this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, msg.msgId)
      )
        return false;
      this.sql.run(
        "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
        playerId,
        msg.msgId,
        now,
      );
      return true;
    });
    if (!fresh) return;
    if (this.d.chess === false) {
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'chess_refused',
        replyTo: msg.msgId,
        reason: 'busy',
      });
      return;
    }
    const r = this.chessTable.act(playerId, msg.action);
    if (!r.ok)
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'chess_refused',
        replyTo: msg.msgId,
        reason: r.reason,
      });
  }

  deal(playerId: string, msg: Extract<ClientMessage, { type: 'deal' }>): void {
    if (!this.features.deals) return this.refuse(playerId, msg.msgId, 'not now');
    this.dealAt.set(playerId, this.clock.now());
    const me = this.live.get(playerId);
    if (!me) return;
    const now = this.clock.now();
    const a = msg.action;
    // agree and settle bind, so a retry (same msgId after a reconnect) is answered from what's stored and never applied
    // twice; if the first try changed nothing, it runs. offer and wares only ask: no record needed.
    if (a.type === 'agree' || a.type === 'settle') {
      const seen = this.sql.tx(() => {
        if (
          this.sql.one(
            'SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?',
            playerId,
            msg.msgId,
          )
        )
          return true;
        this.sql.run(
          "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
          playerId,
          msg.msgId,
          now,
        );
        return false;
      });
      const again = seen
        ? this.deals.replay(playerId, a.type === 'agree' ? { type: 'agree', msgId: msg.msgId } : a)
        : null;
      if (again) {
        this.outbox.unsequenced(playerId, {
          type: 'dealDone',
          replyTo: msg.msgId,
          deal: again.deal,
          ...(again.outcome && { outcome: again.outcome }),
          line: again.line,
        });
        return this.sendAgreements(playerId);
      }
    }
    const npcId =
      a.type === 'settle'
        ? (this.deals.deal(a.dealId)?.npcId ?? '')
        : a.type === 'wares'
          ? a.npcId
          : a.terms.npcId;
    const card = (terms: DealTerms, why: Refusal | null, line: string) =>
      this.outbox.unsequenced(playerId, {
        type: 'dealCard',
        replyTo: msg.msgId,
        terms,
        ok: !why,
        ...(why && { why }),
        line,
      });
    const near = this.residents.has(npcId) && distance2d(me, this.npcPose(npcId)) <= DEALS.rangeM;
    if (a.type === 'wares') {
      if (!this.deals.deals(npcId) || !near)
        return this.refuse(playerId, msg.msgId, this.deals.line(npcId, near ? 'bad_terms' : 'out_of_range'));
      return this.outbox.unsequenced(playerId, {
        type: 'dealWares',
        replyTo: msg.msgId,
        npcId,
        ...this.deals.shelf(npcId),
      });
    }
    if (a.type !== 'settle') {
      if (!this.deals.deals(npcId)) return card(a.terms, 'bad_terms', this.deals.line(npcId, 'bad_terms'));
      if (!near) return card(a.terms, 'out_of_range', this.deals.line(npcId, 'out_of_range'));
      if (a.type === 'offer') {
        const why = this.deals.check(playerId, a.terms, this.survival.bagCounts(playerId));
        return card(a.terms, why, this.deals.line(npcId, why ?? 'accept'));
      }
      const r = this.deals.agree(playerId, msg.msgId, a.terms, this.survival);
      if ('why' in r) return card(a.terms, r.why, r.line);
      this.sendBody(playerId, r.player);
      this.outbox.unsequenced(playerId, { type: 'dealDone', replyTo: msg.msgId, deal: r.deal, line: r.line });
      return this.sendAgreements(playerId);
    }
    if (!near) return this.refuse(playerId, msg.msgId, this.deals.line(npcId, 'out_of_range'));
    const r = this.deals.settle(playerId, a.dealId, this.survival);
    if ('why' in r) return this.refuse(playerId, msg.msgId, r.line);
    this.sendBody(playerId, r.player);
    this.outbox.unsequenced(playerId, {
      type: 'dealDone',
      replyTo: msg.msgId,
      deal: r.deal,
      outcome: r.outcome,
      line: r.line,
    });
    this.sendAgreements(playerId);
  }

  /** A deal suggested in the talk (phase B): checked in code, then the card opens pre-filled; nothing binds. */
  private suggestDeal(playerId: string, npcId: string, p: DealProposal): void {
    this.dealAt.set(playerId, this.clock.now());
    // Never while someone lies near death with a visitor feeding them (bedside, survival.md §16.6; §16.10 in tone).
    if (this.bedside.open(playerId))
      return this.log({ ev: 'deal_suggestion_bedside', npc: npcId, player: playerId });
    const s = this.deals.deals(npcId)
      ? this.deals.suggest(playerId, npcId, p, this.survival.bagCounts(playerId))
      : null;
    if (!s) return this.log({ ev: 'deal_suggestion_dropped', npc: npcId, player: playerId });
    this.outbox.unsequenced(playerId, {
      type: 'dealSuggest',
      npcId,
      terms: s.terms,
      ok: !s.why,
      ...(s.why && { why: s.why }),
      line: s.line,
    });
  }

  /** The player's open, late and broken deals ("Promises", the frog); `events` when a due date came near or passed. */
  private sendAgreements(
    playerId: string,
    events?: { dealId: string; kind: 'remind' | 'late' | 'broken' }[],
  ): void {
    this.outbox.unsequenced(playerId, {
      type: 'agreements',
      deals: this.deals.agreements(playerId).slice(-32),
      ...(events?.length && { events }),
    });
  }

  /** Due dates on the tick: online players hear about theirs now; the rest see them in "Promises" on arrival. */
  private dealTick(): void {
    if (!this.features.deals) return; // open promises wait: nobody is marked for breaking one they can't keep
    const events = this.deals.tick();
    const online = new Set(this.d.tx.connected());
    const by = new Map<string, { dealId: string; kind: 'remind' | 'late' | 'broken' }[]>();
    for (const e of events) {
      if (!online.has(e.playerId)) continue;
      by.set(e.playerId, [...(by.get(e.playerId) ?? []), { dealId: e.dealId, kind: e.kind }]);
    }
    for (const [playerId, evs] of by) this.sendAgreements(playerId, evs);
  }

  /**
   * At a fire you can cook on: within reach of one of the town's fire places, or (once unlocked; off for now, Azia
   * 2026-12-16) at your own standing tent (§16.2:
   * the tent is for cooking). Else the refusal, which says where the nearest town fire is (a new settler's tent only
   * stands at dawn, so their first meal is cooked there).
   */
  private fireNear(playerId: string): true | string {
    const me = this.live.get(playerId);
    const fires = PLACES.filter((p) => p.kind === 'fire');
    if (me && fires.some((f) => distance2d(me, f) <= COOKING.reachM)) return true;
    if ((this.d.tentFire?.(playerId) ?? COOKING.tentFire) && this.atOwnTent(playerId)) return true;
    const fire = me ? [...fires].sort((a, b) => distance2d(me, a) - distance2d(me, b))[0] : fires[0];
    if (!fire) return 'no fire here';
    // the Upper Years' bottle homes aren't how settlers find the fire (props, bottle homes)
    const by = PLACES.filter((p) => p.kind !== 'fire' && p.kind !== 'home' && p.id !== 'arrival').sort(
      (a, b) => distance2d(fire, a) - distance2d(fire, b),
    )[0];
    // Inside a sentence: "The cooking fire" reads "the town's cooking fire", "The ancient hall" "the ancient hall".
    const what = fire.name.replace(/^The /, '');
    const near = by?.name.replace(/^The /, 'the ');
    return near ? `no fire here. The town's ${what} is by ${near}` : `no fire here. Try the town's ${what}`;
  }

  /** Inside the claim circle of your own standing tent. */
  private atOwnTent(playerId: string): boolean {
    const tent = this.camps.of(playerId)?.tent;
    const me = this.live.get(playerId);
    return !!tent && !!me && atCamp(tent, me, TENT_RULES);
  }

  /** Pitch here (survival.md §16.2): a claim now, standing at the next dawn. Needs a tent kit (it isn't used up). */
  private pitch(
    playerId: string,
    msgId: string,
    a: { x: number; z: number; shape: string; colour: string },
  ): void {
    const me = this.live.get(playerId);
    if (!me) return;
    const ok = () => this.outbox.unsequenced(playerId, { type: 'survival', replyTo: msgId, events: [] });
    // One spot each, claimed or standing: moving camp isn't in v1. A resend of the pitch that made it is still a yes.
    const had = this.camps.of(playerId);
    if (had) {
      const t = had.claim ?? had.tent;
      const same = t && t.x === a.x && t.z === a.z && t.shape === a.shape && t.colour === a.colour;
      return same ? ok() : this.refuse(playerId, msgId, 'you already have a tent spot');
    }
    if (this.survival.carries(playerId, 'tent-kit') === 0)
      return this.refuse(playerId, msgId, 'you need a tent kit');
    // You pitch where you stand (give or take the claim circle), not across the map.
    if (Math.hypot(a.x - me.x, a.z - me.z) > TENT_RULES.claimRadius * 2)
      return this.refuse(playerId, msgId, 'stand where you want it');
    const problem = pitchProblem({
      at: a,
      shape: a.shape,
      playerId,
      camps: this.camps.occupied(),
      places: PLACES,
      memorials: this.sql.all<{ x: number; z: number }>('SELECT x, z FROM memorials'),
      reserved: reservedGardens(TENT_SITES, this.camps.occupied()),
      rules: TENT_RULES,
      colliders: COLLIDERS,
    });
    if (problem) return this.refuse(playerId, msgId, problem);
    this.camps.claim(playerId, { x: a.x, z: a.z, shape: a.shape, colour: a.colour });
    this.log({ ev: 'pitched', player: playerId, x: Math.round(a.x), z: Math.round(a.z) });
    ok();
    this.outbox.unsequenced(null, { type: 'camps', camps: this.camps.all() });
  }

  /**
   * Sleep in your tent (survival.md §16.2): the safe way to log off. Everything is saved, you're put to bed inside, and
   * you wake there next time. A ghost can't (refused in act()).
   */
  private sleep(playerId: string, msgId: string): void {
    // Before your tent stands (it goes up at dawn), you sleep under the stars at your claim: the same log-off and
    // save, without the tent's comforts (pantry). [DEFAULT, Azia to confirm]
    const underStars = !this.atOwnTent(playerId) && this.atOwnClaim(playerId);
    if (!this.atOwnTent(playerId) && !underStars)
      return this.refuse(playerId, msgId, 'sleep in your own tent');
    this.survival.tick(playerId);
    this.putToBed(playerId);
    this.outbox.unsequenced(playerId, {
      type: 'slept',
      replyTo: msgId,
      ...(underStars && { underStars: true }),
    });
  }

  /** Inside the circle of your own claim that hasn't stood yet. */
  private atOwnClaim(playerId: string): boolean {
    const claim = this.camps.of(playerId)?.claim;
    const me = this.live.get(playerId);
    return !!claim && !!me && atCamp(claim, me, TENT_RULES);
  }

  /**
   * Tents are solid to everyone but ghosts, their owner included (Azia): rebuild the boxes when tents go up or come
   * down, and send the residents round them. Routes keep their timing; only the paths change.
   */
  private refreshTents(notify = true): void {
    this.solid = this.solids();
    for (const r of this.residents.values())
      r.conv.reroute(this.routesOf(r.npc.id, r.npc.cast.spots, this.solid), notify);
  }

  /** What walks go round: the world's colliders, settlers' tents, and the cast's tents standing (props' #414: Bernardo's
   *  always, another's once its NPC lives here; `arriving` counts as here already). */
  private solids(arriving?: string): Collider[] {
    const tents = this.camps.all().flatMap((c) => (c.tent ? [c.tent] : []));
    const here = [...(this.residents?.keys() ?? []), ...(arriving ? [arriving] : [])];
    return [...COLLIDERS, ...tentColliders(tents, TENT_RULES.shapes), ...npcTentColliders(here)];
  }

  /** An NPC's routes round these colliders, reusing its legs that nothing new can touch. */
  private routesOf(npcId: string, spots: readonly XZ[], colliders: readonly Collider[]): Routes {
    let cache = this.legCaches.get(npcId);
    if (!cache) this.legCaches.set(npcId, (cache = newLegCache()));
    return planRoutes(spots, colliders, NPC_RADIUS, cache);
  }

  /** Waking in your tent: you step out of the door, facing out, so the walls don't hold you in. */
  private wakeAtDoor(playerId: string): void {
    const asleep = this.sql.one<{ asleep_at: number | null }>(
      'SELECT asleep_at FROM players WHERE id = ?',
      playerId,
    );
    const tent = this.camps.of(playerId)?.tent;
    const cur = this.live.get(playerId);
    if (!asleep?.asleep_at || !tent || !cur || this.ghosts.isGhost(playerId)) return;
    const door = doorPose(tent, TENT_RULES.shapes, PLAYER_RADIUS);
    const y = heightAt(door.x, door.z); // feet on the ground, inside the tent's height band
    this.live.set(playerId, { ...cur, ...door, y, atMs: this.clock.now(), dirty: true });
    this.sql.run(
      'UPDATE players SET x = ?, y = ?, z = ?, rot_y = ? WHERE id = ?',
      door.x,
      y,
      door.z,
      door.rotY,
      playerId,
    );
  }

  /** Into the tent and asleep: the pose moves to the bedroll, and asleep_at marks it. No tent standing: nothing. */
  private putToBed(playerId: string): boolean {
    const camp = this.camps.of(playerId);
    const tent = camp?.tent;
    const cur = this.live.get(playerId);
    // No tent yet: on the ground at the middle of your claim (under the stars).
    const pose = tent
      ? (() => {
          // On the bedroll, turned the way the tent faces (src/core/tents.ts, as the game draws it).
          const bed = bedPose(tent, TENT_RULES.shapes);
          return { ...bed, y: heightAt(bed.x, bed.z) };
        })()
      : camp?.claim
        ? { x: camp.claim.x, y: 0, z: camp.claim.z, rotY: cur?.rotY ?? 0 }
        : null;
    if (!pose) return false;
    const now = this.clock.now();
    if (cur) this.live.set(playerId, { ...cur, ...pose, atMs: now, dirty: true });
    this.sql.run(
      'UPDATE players SET x = ?, y = ?, z = ?, rot_y = ?, asleep_at = ?, last_seen = ? WHERE id = ?',
      pose.x,
      pose.y,
      pose.z,
      pose.rotY,
      now,
      now,
      playerId,
    );
    return true;
  }

  /** Hunt a creature out near you (survival.md §16.4). It vanishes for everyone and you get its meat: nothing gory. */
  private hunt(playerId: string, msgId: string, creatureId: string): void {
    const me = this.live.get(playerId);
    if (!me) return;
    const { result, gone } = this.wildlife.hunt(playerId, msgId, creatureId, me, this.survival);
    if ('error' in result) return this.refuse(playerId, msgId, result.error);
    this.sendBody(playerId, result.player);
    this.outbox.unsequenced(playerId, { type: 'survival', replyTo: msgId, events: result.events });
    if (gone) this.outbox.reliable(null, { type: 'gone', gone: [gone] }, this.clock.now());
    // A creature fell here: the ground may flush (the mycelium). Hunts are the only deaths with a place for now.
    const fg = survivalContent().fungi ?? noFungi();
    const now = this.clock.now();
    const after = this.survival.updateMycelium((m, t) => creatureFell(m, fg, me, t));
    if (after?.flushes.some((f) => f.cause === 'creature' && f.startedAt === now)) {
      this.log({ ev: 'flush', cause: 'creature', player: playerId });
      this.sendFungiAll();
    }
  }

  /** Online players where they stand, for the creatures. */
  private creaturePlayers(): PlayerPos[] {
    const online = new Set(this.d.tx.connected());
    const now = this.clock.now();
    return [...this.live.entries()]
      .filter(([id]) => online.has(id) && !this.notAlive(id)) // creatures don't notice ghosts or the dead
      .map(([id, p]) => ({
        id,
        x: p.x,
        z: p.z,
        speed: now - p.atMs > CREATURES.stillAfterMs ? 0 : (p.speed ?? 0),
      }));
  }

  /**
   * Creatures come out near players and move (at most once a second; the tick forces it). Losses go to everyone,
   * reliably; between ticks each player gets the changed paths near them.
   */
  private creatureStep(force: boolean): void {
    const players = this.creaturePlayers();
    const r = this.wildlife.move(players, force);
    if (!r) return;
    const now = this.clock.now();
    if (r.gone.length) this.outbox.reliable(null, { type: 'gone', gone: r.gone }, now);
    if (force || !r.changed.length) return;
    for (const p of players) {
      const creatures = this.wildlife.near(p.id, p, r.changed);
      if (creatures.length) this.outbox.unsequenced(p.id, { type: 'creatures', serverTime: now, creatures });
    }
  }

  /** A player's own snapshot: everyone, plus every creature out near them. (Broadcast snapshots leave `creatures`
   *  out: no change.) */
  private snapFor(playerId: string, now: number): Extract<ServerPayload, { type: 'snap' }> {
    const me = this.live.get(playerId);
    return {
      type: 'snap',
      tick: this.tickNo(now),
      ...this.snapshot(),
      serverTime: now,
      creatures: me ? this.wildlife.near(playerId, me) : [],
    };
  }

  private refuse(playerId: string, msgId: string, reason: string): void {
    this.outbox.unsequenced(playerId, {
      type: 'error',
      code: 'act_refused',
      replyTo: msgId,
      reason: reason.slice(0, 120),
    });
  }

  /** The welcome gift this NPC owes this player now, if any (survival.md §16.7; never near a care turn, §16.10). */
  private giftFor(npc: Npc, playerId: string, now: number): string | null {
    const lastCare = this.sql.one<{ t: number | null }>(
      'SELECT MAX(at) AS t FROM wellbeing_alerts WHERE player_id = ?',
      playerId,
    )?.t;
    return giftDue({
      npcId: npc.id,
      has: (item) => this.survival.carries(playerId, item) > 0,
      given: (item) => this.survival.given(npc.id, playerId, item),
      lastCareAt: lastCare ?? null,
      caringNow: (this.care.get(playerId)?.length ?? 0) > 0,
      now,
    });
  }

  /**
   * A report to the wishing well (specs/trials.md §2). Private: only the reporter hears back, and nothing in the
   * world changes. A retry of the same message gets the same answer.
   */
  report(playerId: string, msg: Extract<ClientMessage, { type: 'report' }>): void {
    const me = this.live.get(playerId);
    if (!me) return;
    const now = this.clock.now();
    const done = () => this.outbox.unsequenced(playerId, { type: 'reportDone', replyTo: msg.msgId });
    const seen = this.sql.one<{ status: string }>(
      'SELECT status FROM idempotency WHERE player_id = ? AND msg_id = ?',
      playerId,
      msg.msgId,
    );
    if (seen) return done();
    const them = this.live.get(msg.playerId);
    const where = [
      { playerId, x: me.x, z: me.z },
      ...(them ? [{ playerId: msg.playerId, x: them.x, z: them.z }] : []),
    ];
    const camps = this.sql
      .all<{ player_id: string; x: number; z: number; claimed_at: number }>(
        'SELECT player_id, x, z, claimed_at FROM camps WHERE player_id IN (?, ?) AND claimed_at >= ?',
        playerId,
        msg.playerId,
        now - REPORTS.snapshotMs,
      )
      .map((c) => ({ playerId: c.player_id, x: c.x, z: c.z, at: c.claimed_at }));
    const voice = this.voice
      .timeline([playerId, msg.playerId], now - REPORTS.snapshotMs)
      .filter((e) => e.kind !== 'block')
      .map((e) => {
        const other = e.playerId === playerId ? msg.playerId : playerId;
        const heard = (e.detail as { heard?: string[] } | undefined)?.heard;
        return {
          at: e.at,
          playerId: e.playerId,
          kind: e.kind,
          ...(e.kind === 'talk' && { heardOther: !!heard?.includes(other) }),
        };
      });
    const r = this.reports.report(playerId, msg.playerId, msg.reason, where, camps, voice);
    if ('error' in r) {
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'report_refused',
        replyTo: msg.msgId,
        reason: r.error,
      });
      return;
    }
    this.sql.run(
      "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
      playerId,
      msg.msgId,
      now,
    );
    this.log({ ev: 'report', id: r.id }); // ids only: no names, no reason (§15)
    done();
  }

  /**
   * A bug report (⚙ → Report a bug): a 'bug' petition in the well plus the report with its context; a live game files
   * it on GitHub from the alarm. Only the reporter hears back. A retry of the same message gets the same answer.
   */
  bugReport(playerId: string, msg: Extract<ClientMessage, { type: 'bugReport' }>): void {
    if (!this.live.has(playerId)) return;
    const now = this.clock.now();
    const done = () => this.outbox.unsequenced(playerId, { type: 'bugReported', replyTo: msg.msgId });
    if (
      this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, msg.msgId)
    )
      return done();
    const r = this.bugs.file(playerId, msg.text, msg.context);
    if ('error' in r) {
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'bug_refused',
        replyTo: msg.msgId,
        reason: r.error,
      });
      return;
    }
    this.sql.run(
      "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
      playerId,
      msg.msgId,
      now,
    );
    this.log({ ev: 'bug_report', id: r.id }); // ids only: never the player's words (§15)
    done();
  }

  /** The first-login notices were seen: kept per account, the highest version wins. No reply. */
  noticesSeen(playerId: string, version: number): void {
    this.sql.run(
      'UPDATE players SET notices_seen = MAX(COALESCE(notices_seen, 0), ?) WHERE id = ?',
      version,
      playerId,
    );
  }

  /**
   * Is this the right confirmation to delete this player's account? The living settler's name (case and spaces
   * ignored), or "DELETE" when there's no living settler (between lives).
   */
  deleteConfirmed(playerId: string, confirm: string): boolean {
    const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
    const me = this.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', playerId);
    if (!me) return false;
    const living = this.sql.one<{ name: string }>(
      'SELECT name FROM players WHERE email = ? AND died_at IS NULL',
      me.email,
    );
    return living ? norm(confirm) === norm(living.name) : confirm.trim() === 'DELETE';
  }

  /** The account's email, for the platform to hash before deleting it. */
  emailOf(playerId: string): string | null {
    return this.sql.one<{ email: string }>('SELECT email FROM players WHERE id = ?', playerId)?.email ?? null;
  }

  /**
   * Delete this player's account (server/core/account-delete.ts). Throws DeleteIncomplete (nothing changed) if
   * anything would still name them. The platform rebuilds the town afterwards, so no cache here outlives it.
   */
  deleteMine(playerId: string, emailHash: string): DeleteReport | null {
    const email = this.emailOf(playerId);
    if (!email) return null;
    // An NPC on its way to visit any of their lives goes home first (#397); otherwise its route stays paused for good.
    const lives = accountIds(this.sql, email);
    for (const id of lives) this.forgetPlayerErrands(id);
    const r = deleteAccount(this.sql, email, emailHash, this.clock.now());
    // No look of theirs is ever sent again (a ghost or joined entry); a memorial keeps only its tree shape.
    for (const id of lives) this.looks.delete(id);
    this.live.delete(playerId);
    this.admins.delete(playerId);
    return r;
  }

  /**
   * The journal (arcs.md §6.1, J2): offered during a conversation once it runs deep enough (journalDepth, no intimacy
   * bonus) and friendship with this NPC is at least 40. The first NPC to get there is the writing buddy, for good; it
   * says one of its offer lines right after its reply (characters' bank), and the journal arrives. Not at the bedside,
   * never on a care turn (no judgement then), and only from an NPC with a bank.
   */
  private maybeGiveJournal(r: Resident, playerId: string, msgId: string): void {
    const bank = JOURNAL_BANKS.get(r.npc.id);
    if (
      !this.journalOn ||
      !bank ||
      this.journal.buddyOf(playerId) ||
      this.notAlive(playerId) ||
      this.bedside.open(playerId)
    )
      return;
    const depth = journalDepth(this.depth.get(this.conversationKey(r.npc.id, playerId)) ?? []);
    const friendship = this.memory.bond(r.npc.id, { kind: 'player', id: playerId });
    if (!journalReady(depth, friendship) || !this.journal.give(playerId, r.npc.id)) return;
    const now = this.clock.now();
    const text = bank.offer[this.rng.int(bank.offer.length)] ?? bank.offer[0] ?? '';
    // A line like any other, so the NPC remembers giving it (and the next prompt sees it).
    insertLine(
      this.sql,
      r.npc.id,
      playerId,
      {
        id: `${msgId}:journal`,
        source: 'npc',
        speakerId: r.npc.id,
        speakerName: r.npc.name,
        kind: 'said',
        taint: false,
        flagged: false,
        text,
      },
      now,
    );
    this.outbox.reliable(
      playerId,
      {
        type: 'npcSay',
        npcId: r.npc.id,
        toPlayerId: playerId,
        replyTo: msgId,
        text,
        fallback: false,
        care: false,
      },
      now,
    );
    this.sendJournal(playerId);
    this.log({ ev: 'journal_given', npc: r.npc.id, player: playerId });
  }

  /** The journal is on (Azia turned it off for now, 2026-12-17). */
  private get journalOn(): boolean {
    return this.d.journal ?? JOURNAL.enabled;
  }

  /** Send a player their journal, whole (only ever to its owner). */
  sendJournal(playerId: string): void {
    if (!this.journalOn) return;
    const buddy = this.journal.buddyOf(playerId);
    if (buddy)
      this.journal.ensurePrompt(
        playerId,
        JOURNAL_BANKS.get(buddy),
        hollowTime(this.clock.now()).dayKey,
        this.rng.next(),
      );
    const journal = this.journal.view(playerId);
    if (journal) this.outbox.unsequenced(playerId, { type: 'journal', journal });
  }

  /** Save a journal draft. Private: never logged, never read by AI or code (arcs.md §6.1, Azia 2026-12-16). */
  journalSave(playerId: string, msg: Extract<ClientMessage, { type: 'journalSave' }>): void {
    const r = this.journalOn ? this.journal.save(playerId, msg) : { error: 'no_journal' as const };
    if ('error' in r) {
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'journal_refused',
        replyTo: msg.msgId,
        reason: r.error,
      });
      return;
    }
    this.outbox.unsequenced(playerId, {
      type: 'journalSaved',
      replyTo: msg.msgId,
      entryId: r.entryId,
      updatedAt: r.updatedAt,
    });
    this.sendJournal(playerId);
  }

  journalDelete(playerId: string, msg: Extract<ClientMessage, { type: 'journalDelete' }>): void {
    if (!this.journalOn || !this.journal.remove(playerId, msg.entryId)) {
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'journal_refused',
        replyTo: msg.msgId,
        reason: 'not_found',
      });
      return;
    }
    this.sendJournal(playerId);
  }

  /** A banned settler can't come back (specs/trials.md §2: Azia's ban). */
  isBanned(email: string): boolean {
    const p = this.sql.one<{ id: string }>('SELECT id FROM players WHERE email = ?', email);
    return !!p && this.reports.banned(p.id);
  }

  chat(playerId: string, msg: Extract<ClientMessage, { type: 'chat' }>): void {
    const me = this.live.get(playerId);
    if (!me) return;
    const now = this.clock.now();
    const fresh = this.sql.tx(() => {
      if (
        this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, msg.msgId)
      )
        return false;
      this.sql.run(
        "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
        playerId,
        msg.msgId,
        now,
      );
      return true;
    });
    if (!fresh) return;
    const mode = msg.mode ?? 'say';
    if (mode === 'say') {
      this.reports.logChat(playerId, me.x, me.z, msg.text); // kept 7 days for report snapshots, never logged
      const line = {
        type: 'chat' as const,
        fromId: playerId,
        fromName: me.name,
        mode,
        text: msg.text,
        x: me.x,
        z: me.z,
      };
      this.outbox.reliable(null, line, now);
      return this.overheard(playerId, me, msg.text, now);
    }
    this.whisper(playerId, me, msg, now);
  }

  /**
   * A whisper (multiplayer.md §12, Azia 2026-12-16): private and addressed. It reaches the one named player at any
   * distance, plus the sender's echo; no other player ever receives it. NPCs within WORLD.whisperM of either of them
   * may overhear the words (untrusted, for gossip and memory, paraphrased), unless it may state an intent (§16.10).
   */
  private whisper(
    playerId: string,
    me: { x: number; z: number; name: string },
    msg: Extract<ClientMessage, { type: 'chat' }>,
    now: number,
  ): void {
    const refuse = (reason: 'unknown_player' | 'offline' | 'not_allowed') =>
      this.outbox.unsequenced(playerId, {
        type: 'error',
        code: 'whisper_refused',
        replyTo: msg.msgId,
        reason,
      });
    if (!this.canWhisper(playerId)) return refuse('not_allowed');
    const toId = msg.to;
    if (!toId || toId === playerId) return refuse('unknown_player');
    const known = this.sql.one<{ name: string }>(
      'SELECT name FROM players WHERE id = ? AND died_at IS NULL',
      toId,
    );
    if (!known) return refuse('unknown_player');
    const them = this.live.get(toId);
    if (!them) return refuse('offline');
    this.reports.logChat(playerId, me.x, me.z, msg.text); // moderation and reports as for chat
    const line = {
      type: 'chat' as const,
      fromId: playerId,
      fromName: me.name,
      mode: 'whisper' as const,
      to: toId,
      toName: them.name,
      text: msg.text,
      x: me.x,
      z: me.z,
    };
    this.outbox.reliable(toId, line, now);
    this.outbox.reliable(playerId, line, now);
    if (mayStateIntent(msg.text)) return; // never gossip (§16.10)
    for (const id of this.residents.keys()) {
      const at = this.npcPose(id);
      const near = (p: { x: number; z: number }) => Math.hypot(at.x - p.x, at.z - p.z) <= WORLD.whisperM;
      if (near(me) || near(them))
        this.overheardWhisper({
          npcId: id,
          fromId: playerId,
          fromName: me.name,
          toName: them.name,
          text: msg.text,
        });
    }
  }

  /** Who may whisper (adults only; everyone is an adult since 2026-12-16). Same answer as welcome's `canWhisper`. */
  private canWhisper(playerId: string): boolean {
    return this.sql.one('SELECT 1 AS x FROM players WHERE id = ?', playerId) !== undefined;
  }

  /**
   * An NPC overheard a whisper: one tainted memory about the whisperer, the words kept as said. They only ever reach a
   * prompt as a nonce record (kind 'overheard', security.md §15). Paraphrase, gossip and the Forum's exclusion are
   * backend2's (agreed 2026-12-16).
   */
  private overheardWhisper(e: {
    npcId: string;
    fromId: string;
    fromName: string;
    toName: string;
    text: string;
  }): void {
    this.residents
      .get(e.npcId)
      ?.mind.remember(
        'overheard',
        `Overheard ${e.fromName} whisper to ${e.toName}: ${e.text}`,
        4,
        e.fromId,
        true,
      );
  }

  /** The player is typing to this NPC: the conversation stays open (it's theirs) and the idle clock restarts. */
  typing(playerId: string, npcId: string): void {
    const r = this.residents.get(npcId);
    if (!r) return;
    const now = this.clock.now();
    const busy = r.conv.with(now);
    // In the talk (its host, or a member of its group talk): the conversation stays open.
    if (this.inTalk(r, playerId, now)) return r.conv.touch(busy ?? playerId, now, false);
    // Their first line to a free NPC: it stops and faces them while they type, so it's still there to answer.
    const me = this.live.get(playerId);
    if (me && !this.notAlive(playerId) && this.stopForTalk(npcId, playerId, me, now)) {
      this.typingHold.set(npcId, { playerId, until: now + CONVERSATION.typingHoldMs, paused: false });
      return;
    }
    if (
      busy ||
      !me ||
      this.notAlive(playerId) ||
      this.bedside.sittingWith(npcId) ||
      this.errands.get(npcId) ||
      this.chessTable.npcBusy(npcId) ||
      distance2d(me, this.npcPose(npcId)) > WORLD.talkRange
    )
      return;
    const had = this.typingHold.get(npcId);
    const paused = had ? had.paused : r.conv.pauseRoute(now);
    this.typingHold.set(npcId, { playerId, until: now + CONVERSATION.typingHoldMs, paused });
    if (!had) {
      this.log({ ev: 'typing_hold', npc: npcId, paused });
      this.routeChangedNow();
    }
  }

  /**
   * An NPC walking home from an errand stops for someone within talk range who's typing to it or talking (PM,
   * 2026-12-17): it stands where it is, facing them, as a visit that has already arrived, so the talk holds it and,
   * once the talk is over, it walks home from there (never snapping to where its route would be). True if it stopped.
   */
  private stopForTalk(npcId: string, playerId: string, me: { x: number; z: number }, now: number): boolean {
    const e = this.errands.get(npcId);
    if (!e || e.leg !== 'home' || !this.residents.has(npcId)) return false;
    const here = errandPose(e, now);
    if (distance2d(me, here) > WORLD.talkRange) return false;
    const at = { x: here.x, z: here.z };
    this.errands.put({
      npcId,
      kind: 'visit',
      playerId,
      since: now,
      leg: 'out',
      path: [at, { ...at }],
      startedAt: now,
      arriveAt: now,
      speedMps: e.speedMps,
      seat: at,
      face: { x: me.x, z: me.z },
      pausedRoute: e.pausedRoute,
    });
    this.errandSeen.set(npcId, 'seated');
    this.visitGreeted.set(npcId, 'greeted'); // nothing to hand over: it's here to talk
    this.log({ ev: 'errand', npc: npcId, leg: 'stopped_for_talk' });
    this.routeChangedNow();
    return true;
  }

  /** The talk box was closed: their part in the talk ends now (a group goes on without them), as if they'd walked away. */
  talkLeave(playerId: string, npcId: string): void {
    const r = this.residents.get(npcId);
    if (!r) return;
    const now = this.clock.now();
    if (this.typingHold.get(npcId)?.playerId === playerId) this.typingHold.delete(npcId);
    if (!this.inTalk(r, playerId, now)) return;
    this.log({ ev: 'conversation_end', npc: npcId, player: playerId, why: 'closed' });
    this.finish(r, playerId, now);
    this.routeChangedNow();
  }

  /** Each tick: a typing hold ends after the quiet, or once a conversation has the NPC (it holds the pause then). */
  private releaseTypingHolds(now: number): void {
    for (const [npcId, h] of this.typingHold) {
      const r = this.residents.get(npcId);
      const e = this.errands.get(npcId);
      const ours = e?.kind === 'visit' && e.leg === 'out' && e.playerId === h.playerId; // stopped for them
      const claimed = !!r?.conv.with(now) || (!!e && !ours) || !!this.bedside.sittingWith(npcId);
      if (!claimed && h.until > now) continue;
      this.typingHold.delete(npcId);
      if (r && !claimed && h.paused && r.conv.row().plan_still === 0) {
        r.conv.resume(now);
        this.routeChangedNow();
      }
    }
  }

  talk(playerId: string, msg: Extract<ClientMessage, { type: 'talk' }>): Promise<void> {
    const name = this.live.get(playerId)?.name ?? 'someone';
    const r = this.residents.get(msg.npcId);
    if (!r) {
      this.outbox.unsequenced(playerId, { type: 'error', code: 'unknown_npc', replyTo: msg.msgId });
      return Promise.resolve();
    }
    // Most NPCs can't see or hear a ghost (survival.md §16.6; those far along the awakening arc can, after launch).
    if (this.notAlive(playerId)) {
      this.outbox.unsequenced(playerId, { type: 'error', code: 'ghost', replyTo: msg.msgId });
      return Promise.resolve();
    }
    // Playing chess, or walking over to (chess.md): a banked line, never AI, and the game goes on.
    if (this.chessTable.npcBusy(msg.npcId)) {
      this.outbox.reliable(
        playerId,
        {
          type: 'npcSay',
          npcId: msg.npcId,
          toPlayerId: playerId,
          replyTo: msg.msgId,
          text: chessBusyLine(msg.npcId, this.rng.next()),
          fallback: true,
          care: false,
        },
        this.clock.now(),
      );
      return Promise.resolve();
    }
    const me = this.live.get(playerId);
    if (me) this.stopForTalk(msg.npcId, playerId, me, this.clock.now());
    // One turn at a time per NPC: in a group talk, a line that arrives mid-reply waits its turn.
    const run = (this.turnChain.get(msg.npcId) ?? Promise.resolve()).then(() =>
      talk(this.talkDeps(r), {
        playerId,
        playerName: name,
        msgId: msg.msgId,
        npcId: msg.npcId,
        text: msg.text,
      }),
    );
    const tail = run.catch(() => undefined);
    this.turnChain.set(msg.npcId, tail);
    void tail.then(() => {
      if (this.turnChain.get(msg.npcId) === tail) this.turnChain.delete(msg.npcId);
    });
    return run;
  }

  /** This settler is in the NPC's conversation: its host, or a member of its group talk. */
  private inTalk(r: Resident, playerId: string, now: number): boolean {
    const host = r.conv.with(now);
    return host === playerId || (!!host && this.groups.members(r.npc.id).some((m) => m.id === playerId));
  }

  /** Tell everyone in an NPC's group talk (and those just out of it) who is in it now; [] when it's over. */
  private groupChanged(npcId: string, before: readonly GroupMember[]): void {
    const now = this.groups.members(npcId);
    const members = now.map((m) => ({ id: m.id, name: m.name }));
    for (const id of new Set([...before, ...now].map((m) => m.id)))
      this.outbox.reliable(id, { type: 'talkGroup', npcId, members }, this.clock.now());
  }

  isAdmin(playerId: string): boolean {
    return this.admins.has(playerId);
  }

  /** Azia talks to the Well-keeper. Anyone else is refused and it's written to the audit log. */
  async adminSay(
    playerId: string,
    actor: string,
    m: Extract<ClientMessage, { type: 'adminSay' }>,
  ): Promise<void> {
    if (!this.refuseNonAdmin(playerId, actor, 'adminSay')) return;
    const me = this.live.get(playerId);
    if (!me || distance2d(me, KEEPER) > KEEPER_RANGE_M) {
      this.outbox.unsequenced(playerId, { type: 'error', code: 'too_far', replyTo: m.msgId });
      return;
    }
    const r = await this.keeper.ask(actor, m.text);
    this.outbox.reliable(
      playerId,
      { type: 'adminReply', replyTo: m.msgId, text: r.text, fallback: r.fallback, actions: r.actions },
      this.clock.now(),
    );
  }

  async adminConfirm(
    playerId: string,
    actor: string,
    m: Extract<ClientMessage, { type: 'adminConfirm' }>,
  ): Promise<void> {
    if (!this.refuseNonAdmin(playerId, actor, 'adminConfirm')) return;
    const r = await this.keeper.confirm(actor, m.actionId, m.accept);
    this.outbox.reliable(playerId, { type: 'adminDone', actionId: m.actionId, ...r }, this.clock.now());
  }

  /** From the alarm: file approved prompts, and while Azia is online tell her how her changes are moving. */
  /**
   * The watchdog (from the Worker's cron, every 5 minutes): is the world still ticking? The alarm drives the tick, so a
   * stopped alarm can't report itself. Stale: an alert. The caller re-arms the alarm.
   */
  watchdog(): { lastTickAt: number | null; stale: boolean } {
    const now = this.clock.now();
    const lastTickAt = Number(getMeta(this.sql, 'last_tick_at') ?? 0) || null;
    // Never ticked yet (a brand-new world): not stale; the first tick comes within a minute.
    const stale = lastTickAt !== null && now - lastTickAt > OPS_STALE_MS;
    if (stale) this.ops.raise('tick_stalled', { minutes: Math.round((now - lastTickAt) / 60_000) });
    return { lastTickAt, stale };
  }

  async keeperTick(): Promise<void> {
    if (this.jobs.stats.dead > this.deadSeen) {
      this.ops.raise('job_dead', { jobs: this.jobs.stats.dead - this.deadSeen });
      this.deadSeen = this.jobs.stats.dead;
    }
    purgeSeenAlerts(this.sql, this.clock);
    await this.keeper.fileQueued('wellkeeper', true);
    await this.bugs.fileIssues(this.d.llm.mode === 'live' ? this.d.github : undefined);
    if (this.admins.size === 0) return;
    for (const text of await this.keeper.checkProgress())
      for (const a of this.admins) this.outbox.reliable(a, { type: 'adminNews', text }, this.clock.now());
  }

  private refuseNonAdmin(playerId: string, actor: string, what: string): boolean {
    if (this.admins.has(playerId)) return true;
    this.sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      this.clock.now(),
      actor,
      'admin_denied',
      what,
    );
    this.log({ ev: 'admin_denied', player: playerId, what });
    return false;
  }

  /** Last socket for this player closed. */
  leave(playerId: string): void {
    const now = this.clock.now();
    // Conversations end first (episodes written down, nothing lost), then: closed elsewhere = put to bed at your tent.
    for (const r of this.residents.values()) this.finish(r, playerId, now);
    this.savePoses([playerId]);
    if (this.ghosts.isGhost(playerId)) this.ghosts.left(playerId);
    else if (!this.dead(playerId)) this.putToBed(playerId); // a ghost has no body to put to bed
    void this.voice.leave(playerId);
    this.chessTable.away(playerId); // a seat or game is held for a while (chess.md)
    this.live.delete(playerId);
    this.joinedAt.delete(playerId);
    this.encounters.forget(`${playerId}:`);
    this.admins.delete(playerId);
    this.wildlife.forget(playerId);
    this.outbox.reliable(null, { type: 'left', playerId }, now);
  }

  /** Each life's look (shared/settler.ts lookOf), read once from its settler record. Cleared when it changes. */
  private readonly looks = new Map<string, SettlerLook | null>();
  private lookOrNone(playerId: string): { look?: SettlerLook } {
    const look = this.lookFor(playerId);
    return look ? { look } : {};
  }
  lookFor(playerId: string): SettlerLook | null {
    if (!this.looks.has(playerId)) {
      const row = this.sql.one<{ s: string | null }>(
        'SELECT settler AS s FROM players WHERE id = ?',
        playerId,
      );
      this.looks.set(playerId, lookOf(row?.s ?? null));
    }
    return this.looks.get(playerId) ?? null;
  }

  /** Who and what is here. `looks`: with each settler's look (welcome and joined only; never every tick in `snap`). */
  snapshot(opts: { looks?: boolean } = {}): { players: EntityState[]; npcs: NpcState[] } {
    const online = new Set(this.d.tx.connected());
    const players = [...this.live.entries()]
      .filter(([id]) => online.has(id) && !this.dead(id))
      .map(([id, p]) => ({
        id,
        name: p.name,
        x: p.x,
        y: p.y,
        z: p.z,
        rotY: p.rotY,
        ...(this.ghosts.isGhost(id) && { ghost: true as const }),
        ...(opts.looks && this.lookOrNone(id)),
      }));
    return {
      players,
      npcs: [...this.residents.values()].map((r) => {
        const route = r.conv.route();
        return {
          id: r.npc.id,
          name: r.npc.name,
          ...this.npcPose(r.npc.id),
          routeOffsetMs: route.offsetMs,
          pausedAt: route.pausedAt,
          ...this.errandView(r.npc.id),
          spots: [...r.conv.routes.spots],
          legs: r.conv.routes.legs.map((l) => [...l]),
          ...(ARRIVALS.companions[r.npc.id] !== undefined && { companion: ARRIVALS.companions[r.npc.id] }),
        };
      }),
    };
  }

  tickNo(now: number): number {
    return Math.floor(now / SIM_CONFIG.tickMs);
  }

  /**
   * One sim tick (§20.5): numbered and idempotent (a repeated number does nothing), cheap code work only;
   * AI work is enqueued. Returns when the next alarm should fire.
   */
  tick(): { ran: boolean; nextAt: number } {
    const now = this.clock.now();
    const n = this.tickNo(now);
    const online = this.d.tx.connected().length > 0;
    const nextAt = () => {
      const due = this.jobs.depth().oldestDueAt;
      const base = now + (online ? SIM_CONFIG.tickMs : SIM_CONFIG.quietTickMs);
      return due !== null ? Math.max(now + 1_000, Math.min(base, due)) : base;
    };
    if (n <= Number(getMeta(this.sql, 'last_tick') ?? -1)) return { ran: false, nextAt: nextAt() };

    const t = hollowTime(now);
    this.sql.tx(() => {
      this.releaseTypingHolds(now);
      for (const r of this.residents.values()) {
        this.endOrWrapUp(r, now);
        this.followPlan(r, now, t);
      }
      if (now - Number(getMeta(this.sql, 'last_pose_save') ?? 0) >= POSE_SAVE_MS) {
        this.savePoses([...this.live.keys()]);
        setMeta(this.sql, 'last_pose_save', String(now));
      }
      this.directorTick(now);
      this.stepErrands(now);
      if (this.d.arrivals) this.arrivals.tick(now);
      this.townEvents.tick(now);
      this.visitTick(now);
      this.hungerTick(now);
      if (this.voice.on && now - this.voiceAt >= VOICE.tickMs) {
        this.voiceAt = now;
        void this.voice.tick();
      }
      this.dealTick();
      this.chessTable.tick();
      this.wildlife.ecology();
      this.reports.noteTogether(this.creaturePlayers());
      if (now - Number(getMeta(this.sql, 'last_daily_purge') ?? 0) >= 86_400_000) {
        this.reports.purge();
        this.chatReact.purge();
        setMeta(this.sql, 'last_daily_purge', String(now));
      }
      if (this.camps.dawn()) {
        this.refreshTents();
        this.outbox.unsequenced(null, { type: 'camps', camps: this.camps.all() });
      }
      this.outbox.trim();
      this.sql.run('DELETE FROM idempotency WHERE at < ?', now - 86_400_000);
      setMeta(this.sql, 'last_tick', String(n));
      setMeta(this.sql, 'last_tick_at', String(now));
      setMeta(this.sql, 'rng', JSON.stringify(this.rng.state()));
    });
    if (online) {
      this.creatureStep(true);
      for (const id of this.d.tx.connected()) this.outbox.unsequenced(id, this.snapFor(id, now));
    }
    return { ran: true, nextAt: nextAt() };
  }

  /** When each NPC last talked with a player. */
  private lastWithPlayers(): Record<string, number> {
    return Object.fromEntries(
      [...this.residents.values()].map((r) => [r.npc.id, r.conv.row().last_activity]),
    );
  }

  /**
   * The director's turn (living-npcs.md §14.6): maybe pick an NPC–NPC talk among NPCs not busy with a player. A pick
   * becomes an npcTalk job (server/core/npc-talk.ts): the AI writes the talk, or the ambient bank stands in.
   */
  private directorTick(now: number): void {
    const last = Number(getMeta(this.sql, 'director_at') ?? now - SIM_CONFIG.tickMs);
    const free = [...this.residents.values()]
      .filter((r) => !r.conv.row().busy_with && !this.typingHold.has(r.npc.id))
      .map((r) => ({ id: r.npc.id, x: this.npcPose(r.npc.id).x, z: this.npcPose(r.npc.id).z }));
    const players = this.snapshot().players.map((p) => ({ id: p.id, x: p.x, z: p.z }));
    const pick = this.director.tick(
      free,
      players,
      this.lastWithPlayers(),
      Math.max(1_000, Math.min(300_000, now - last)),
    );
    setMeta(this.sql, 'director_at', String(now));
    const edition = this.forum.due(now);
    if (edition)
      this.jobs.enqueue('forum', edition, {
        priority: PRIORITY.chronicle,
        dedupeKey: `forum:${edition.dayKey}`,
      });
    if (pick)
      this.jobs.enqueue('npcTalk', { ...pick, at: now } satisfies TalkJob, {
        priority: NpcTalks.priority(pick),
        dedupeKey: `talk:${pick.a}|${pick.b}:${now}`,
      });
  }

  /** The NPC ends conversations itself (npcs.md §5.5g): lease expired, walked away, a lull, or busy. */
  private endOrWrapUp(res: Resident, now: number): void {
    const { conv, npc } = res;
    const r = conv.row();
    if (!r.busy_with) {
      // A pause nobody holds (e.g. a crash). An errand (walking home included), a bedside or a typing hold holds it:
      // resuming under an errand let the route clock run on, and the NPC jumped ahead when it got home (PM,
      // 2026-12-17: Hank ~41 m mid-talk).
      const held =
        this.typingHold.has(npc.id) || !!this.errands.get(npc.id) || !!this.bedside.sittingWith(npc.id);
      if (r.paused_at !== null && r.plan_still === 0 && !held) conv.resume(now);
      return;
    }
    // Group talk: members who walked off, logged off or died are out; the talk goes on with the rest.
    const gone = (id: string) => {
      const p = this.live.get(id);
      return !p || this.notAlive(id) || distance2d(p, this.npcPose(npc.id)) > CONVERSATION.walkAwayM;
    };
    for (const m of this.groups.members(npc.id))
      if (m.id !== r.busy_with && gone(m.id)) {
        this.log({ ev: 'conversation_end', npc: npc.id, player: m.id, why: 'walked_away' });
        this.finish(res, m.id, now);
      }
    if (r.busy_until <= now) this.endGroup(res, r.busy_with, now); // nobody said anything for too long: all over
    const partner = this.live.get(r.busy_with);
    if (
      r.busy_until <= now ||
      !partner ||
      distance2d(partner, this.npcPose(npc.id)) > CONVERSATION.walkAwayM
    ) {
      this.log({
        ev: 'conversation_end',
        npc: npc.id,
        player: r.busy_with,
        why: r.busy_until <= now ? 'lease' : 'walked_away',
      });
      this.finish(res, r.busy_with, now);
      return;
    }
    const turnInFlight = !!this.sql.one(
      "SELECT 1 AS x FROM idempotency WHERE player_id = ? AND status = 'pending'",
      r.busy_with,
    );
    const bedside = this.bedside.open(r.busy_with);
    if (
      shouldNudge({
        now,
        lastActivity: r.last_activity,
        turnInFlight,
        nudges: r.nudges,
        lastNudgeAt: r.last_nudge,
        quiet:
          (this.care.get(r.busy_with)?.length ?? 0) > 0 || // §16.10: they said something hard; no prodding
          (!!bedside && bedside.npc_id === npc.id) ||
          now - (this.dealAt.get(r.busy_with) ?? 0) < CONVERSATION.idleMs,
      })
    )
      return this.nudge(res, r.busy_with, now);
    const wrap = shouldWrapUp({
      now,
      lastActivity: r.last_activity,
      turnInFlight,
    });
    if (!wrap) return;
    const payload: FarewellPayload = {
      npcId: npc.id,
      playerId: r.busy_with,
      playerName: partner.name,
      lastActivity: r.last_activity,
      reason: wrap,
    };
    this.jobs.enqueue('farewell', payload, {
      priority: PRIORITY.overhear,
      dedupeKey: `bye:${npc.id}:${r.busy_with}:${r.last_activity}`,
    });
  }

  /** The whole group talk is over (a lull's goodbye, or the lease ran out): everyone but the host is written down
   *  and told; the host's side ends the usual way. */
  private endGroup(
    res: Resident,
    hostId: string,
    now: number,
    goodbye?: { text: string; fallback: boolean },
  ): void {
    const before = this.groups.members(res.npc.id);
    if (!before.length) return;
    // A host who talks alone (§16.10) got a one-to-one goodbye: the others hear a plain pre-written one instead.
    const alone = before.some((m) => m.id === hostId && m.privateSince !== null);
    if (goodbye && alone) goodbye = { text: this.rng.pick(linesFor(res.npc).bye), fallback: true };
    for (const m of before) {
      if (m.id === hostId) continue;
      if (goodbye)
        this.outbox.reliable(
          m.id,
          {
            type: 'talkHeard',
            npcId: res.npc.id,
            kind: 'npc',
            speakerId: res.npc.id,
            speakerName: res.npc.name,
            text: goodbye.text,
            fallback: goodbye.fallback,
          },
          now,
        );
      this.writeDown(res, m.id, now);
    }
    this.groups.clear(res.npc.id);
    this.groupChanged(res.npc.id, before);
  }

  /** A quiet settler (Azia, 2026-12-16): a line from the NPC's `nudges` bank, first beat then second, as written. */
  private nudge(res: Resident, playerId: string, now: number): void {
    const { conv, npc } = res;
    const bank = npc.cast.nudges;
    const r = conv.row();
    const text = bank
      ? nudgeLine(bank, r.nudges, coin(`nudge:${npc.id}:${playerId}:${r.version}:${r.nudges}`))
      : null;
    if (text === null) return;
    this.sql.tx(() => {
      conv.nudged(playerId, now);
      insertLine(
        this.sql,
        npc.id,
        playerId,
        {
          id: `n_${playerId}_${now.toString(36)}`,
          source: 'npc',
          speakerId: npc.id,
          speakerName: npc.name,
          kind: 'said',
          taint: false, // the NPC's own bank line
          flagged: false,
          text,
        },
        now,
      );
      this.outbox.reliable(
        playerId,
        {
          type: 'npcSay',
          npcId: npc.id,
          toPlayerId: playerId,
          replyTo: `nudge:${now}`,
          text,
          fallback: false,
          care: false,
        },
        now,
      );
    });
    this.log({ ev: 'nudge', npc: npc.id, player: playerId });
  }

  /** What's on the NPC's mind today for this settler, and the town news it would pass on to them (TURN_EXTRAS). */
  private turnExtrasFor(npc: Npc, playerId: string, player: Person): Pick<LifeContext, 'onMind' | 'news'> {
    const now = this.clock.now();
    const mind = onMindToday(npc.cast, hollowTime(now).dayKey, this.heardMind(npc.id, playerId));
    const friendship = this.memory.bond(npc.id, player);
    const news = this.sql
      .all<{ id: string; about: string; text: string }>(
        'SELECT id, about, text FROM gossip WHERE taint = 0 AND at > ? ORDER BY at DESC LIMIT 20',
        now - TURN_EXTRAS.newsMaxAgeMs,
      )
      .filter((g) => {
        const about: unknown = JSON.parse(g.about);
        const ids = Array.isArray(about) ? about.filter((x): x is string => typeof x === 'string') : [];
        return ids.every((id) => sharesGossip(npc.cast, { kind: 'npc', id }, friendship));
      })
      .slice(0, TURN_EXTRAS.news)
      .map((g): TextRecord => ({
        id: g.id,
        source: 'system',
        speakerId: 'town',
        speakerName: 'town talk',
        kind: 'reflection',
        taint: false,
        flagged: false,
        text: g.text,
      }));
    return {
      ...(mind && { onMind: { text: mind.text, why: mind.why } }),
      ...(news.length && { news }),
    };
  }

  private heardMind(npcId: string, playerId: string): Set<string> {
    return new Set(
      this.sql
        .all<{ item_key: string }>(
          'SELECT item_key FROM npc_mind_heard WHERE npc_id = ? AND player_id = ?',
          npcId,
          playerId,
        )
        .map((r) => r.item_key),
    );
  }

  /** It told this settler what's on its mind today: not offered to them again. */
  private mindHeard(npc: Npc, playerId: string): void {
    const now = this.clock.now();
    const item = onMindToday(npc.cast, hollowTime(now).dayKey, this.heardMind(npc.id, playerId));
    if (item)
      this.sql.run(
        'INSERT OR IGNORE INTO npc_mind_heard (npc_id, player_id, item_key, at) VALUES (?, ?, ?, ?)',
        npc.id,
        playerId,
        item.key,
        now,
      );
  }

  /**
   * The NPC's judgement of a turn becomes friendship (npcs.md §5.3), by code: the formula with this NPC's r, the daily
   * cap on gains (losses never capped), a bond event with the scores for the debug view and the Forum.
   */
  private befriend(npc: Npc, playerId: string, j: Judgement, turnId: string): void {
    const now = this.clock.now();
    const who = { kind: 'player' as const, id: playerId };
    const change = friendshipDelta(j, rFor(npc.id));
    const dayStart = startOfHollowDay(now);
    const gained =
      this.sql.one<{ g: number | null }>(
        'SELECT SUM(delta) AS g FROM bond_events WHERE npc_id = ? AND other_kind = ? AND other_id = ? AND delta > 0 AND at >= ?',
        npc.id,
        'player',
        playerId,
        dayStart,
      )?.g ?? 0;
    const delta = capDailyGain(change.delta, gained);
    const s = j.scores;
    const why = `${j.reason} [rel ${s.relevance} rec ${s.recognition} con ${s.continuity} warm ${s.warmth}${j.flags.length ? `; ${j.flags.join(', ')}` : ''}; ${change.delta.toFixed(2)}${delta !== change.delta ? ` capped to ${delta.toFixed(2)}` : ''}]`;
    const value = this.memory.nudgeBond(npc.id, who, delta, why, null, {
      kind: 'judge',
      turnId,
      scores: { ...j.scores },
      flags: j.flags,
      capped: delta !== change.delta,
    });
    // How deep this conversation runs (guidance turns off in deep talk, npcs.md §5.3a). A cache: lost on eviction.
    const key = this.conversationKey(npc.id, playerId);
    this.depth.set(key, [...(this.depth.get(key) ?? []), s.recognition + s.continuity].slice(-10));
    if (this.depth.size > 500) this.depth.delete(this.depth.keys().next().value ?? key);
    this.log({ ev: 'friendship', npc: npc.id, player: playerId, delta, value, flags: j.flags });
  }

  /** Which conversation this is: the NPC, the player and when their latest talk began. */
  private conversationKey(npcId: string, playerId: string): string {
    const now = this.clock.now();
    return `${npcId}:${playerId}:${conversationStart(this.sql, npcId, playerId, now) ?? now}`;
  }

  /** End a conversation, then write it down (an episode, notes, facts: living-npcs.md §14.2). */
  private finish(r: Resident, playerId: string, now: number): void {
    // Group talk: their part is over, the others go on. A leaving host hands the conversation to the
    // longest-standing member; with one left it's a one-to-one talk again.
    const before = this.groups.members(r.npc.id);
    if (before.some((m) => m.id === playerId)) {
      const left = this.groups.remove(r.npc.id, playerId);
      const next = left[0];
      if (next && r.conv.row().busy_with === playerId) r.conv.handOff(playerId, next.id, now);
      this.log({ ev: 'group_left', npc: r.npc.id, player: playerId, host: next?.id });
      this.writeDown(r, playerId, now);
      this.endBedside(r, playerId);
      this.groupChanged(r.npc.id, before);
      return;
    }
    if (r.conv.end(playerId, now)) this.writeDown(r, playerId, now);
    this.endBedside(r, playerId); // never trapped: closing or walking away still leaves the food
  }

  /** During the bedside scene, before they've fed you, the scene note replaces guidance for this turn. */
  private bedsideNote(npcId: string, playerId: string): string | undefined {
    const v = this.bedside.open(playerId);
    return v && v.npc_id === npcId && v.fed_at === null ? BEDSIDE_SCENE : undefined;
  }

  /** Queue the after-conversation job for this player's latest conversation with the NPC (once per conversation). */
  private writeDown(r: Resident, playerId: string, now: number): void {
    const start = conversationStart(this.sql, r.npc.id, playerId, now);
    if (start === null) return; // nothing was said
    // A talk resumed soon after the last one ended is a new episode, starting after the last one.
    const last = this.sql.one<{ at: number | null }>(
      `SELECT MAX(e.ended_at) AS at FROM episodes e
       JOIN episode_people n ON n.episode_id = e.id AND n.kind = 'npc' AND n.who = ?
       JOIN episode_people p ON p.episode_id = e.id AND p.kind = 'player' AND p.who = ?`,
      r.npc.id,
      playerId,
    )?.at;
    const from = last != null && last >= start ? last + 1 : start;
    if (
      !this.sql.one(
        'SELECT 1 AS x FROM lines WHERE npc_id = ? AND player_id = ? AND at >= ? AND at <= ?',
        r.npc.id,
        playerId,
        from,
        now,
      )
    )
      return;
    const job: SummariseJob = {
      npc: this.npcPerson(r.npc),
      player: this.playerPerson(playerId),
      from,
      to: now,
      place: this.placeOf(r.npc),
    };
    this.jobs.enqueue('summarise', job, {
      priority: PRIORITY.background,
      dedupeKey: `ep:${r.npc.id}:${playerId}:${from}`,
    });
  }

  private npcPerson(npc: Npc): Person {
    return { kind: 'npc', id: npc.id, name: npc.name };
  }

  /** A town event coming up or under way, for the NPC's turn (code-made; no player in it). */
  private townEventLine(npcId: string): { townEvent?: string } {
    const line = this.townEvents.mention(this.clock.now(), npcId);
    return line ? { townEvent: line } : {};
  }

  private playerPerson(playerId: string): Person {
    const name =
      this.live.get(playerId)?.name ??
      this.sql.one<{ name: string }>('SELECT name FROM players WHERE id = ?', playerId)?.name ??
      'someone';
    return { kind: 'player', id: playerId, name };
  }

  /** The NPC's nearest named spot, if it's at one ("at the river bank"), for when and where they talked. */
  private placeOf(npc: Npc): string | null {
    const p = this.npcPose(npc.id);
    let best: { name: string; d: number } | null = null;
    for (const s of npc.cast.spots) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d <= 12 && (!best || d < best.d)) best = { name: s.name, d };
    }
    return best ? `at ${best.name}` : null;
  }

  /** The day runs on the NPC's own plan (§14.1): write it in the morning, reflect at night, move by it. */
  private followPlan(r: Resident, now: number, t: ReturnType<typeof hollowTime>): void {
    const npcId = r.npc.id;
    if (t.hour >= 5)
      this.jobs.enqueue(
        'plan',
        { npcId, dayKey: t.dayKey },
        { priority: PRIORITY.reflection, dedupeKey: `plan:${npcId}:${t.dayKey}` },
      );
    if (t.hour >= 22)
      this.jobs.enqueue(
        'reflect',
        { npcId, dayKey: t.dayKey },
        { priority: PRIORITY.reflection, dedupeKey: `reflect:${npcId}:${t.dayKey}` },
      );
    // On an errand its plan waits: the errand pauses and resumes the route itself.
    if (!this.errands.get(r.npc.id)) r.conv.hold(this.d.busy ? false : r.mind.current(now).still, now);
  }

  private farewellHandler(): JobHandler<FarewellPayload, { text: string; fallback: boolean }> {
    return {
      run: (f) => writeFarewell(this.talkDeps(this.resident(f.npcId)), f),
      apply: (out, f) => {
        if (applyFarewell(this.talkDeps(this.resident(f.npcId)), f, out)) {
          this.endGroup(this.resident(f.npcId), f.playerId, this.clock.now(), out); // said to everyone there
          this.log({ ev: 'farewell', npc: f.npcId, player: f.playerId, why: f.reason });
          this.writeDown(this.resident(f.npcId), f.playerId, this.clock.now());
        }
      },
      fallback: () => {}, // writeFarewell never throws for AI trouble; a crash just means no goodbye this time
    };
  }

  private savePoses(ids: string[]): void {
    for (const id of ids) {
      const p = this.live.get(id);
      if (p)
        this.sql.run(
          'UPDATE players SET x = ?, y = ?, z = ?, rot_y = ?, last_seen = ? WHERE id = ?',
          p.x,
          p.y,
          p.z,
          p.rotY,
          this.clock.now(),
          id,
        );
    }
  }
}

/**
 * Where an NPC can stand to talk with someone: the spot, nudged clear of trees and stones, unless that pushes it out of
 * talk range (it could greet from there but not be talked to). Then round the person, nearest the spot first.
 */
function standClear(spot: { x: number; z: number }, p: { x: number; z: number }): { x: number; z: number } {
  const near = WORLD.talkRange - 1;
  const first = nearestOpen(spot.x, spot.z, PLAYER_RADIUS, COLLIDERS) ?? spot;
  if (distance2d(first, p) <= near) return first;
  const r = Math.max(0.5, distance2d(spot, p));
  const base = Math.atan2(spot.z - p.z, spot.x - p.x);
  for (let k = 1; k <= 6; k++)
    for (const sign of [1, -1]) {
      const a = base + sign * k * (Math.PI / 6);
      const o = nearestOpen(p.x + r * Math.cos(a), p.z + r * Math.sin(a), PLAYER_RADIUS, COLLIDERS);
      if (o && distance2d(o, p) <= near) return o;
    }
  return first;
}

/** The named place nearest a spot (content/world/places.json), for how NPCs remember where something happened. */
function nearestPlace(at: { x: number; z: number }): string | null {
  let best: { name: string; d: number } | null = null;
  for (const p of PLACES) {
    const d = Math.hypot(p.x - at.x, p.z - at.z);
    if (!best || d < best.d) best = { name: p.name, d };
  }
  return best?.name ?? null;
}
