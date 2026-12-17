// The NPCs who come after launch (src/sim/arrivals.ts; drafts/arrivals.md). Each in turn, on its evening: it joins
// the residents, appears at its entry point and walks to the stage (the cooking fire; Bernardo out of his tent to his
// stand), the residents who are free gather, and the scene plays as overhearable lines. Then everyone keeps a memory
// of it, and that night's Forum carries the arrival. No AI: every word is characters'. State in meta, so a restart
// carries on where it was.
import type { ArrivalFile } from '../../shared/cast.ts';
import type { ServerPayload } from '../../shared/messages.ts';
import type { XZ } from '../../src/core/collide.ts';
import { arrivalDue, sceneLines } from '../../src/sim/arrivals.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { ARRIVALS } from '../../src/sim/config.ts';
import type { PrintItem } from '../../src/sim/forum.ts';
import { getMeta, setMeta } from '../migrations/index.ts';
import type { Sql } from '../sql.ts';

const SCENE = 'arrival_scene';
const ARRIVED = 'arrived:';

interface Scene {
  npcId: string;
  /** When the newcomer reaches the stage: the lines start then. */
  at: number;
  /** Set once the lines are out: when the last one has been said. */
  endsAt?: number;
  /** Residents who walked over (sent back after). */
  gathered: string[];
}

export interface ArrivalsDeps {
  sql: Sql;
  clock: Clock;
  files: ReadonlyMap<string, ArrivalFile>;
  place(id: string): (XZ & { name: string }) | undefined;
  /** Bring this NPC to life in town (it joins the residents). */
  addResident(npcId: string): void;
  residents(): string[];
  npcFree(npcId: string): boolean;
  /** Walk an NPC to `seat` facing `face`, from `from` when given (the newcomer appears there). Returns when it gets there. */
  sendNpc(npcId: string, seat: XZ, face: XZ, from?: XZ): { arriveAt: number };
  releaseNpc(npcId: string): void;
  playersNear(at: XZ, r: number): { id: string; name: string }[];
  send(playerId: string, m: Extract<ServerPayload, { type: 'npcLine' }>): void;
  thought(npcId: string, text: string): void;
  /** One episode for the evening, naming the NPCs and the players who were there. */
  episode(npcIds: readonly string[], players: readonly { id: string; name: string }[], summary: string): void;
  directorLog(actors: readonly string[], at: number): void;
  log(e: Record<string, unknown>): void;
}

export class Arrivals {
  constructor(private readonly d: ArrivalsDeps) {}

  /** id → when, from meta: who has come so far. */
  arrived(): Map<string, number> {
    const out = new Map<string, number>();
    for (const id of ARRIVALS.order) {
      const v = getMeta(this.d.sql, ARRIVED + id);
      if (v !== undefined) out.set(id, Number(v));
    }
    return out;
  }

  /** When the town opened: its first settler's sign-up. */
  openedAt(): number | null {
    return this.d.sql.one<{ at: number | null }>('SELECT MIN(created_at) AS at FROM players')?.at ?? null;
  }

  private scene(): Scene | undefined {
    const v = getMeta(this.d.sql, SCENE);
    return v ? (JSON.parse(v) as Scene) : undefined;
  }

  private stage(npcId: string): (XZ & { name: string }) | undefined {
    return this.d.place(ARRIVALS.stage[npcId] ?? 'cooking-fire');
  }

  tick(now: number): void {
    const s = this.scene();
    if (s) return this.step(s, now);
    const due = arrivalDue(this.openedAt(), this.arrived(), now);
    if (due) this.arrive(due, now);
  }

  /** Bring `npcId` in now, if it's the next in the order (staging and tests: the clock needn't wait). */
  arriveNow(npcId: string): boolean {
    const next = ARRIVALS.order.find((id) => !this.arrived().has(id));
    if (next !== npcId || this.scene()) return false;
    this.arrive(npcId, this.d.clock.now());
    return true;
  }

