// One live dialogue turn with the test NPC (§20.3 interleaving rules, §15, §16.10). Live dialogue does not
// queue behind background jobs: it calls the AI client directly, at the highest priority.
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
  DialogueOutput,
  LINES,
  TEST_NPC,
  type LifeContext,
} from '../../src/sim/testNpc.ts';
import type { WrapUp } from '../../src/sim/conversation.ts';
import { needsCare } from '../../src/sim/wellbeing.ts';
import type { Llm } from '../llm/llm.ts';
import type { Sql } from '../sql.ts';
import type { Conversation } from './conversation.ts';
import type { Outbox } from './net.ts';

export interface TalkDeps {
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
  log(e: Record<string, unknown>): void;
}

export interface TalkIntent {
  playerId: string;
  playerName: string;
  msgId: string;
  npcId: string;
  text: string;
}

type Stored = { text: string; fallback: boolean; care: boolean };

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
  if (t.npcId !== TEST_NPC.id) return err('unknown_npc');
  const me = d.poseOf(t.playerId);
  if (!me || distance2d(me, d.conv.pose(now)) > WORLD.talkRange) return err('too_far');

  // Wellbeing first (§16.10): no AI, no memory, no scoring, no logging of the text.
  if (needsCare(t.text)) {
    const out: Stored = { text: d.rng.pick(LINES.care), fallback: false, care: true };
    sql.run(
      "INSERT INTO idempotency (player_id, msg_id, status, result, at) VALUES (?, ?, 'done', ?, ?)",
      t.playerId,
      t.msgId,
      JSON.stringify(out),
      now,
    );
    d.log({ ev: 'wellbeing_path', player: t.playerId });
    return say(d, t, out);
  }

  // Take the NPC's conversation lease, record the intent, store the player's line: one transaction.
  const flagged = looksLikeInjection(t.text);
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
  const lease = sql.tx(() => {
    const version = d.conv.take(t.playerId, now);
    if (version === 'busy') return version;
    d.conv.touch(t.playerId, now, true);
    sql.run(
      "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'pending', ?)",
      t.playerId,
      t.msgId,
      now,
    );
    insertLine(sql, t.npcId, t.playerId, said, now);
    return version;
  });
  if (lease === 'busy') return err('npc_busy');
  if (flagged) d.log({ ev: 'injection_flag', player: t.playerId });

  // A pre-written beat hides latency while the reply generates (§14, §20.8).
  outbox.unsequenced(t.playerId, {
    type: 'npcThinking',
    npcId: t.npcId,
    replyTo: t.msgId,
    text: d.rng.pick(LINES.thinking),
  });

  const history = recentLines(sql, t.npcId, t.playerId, said.id);
  const req = buildDialogue(history, said, d.rng, d.busyWith(), d.life(t.playerId));
  const res = await d.llm.call({
    job: 'dialogue',
    system: req.system,
    user: req.user,
    nonce: req.nonce,
    schema: DialogueOutput,
    priority: PRIORITY.live,
    playerId: t.playerId,
    npcId: t.npcId,
    mock: (): DialogueOutput => ({ say: mockReply(t.text, flagged), concern: false }),
  });

  // Re-check after the await (§20.3): still this conversation, still here?
  const after = clock.now();
  const out: Stored = res.ok
    ? res.value.concern
      ? { text: res.value.say, fallback: false, care: true } // its own in-character reply; never stored
      : { text: res.value.say, fallback: false, care: false }
    : {
        text: d.rng.pick(flagged ? LINES.strange : res.reason === 'budget' ? LINES.tired : LINES.outage),
        fallback: true,
        care: false,
      };
  if (!res.ok) d.log({ ev: 'dialogue_fallback', reason: res.reason, budget: res.budgetReason });

  sql.tx(() => {
    const npc = d.conv.row();
    const stillOurs = npc.busy_with === t.playerId && npc.version === lease;
    if (stillOurs && !out.care && !out.fallback) {
      const reply: TextRecord = {
        ...said,
        id: `${said.id}r`,
        source: 'npc',
        speakerId: t.npcId,
        speakerName: TEST_NPC.name,
        flagged: false,
        text: out.text,
      };
      insertLine(sql, t.npcId, t.playerId, reply, after);
      if (res.ok && res.value.thought) d.remember(t.playerId, res.value.thought, res.value.importance ?? 3);
    }
    if (out.care) sql.run('DELETE FROM lines WHERE id = ?', said.id); // the model saw distress: forget the line
    if (stillOurs) d.conv.touch(t.playerId, after, false);
    sql.run(
      "UPDATE idempotency SET status = 'done', result = ? WHERE player_id = ? AND msg_id = ?",
      JSON.stringify(out),
      t.playerId,
      t.msgId,
    );
  });
  // Reliable: if they dropped mid-turn, they get it on resume from the outbox.
  say(d, t, out);
}

