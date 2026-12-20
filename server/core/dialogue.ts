// One live dialogue turn with a cast NPC (§20.3 interleaving rules, §15, §16.10). Live dialogue does not
// queue behind background jobs: it calls the AI client directly, at the highest priority.
import { DealProposal } from '../../shared/deals.ts';
import { goOf, type Go } from '../../src/sim/in-game.ts';
import {
  dropBanned,
  dropFillerOpener,
  dropRepeats,
  dropWindDown,
  saysSomething,
} from '../../src/sim/repeats.ts';
import { WORLD } from '../../shared/world.ts';
import { SIM_CONFIG, PRIORITY } from '../../src/sim/config.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { distance2d, type Pose } from '../../src/sim/movement.ts';
import { looksLikeInjection, type TextRecord } from '../../src/sim/records.ts';
import type { Rng } from '../../src/sim/rng.ts';
import {
  buildDialogue,
  buildFarewell,
  buildOpener,
  cleanName,
  DialogueOutput,
  DialogueTurnOutput,
  judgementOf,
  linesFor,
  type LifeContext,
} from '../../src/sim/npcTurn.ts';
import type { Npc } from '../../src/sim/cast.ts';
import { CONVERSATION, type WrapUp } from '../../src/sim/conversation.ts';
import { mayStateIntent } from '../../src/sim/wellbeing.ts';
import type { Judgement } from '../../shared/judge.ts';
import { TOWN_BANNED } from '../../shared/cast.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { Conversation } from './conversation.ts';
import type { GroupMember } from './talk-group.ts';
import type { Outbox } from './net.ts';

export interface TalkDeps {
  /** The NPC this conversation is with (the registry, src/sim/cast.ts). */
  npc: Npc;
  sql: Sql;
  clock: Clock;
  rng: Rng;
  llm: Llm;
  outbox: Outbox;
  conv: Conversation;
  poseOf(playerId: string): Pose | undefined;
  /** What the NPC is busy with right now, if anything (from its temperament or, later, its plan). */
  busyWith(): string | undefined;
  /** The NPC's own life for a conversation with this player (time, activity, goals, memories, conduct). */
  life(playerId: string): LifeContext | undefined;
  /** Keep a private thought from a conversation (never on the wellbeing path). */
  remember(playerId: string, thought: string, importance: number): void;
  /** This turn's quote-bank lines and guidance, for what's being said (trusted text; ids of the lines offered). */
  turnExtras?(
    playerId: string,
    about: string,
  ): {
    quotes?: string;
    guidance?: string;
    quoteIds: string[];
    /** Deal notes for this turn (DealStore.notes): the trusted text, the one-off ids it carries, their AI-down line. */
    deals?: { text?: string; wronged: string[]; fallback?: string };
    /** The trusted unnamed-mushrooms line (Hank, when it applies). */
    mushrooms?: string;
  };
  /** This answered turn carried these one-off deal lines: never again (marked on inclusion, whatever the model did). */
  dealNotesDelivered?(playerId: string, dealIds: readonly string[]): void;
  /** A scene's own line when the AI can't answer (the bedside scene, survival.md §16.2), instead of the outage pool. */
  fallbackLine?(playerId: string): string | undefined;
  /** Where the NPC is, when something other than its route decides (sitting by a bed, survival.md §16.2). */
  npcAt?(): { x: number; z: number };
  /** After each answered player turn (once per message), with the judgement if there was one (none for care turns
   *  or AI-down replies). The bedside scene counts its turns here. */
  turnDone?(playerId: string, j: Judgement | null, msgId: string): void;
  /** The turn suggested a deal (phase B): a pre-fill for the card, checked in code before anything is shown. */
  proposed?(playerId: string, p: DealProposal): void;
  /** The reply agreed to walk with them (src/sim/in-game.ts); the server decides whether it can. */
  go?(playerId: string, go: Go): void;
  /** The NPC brought up what's on its mind (src/sim/mind.ts): this settler has heard it. Never on care turns. */
  mindRaised?(playerId: string): void;
  /** The player's line looked like a prompt injection (security.md §15): an ops alert, never the text. */
  injected?(playerId: string): void;
  /** The NPC judged the player's turn (npcs.md §5.3): code turns it into friendship. Never for care turns. */
  judged?(playerId: string, j: Judgement, lineId: string): void;
  /** Test builds only: true once, on the turn this conversation first runs deep (npcSay `deep`). */
  deepSignal?(playerId: string): boolean;
  /**
   * §16.10: a player said they are going to kill themselves. Azia is told at once (admin view); the text is kept
   * only in the admin-only alerts table. `source` says whether the model decided it or, with the AI down, only the
   * keyword pre-filter matched.
   */
  alert(a: {
    playerId: string;
    playerName: string;
    npcId: string;
    text: string;
    source: 'model' | 'keyword';
    /** The triggering line's id (left out of the alert's context). */
    lineId: string;
  }): void;
  /**
   * The care exchange, held in memory only (never SQL, never in anyone else's prompt) so the NPC can stay with the
   * player for the rest of this conversation. Dropped when a new conversation starts, and with the object.
   */
  care: Map<string, TextRecord[]>;
  /** Group talk (multiplayer.md §12). Absent: one-to-one only, and a busy NPC answers npc_busy. */
  group?: TalkGroupDeps;
  log(e: Record<string, unknown>): void;
}

