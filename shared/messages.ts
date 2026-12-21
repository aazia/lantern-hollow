// Every WebSocket message, both directions, as zod schemas (§19.1). Types derive from these.
import { z } from 'zod';
import { Deal, DealEvent, DealItem, DealTerms, REFUSALS } from './deals.ts';
import { ChessGame, ChessOp, CHESS_BOARD_IDS } from './chess.ts';
import { ForumItem } from './forum.ts';
import { MemorialShape, SettlerLook } from './settler.ts';
import { LESSON_REPORTS, LessonView } from './lessons.ts';
import { MAX_CHAT_CHARS, MAX_NAME_CHARS, MAX_SAY_CHARS } from './protocol.ts';
import { Inventory, MAX_SLOTS, MAX_STACK } from './items.ts';

const finite = z.number().finite();

/** Why a settler became a ghost (survival.md §16.6): the ghost card and characters' `deathBy` words. */
export const GHOST_CAUSES = ['starved', 'poisoned'] as const;
export type GhostCause = (typeof GHOST_CAUSES)[number];
const itemId = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(48);

/**
 * A wellbeing alert (admin only, survival.md §16.10): a player said they are going to kill themselves. `source` is
 * 'model' when the dialogue model decided it, 'keyword' when there was no model (AI down, mock) and only the
 * pre-filter matched, which may be a false alarm.
 */
export const WellbeingAlert = z.object({
  id: z.string(),
  at: z.number(),
  playerId: z.string(),
  playerName: z.string(),
  npcId: z.string(),
  text: z.string(),
  /** The few lines of that conversation before it, oldest first. */
  context: z.array(z.object({ speaker: z.string(), text: z.string() })),
  source: z.enum(['model', 'keyword']),
});
export type WellbeingAlert = z.infer<typeof WellbeingAlert>;

/** A Well-keeper card (admin only): something Azia can click to do. */
const ActionCard = z.object({
  id: z.string(),
  kind: z.enum(['set_petition_status', 'write_prompt', 'approve_prompt']),
  label: z.string(),
  detail: z.string(),
});
const pos = { x: finite, y: finite, z: finite, rotY: finite };

/** Fields on every client message (§20.3). `msgId` is unique per client message; `seqAck` is the last server seq seen. */
const clientEnvelope = {
  v: z.number().int(),
  msgId: z.string().min(8).max(64),
  seqAck: z.number().int().nonnegative(),
};

/**
 * What the game knew when a bug was reported (⚙ → Report a bug). Strict: an unknown key is refused. Every string is the
 * player's machine's say-so, so untrusted (§15): the server only stores it and shows it inert.
 */
export const BugContext = z.strictObject({
  version: z.string().max(32),
  commit: z.string().max(40),
  quality: z.string().max(16),
  ua: z.string().max(200),
  gpu: z.string().max(200).optional(),
  pos: z.strictObject({ x: finite, z: finite }),
  ui: z.string().max(32),
  net: z.string().max(16),
  errors: z.array(z.string().max(200)).max(20),
  at: z.number().int().nonnegative(),
});
export type BugContext = z.infer<typeof BugContext>;