function say(d: TalkDeps, t: TalkIntent, out: Stored): void {
  d.outbox.reliable(
    t.playerId,
    { type: 'npcSay', npcId: t.npcId, toPlayerId: t.playerId, replyTo: t.msgId, ...out },
    d.clock.now(),
  );
}

function insertLine(sql: Sql, npcId: string, playerId: string, r: TextRecord, at: number): void {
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

function recentLines(sql: Sql, npcId: string, playerId: string, excludeId: string): TextRecord[] {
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
      'SELECT * FROM (SELECT * FROM lines WHERE npc_id = ? AND player_id = ? AND id != ? ORDER BY at DESC LIMIT 8) ORDER BY at',
      npcId,
      playerId,
      excludeId,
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

/** Deterministic mock replies for UI work (LLM_MODE=mock). */
function mockReply(text: string, flagged: boolean): string {
  if (flagged) return LINES.strange[0] as string;
  const words = text.split(/\s+/).filter((w) => w.length > 3);
  const w = words[words.length - 1]?.replace(/[^\p{L}]/gu, '');
  return w
    ? `"${w}"… that's a good word for a night like this. Tell me more?`
    : 'Mm. The lamps are listening too. Go on?';
}

export interface OpenerIntent {
  playerId: string;
  playerName: string;
}

/**
 * The NPC starts a conversation (npcs.md §5.5b). Called once per encounter, after decideOpener said yes.
 * Lower priority than a player's own message: near the budget cap it uses a pre-written greeting instead.
 */
export async function open(d: TalkDeps, o: OpenerIntent, stillNear: () => boolean): Promise<boolean> {
  const { sql, clock } = d;
  const now = clock.now();
  const lease = sql.tx(() => d.conv.take(o.playerId, now));
  if (lease === 'busy') return false;

  const history = recentLines(sql, TEST_NPC.id, o.playerId, '');
  const req = buildOpener(history, o.playerName, d.rng, d.busyWith(), d.life(o.playerId));
  const res = await d.llm.call({
    job: 'dialogue',
    system: req.system,
    user: req.user,
    nonce: req.nonce,
    schema: DialogueOutput,
    priority: PRIORITY.overhear,
    playerId: o.playerId,
    npcId: TEST_NPC.id,
    mock: () => ({ say: `Oh, hello, ${o.playerName}. Come to watch the lamps wake up?`, concern: false }),
  });
  const text = res.ok ? res.value.say : d.rng.pick(LINES.greet);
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
      speakerId: TEST_NPC.id,
      speakerName: TEST_NPC.name,
      kind: 'said',
      taint: history.length > 0, // derived from earlier player text if it picked up a thread
      flagged: false,
      text,
    };
    insertLine(sql, TEST_NPC.id, o.playerId, line, after);
    d.conv.touch(o.playerId, after, false);
    sql.run(
      'INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)',
      `opener:${TEST_NPC.id}:${o.playerId}`,
      String(after),
    );
    return true;
  });
  if (!sent) return false;
  d.outbox.reliable(
    o.playerId,
    {
      type: 'npcSay',
      npcId: TEST_NPC.id,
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
  playerId: string;
  playerName: string;
  /** The conversation's last_activity when the wrap-up was decided: if anyone spoke since, it's cancelled. */
  lastActivity: number;
  reason: Exclude<WrapUp, null>;
}

/** The NPC ends the conversation itself (npcs.md §5.5c): AI writes the line; `applyFarewell` re-checks. */
export async function writeFarewell(
  d: TalkDeps,
  f: FarewellPayload,
): Promise<{ text: string; fallback: boolean }> {
  const history = recentLines(d.sql, TEST_NPC.id, f.playerId, '');
  const req = buildFarewell(history, f.playerName, f.reason, d.busyWith(), d.rng, d.life(f.playerId));
  const res = await d.llm.call({
    job: 'dialogue',
    system: req.system,
    user: req.user,
    nonce: req.nonce,
    schema: DialogueOutput,
    priority: PRIORITY.overhear,
    playerId: f.playerId,
    npcId: TEST_NPC.id,
    mock: () => ({
      say:
        f.reason === 'busy'
          ? 'Forgive me, the lamps are waiting. Another time?'
          : 'Well, I should get back to my lamps. Goodnight, friend.',
      concern: false,
    }),
  });
  if (res.ok) return { text: res.value.say, fallback: false };
  d.log({ ev: 'farewell_fallback', reason: res.reason });
  return { text: d.rng.pick(f.reason === 'busy' ? LINES.busyBye : LINES.bye), fallback: true };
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
    TEST_NPC.id,
    f.playerId,
    {
      id: `b_${f.playerId}_${now.toString(36)}`,
      source: 'npc',
      speakerId: TEST_NPC.id,
      speakerName: TEST_NPC.name,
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
      npcId: TEST_NPC.id,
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