/** This NPC's group talk, for dialogue (the store is server/core/talk-group.ts; town-core decides who may join). */
export interface TalkGroupDeps {
  /** Everyone in it, host included, longest-standing first; [] for a one-to-one talk. */
  members(): readonly GroupMember[];
  /** Join the talk the NPC is having with `hostId`, or why not. Inside the turn's transaction. */
  join(playerId: string, playerName: string, hostId: string, now: number): 'joined' | 'private' | 'full';
  /** This member's turn took the care path (§16.10): from now on they talk with the NPC alone, unseen. */
  markPrivate(playerId: string, now: number): void;
  /** Someone joined: tell everyone in it who's there (talkGroup). */
  changed(): void;
  /** A settler's line the group heard: kept for report snapshots like public chat (7 days, reports only). */
  heard?(playerId: string, text: string): void;
}

/** The group a speaker is talking in: null when it's one-to-one, or when they talk alone (private) or nobody else
 *  in it can hear. Then the turn is exactly a one-to-one turn. */
interface GroupTurn {
  since: number;
  members: readonly GroupMember[];
  /** Who hears this turn: the other members, not private. */
  listeners: readonly GroupMember[];
}

function groupTurn(d: TalkDeps, playerId: string): GroupTurn | null {
  const members = d.group?.members() ?? [];
  const me = members.find((m) => m.id === playerId);
  if (members.length < 2 || !me || me.privateSince !== null) return null;
  const listeners = members.filter((m) => m.id !== playerId && m.privateSince === null);
  if (!listeners.length) return null;
  return { since: Math.min(...members.map((m) => m.joinedAt)), members, listeners };
}

export interface TalkIntent {
  playerId: string;
  playerName: string;
  msgId: string;
  npcId: string;
  text: string;
}

type Stored = { text: string; fallback: boolean; care: boolean; deep?: true };

/** In mock mode (no AI), a player turn this long or longer is judged as recognised and continuing (test builds). */
export const MOCK_DEEP_CHARS = 60;

