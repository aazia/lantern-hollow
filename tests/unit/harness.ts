// A TownCore on node:sqlite with a fake clock, fake sockets and a scriptable AI transport.
import type { ServerMessage } from '../../shared/messages.ts';
import { manualClock } from '../../src/sim/clock.ts';
import { ALL_FEATURES, type Features } from '../../src/sim/features.ts';
import { TownCore } from '../../server/core/town-core.ts';
import type { Pose } from '../../src/sim/movement.ts';
import { Llm } from '../../server/llm/llm.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import type { Completion, LlmMode, Transport, TransportRequest } from '../../server/llm/types.ts';
import type { Sql } from '../../server/sql.ts';
import type { Temperament } from '../../src/sim/openers.ts';
import type { BusyWith } from '../../src/sim/conversation.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';

export const T0 = Date.UTC(2026, 11, 15, 22, 0); // 17:00 in New York

export type Script = (req: TransportRequest) => Promise<Completion>;
export const reply = (o: unknown, usage = { input_tokens: 500, output_tokens: 60 }): Completion => ({
  text: typeof o === 'string' ? o : JSON.stringify(o),
  usage,
  stopReason: 'end_turn',
});

/** A test settler's account: they've said they're an adult (adults only; TownCore.connect). */
export function adultConnect(core: TownCore, email: string, name: string): { playerId: string; pose: Pose } {
  const c = core.connect(email, name, true);
  if ('refused' in c) throw new Error('an adult account was refused');
  return c;
}