export const ClientMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('hello'),
    ...clientEnvelope,
    name: z.string().trim().min(1).max(MAX_NAME_CHARS),
  }),
  z.object({ type: z.literal('move'), ...clientEnvelope, ...pos }),
  z.object({
    type: z.literal('talk'),
    ...clientEnvelope,
    npcId: z.string().max(32),
    text: z.string().trim().min(1).max(MAX_SAY_CHARS),
  }),
  z.object({ type: z.literal('ping'), ...clientEnvelope }),
  /** "Still here, typing to this NPC" (Azia's playtest): at most every 3 s while the talk box is in use. No text; never
   *  stored or retried. It only keeps the conversation open (src/sim/conversation.ts). */
  /** Block (or unblock) someone's voice, both ways (voice, plan A4). Their text chat is unaffected. */
  z.object({
    type: z.literal('voiceBlock'),
    ...clientEnvelope,
    playerId: z.string().min(1).max(64),
    blocked: z.boolean(),
  }),
  /** Push to talk: you started or stopped talking (voice, plan A). Only counts once you have joined voice. */
  z.object({ type: z.literal('voiceTalk'), ...clientEnvelope, talking: z.boolean() }),
  z.object({ type: z.literal('typing'), ...clientEnvelope, npcId: z.string().max(32) }),
  /** The talk box was closed (Esc, a click outside): this player's part in the talk with the NPC ends now, one-to-one
   *  or group, as if they'd walked away (multiplayer.md §12, npcs.md §5.5g). */
  z.object({ type: z.literal('talkLeave'), ...clientEnvelope, npcId: z.string().max(32) }),
  /** "What is this?" (docs/design/drafts/mushrooms.md): show Hank a mushroom you carry, by item id (slots shift). He
   *  answers with an `npcSay`; if he names it, `inventory` and `fungi` follow with the name. */
  z.object({ type: z.literal('ask'), ...clientEnvelope, npcId: z.literal('hank'), itemId }),
  /** Player chat to other players (multiplayer.md §12). `whisper` (`/w name`): private and addressed, to the one
   *  player `to` (their id) at any distance; no other player ever receives it (Azia, 2026-12-16). Refused with
   *  `error whisper_refused` (`unknown_player`, `offline`, `not_allowed`). NPCs close by may overhear it. */
  z.object({
    type: z.literal('chat'),
    ...clientEnvelope,
    text: z.string().trim().min(1).max(MAX_CHAT_CHARS),
    mode: z.enum(['say', 'whisper']).optional(),
    /** Required for a whisper (refused as `unknown_player` without it). */
    to: z.string().max(64).optional(),
  }),
  /** A deal with an NPC from the deal card (agreements.md §21.3, §21.7), never from text (security.md §15). offer: what
   *  would the NPC say (answered with `dealCard`); agree: the player's click, the only thing that binds (re-checked
   *  now; answered with `dealDone` or a refusing `dealCard`); settle: hand over what's owed (`dealDone`). Within
   *  talking distance of the NPC. Retries are safe (msgId). */
  z.object({
    type: z.literal('deal'),
    ...clientEnvelope,
    action: z.discriminatedUnion('type', [
      z.object({ type: z.literal('offer'), terms: DealTerms }),
      z.object({ type: z.literal('agree'), terms: DealTerms }),
      z.object({ type: z.literal('settle'), dealId: z.string().max(64) }),
      /** What the NPC has to offer, before building a card: answered with `dealWares`. */
      z.object({ type: z.literal('wares'), npcId: z.string().max(48) }),
    ]),
  }),
  /** Chess at the two linked boards (docs/design/chess.md): answered by `chess` (to everyone, on every change) or
   *  `error chess_refused` with a reason (shared/chess.ts ChessFailure). Retries are safe (msgId). */
  z.object({ type: z.literal('chess'), ...clientEnvelope, action: ChessOp }),
  /** Report a player to the wishing well (specs/trials.md §2): only Azia reads it, and they are never told. The answer
   *  is `reportDone` or `error report_refused` with a reason. */
  /**
   * Between lives (survival.md §16.6): the new person from settler creation (shared/settler.ts SettlerDraft). Answered
   * by `reborn` and then the socket closing with 4004, so the client reconnects as the new person (a fresh `welcome`),
   * or `error rebirth_refused` with a reason: `not_between`, `bad_settler` or `name_taken`.
   */
  z.object({ type: z.literal('rebirth'), ...clientEnvelope, settler: z.unknown() }),
  /** A bug, from ⚙ → Report a bug: into the wishing well as a 'bug' petition and, on a live game, a GitHub issue.
   *  Answered by `bugReported` or `error bug_refused` (`too_often`, `bad_report`). Retries are safe (msgId). */
  z.object({
    type: z.literal('bugReport'),
    ...clientEnvelope,
    text: z.string().trim().min(1).max(1000),
    context: BugContext,
  }),
  /** The first-login notices were seen (a version number); kept per account, the highest wins. No reply. */
  z.object({
    type: z.literal('noticesSeen'),
    ...clientEnvelope,
    version: z.number().int().min(1).max(1_000_000),
  }),
  /** The first session: something only the screen knows happened on this step (shared/lessons.ts). */
  z.object({
    type: z.literal('lessonReport'),
    ...clientEnvelope,
    step: z.string().max(32),
    what: z.enum(LESSON_REPORTS),
  }),
  /** A → Offer: give an NPC the item they asked for (`requests`). Nothing comes back. */
  z.object({
    type: z.literal('offer'),
    ...clientEnvelope,
    npcId: z.string().max(40),
    item: z.string().max(60),
  }),
  /** A near them → Take mushrooms together (open for `requests.together`). */
  z.object({ type: z.literal('together'), ...clientEnvelope, npcId: z.string().max(40) }),
  /** Leave the lessons. */
  z.object({ type: z.literal('lessonSkip'), ...clientEnvelope }),
  /** Delete my account (backend.md §20.10): `confirm` is the living settler's name (case and spaces ignored), or
   *  "DELETE" when there's no living settler. Answered by `accountDeleted` and then the socket closing with 4007, or
   *  `error delete_refused` (`mismatch`, `failed`). */
  z.object({ type: z.literal('deleteAccount'), ...clientEnvelope, confirm: z.string().max(64) }),
  /** Save a journal draft (arcs.md §6.1): a new entry without `entryId`, or an edit of one. Answered by
   *  `journalSaved` and a fresh `journal`, or `error journal_refused` (`no_journal`, `not_found`, `too_many`). */
  z.object({
    type: z.literal('journalSave'),
    ...clientEnvelope,
    entryId: z.string().max(40).optional(),
    title: z.string().max(120),
    body: z.string().max(20_000),
    promptId: z.string().max(40).optional(),
  }),
  /** Delete one of your journal entries. Answered by a fresh `journal`, or `error journal_refused` (`not_found`). */
  z.object({ type: z.literal('journalDelete'), ...clientEnvelope, entryId: z.string().max(40) }),
  /**
   * A new account's first settler, from settler creation (shared/settler.ts SettlerDraft), while welcome said
   * `needsSettler`. Answered by `settled` (and `joined` to everyone with the new name), or `error settle_refused`:
   * `bad_settler`, `name_taken` or `already_settled`. Retries are safe (msgId).
   */
  z.object({ type: z.literal('settle'), ...clientEnvelope, settler: z.unknown() }),
  z.object({
    type: z.literal('report'),
    ...clientEnvelope,
    playerId: z.string().min(1).max(64),
    reason: z.string().max(500),
  }),
  /** A survival action on the player's own things (survival.md §16.3–16.5). The server decides; it answers with
   *  `inventory`, `needs` and `survival`, or `error` (act_refused, with a reason). Retries are safe (msgId). */
  z.object({
    type: z.literal('act'),
    ...clientEnvelope,
    action: z.discriminatedUnion('type', [
      z.object({ type: z.literal('eat'), slot: z.number().int().min(0).max(MAX_SLOTS) }),
      /** Use a mushroom on yourself (content/rules/effects.json); answered by `effect`. */
      z.object({ type: z.literal('use'), slot: z.number().int().min(0).max(MAX_SLOTS) }),
      /** Tell a settler near you something from your field guide (plan B2): a fact about a mushroom, by its ids. They
       *  keep it as heard until they find it out themselves. Answered by `survival` with no events, or refused. */
      z.object({
        type: z.literal('tell'),
        toPlayerId: z.string().min(1).max(64),
        species: z.string().min(1).max(40),
        fact: z.string().min(1).max(60),
      }),
      z.object({
        type: z.literal('drop'),
        slot: z.number().int().min(0).max(MAX_SLOTS),
        qty: z.number().int().min(1).max(MAX_STACK),
      }),
      z.object({
        type: z.literal('pantryPut'),
        slot: z.number().int().min(0).max(MAX_SLOTS),
        qty: z.number().int().min(1).max(MAX_STACK),
      }),
      /** Pitch your tent here (survival.md §16.2): a claim now, the tent at the next dawn. Moving clears the old one. */
      z.object({
        type: z.literal('pitch'),
        x: finite,
        z: finite,
        shape: z
          .string()
          .regex(/^[a-z][a-z-]*$/)
          .max(20),
        colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      }),
      /** Hunt a creature that's out near you (survival.md §16.4), by its id from `creatures` (`species:individual`). */
      z.object({
        type: z.literal('hunt'),
        creatureId: z
          .string()
          .regex(/^[a-z][a-z0-9-]*:\d+$/)
          .max(60),
      }),
      /** Pick at a mushroom spot from `fungi` (within ~3 m of its `at`). */
      z.object({ type: z.literal('pick'), spotId: itemId }),
      /** Cook one of the item in this bag slot, at a fire: the town's cooking fire (by Bernardo's stand). */
      z.object({ type: z.literal('cook'), slot: z.number().int().min(0).max(MAX_SLOTS) }),
      /** Sleep in your tent: the safe way to log off. The server answers `slept`; then the client closes. */
      z.object({ type: z.literal('sleep') }),
      /** A ghost reaches for something to practise embodiment (survival.md §16.6); answered by `ghost`. */
      z.object({ type: z.literal('reach') }),
      z.object({
        type: z.literal('pantryTake'),
        slot: z.number().int().min(0).max(MAX_SLOTS),
        qty: z.number().int().min(1).max(MAX_STACK),
      }),
    ]),
  }),
  // Admin only (the Well-keeper, §14.12a). The server drops these from anyone else.
  z.object({ type: z.literal('adminSay'), ...clientEnvelope, text: z.string().trim().min(1).max(2000) }),
  z.object({
    type: z.literal('adminConfirm'),
    ...clientEnvelope,
    actionId: z.string().max(40),
    accept: z.boolean(),
  }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;
export type ClientMessageType = ClientMessage['type'];

/** `ghost`: this settler died and is a ghost (survival.md §16.6): draw a faint shimmer. Absent when alive. */
export const EntityState = z.object({
  id: z.string(),
  name: z.string(),
  ...pos,
  ghost: z.literal(true).optional(),
  /** How to draw them (shared/settler.ts): in `welcome.players` and `joined` only, never in `snap`. Missing: the
   *  drifter default (not yet settled, or a stored look that no longer checks out). */
  look: SettlerLook.optional(),
});
export type EntityState = z.infer<typeof EntityState>;

/** NPCs also send their route clock, so clients can predict where they walk (and see them stop to talk). */
/** A creature out near you (src/sim/creatures.ts creatureState). `motion`: from (x, z) at t0 to (tx, tz) by t1,
 *  server ms; alt is height above the ground. `dna` only the first time you see it (src/sim/dna.ts Individual). */
export const CreatureState = z.object({
  id: z.string(),
  species: z.string(),
  motion: z.object({
    x: finite,
    z: finite,
    alt: finite,
    rotY: finite,
    tx: finite,
    tz: finite,
    t0: z.number(),
    t1: z.number(),
  }),
  // The same list as src/sim/creatures.ts Mode (a test keeps them equal).
  mode: z.enum(['idle', 'wander', 'graze', 'flee', 'stalk', 'sleep', 'alert']),
  dna: z
    .object({
      seed: z.number(),
      born: z.number(),
      g: z.array(z.number()),
      /** Quirks: a missing or damaged part (index + 1), an odd eye (−100…100). */
      q: z
        .object({
          missing: z.number().optional(),
          damaged: z.number().optional(),
          oddEye: z.number().optional(),
        })
        .optional(),
      fm: z.tuple([z.number(), z.number()]).optional(),
      sx: z.union([z.literal(0), z.literal(1)]).optional(),
      u: z.number().optional(),
    })
    .optional(),
});
export type CreatureState = z.infer<typeof CreatureState>;

export const NpcState = EntityState.extend({
  routeOffsetMs: z.number(),
  pausedAt: z.number().nullable(),
  /** The spots its routine walks between, so clients can predict where it is between snapshots (src/sim/routine.ts). */
  spots: z.array(z.object({ x: z.number(), z: z.number() })),
  /** legs[i]: the waypoints around trees between spots[i] and the next spot (src/sim/paths.ts). Pass both to
   *  routinePose(spots, ms, legs) to walk the server's own path. */
  legs: z.array(z.array(z.object({ x: z.number(), z: z.number() }))).optional(),
  /**
   * On an errand (chess, src/sim/errand.ts), the route waits. Walk `path` (straight segments) at `speedMps` from
   * `startedAt` (server time); then, with `seat`, sit there with that rotY (the NPC convention, as routinePose) until
   * `errand` is gone. Without `seat` it's the walk home; when it's gone the route walks on from `routeOffsetMs`.
   */
  errand: z
    .object({
      path: z
        .array(z.object({ x: z.number(), z: z.number() }))
        .min(2)
        .max(500),
      startedAt: z.number(),
      speedMps: z.number().positive(),
      seat: z.object({ x: z.number(), z: z.number(), rotY: z.number() }).optional(),
    })
    .optional(),
  /** Who walks at its heels (Lune's Moss, ARRIVALS.companions): clients draw it following this NPC's pose. */
  companion: z.string().optional(),
});
export type NpcState = z.infer<typeof NpcState>;

/** Reliable server messages carry `seq` (> 0) and are replayed on resume; movement snapshots use seq 0. */
const serverEnvelope = { v: z.number().int(), seq: z.number().int().nonnegative() };

export const ServerMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('welcome'),
    ...serverEnvelope,
    /** Deferred systems that are off (src/sim/features.ts): hide their actions and HUD. */
    off: z.array(z.string().max(20)).max(16).optional(),
    playerId: z.string(),
    serverTime: z.number(),
    tick: z.number().int(),
    players: z.array(EntityState),
    npcs: z.array(NpcState),
    resumed: z.boolean(),
    /** Your own look (also on your entry in `players`); missing before your first settler is made. */
    look: SettlerLook.optional(),
    /** The highest first-login notices version this account has seen (`noticesSeen`), or null: show them once per
     *  account, not per device. The server always sends it; optional so older fixtures still parse (missing = null). */
    noticesSeen: z.number().int().nullable().optional(),
    /** A new account whose first settler isn't made yet: open settler creation, then send `settle`. Until then the
     *  player waits at the arrival bank (moves ignored; talk, chat, actions refused with `settle_first`). */
    needsSettler: z.literal(true).optional(),
    /** Between lives: this life is over and no new one is made yet (the final card, then settler creation). */
    between: z.literal(true).optional(),
    /** Voice (plan A) is on here: the client may offer to join. Missing: off. */
    voice: z.literal(true).optional(),
    /** What this player may do (content levels): `canWhisper` only for adults. Never their age or band, and nothing
     *  about anyone else. The client hides `/w` and the whisper toggle when false. */
    you: z
      .object({
        canWhisper: z.boolean(),
        /** Three lives (survival.md §16.6): how many are left. Shown only to this player (the lanterns). */
        lives: z.object({ left: z.number().int().min(0), of: z.number().int().positive() }).optional(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal('snap'),
    ...serverEnvelope,
    tick: z.number().int(),
    players: z.array(EntityState),
    npcs: z.array(NpcState),
    /** Server ms when this was taken, for walking creatures along their `motion`. */
    serverTime: z.number().optional(),
    /** Every creature out within ~60 m of you (survival.md §16.4). */
    creatures: z.array(CreatureState).optional(),
  }),
  z.object({ type: z.literal('joined'), ...serverEnvelope, player: EntityState }),
  /** Voice (plan A): the settlers you can hear now, nearest first; pull only these. Sent when it changes, to those who
   *  have joined voice. */
  z.object({ type: z.literal('voice'), ...serverEnvelope, hear: z.array(z.string()).max(12) }),
  /** Whose voice you have blocked, with names; yours alone. On arrival and after each change. */
  z.object({
    type: z.literal('voiceBlocks'),
    ...serverEnvelope,
    blocked: z.array(z.object({ playerId: z.string(), name: z.string() })).max(200),
  }),
  /** Someone you hear started or stopped talking (a speaking ring over them). */
  z.object({
    type: z.literal('voiceTalking'),
    ...serverEnvelope,
    playerId: z.string(),
    talking: z.boolean(),
  }),
  /** The weather (src/sim/weather.ts): raining now, and whether the ground is wet (raining now or just before). On
   *  arrival and each new hour. The client may draw it; mushrooms that need rain follow `wet`. */
  z.object({ type: z.literal('weather'), ...serverEnvelope, raining: z.boolean(), wet: z.boolean() }),
  /** Your field guide (plan B2, docs/design/decisions/2026-12-21-backend1-field-guide.md): yours alone. Sent on arrival and
   *  whenever it changes. `name` is there only when the naming rule allows (Hank has named it, or found-is-named). */
  z.object({
    type: z.literal('guide'),
    ...serverEnvelope,
    entries: z.array(
      z.object({
        species: z.string(),
        label: z.string(),
        name: z.string().optional(),
        found: z.boolean(),
        facts: z.array(
          z.object({
            id: z.string(),
            text: z.string(),
            how: z.enum(['experiment', 'observation', 'told']),
            confirmed: z.boolean(),
            by: z.string().optional(),
          }),
        ),
      }),
    ),
  }),
  /** A mushroom effect (content/rules/effects.json; plan B1) on someone, or `effect: null` when it's cleared. To the
   *  one who used it (`line`: what it feels like) and, if the effect is `visible`, to everyone: others get no line.
   *  `endsAt` is server ms; the client ends it itself. `prims`: the effect's primitives, which the client draws. */
  z.object({
    type: z.literal('effect'),
    ...serverEnvelope,
    playerId: z.string(),
    effect: z.string().max(24).nullable(),
    endsAt: z.number().optional(),
    line: z.string().max(160).optional(),
    prims: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).optional(),
  }),
  z.object({ type: z.literal('left'), ...serverEnvelope, playerId: z.string() }),
  z.object({
    type: z.literal('npcSay'),
    ...serverEnvelope,
    npcId: z.string(),
    toPlayerId: z.string(),
    replyTo: z.string(),
    text: z.string(),
    /** true when a pre-written line stood in for the AI (outage, budget, bad output). */
    fallback: z.boolean(),
    /** true for the wellbeing path (§16.10): an in-character caring reply; never stored. */
    care: z.boolean(),
    /** Test builds only (LLM_MODE not live): on the reply where this conversation first runs deep (guidance off,
     *  npcs.md §5.3a), for e2e to see it. Never sent by the live town: depth is a relationship value (#161). */
    deep: z.literal(true).optional(),
  }),
  z.object({
    /**
     * Group talk (multiplayer.md §12): a line in a conversation this player is part of but didn't just speak in.
     * Sent only to the group's other members, after the NPC has answered; never a care turn (§16.10).
     */
    type: z.literal('talkHeard'),
    ...serverEnvelope,
    npcId: z.string(),
    /** 'player': a settler's line to the NPC; 'npc': the NPC's line (to `toPlayerId`, or to everyone if absent). */
    kind: z.enum(['player', 'npc']),
    speakerId: z.string(),
    speakerName: z.string(),
    toPlayerId: z.string().optional(),
    text: z.string(),
    fallback: z.boolean(),
  }),
  z.object({
    /** Who is in this NPC's group talk now (on every join and leave); empty when it's over or one-to-one again. */
    type: z.literal('talkGroup'),
    ...serverEnvelope,
    npcId: z.string(),
    members: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  z.object({
    type: z.literal('npcThinking'),
    ...serverEnvelope,
    npcId: z.string(),
    replyTo: z.string(),
    text: z.string(),
  }),
  z.object({
    type: z.literal('error'),
    ...serverEnvelope,
    code: z.enum([
      'bad_message',
      'rate_limited',
      'too_far',
      'npc_busy',
      'unknown_npc',
      'not_joined',
      'act_refused',
      'report_refused',
      'journal_refused',
      'delete_refused',
      'bug_refused',
      'whisper_refused',
      'ghost',
      'rebirth_refused',
      'chess_refused',
      'settle_refused',
      'settle_first',
    ]),
    replyTo: z.string().optional(),
    /** `ghost`: an NPC can't hear a ghost (talk). act_refused / report_refused: why, short and plain ("nothing to eat there", "not at your tent"). */
    reason: z.string().max(120).optional(),
  }),
  z.object({ type: z.literal('refresh'), ...serverEnvelope, reason: z.string() }),
  /**
   * The one chess game (docs/design/chess.md), to everyone on join and on every change. `game` lingers 2 minutes
   * after it ends (the result on both boards), then is null. `waiting`: someone waiting for a player. `seated`: only
   * in the copy sent to that player, while they're seated and choosing.
   */
  z.object({
    type: z.literal('chess'),
    ...serverEnvelope,
    game: ChessGame.nullable(),
    waiting: z.object({ board: z.enum(CHESS_BOARD_IDS), name: z.string() }).nullable(),
    seated: z.object({ board: z.enum(CHESS_BOARD_IDS) }).optional(),
  }),
  /** Someone started waiting for a chess partner: a toast on every online screen (at most once per player per 10 min). */
  z.object({
    type: z.literal('chessWaiting'),
    ...serverEnvelope,
    board: z.enum(CHESS_BOARD_IDS),
    name: z.string(),
  }),
  /**
   * A player said something (multiplayer.md §12). Everyone gets it for the chat log (the global channel); clients
   * show a speech bubble when the speaker is within ~10 m of them (x, z: where they stood when they said it).
   * Player text: render as text, never HTML.
   */
  z.object({
    type: z.literal('chat'),
    ...serverEnvelope,
    fromId: z.string(),
    fromName: z.string(),
    mode: z.enum(['say', 'whisper']),
    /** A whisper: who it's to. Sent only to them and, as an echo, to the sender. */
    to: z.string().optional(),
    toName: z.string().optional(),
    text: z.string(),
    x: finite,
    z: finite,
  }),
  /** The player's own inventory, whole (sent on join and after any change). Item definitions are content. */
  z.object({
    type: z.literal('inventory'),
    ...serverEnvelope,
    ...Inventory.shape,
    /** Mushrooms Hank hasn't named for you: show `label` (and the hunch), never the item's name from items.json. */
    labels: z
      .record(itemId, z.object({ label: z.string().max(80), hunch: z.enum(['safe', 'unsafe']).optional() }))
      .optional(),
  }),
  /**
   * The mushroom spots showing now for you (docs/design/drafts/mushrooms.md): on join, after a pick or a naming, and
   * when the hour turns. `label`: the name once Hank has named it for you, else what it looks like. Adult-only species
   * are never sent to young players (launch is 18+, #314; kept in case that changes).
   */
  z.object({
    type: z.literal('fungi'),
    ...serverEnvelope,
    spots: z
      .array(
        z.object({
          id: itemId,
          species: itemId,
          at: z.object({ x: finite, y: finite.optional(), z: finite }),
          label: z.string().max(80),
          hunch: z.enum(['safe', 'unsafe']).optional(),
          /** The mycelium: someone stripped patches near here (1–3, show a dimmer glow); a flush is passing (fuller). */
          stressed: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
          flush: z.literal(true).optional(),
          /** Caps on the patch now: show up to as many as the model has (cap_00, cap_01, ...); 0 = picked bare, base only. */
          caps: z.number().int().min(0).max(100).optional(),
          /** Only for species that glow part of the day (jellylamp): glowing now or not. Absent: glows while shown. */
          lit: z.boolean().optional(),
        }),
      )
      .max(1000),
  }),
  /**
   * The player's own body (survival.md §16.3): sent on join and whenever the band changes. The UI shows the band and
   * body cues (slower, blurred edges when low), never the number; `hunger` (0–100) is for the client to map cues.
   */
  z.object({
    type: z.literal('needs'),
    ...serverEnvelope,
    hunger: finite,
    /** How their stomach feels: the UI shows this (and body cues), never the number. */
    stomach: z.enum(['fed', 'peckish', 'hungry', 'starving']),
    /** Weak after the bedside scene: 0 (just up) … 1 (recovered); absent when well. The client walks at
     *  `speed` + (1 − speed) × recovery, with no running or jumping, and washes out the edges a little. */
    weak: z
      .object({ recovery: z.number().min(0).max(1), speed: z.number().min(0).max(1), endsAt: finite })
      .optional(),
  }),
  /** The deal card's answer: would the NPC agree to these terms, and what it says (in voice when characters' bank has
   *  it, else plain). A refusal is a code (shared/deals.ts REFUSALS); the client never decides. */
  z.object({
    type: z.literal('dealCard'),
    ...serverEnvelope,
    replyTo: z.string(),
    terms: DealTerms,
    ok: z.boolean(),
    why: z.enum(REFUSALS).optional(),
    line: z.string().max(200),
  }),
  /** What an NPC has on the shelf now (whole items) and which of them it lends. No prices: the NPC's line on a card is
   *  the feedback. */
  z.object({
    type: z.literal('dealWares'),
    ...serverEnvelope,
    replyTo: z.string(),
    npcId: z.string(),
    stock: z.array(DealItem).max(32),
    lends: z.array(z.string()).max(8),
  }),
  /** A deal the NPC and player seemed to settle on in the talk (phase B), already checked in code: open the card
   *  pre-filled with `terms`. `ok`/`why`/`line` are the NPC's rules on them, as for `dealCard`. Nothing is bound. */
  z.object({
    type: z.literal('dealSuggest'),
    ...serverEnvelope,
    npcId: z.string(),
    terms: DealTerms,
    ok: z.boolean(),
    why: z.enum(REFUSALS).optional(),
    line: z.string().max(200),
  }),
  /** A deal agreed or settled: the deal as stored now; `outcome` on a settle. The bag follows as `inventory`. */
  z.object({
    type: z.literal('dealDone'),
    ...serverEnvelope,
    replyTo: z.string(),
    deal: Deal,
    outcome: z.enum(['kept', 'late', 'mended']).optional(),
    line: z.string().max(200),
  }),
  /** The player's open, late and broken deals, for the journal's "Promises" and the frog (no AI). Sent on arrival,
   *  after every change, and with `events` when a due date comes near or passes. Trust is never in it (#161). */
  z.object({
    type: z.literal('agreements'),
    ...serverEnvelope,
    deals: z.array(Deal).max(32),
    events: z.array(DealEvent).optional(),
  }),
  /** What a survival action or a gift did (ate, found, full, xp…), for messages and sounds. `from`: an NPC's gift.
   *  A town event's keepsake comes as { kind: 'gift', item, note }: `note` is characters' keepsake line, to show. */
  z.object({
    type: z.literal('survival'),
    ...serverEnvelope,
    replyTo: z.string().optional(),
    from: z.string().optional(),
    events: z.array(z.looseObject({ kind: z.string() })),
    /** Time away just caught up on arrival (ms), when there was any. */
    awayMs: z.number().optional(),
  }),
  /** Creatures out near you (survival.md §16.4; agreed 2026-12-16): only the ones whose path changed, between
   *  snapshots. Walk each along `motion` by `serverTime`; `dna` comes the first time you see one. */
  z.object({
    type: z.literal('creatures'),
    ...serverEnvelope,
    serverTime: z.number(),
    creatures: z.array(CreatureState),
  }),
  /** Creatures no longer out: hunted (by anyone), left (nobody near) or died. Reliable. */
  z.object({
    type: z.literal('gone'),
    ...serverEnvelope,
    gone: z.array(z.object({ id: z.string(), why: z.enum(['hunted', 'left', 'died']) })),
  }),
  /** You wake from near death in bed and this NPC is sitting with you (survival.md §16.2). Their first line follows as
   *  an `npcSay`; the meal comes as a `survival` gift, and you eat it yourself. */
  z.object({ type: z.literal('bedside'), ...serverEnvelope, npcId: z.string() }),
  /**
   * You are a ghost (survival.md §16.6), sent when you die, on arrival while you are one, and after each practice:
   * how long is left to re-embody, and how far you've come (the step's words are in
   * content/cast/near-death/words.json). `returned`: you're back in your body, weak and hungry.
   */
  z.object({
    type: z.literal('ghost'),
    ...serverEnvelope,
    /** `final`: this life is over (the words' `final` card, then Begin again → settler creation → `rebirth`). Sent
     *  until a new life is made, so a reload lands back on the card. */
    state: z.enum(['ghost', 'returned', 'final']),
    /** final: the life that ended (text only), and where its tree stands. */
    name: z.string().optional(),
    at: z.object({ x: finite, z: finite }).optional(),
    cause: z.enum(GHOST_CAUSES).optional(),
    diedAt: finite.optional(),
    msLeft: finite.optional(),
    lastDay: z.boolean().optional(),
    /** ghost: lives left after this death (1 or 2; the last one is final, with no ghost). */
    livesLeft: z.number().int().min(0).optional(),
    step: z.enum(['touch', 'nudge', 'hold', 'use', 'embodied']).optional(),
    stepUp: z.boolean().optional(),
    progress: z.number().min(0).max(1).optional(),
    replyTo: z.string().optional(),
  }),
  /** Your report is in the well. Nothing else happens anywhere. */
  z.object({ type: z.literal('reportDone'), ...serverEnvelope, replyTo: z.string() }),
  /** Your journal (arcs.md §6.1), whole: on joining if you have one, when it's given, and after every change. Only
   *  ever to its owner. `prompt`: your buddy's pending prompt, if any. */
  z.object({
    type: z.literal('journal'),
    ...serverEnvelope,
    journal: z.object({
      buddy: z.object({ npcId: z.string(), name: z.string() }),
      prompt: z
        .object({ id: z.string(), npcId: z.string(), dayKey: z.string(), text: z.string() })
        .nullable(),
      entries: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          body: z.string(),
          promptId: z.string().nullable(),
          sharedAt: z.number().nullable(),
          response: z.string().nullable(),
          createdAt: z.number(),
          updatedAt: z.number(),
        }),
      ),
    }),
  }),
  /** A draft is saved: its id (new or the same). */
  z.object({
    type: z.literal('journalSaved'),
    ...serverEnvelope,
    replyTo: z.string(),
    entryId: z.string(),
    updatedAt: z.number(),
  }),
  /** Your account is deleted; the socket closes next (4007). */
  z.object({ type: z.literal('accountDeleted'), ...serverEnvelope, replyTo: z.string() }),
  /** Your bug report is in the well (and, on a live game, on its way to GitHub). */
  z.object({ type: z.literal('bugReported'), ...serverEnvelope, replyTo: z.string() }),
  /** The new life is made (`playerId`: the new person's); the socket closes with 4004 next, so reconnect. */
  z.object({ type: z.literal('reborn'), ...serverEnvelope, replyTo: z.string(), playerId: z.string() }),
  /** Your first settler is made: the same person, now with their own name and look. */
  z.object({
    type: z.literal('settled'),
    ...serverEnvelope,
    replyTo: z.string(),
    playerId: z.string(),
    name: z.string(),
    look: SettlerLook.optional(),
    /** A new arrival is moved here, beside the tent that's already theirs: the client takes this pose. */
    pose: z.object({ x: z.number(), y: z.number(), z: z.number(), rotY: z.number() }).optional(),
  }),
  /** The first session's card, on join and whenever it changes; `lesson` null: the lessons are over. */
  z.object({ type: z.literal('lesson'), ...serverEnvelope, lesson: LessonView.nullable() }),
  /** What NPCs have asked this settler for, and whom "Take mushrooms together" is open with. */
  z.object({
    type: z.literal('requests'),
    ...serverEnvelope,
    open: z
      .array(z.object({ npcId: z.string(), item: z.string(), qty: z.number().int().positive() }))
      .max(32),
    together: z.array(z.string()).max(32),
  }),
  /** Prewritten lines an NPC says to this settler. */
  z.object({
    type: z.literal('npcLines'),
    ...serverEnvelope,
    replyTo: z.string().optional(),
    npcId: z.string(),
    lines: z.array(z.string()).max(8),
  }),
  /** A note to you from the town's keepers (Azia's warning, specs/trials.md §2), once, on arrival. */
  z.object({ type: z.literal('notice'), ...serverEnvelope, from: z.string(), text: z.string() }),
  /** Every camp in the town (survival.md §16.2), on join and whenever one changes: the standing tent and/or a claim
   *  marker that goes up at `standsAt` (the next dawn). */
  /**
   * Memorial trees (survival.md §16.6): where settlers died for good. `growth` sapling..1 over four weeks; they never go.
   * Sent on arrival and to everyone when one appears.
   */
  z.object({
    type: z.literal('memorials'),
    ...serverEnvelope,
    memorials: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        x: finite,
        z: finite,
        diedAt: finite,
        growth: z.number(),
        /** Shaped like them (agreed with props): that life's kin, build, hair, parts and glow. The server always sends
         *  it; optional so older fixtures still parse (missing: draw the plain drifter). */
        shape: MemorialShape.optional(),
      }),
    ),
  }),
  /**
   * The town project's events (specs/town-project-v1.md; src/sim/town-events.ts), on hello and whenever one changes:
   * the one coming up or under way, and the last few that ended. `session`/`of`: which evening (the reading circle
   * has three); startsAt/endsAt are that evening's. Props show set-up pieces from `setupAt` until `endsAt`.
   */
  z.object({
    type: z.literal('townEvents'),
    ...serverEnvelope,
    events: z.array(
      z.object({
        id: z.string(),
        kind: z.string(),
        name: z.string(),
        placeId: z.string(),
        x: finite,
        z: finite,
        session: z.number().int().min(1),
        of: z.number().int().min(1),
        setupAt: z.number(),
        startsAt: z.number(),
        endsAt: z.number(),
        state: z.enum(['announced', 'happening', 'done', 'fizzled']),
      }),
    ),
  }),
  /**
   * Who lives in town now (src/sim/arrivals.ts): the founders and whoever has arrived, in order. On hello and when
   * someone arrives. Snapshots are range-limited, so this is what to read for "is Augie here yet" (his tent, the frog).
   */
  z.object({ type: z.literal('townsfolk'), ...serverEnvelope, npcIds: z.array(z.string()) }),
  z.object({
    type: z.literal('camps'),
    ...serverEnvelope,
    camps: z.array(
      z.object({
        playerId: z.string(),
        name: z.string(),
        tent: z.object({ x: finite, z: finite, shape: z.string(), colour: z.string() }).optional(),
        claim: z
          .object({ x: finite, z: finite, shape: z.string(), colour: z.string(), standsAt: z.number() })
          .optional(),
      }),
    ),
  }),
  /** You're asleep in your tent: everything is saved. The client says goodnight and closes the connection. */
  /** You're asleep (logged off safely). `underStars`: at your claim, before the tent stands at dawn. */
  z.object({
    type: z.literal('slept'),
    ...serverEnvelope,
    replyTo: z.string(),
    underStars: z.literal(true).optional(),
  }),
  z.object({ type: z.literal('pong'), ...serverEnvelope, serverTime: z.number() }),
  // Admin only: sent to Azia's sockets alone.
  z.object({
    type: z.literal('adminWelcome'),
    ...serverEnvelope,
    keeper: z.object({ id: z.string(), name: z.string(), x: finite, z: finite, rotY: finite }),
    well: z.object({ x: finite, z: finite }),
    /** Cards still waiting for her click (they survive reconnects and reloads). */
    pending: z.array(ActionCard),
    /** Wellbeing alerts she hasn't marked seen yet (§16.10), newest first. */
    alerts: z.array(WellbeingAlert),
  }),
  /** At once, to every one of Azia's sockets: a player said they are going to kill themselves (§16.10). */
  z.object({ type: z.literal('adminAlert'), ...serverEnvelope, alert: WellbeingAlert }),
  z.object({
    type: z.literal('adminReply'),
    ...serverEnvelope,
    replyTo: z.string(),
    text: z.string(),
    fallback: z.boolean(),
    actions: z.array(ActionCard),
  }),
  z.object({
    type: z.literal('adminDone'),
    ...serverEnvelope,
    actionId: z.string(),
    ok: z.boolean(),
    text: z.string(),
    /** New cards this click produced (a written prompt to review). */
    actions: z.array(ActionCard),
  }),
  /**
   * One line of an NPC–NPC talk, to each player close enough to overhear it (living-npcs.md §14.6, npcs.md §5.5).
   * A talk's lines arrive together; the client shows line `i` of `n` after `i × gapMs`. `ambient`: a pre-written
   * exchange stood in (no AI; it changes nothing).
   */
  z.object({
    type: z.literal('npcLine'),
    ...serverEnvelope,
    talkId: z.string(),
    npcId: z.string(),
    toNpcId: z.string(),
    text: z.string(),
    i: z.number().int().nonnegative(),
    n: z.number().int().positive(),
    gapMs: z.number().int().nonnegative(),
    ambient: z.boolean(),
  }),
  /**
   * The Forum (living-npcs.md §14.7), after `welcome`: the last 7 days of items, newest edition first.
   * `lastVisit`: when this player last got the Forum (null the first time); items posted after it go under
   * "Since you were last here".
   */
  z.object({
    type: z.literal('forum'),
    ...serverEnvelope,
    masthead: z.string(),
    tagline: z.string(),
    lastVisit: z.number().nullable(),
    items: z.array(ForumItem),
  }),
  /** News about her approved changes (e.g. the pull request is up). */
  z.object({ type: z.literal('adminNews'), ...serverEnvelope, text: z.string() }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;

/** A server message before the envelope is stamped on. */
export type ServerPayload = ServerMessage extends infer M
  ? M extends ServerMessage
    ? Omit<M, 'v' | 'seq'>
    : never
  : never;