export async function talk(d: TalkDeps, t: TalkIntent): Promise<void> {
  const { sql, clock, outbox } = d;
  const now = clock.now();
  const err = (code: 'too_far' | 'npc_busy' | 'unknown_npc') =>
    outbox.unsequenced(t.playerId, { type: 'error', code, replyTo: t.msgId });

  // Idempotency (§20.3): a retried msgId gets its original answer, never a second AI call.
  const seen = sql.one<{ status: string; result: string | null }>(
    'SELECT status, result FROM idempotency WHERE player_id = ? AND msg_id = ?',
    t.playerId,
    t.msgId,
  );
  if (seen?.status === 'done' && seen.result) return say(d, t, JSON.parse(seen.result) as Stored);
  if (seen) {
    // Still running, unless the turn died with the DO (crash mid-AI-call): then it may run again.
    const at =
      sql.one<{ at: number }>(
        'SELECT at FROM idempotency WHERE player_id = ? AND msg_id = ?',
        t.playerId,
        t.msgId,
      )?.at ?? now;
    if (now - at < SIM_CONFIG.npc.conversationLeaseMs) return;
    sql.run('DELETE FROM idempotency WHERE player_id = ? AND msg_id = ?', t.playerId, t.msgId);
  }
  if (t.npcId !== d.npc.id) return err('unknown_npc');
  const me = d.poseOf(t.playerId);
  if (!me || distance2d(me, d.npcAt?.() ?? d.conv.pose(now)) > WORLD.talkRange) return err('too_far');

  // A new conversation starts without any earlier care exchange (§16.10: it is kept for one conversation only).
  const inGroup = (d.group?.members() ?? []).some((m) => m.id === t.playerId);
  if (d.conv.with(now) !== t.playerId && !inGroup) d.care.delete(t.playerId);

  // Take the NPC's conversation lease, record the intent, store the player's line: one transaction.
  const flagged = looksLikeInjection(t.text);
  if (flagged) d.injected?.(t.playerId);
  const said: TextRecord = {
    id: `l_${t.playerId}_${t.msgId}`, // one line per message, even if a crashed turn is retried
    source: 'player',
    speakerId: t.playerId,
    speakerName: t.playerName,
    kind: 'said',
    taint: true,
    flagged,
    text: t.text,
  };
  let joined = false;
  const lease = sql.tx(() => {
    let version = d.conv.take(t.playerId, now);
    // Talking with someone else: join them (group talk, multiplayer.md §12), unless that talk is private or full.
    // The host keeps the lease; a member's turn keeps it alive for everyone.
    let host = t.playerId;
    if (version === 'busy') {
      const h = d.conv.with(now);
      if (!d.group || !h) return 'busy' as const;
      if (!d.group.members().some((m) => m.id === t.playerId)) {
        const j = d.group.join(t.playerId, t.playerName, h, now);
        if (j !== 'joined') {
          d.log({ ev: 'group_refused', npc: t.npcId, player: t.playerId, why: j });
          return 'busy' as const;
        }
        joined = true;
      }
      host = h;
      version = d.conv.row().version;
    }
    d.conv.touch(host, now, true);
    sql.run(
      "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'pending', ?)",
      t.playerId,
      t.msgId,
      now,
    );
    insertLine(sql, t.npcId, t.playerId, said, now);
    return { version, host };
  });
  if (lease === 'busy') return err('npc_busy');
  if (joined) {
    d.log({ ev: 'group_joined', npc: t.npcId, player: t.playerId });
    d.group?.changed();
  }
  if (flagged) d.log({ ev: 'injection_flag', player: t.playerId });

  // A pre-written beat hides latency while the reply generates (§14, §20.8).
  outbox.unsequenced(t.playerId, {
    type: 'npcThinking',
    npcId: t.npcId,
    replyTo: t.msgId,
    text: d.rng.pick(linesFor(d.npc).thinking),
  });

  // This conversation's care exchange, if any, is part of what the NPC has in mind right now (memory only).
  const cared = d.care.get(t.playerId) ?? [];
  // In a group: everyone's lines since it formed (and the speaker's own before), each with its speaker's name.
  const group = groupTurn(d, t.playerId);
  const history = [
    ...(group
      ? groupLines(sql, t.npcId, t.playerId, group, said.id)
      : recentLines(sql, t.npcId, t.playerId, said.id)),
    ...cared,
  ];
  const alreadySaid = group
    ? groupLines(sql, t.npcId, t.playerId, group, '', {
        npcOnly: true,
        speakerSince: conversationStart(sql, t.npcId, t.playerId, now) ?? now,
        limit: 20,
      })
    : npcLinesThisConversation(sql, t.npcId, t.playerId, now);
  const listeners = group?.listeners.map((m) => cleanName(m.name)) ?? [];
  // This turn's quotes and guidance (npcs.md §5.2, §5.3a), chosen in code from what's being said.
  const about = [...history.slice(-3).map((l) => l.text), t.text].join(' ');
  const extra = d.turnExtras?.(t.playerId, about) ?? { quoteIds: [] };
  const base = d.life(t.playerId);
  const life = base && {
    ...base,
    ...(extra.quotes && { quotes: extra.quotes }),
    ...(extra.guidance && { guidance: extra.guidance }),
    ...(extra.deals?.text && { deals: extra.deals.text }),
    ...(extra.mushrooms && { mushrooms: extra.mushrooms }),
  };
  const wronged = life ? (extra.deals?.wronged ?? []) : [];
  const ask = (repeated: boolean) => {
    const req = buildDialogue(
      d.npc,
      history,
      said,
      d.rng,
      d.busyWith(),
      life,
      alreadySaid,
      repeated,
      listeners,
    );
    return d.llm.call({
      job: 'dialogue',
      system: req.system,
      user: req.user,
      nonce: req.nonce,
      schema: DialogueTurnOutput,
      priority: PRIORITY.live,
      playerId: t.playerId,
      npcId: t.npcId,
      mock: (): DialogueOutput => ({
        say: mockReply(d.npc, t.text, flagged),
        intent: false,
        // Mock judging, so test builds can reach deep talk without AI: a turn of MOCK_DEEP_CHARS or more scores as
        // recognised and continuing; shorter ones aren't judged (friendship stays put), as before.
        ...(t.text.length >= MOCK_DEEP_CHARS && {
          scores: { relevance: 2, recognition: 3, continuity: 2, warmth: 2 },
          reason: 'mock: a long, thoughtful turn',
        }),
      }),
    });
  };
  // Never the same bit twice in one conversation, and no winding down while they're still here (Azia's playtest):
  // repeated and closing sentences are dropped; if nothing new is left, one more try (§5.5g).
  const earlier = alreadySaid.map((l) => l.text);
  const banned = [...d.npc.voice.banned, ...TOWN_BANNED];
  const fresh = (say: string) =>
    dropFillerOpener(
      dropWindDown(dropRepeats(dropBanned(say, banned).text, earlier).text, t.text).text,
      earlier,
      d.npc.voice.neverOpensWith,
    ).text;
  let res = await ask(false);
  if (res.ok && !res.value.intent) {
    let text = fresh(res.value.say);
    if (text !== res.value.say && !saysSomething(text)) {
      d.log({ ev: 'dialogue_repeat_retry', npc: t.npcId });
      const again = await ask(true);
      if (again.ok) {
        res = again;
        const second = fresh(again.value.say);
        text = again.value.intent || !saysSomething(second) ? again.value.say : second;
      } else text = res.value.say; // AI trouble on the retry: the first reply, as it was
    }
    if (res.ok) res = { ...res, value: { ...res.value, say: text } };
  }

  // Re-check after the await (§20.3): still this conversation, still here?
  const after = clock.now();
  const out: Stored = res.ok
    ? res.value.intent
      ? { text: res.value.say, fallback: false, care: true } // its own in-character reply; kept out of the game
      : { text: res.value.say, fallback: false, care: false }
    : {
        text:
          (!flagged && d.fallbackLine?.(t.playerId)) ||
          (!flagged && wronged.length ? extra.deals?.fallback : undefined) ||
          d.rng.pick(
            flagged
              ? linesFor(d.npc).strange
              : res.reason === 'budget'
                ? linesFor(d.npc).tired
                : linesFor(d.npc).outage,
          ),
        fallback: true,
        care: false,
      };
  if (!res.ok) d.log({ ev: 'dialogue_fallback', reason: res.reason, budget: res.budgetReason });

  // §16.10: tell Azia before the line is forgotten (the alert reads this conversation's earlier lines for context).
  // With no model (AI down, or mock mode), a keyword match alone still alerts her, but the NPC's line stays ordinary.
  const noModel = !res.ok || d.llm.mode === 'mock';
  const alertSource = out.care ? 'model' : noModel && mayStateIntent(t.text) ? 'keyword' : null;
  if (alertSource) {
    d.alert({
      playerId: t.playerId,
      playerName: t.playerName,
      npcId: t.npcId,
      text: t.text,
      source: alertSource,
      lineId: said.id,
    });
    d.log({ ev: 'wellbeing_alert', player: t.playerId, source: alertSource }); // never the text
  }

  let judged: Judgement | null = null;
  let proposal: DealProposal | undefined;
  let walk: Go | undefined;
  let raisedMind = false;
  const answered = sql.tx(() => {
    const npc = d.conv.row();
    const stillOurs =
      lease.host === t.playerId
        ? npc.busy_with === t.playerId && npc.version === lease.version
        : npc.busy_with === t.playerId || // handed the talk when the host left
          (npc.busy_with !== null && !!d.group?.members().some((m) => m.id === t.playerId));
    if (stillOurs && !out.care && !out.fallback) {
      const reply: TextRecord = {
        ...said,
        id: `${said.id}r`,
        source: 'npc',
        speakerId: t.npcId,
        speakerName: d.npc.name,
        flagged: false,
        text: out.text,
      };
      insertLine(sql, t.npcId, t.playerId, reply, after);
      if (res.ok && res.value.thought) d.remember(t.playerId, res.value.thought, res.value.importance ?? 3);
      const j = res.ok ? judgementOf(res.value) : null;
      const used: unknown = res.ok ? res.value.quote_used : null;
      if (typeof used === 'string' && !extra.quoteIds.includes(used))
        d.log({ ev: 'quote_unoffered', npc: t.npcId, id: used.slice(0, 80) }); // never trusted as used
      if (j) d.judged?.(t.playerId, j, said.id);
      if (j && d.deepSignal?.(t.playerId)) out.deep = true;
      judged = j;
      const pp = res.ok ? DealProposal.safeParse((res.value as { proposal?: unknown }).proposal) : null;
      proposal = pp?.success ? pp.data : undefined;
      // Never off a turn that looked like an attack, or one that may state an intent (§15, §16.10).
      walk = res.ok && !flagged && !mayStateIntent(t.text) ? goOf(res.value) : undefined;
      raisedMind = res.ok && (res.value as { raisedMind?: unknown }).raisedMind === true && !!life?.onMind;
    }
    if (out.care) {
      // Kept out of the game (§16.10): no line, no thought, so no gossip or Chronicle (they read lines and memories).
      sql.run('DELETE FROM lines WHERE id = ?', said.id);
      const reply: TextRecord = {
        ...said,
        id: `${said.id}r`,
        source: 'npc',
        speakerId: t.npcId,
        speakerName: d.npc.name,
        flagged: false,
        text: out.text,
      };
      d.care.set(t.playerId, [...cared, said, reply].slice(-6));
    }
    // §16.10 in a group: from now on they talk with the NPC alone; the others see nothing of it, not even a leave.
    if ((out.care || alertSource) && d.group?.members().some((m) => m.id === t.playerId))
      d.group.markPrivate(t.playerId, after);
    if (stillOurs) d.conv.touch(npc.busy_with ?? t.playerId, after, false);
    sql.run(
      "UPDATE idempotency SET status = 'done', result = ? WHERE player_id = ? AND msg_id = ?",
      JSON.stringify(out),
      t.playerId,
      t.msgId,
    );
    return stillOurs;
  });
  // Reliable: if they dropped mid-turn, they get it on resume from the outbox.
  say(d, t, out);
  // The group hears the turn, once the NPC has answered: never a care turn, an alert, or words that may state an
  // intent (the §16.10 pre-filter, as for overheard whispers).
  if (answered && group && !out.care && !alertSource && !mayStateIntent(t.text)) heard(d, t, out);
  if (answered) d.turnDone?.(t.playerId, judged, t.msgId);
  if (answered && proposal) d.proposed?.(t.playerId, proposal);
  if (answered && walk && !out.care) d.go?.(t.playerId, walk);
  if (answered && raisedMind) d.mindRaised?.(t.playerId);
  // Not on care turns (§16.10): the grievance waits for an ordinary talk.
  if (answered && !out.care && wronged.length) d.dealNotesDelivered?.(t.playerId, wronged);
}