export function makeTown(
  opts: {
    mode?: LlmMode;
    script?: Script;
    sql?: Sql;
    start?: number;
    fixtures?: ReturnType<typeof memoryFixtures>;
    temperament?: Temperament;
    busy?: BusyWith;
    github?: import('../../server/github.ts').Github;
    journal?: boolean;
    features?: Partial<Features>;
    /** New accounts make their first settler before playing (town-core firstSettler). */
    firstSettler?: boolean;
    /** New accounts need an invite code (town-core invites). */
    invites?: boolean;
    /** The first-session arrival (town-core newArrival). */
    newArrival?: boolean;
    /** The newcomers arrive on their evenings (town-core arrivals). */
    arrivals?: boolean;
    /** Test-build signals on the wire (npcSay `deep`), as a non-live town sends them. */
    testSignals?: boolean;
    /** A docs bundle for the Well-keeper (`# FILE:` markers), as server/docs-bundle.ts makes. */
    docs?: string;
    /** Structured log events from the town (ev: …). */
    log?: (e: Record<string, unknown>) => void;
    /** Chess open (default on, as in dev); false as on staging and production until the boards are placed. */
    chess?: boolean;
    /** HARD_DAILY_USD, as server/town.ts passes it from the environment. */
    hardDailyUsd?: number;
    /** The spend alerts (50% and 80% of the month), as server/town.ts wires them. */
    onAlert?: (fraction: number, monthUsd: number) => void;
    /** Who may cook at their own tent (default: nobody, COOKING.tentFire). */
    tentFire?: (playerId: string) => boolean;
    /** The media server for voice (plan A); a fake in tests. */
    sfu?: import('../../server/core/voice-sfu.ts').Sfu;
  } = {},
) {
  const sql = opts.sql ?? nodeSql();
  const clock = manualClock(opts.start ?? T0);
  const sent: { to: string | null; m: ServerMessage }[] = [];
  const online = new Set<string>();
  const calls: TransportRequest[] = [];
  const transport: Transport = {
    complete: async (req) => {
      calls.push(req);
      if (!opts.script) throw new Error('no script');
      return opts.script(req);
    },
  };
  const llm = new Llm({
    sql,
    clock,
    mode: opts.mode ?? 'live',
    transport,
    fixtures: opts.fixtures ?? memoryFixtures(),
    ...(opts.hardDailyUsd !== undefined && { hardDailyUsd: opts.hardDailyUsd }),
    ...(opts.onAlert && { onAlert: opts.onAlert }),
  });
  const core = new TownCore({
    sql,
    clock,
    llm,
    worldName: 'test',
    ...(opts.log && { log: opts.log }),
    ...(opts.temperament && { temperament: opts.temperament }),
    ...(opts.busy && { busy: opts.busy }),
    ...(opts.github && { github: opts.github }),
    ...(opts.journal !== undefined && { journal: opts.journal }),
    // The deferred systems run in tests unless a test says otherwise, so their code stays covered.
    features: opts.features ?? ALL_FEATURES,
    ...(opts.docs !== undefined && { docs: opts.docs }),
    ...(opts.chess !== undefined && { chess: opts.chess }),
    ...(opts.tentFire && { tentFire: opts.tentFire }),
    ...(opts.sfu && { sfu: opts.sfu }),
    ...(opts.firstSettler !== undefined && { firstSettler: opts.firstSettler }),
    ...(opts.invites !== undefined && { invites: opts.invites }),
    ...(opts.newArrival !== undefined && { newArrival: opts.newArrival }),
    ...(opts.arrivals !== undefined && { arrivals: opts.arrivals }),
    ...(opts.testSignals !== undefined && { testSignals: opts.testSignals }),
    tx: { deliver: (to, m) => sent.push({ to, m }), connected: () => [...online] },
  });
  /** Join a player standing right next to the first NPC. */
  const join = (name: string, metresAway = 1) => {
    const { playerId } = adultConnect(core, `${name}@test`, name);
    online.add(playerId);
    const n = core.npcPose();
    const pose = { x: n.x + metresAway, y: 0, z: n.z, rotY: 0 };
    core.hello(playerId, name, pose, 0, true);
    core.restore(playerId, name, pose);
    return playerId;
  };
  /** Join a player at a given spot; `admin` marks Azia's account (as the DO does from the verified identity). */
  const joinAt = (name: string, at: { x: number; z: number }, admin = false) => {
    const { playerId } = adultConnect(core, `${name}@test`, name);
    online.add(playerId);
    const pose = { x: at.x, y: 0, z: at.z, rotY: 0 };
    core.hello(playerId, name, pose, 0, true, admin);
    core.restore(playerId, name, pose, admin);
    return playerId;
  };
  const talk = (playerId: string, text: string, msgId = `m-${Math.random().toString(36).slice(2, 12)}`) =>
    core
      .talk(playerId, { type: 'talk', v: 1, msgId, seqAck: 0, npcId: FIRST_NPC.id, text })
      .then(() => msgId);
  /** Walk a player from `metres` away straight up to the NPC, at a legal pace. Returns opener promises fired. */
  const walkUp = async (playerId: string, metres = 10) => {
    let opened = false;
    const n = core.npcPose();
    for (let d = metres; d >= 1; d -= 1) {
      clock.advance(200);
      const r = core.move(playerId, {
        type: 'move',
        v: 1,
        msgId: `mv-${d}`,
        seqAck: 0,
        x: n.x + d,
        y: 0,
        z: n.z,
        rotY: 0,
      });
      if (r?.opener) opened = (await r.opener) || opened;
    }
    return opened;
  };
  const openers = () =>
    sent
      .map((s) => s.m)
      .filter(
        (m): m is Extract<ServerMessage, { type: 'npcSay' }> =>
          m.type === 'npcSay' && m.replyTo.startsWith('opener:'),
      );
  const said = (msgId: string) =>
    sent
      .map((s) => s.m)
      .filter(
        (m): m is Extract<ServerMessage, { type: 'npcSay' }> => m.type === 'npcSay' && m.replyTo === msgId,
      );
  return { sql, clock, core, llm, sent, online, calls, join, joinAt, talk, said, walkUp, openers };
}

export function memoryFixtures() {
  const m = new Map<string, Completion>();
  return {
    get: async (k: string) => m.get(k),
    put: async (k: string, v: Completion) => void m.set(k, v),
    map: m,
  };
}
