// Every WebSocket message, both directions, as zod schemas (§19.1). Types derive from these.
import { z } from 'zod';
import { ForumItem } from './forum.ts';
import { MAX_CHAT_CHARS, MAX_NAME_CHARS, MAX_SAY_CHARS } from './protocol.ts';
import { Inventory, MAX_SLOTS, MAX_STACK } from './items.ts';

const finite = z.number().finite();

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
  z.object({ type: z.literal('typing'), ...clientEnvelope, npcId: z.string().max(32) }),
  /** Player chat to other players (multiplayer.md §12). Whisper comes later as another mode. */
  z.object({
    type: z.literal('chat'),
    ...clientEnvelope,
    text: z.string().trim().min(1).max(MAX_CHAT_CHARS),
  }),
  /** A survival action on the player's own things (survival.md §16.3–16.5). The server decides; it answers with
   *  `inventory`, `needs` and `survival`, or `error` (act_refused, with a reason). Retries are safe (msgId). */
  z.object({
    type: z.literal('act'),
    ...clientEnvelope,
    action: z.discriminatedUnion('type', [
      z.object({ type: z.literal('eat'), slot: z.number().int().min(0).max(MAX_SLOTS) }),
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
      /** Sleep in your tent: the safe way to log off. The server answers `slept`; then the client closes. */
      z.object({ type: z.literal('sleep') }),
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

export const EntityState = z.object({ id: z.string(), name: z.string(), ...pos });
export type EntityState = z.infer<typeof EntityState>;

/** NPCs also send their route clock, so clients can predict where they walk (and see them stop to talk). */
export const NpcState = EntityState.extend({
  routeOffsetMs: z.number(),
  pausedAt: z.number().nullable(),
  /** The spots its routine walks between, so clients can predict where it is between snapshots (src/sim/routine.ts). */
  spots: z.array(z.object({ x: z.number(), z: z.number() })),
  /** legs[i]: the waypoints around trees between spots[i] and the next spot (src/sim/paths.ts). Pass both to
   *  routinePose(spots, ms, legs) to walk the server's own path. */
  legs: z.array(z.array(z.object({ x: z.number(), z: z.number() }))).optional(),
});
export type NpcState = z.infer<typeof NpcState>;

/** Reliable server messages carry `seq` (> 0) and are replayed on resume; movement snapshots use seq 0. */
const serverEnvelope = { v: z.number().int(), seq: z.number().int().nonnegative() };

export const ServerMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('welcome'),
    ...serverEnvelope,
    playerId: z.string(),
    serverTime: z.number(),
    tick: z.number().int(),
    players: z.array(EntityState),
    npcs: z.array(NpcState),
    resumed: z.boolean(),
  }),
  z.object({
    type: z.literal('snap'),
    ...serverEnvelope,
    tick: z.number().int(),
    players: z.array(EntityState),
    npcs: z.array(NpcState),
  }),
  z.object({ type: z.literal('joined'), ...serverEnvelope, player: EntityState }),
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
    ]),
    replyTo: z.string().optional(),
    /** act_refused: why, short and plain ("nothing to eat there", "not at your tent"). */
    reason: z.string().max(120).optional(),
  }),
  z.object({ type: z.literal('refresh'), ...serverEnvelope, reason: z.string() }),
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
    mode: z.enum(['say']),
    text: z.string(),
    x: finite,
    z: finite,
  }),
  /** The player's own inventory, whole (sent on join and after any change). Item definitions are content. */
  z.object({ type: z.literal('inventory'), ...serverEnvelope, ...Inventory.shape }),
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
  }),
  /** What a survival action or a gift did (ate, found, full, xp…), for messages and sounds. `from`: an NPC's gift. */
  z.object({
    type: z.literal('survival'),
    ...serverEnvelope,
    replyTo: z.string().optional(),
    from: z.string().optional(),
    events: z.array(z.looseObject({ kind: z.string() })),
    /** Time away just caught up on arrival (ms), when there was any. */
    awayMs: z.number().optional(),
  }),
  /** Every camp in the town (survival.md §16.2), on join and whenever one changes: the standing tent and/or a claim
   *  marker that goes up at `standsAt` (the next dawn). */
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
  z.object({ type: z.literal('slept'), ...serverEnvelope, replyTo: z.string() }),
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