/** Group talk: the speaker's line and the NPC's answer, to the members who can hear it (not private, still there). */
function heard(d: TalkDeps, t: TalkIntent, out: Stored): void {
  const now = d.clock.now();
  const members = d.group?.members() ?? [];
  if (!members.some((m) => m.id === t.playerId && m.privateSince === null)) return;
  d.group?.heard?.(t.playerId, t.text);
  for (const m of members) {
    if (m.id === t.playerId || m.privateSince !== null) continue;
    const base = { type: 'talkHeard', npcId: t.npcId } as const;
    d.outbox.reliable(
      m.id,
      {
        ...base,
        kind: 'player',
        speakerId: t.playerId,
        speakerName: t.playerName,
        text: t.text,
        fallback: false,
      },
      now,
    );
    d.outbox.reliable(
      m.id,
      {
        ...base,
        kind: 'npc',
        speakerId: t.npcId,
        speakerName: d.npc.name,
        toPlayerId: t.playerId,
        text: out.text,
        fallback: out.fallback,
      },
      now,
    );
  }
}

function say(d: TalkDeps, t: TalkIntent, out: Stored): void {
  d.outbox.reliable(
    t.playerId,
    { type: 'npcSay', npcId: t.npcId, toPlayerId: t.playerId, replyTo: t.msgId, ...out },
    d.clock.now(),
  );
}

