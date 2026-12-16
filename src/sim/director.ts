// The director (living-npcs.md §14.6): the town's storyteller in code, like RimWorld's. It decides; it never writes.
// It paces NPC–NPC talk (about one an hour while anyone is online, a few overnight for The Forum), keeps the evening
// slot (one overhearable talk near online players, at most one shared moment), keeps pairs fair, nudges quiet NPCs,
// damps runaways (the whole town against one NPC), picks what The Forum prints, and gates the later features (duels,
// births, meetings, attacks, awakening) by the budgets in DIRECTOR. Pure and seeded: the server keeps the log and
// passes it in, and logs what this returns. Times are New York time (src/sim/clock.ts).
import { DIRECTOR } from './config.ts';
import { hollowTime } from './clock.ts';
import type { Rng } from './rng.ts';

export type HookKind = keyof typeof DIRECTOR.hooks;
export type EventKind = 'npcTalk' | 'moment' | 'forumIssue' | HookKind;

export interface DirectorEvent {
  kind: EventKind;
  /** NPC ids (and, for an attack, the player's id). */
  actors: string[];
  at: number;
  nearPlayers?: boolean;
  /** Forum issues: the items' novelty keys. */
  keys?: string[];
}

export interface DirectorState {
  /** Recent events, any order; older than 30 days can be dropped (`trimLog`). */
  log: readonly DirectorEvent[];
  /** When each NPC last talked with anyone (NPC or player). */
  lastActive: Readonly<Record<string, number>>;
}

export interface Pos {
  id: string;
  x: number;
  z: number;
}

export interface TalkContext {
  now: number;
  /** The cast who can talk now (awake, not busy with a player). */
  npcs: readonly Pos[];
  /** Online players and where they are. */
  players: readonly Pos[];
  /** How `a` feels about `b` (−100…100). */
  bond: (a: string, b: string) => number;
  /** The tick length, to turn a rate into a chance per tick. */
  tickMs: number;
  /** While players are online, only NPCs this close talk (the server passes `DIRECTOR.talk.meetM`); unset: anywhere. */
  meetM?: number;
}

export type TalkReason = 'tension' | 'repair' | 'confidence' | 'news' | 'catch-up';

export interface TalkPick {
  a: string;
  b: string;
  reason: TalkReason;
  nearPlayers: boolean;
}

const H = 3_600_000;
const D = 24 * H;
const T = DIRECTOR.talk;

export const pairKey = (a: string, b: string): string => [a, b].sort().join('|');
const has = (e: DirectorEvent, id: string) => e.actors.includes(id);
const sameDay = (a: number, b: number) => hollowTime(a).dayKey === hollowTime(b).dayKey;

export function trimLog(log: readonly DirectorEvent[], now: number): DirectorEvent[] {
  return log.filter((e) => now - e.at < 30 * D);
}

/** In the [from, to) window of New York hours. */
const inHours = (now: number, w: { fromHour: number; toHour: number }) => {
  const h = hollowTime(now).hour;
  return h >= w.fromHour && h < w.toHour;
};
export const isEvening = (now: number): boolean => inHours(now, DIRECTOR.evening);
export const isOvernight = (now: number): boolean => inHours(now, T.overnight);

/** The start of the window `now` is in (for counting this evening's or this night's events). */
function windowStart(now: number, w: { fromHour: number }): number {
  const t = hollowTime(now);
  const intoMs = (t.hour - w.fromHour) * H + t.minute * 60_000 + (now % 60_000);
  return now - intoMs;
}

const BIG = new Set<EventKind>(['moment', ...Object.keys(DIRECTOR.hooks)] as EventKind[]);

export type Allowed = { ok: true } | { ok: false; why: string };

export interface AllowExtra {
  /** attack: when the target player joined. */
  joinedAt?: number;
  /** awakening: the share of NPCs already in the later stages. */
  laterShare?: number;
}