  private arrive(npcId: string, now: number): void {
    const f = this.d.files.get(npcId);
    const stage = this.stage(npcId);
    setMeta(this.d.sql, ARRIVED + npcId, String(now));
    this.d.addResident(npcId);
    if (!f || !stage) {
      this.d.log({ ev: 'arrival', npc: npcId, step: 'no_scene', file: !!f, stage: !!stage });
      return;
    }
    // The newcomer stands at the stage; the free residents in a half ring facing it.
    const seat = { x: stage.x + 1.2, z: stage.z };
    const { arriveAt } = this.d.sendNpc(npcId, seat, stage, f.entry);
    const others = this.d.residents().filter((id) => id !== npcId && this.d.npcFree(id));
    others.forEach((id, i) => {
      const a = Math.PI * (0.35 + (1.3 * (i + 0.5)) / Math.max(1, others.length));
      this.d.sendNpc(id, { x: stage.x + Math.cos(a) * 3.2, z: stage.z + Math.sin(a) * 3.2 }, seat);
    });
    const scene: Scene = { npcId, at: arriveAt, gathered: others };
    setMeta(this.d.sql, SCENE, JSON.stringify(scene));
    this.d.directorLog([npcId, ...others], now);
    this.d.log({ ev: 'arrival', npc: npcId, step: 'walking', at: arriveAt, gathered: others });
  }

  private step(s: Scene, now: number): void {
    const f = this.d.files.get(s.npcId);
    const stage = this.stage(s.npcId);
    if (!f || !stage) return this.finish(s, now, []);
    if (s.endsAt === undefined) {
      if (now < s.at) return;
      // Everyone in town reacts and welcomes, in the order they came; only those there are heard.
      const present = this.d.residents().filter((id) => id !== s.npcId);
      const lines = sceneLines(f, present);
      const talkId = `arrival_${s.npcId}`;
      for (const p of this.d.playersNear(stage, ARRIVALS.witnessM))
        lines.forEach((l, i) =>
          this.d.send(p.id, {
            type: 'npcLine',
            talkId,
            npcId: l.npcId,
            toNpcId: l.toNpcId,
            text: l.text,
            i,
            n: lines.length,
            gapMs: ARRIVALS.lineGapMs,
            ambient: false,
          }),
        );
      setMeta(this.d.sql, SCENE, JSON.stringify({ ...s, endsAt: now + lines.length * ARRIVALS.lineGapMs }));
      this.d.log({ ev: 'arrival', npc: s.npcId, step: 'scene', lines: lines.length });
      return;
    }
    if (now < s.endsAt) return;
    this.finish(s, now, this.d.playersNear(stage, ARRIVALS.witnessM));
  }

  /** The scene is over: memories, everyone back to their day. */
  private finish(s: Scene, now: number, players: readonly { id: string; name: string }[]): void {
    const f = this.d.files.get(s.npcId);
    const residents = new Set(this.d.residents());
    if (f) {
      for (const [id, text] of Object.entries(f.memory)) if (residents.has(id)) this.d.thought(id, text);
      const npcs = [...residents];
      const name = s.npcId.charAt(0).toUpperCase() + s.npcId.slice(1);
      this.d.episode(npcs, players, `${name} arrived in town tonight, and everyone met them at the fire.`);
    }
    for (const id of [s.npcId, ...s.gathered]) this.d.releaseNpc(id);
    this.d.sql.run('DELETE FROM meta WHERE key = ?', SCENE);
    this.d.log({ ev: 'arrival', npc: s.npcId, step: 'done', players: players.length });
  }

  /** For the Forum: the arrival pieces since `since` (characters' text, printed as written). */
  forumPieces(since: number): PrintItem[] {
    return [...this.arrived()]
      .filter(([, at]) => at > since)
      .flatMap(([id]) => {
        const f = this.d.files.get(id);
        if (!f) return [];
        const m = /^([A-Z][A-Z ,'’-]+[.!?])\s+([\s\S]+)$/.exec(f.forum);
        return [
          {
            kind: 'notable' as const,
            headline: m?.[1]?.replace(/[.]$/, '') ?? 'A newcomer',
            body: m?.[2] ?? f.forum,
            byline: 'B.S.',
            names: [id],
            sources: [],
          },
        ];
      });
  }
}