export function insertLine(sql: Sql, npcId: string, playerId: string, r: TextRecord, at: number): void {
  sql.run(
    `INSERT OR IGNORE INTO lines (id, npc_id, player_id, source, speaker_id, speaker_name, kind, taint, flagged, text, at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    r.id,
    npcId,
    playerId,
    r.source,
    r.speakerId,
    r.speakerName,
    r.kind,
    r.taint ? 1 : 0,
    r.flagged ? 1 : 0,
    r.text,
    at,
  );
}

/** When this player's latest conversation with the NPC began: its first line since the talk last went quiet for
 *  longer than a conversation can (src/sim/conversation.ts idleMs). Null if they never spoke. */
export function conversationStart(sql: Sql, npcId: string, playerId: string, now: number): number | null {
  const rows = sql.all<{ at: number }>(
    'SELECT at FROM lines WHERE npc_id = ? AND player_id = ? AND at <= ? ORDER BY at DESC LIMIT 200',
    npcId,
    playerId,
    now,
  );
  if (!rows.length) return null;
  let since = now;
  for (const r of rows) {
    if (since - r.at > CONVERSATION.idleMs) break;
    since = r.at;
  }
  return since === now && (rows[0]?.at ?? 0) < now - CONVERSATION.idleMs ? null : since;
}

/** What the NPC has said to this player in this conversation, at most 20. */
function npcLinesThisConversation(sql: Sql, npcId: string, playerId: string, now: number): TextRecord[] {
  const since = conversationStart(sql, npcId, playerId, now) ?? now;
  return recentLines(sql, npcId, playerId, '', { npcOnly: true, since, limit: 20 });
}

function recentLines(
  sql: Sql,
  npcId: string,
  playerId: string,
  excludeId: string,
  o: { npcOnly?: boolean; since?: number; limit?: number } = {},
): TextRecord[] {
  return sql
    .all<{
      id: string;
      source: string;
      speaker_id: string;
      speaker_name: string;
      kind: string;
      taint: number;
      flagged: number;
      text: string;
    }>(
      `SELECT * FROM (SELECT * FROM lines WHERE npc_id = ? AND player_id = ? AND id != ? AND at >= ?${o.npcOnly ? " AND source = 'npc'" : ''} ORDER BY at DESC LIMIT ?) ORDER BY at`,
      npcId,
      playerId,
      excludeId,
      o.since ?? 0,
      o.limit ?? 8,
    )
    .map((r) => ({
      id: r.id,
      source: r.source as TextRecord['source'],
      speakerId: r.speaker_id,
      speakerName: r.speaker_name,
      kind: r.kind as TextRecord['kind'],
      taint: r.taint === 1,
      flagged: r.flagged === 1,
      text: r.text,
    }));
}

/**
 * A group turn's records: the speaker's own lines (as a one-to-one talk reads them; their NPC lines only since
 * `speakerSince`), and everyone else's since the group formed, minus what a private member said after going private.
 */
function groupLines(
  sql: Sql,
  npcId: string,
  speakerId: string,
  g: GroupTurn,
  excludeId: string,
  o: { npcOnly?: boolean; speakerSince?: number; limit?: number } = {},
): TextRecord[] {
  const others = g.members.filter((m) => m.id !== speakerId);
  const privateSince = new Map(others.map((m) => [m.id, m.privateSince]));
  const limit = o.limit ?? 8;
  const rows = sql.all<{
    id: string;
    player_id: string;
    source: string;
    speaker_id: string;
    speaker_name: string;
    kind: string;
    taint: number;
    flagged: number;
    text: string;
    at: number;
  }>(
    `SELECT * FROM lines WHERE npc_id = ? AND id != ?${o.npcOnly ? " AND source = 'npc'" : ''}
       AND ((player_id = ? AND at >= ?) OR (player_id IN (${others.map(() => '?').join(', ')}) AND at >= ?))
     ORDER BY at DESC, rowid DESC LIMIT ?`,
    npcId,
    excludeId,
    speakerId,
    o.speakerSince ?? 0,
    ...others.map((m) => m.id),
    g.since,
    limit * 4,
  );
  return rows
    .filter((r) => {
      const p = privateSince.get(r.player_id);
      return p === undefined || p === null || r.at < p;
    })
    .slice(0, limit)
    .reverse()
    .map((r) => ({
      id: r.id,
      source: r.source as TextRecord['source'],
      speakerId: r.speaker_id,
      speakerName: r.speaker_name,
      kind: r.kind as TextRecord['kind'],
      taint: r.taint === 1,
      flagged: r.flagged === 1,
      text: r.text,
    }));
}

/** Deterministic mock replies for UI work (LLM_MODE=mock). */
function mockReply(npc: Npc, text: string, flagged: boolean): string {
  if (flagged) return linesFor(npc).strange[0] as string;
  const words = text.split(/\s+/).filter((w) => w.length > 3);
  const w = words[words.length - 1]?.replace(/[^\p{L}]/gu, '');
  return w ? `"${w}"… that's a good word. Tell me more?` : 'Mm. Go on?';
}

export interface OpenerIntent {
  playerId: string;
  playerName: string;
  /** A welcome gift handed over with this opener (src/sim/gifts.ts): the turn is told, and `give` runs when it's sent. */
  gift?: { line: string; fallback: string; give: () => void };
  /** A fixed opening line (the bedside scene's first line): said as written, no AI call. */
  line?: string;
}

/**
 * The NPC starts a conversation (npcs.md §5.5f). Called once per encounter, after decideOpener said yes.
 * Lower priority than a player's own message: near the budget cap it uses a pre-written greeting instead.
 */
export async function open(d: TalkDeps, o: OpenerIntent, stillNear: () => boolean): Promise<boolean> {
  const { sql, clock } = d;
  const now = clock.now();
  const lease = sql.tx(() => d.conv.take(o.playerId, now));
  if (lease === 'busy') return false;

  const history = recentLines(sql, d.npc.id, o.playerId, '');
  const life = d.life(o.playerId);
  const req = buildOpener(
    d.npc,
    history,
    o.playerName,
    d.rng,
    d.busyWith(),
    life && o.gift ? { ...life, gift: o.gift.line } : life,
  );
  const res = o.line
    ? ({ ok: true, value: { say: o.line, intent: false }, costUsd: 0 } as const)
    : await d.llm.call({
        job: 'dialogue',
        system: req.system,
        user: req.user,
        nonce: req.nonce,
        schema: DialogueOutput,
        priority: PRIORITY.overhear,
        playerId: o.playerId,
        npcId: d.npc.id,
        mock: () => ({ say: `Oh, hello, ${o.playerName}.`, intent: false }),
      });
  const greet = res.ok ? res.value.say : d.rng.pick(linesFor(d.npc).greet);
  const text = !res.ok && o.gift ? `${greet} ${o.gift.fallback}` : greet;
  if (!res.ok) d.log({ ev: 'opener_fallback', reason: res.reason });

  // Re-check after the await (§20.3): still ours, and the player hasn't walked off or started talking first.
  const after = clock.now();
  const sent = sql.tx(() => {
    const npc = d.conv.row();
    if (npc.busy_with !== o.playerId || npc.version !== lease) return false;
    if (!stillNear()) {
      d.conv.end(o.playerId, after);
      return false;
    }
    const line: TextRecord = {
      id: `o_${o.playerId}_${after.toString(36)}`,
      source: 'npc',
      speakerId: d.npc.id,
      speakerName: d.npc.name,
      kind: 'said',
      taint: history.length > 0, // derived from earlier player text if it picked up a thread
      flagged: false,
      text,
    };
    insertLine(sql, d.npc.id, o.playerId, line, after);
    d.conv.touch(o.playerId, after, false);
    o.gift?.give(); // in the same transaction as the line that says so
    sql.run(
      'INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)',
      `opener:${d.npc.id}:${o.playerId}`,
      String(after),
    );
    return true;
  });
  if (!sent) return false;
  d.outbox.reliable(
    o.playerId,
    {
      type: 'npcSay',
      npcId: d.npc.id,
      toPlayerId: o.playerId,
      replyTo: `opener:${after}`,
      text,
      fallback: !res.ok,
      care: false,
    },
    after,
  );
  return true;
}

/** When this player last spoke to the NPC, and when the NPC last opened with them (ms since epoch, 0 = never). */
export function lastContact(sql: Sql, npcId: string, playerId: string): { talk: number; opener: number } {
  const talk =
    sql.one<{ t: number | null }>(
      "SELECT MAX(at) AS t FROM lines WHERE npc_id = ? AND player_id = ? AND source = 'player'",
      npcId,
      playerId,
    )?.t ?? 0;
  const opener = Number(
    sql.one<{ value: string }>('SELECT value FROM meta WHERE key = ?', `opener:${npcId}:${playerId}`)
      ?.value ?? 0,
  );
  return { talk, opener };
}

export interface FarewellPayload {
  npcId: string;
  playerId: string;
  playerName: string;
  /** The conversation's last_activity when the wrap-up was decided: if anyone spoke since, it's cancelled. */
  lastActivity: number;
  reason: Exclude<WrapUp, null>;
}

/** The NPC ends the conversation itself (npcs.md §5.5g): AI writes the line; `applyFarewell` re-checks. */
export async function writeFarewell(
  d: TalkDeps,
  f: FarewellPayload,
): Promise<{ text: string; fallback: boolean }> {
  // A group's goodbye is said to everyone there, from the group's lines (never a private member's).
  const group = groupTurn(d, f.playerId);
  const history = group
    ? groupLines(d.sql, d.npc.id, f.playerId, group, '')
    : recentLines(d.sql, d.npc.id, f.playerId, '');
  const others = group?.listeners.map((m) => cleanName(m.name)) ?? [];
  const req = buildFarewell(
    d.npc,
    history,
    f.playerName,
    f.reason,
    d.busyWith(),
    d.rng,
    d.life(f.playerId),
    others,
  );
  const res = await d.llm.call({
    job: 'dialogue',
    system: req.system,
    user: req.user,
    nonce: req.nonce,
    schema: DialogueOutput,
    priority: PRIORITY.overhear,
    playerId: f.playerId,
    npcId: d.npc.id,
    mock: () => ({
      say: "You've gone quiet on me. Let's pick this up another time.",
      intent: false,
    }),
  });
  if (res.ok) return { text: res.value.say, fallback: false };
  d.log({ ev: 'farewell_fallback', reason: res.reason });
  return {
    text: d.rng.pick(linesFor(d.npc).bye),
    fallback: true,
  };
}

/** Inside the job's transaction: only if nobody has spoken since the wrap-up was decided. */
export function applyFarewell(
  d: TalkDeps,
  f: FarewellPayload,
  out: { text: string; fallback: boolean },
): boolean {
  const now = d.clock.now();
  const r = d.conv.row();
  if (r.busy_with !== f.playerId || r.last_activity !== f.lastActivity) return false;
  insertLine(
    d.sql,
    d.npc.id,
    f.playerId,
    {
      id: `b_${f.playerId}_${now.toString(36)}`,
      source: 'npc',
      speakerId: d.npc.id,
      speakerName: d.npc.name,
      kind: 'said',
      taint: true,
      flagged: false,
      text: out.text,
    },
    now,
  );
  d.conv.end(f.playerId, now);
  d.outbox.reliable(
    f.playerId,
    {
      type: 'npcSay',
      npcId: d.npc.id,
      toPlayerId: f.playerId,
      replyTo: `bye:${now}`,
      text: out.text,
      fallback: out.fallback,
      care: false,
    },
    now,
  );
  return true;
}