/** May this event happen now? Caps, cooldowns, the hooks' budgets and whether they're on. */
export function allow(
  s: DirectorState,
  kind: EventKind,
  actors: readonly string[],
  now: number,
  extra: AllowExtra = {},
): Allowed {
  const today = s.log.filter((e) => sameDay(e.at, now));
  if (BIG.has(kind) && today.filter((e) => BIG.has(e.kind)).length >= DIRECTOR.bigPerDay)
    return { ok: false, why: 'big events for today are used up' };
  if (kind === 'npcTalk') {
    const [a, b] = actors;
    if (!a || !b || a === b) return { ok: false, why: 'a talk needs two NPCs' };
    const key = pairKey(a, b);
    const talks = s.log.filter((e) => e.kind === 'npcTalk');
    if (
      talks.some(
        (e) => pairKey(e.actors[0] ?? '', e.actors[1] ?? '') === key && now - e.at < T.pairCooldownH * H,
      )
    )
      return { ok: false, why: 'this pair talked recently' };
    for (const id of [a, b])
      if (today.filter((e) => e.kind === 'npcTalk' && has(e, id)).length >= T.npcPerDay)
        return { ok: false, why: `${id} has talked enough today` };
    const last = [...talks].sort((x, y) => y.at - x.at).slice(0, T.pairShare.of);
    const mine = last.filter((e) => pairKey(e.actors[0] ?? '', e.actors[1] ?? '') === key).length;
    if (last.length >= T.pairShare.of / 2 && (mine + 1) / (last.length + 1) > T.pairShare.max)
      return { ok: false, why: 'this pair has had more than its share' };
    return { ok: true };
  }
  if (kind === 'moment') {
    if (!isEvening(now)) return { ok: false, why: 'shared moments are for the evening' };
    const start = windowStart(now, DIRECTOR.evening);
    const tonight = s.log.filter((e) => e.kind === 'moment' && e.at >= start).length;
    return tonight >= DIRECTOR.evening.momentsPerEvening
      ? { ok: false, why: 'one moment an evening' }
      : { ok: true };
  }
  if (kind === 'forumIssue') return { ok: true };
  const hook = DIRECTOR.hooks[kind];
  if (!hook.enabled) return { ok: false, why: `${kind} is not on yet` };
  const since = s.log.filter(
    (e) =>
      e.kind === kind && now - e.at < hook.perDays * D && (!hook.perActor || actors.some((a) => has(e, a))),
  );
  if (since.length >= hook.max)
    return { ok: false, why: `${kind}: at most ${hook.max} per ${hook.perDays} days` };
  if (
    kind === 'attack' &&
    (extra.joinedAt === undefined || now - extra.joinedAt < DIRECTOR.hooks.attack.graceDays * D)
  )
    return { ok: false, why: 'never in a new player’s first week' };
  if (kind === 'awakening' && (extra.laterShare ?? 1) >= DIRECTOR.hooks.awakening.laterShare)
    return { ok: false, why: 'enough NPCs are awake already' };
  return { ok: true };
}

/** NPCs most of the town holds a grudge against (runaway: everyone hating one NPC). */
export function townHealth(
  ids: readonly string[],
  bond: (a: string, b: string) => number,
): { grudges: string[] } {
  const grudges = ids.filter((x) => {
    const others = ids.filter((o) => o !== x);
    const against = others.filter((o) => bond(o, x) <= DIRECTOR.runaway.grudge).length;
    return others.length > 0 && against / others.length >= DIRECTOR.runaway.share;
  });
  return { grudges };
}

/** NPCs with no talk or conversation for `quietAfterH`: boosted, and hinted to seek someone out in the morning. */
export function quietNpcs(s: DirectorState, ids: readonly string[], now: number): string[] {
  return ids.filter((id) => now - (s.lastActive[id] ?? -Infinity) >= DIRECTOR.quietAfterH * H);
}

function nearAPlayer(n: Pos, players: readonly Pos[]): boolean {
  return players.some((p) => Math.hypot(p.x - n.x, p.z - n.z) <= T.overhearM);
}

/** Why these two would talk now, if they would. */
function reasonFor(
  s: DirectorState,
  a: string,
  b: string,
  c: TalkContext,
  quiet: Set<string>,
  grudge: Set<string>,
) {
  const ab = Math.min(c.bond(a, b), c.bond(b, a));
  const ba = Math.max(c.bond(a, b), c.bond(b, a));
  if (ab <= T.tension) return grudge.has(a) || grudge.has(b) ? 'repair' : 'tension';
  if (ba >= T.close) return 'confidence';
  const newsSince = c.now - T.newsH * H;
  if (s.log.some((e) => e.at >= newsSince && e.kind !== 'npcTalk' && (has(e, a) || has(e, b)))) return 'news';
  if ((s.lastActive[a] ?? 0) >= newsSince || (s.lastActive[b] ?? 0) >= newsSince) return 'news';
  if (quiet.has(a) || quiet.has(b)) return 'catch-up';
  return null;
}

/** What tonight still owes: the overhearable talk, the shared moment. */
export function eveningPlan(s: DirectorState, now: number): { talkNear: boolean; moment: boolean } {
  if (!isEvening(now)) return { talkNear: false, moment: false };
  const start = windowStart(now, DIRECTOR.evening);
  const tonight = s.log.filter((e) => e.at >= start);
  return {
    talkNear: !tonight.some((e) => e.kind === 'npcTalk' && e.nearPlayers),
    moment: tonight.filter((e) => e.kind === 'moment').length < DIRECTOR.evening.momentsPerEvening,
  };
}

/** The chance a talk starts this tick, or 0. Online: the hourly rate (raised while the evening owes a talk near
 * players). Overnight with nobody online: spread `min`–`max` over the night, catching up near its end. */
function talkChance(s: DirectorState, c: TalkContext): number {
  const perTick = c.tickMs / H;
  if (c.players.length > 0) {
    const owed = eveningPlan(s, c.now).talkNear;
    return Math.min(1, T.perHourOnline * perTick * (owed ? 3 : 1));
  }
  if (!isOvernight(c.now)) return 0;
  const start = windowStart(c.now, T.overnight);
  const done = s.log.filter((e) => e.kind === 'npcTalk' && e.at >= start).length;
  if (done >= T.overnight.max) return 0;
  const left = (T.overnight.toHour - T.overnight.fromHour) * H - (c.now - start);
  if (done < T.overnight.min && left <= (T.overnight.min - done) * 30 * 60_000) return 1;
  const want = (T.overnight.min + T.overnight.max) / 2;
  return Math.min(1, ((want - done) / Math.max(1, left / c.tickMs)) * 1.2);
}

/** Maybe start an NPC–NPC talk this tick: who, why, and whether players can overhear. Null most ticks. */
export function pickTalk(s: DirectorState, c: TalkContext, rng: Rng): TalkPick | null {
  if (rng.next() >= talkChance(s, c)) return null;
  const ids = c.npcs.map((n) => n.id);
  const quiet = new Set(quietNpcs(s, ids, c.now));
  const grudge = new Set(townHealth(ids, c.bond).grudges);
  const evening = isEvening(c.now) && eveningPlan(s, c.now).talkNear;
  const options: { pick: TalkPick; w: number }[] = [];
  for (let i = 0; i < c.npcs.length; i++)
    for (let j = i + 1; j < c.npcs.length; j++) {
      const A = c.npcs[i] as Pos;
      const B = c.npcs[j] as Pos;
      if (c.meetM !== undefined && c.players.length > 0 && Math.hypot(A.x - B.x, A.z - B.z) > c.meetM)
        continue;
      const reason = reasonFor(s, A.id, B.id, c, quiet, grudge);
      if (!reason || !allow(s, 'npcTalk', [A.id, B.id], c.now).ok) continue;
      const near = nearAPlayer(A, c.players) || nearAPlayer(B, c.players);
      let w = 1;
      if (near) w *= evening ? T.weights.eveningNear : T.weights.near;
      if (reason !== 'catch-up') w *= T.weights.reason;
      if (quiet.has(A.id) || quiet.has(B.id)) w *= T.weights.quiet;
      if (reason === 'tension' && (grudge.has(A.id) || grudge.has(B.id))) w *= DIRECTOR.runaway.damp;
      options.push({ pick: { a: A.id, b: B.id, reason, nearPlayers: near }, w });
    }
  const total = options.reduce((n, o) => n + o.w, 0);
  if (total <= 0) return null;
  let r = rng.next() * total;
  for (const o of options) if ((r -= o.w) < 0) return o.pick;
  return options.at(-1)?.pick ?? null;
}

export interface ForumCandidate {
  /** Stable key for novelty, e.g. `npcTalk:bagel|hank:<day>` or `bond:hank|simone:falling-out`. */
  key: string;
  /** NPCs it's about. */
  npcs: string[];
  /** Size of the biggest bond change in it (absolute). */
  bondChange: number;
  /** A first (first talk between them, first falling-out...). */
  first?: boolean;
  /** A player was involved or saw it. */
  player?: boolean;
  /** How notable the talk was (0–3, the AI's judgement in npc_talk episodes). */
  notable?: number;
}

export const forumScore = (c: ForumCandidate): number =>
  c.bondChange / 5 + (c.first ? 2 : 0) + (c.player ? 1.5 : 0) + (c.notable ?? 0) / 2;

/** What the next issue prints: notable items only, no repeats from recent issues, at most a few per NPC. */
export function forumPicks(s: DirectorState, candidates: readonly ForumCandidate[]): ForumCandidate[] {
  const F = DIRECTOR.forum;
  const recent = new Set(
    s.log
      .filter((e) => e.kind === 'forumIssue')
      .sort((a, b) => b.at - a.at)
      .slice(0, F.noveltyIssues)
      .flatMap((e) => e.keys ?? []),
  );
  const out: ForumCandidate[] = [];
  const per = new Map<string, number>();
  const sorted = [...candidates].sort((a, b) => forumScore(b) - forumScore(a) || a.key.localeCompare(b.key));
  for (const c of sorted) {
    if (out.length >= F.items) break;
    if (forumScore(c) < F.minScore || recent.has(c.key) || out.some((o) => o.key === c.key)) continue;
    if (c.npcs.some((n) => (per.get(n) ?? 0) >= F.perNpc)) continue;
    out.push(c);
    for (const n of c.npcs) per.set(n, (per.get(n) ?? 0) + 1);
  }
  return out;
}
