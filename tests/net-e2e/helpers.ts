// A headless player speaking the real protocol over a WebSocket, for server tests.
import { routinePose } from '../../src/sim/routine.ts';
import { planRoutes } from '../../src/sim/paths.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';
import type { NpcState } from '../../shared/messages.ts';
import { PROTOCOL_VERSION } from '../../shared/protocol.ts';

export type Msg = Record<string, unknown> & { type: string; seq: number };

export class Bot {
  ws!: WebSocket;
  msgs: Msg[] = [];
  seqAck = 0;
  pose = { x: 0, y: 0, z: 0, rotY: 0 };
  id = '';

  constructor(
    readonly base: string,
    readonly name: string,
  ) {}

  async join(seqAck = this.seqAck): Promise<Msg> {
    this.ws = new WebSocket(`${this.base.replace(/^http/, 'ws')}/ws?as=${encodeURIComponent(this.name)}`);
    this.ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      const m = JSON.parse(String(e.data)) as Msg;
      if (m.seq > this.seqAck) this.seqAck = m.seq;
      this.msgs.push(m);
    };
    await new Promise((r, j) => ((this.ws.onopen = r), (this.ws.onerror = j)));
    this.send({ type: 'hello', name: this.name }, undefined, seqAck);
    const w = await this.wait((m) => m.type === 'welcome');
    this.id = String(w.playerId);
    const me = (w.players as { id: string; x: number; z: number }[]).find((p) => p.id === this.id);
    if (me) this.pose = { ...this.pose, x: me.x, z: me.z };
    return w;
  }

  send(m: Record<string, unknown>, msgId = crypto.randomUUID(), seqAck = this.seqAck): string {
    this.ws.send(JSON.stringify({ v: PROTOCOL_VERSION, msgId, seqAck, ...m }));
    return msgId;
  }

  async wait(pred: (m: Msg) => boolean, ms = 10_000, from = 0): Promise<Msg> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const m = this.msgs.slice(from).find(pred);
      if (m) return m;
      await new Promise((r) => setTimeout(r, 25));
    }
    const errors = this.msgs.filter((m) => m.type === 'error').map((m) => JSON.stringify(m));
    throw new Error(
      `timed out waiting (${this.name}); got ${this.msgs.map((m) => m.type).join(',')}; errors: ${errors.join(' ')}`,
    );
  }

  /**
   * Where the NPC is (Hank unless another id is given), from the latest snapshot's route clock: it stops while
   * talking, and walks the server's own path round trees (`legs`, #230), not straight between spots.
   */
  npcNow(id = 'hank'): { x: number; z: number } {
    const last = [...this.msgs].reverse().find((m) => m.type === 'snap' || m.type === 'welcome') as
      | { npcs: NpcState[] }
      | undefined;
    const n = last?.npcs.find((x) => x.id === id);
    if (!n) throw new Error(last ? `no ${id} in the snapshot` : 'no snapshot yet');
    return n.pausedAt !== null ? n : routinePose(n.spots, Date.now() - n.routeOffsetMs, n.legs);
  }

  /** Walk toward the NPC at a legal speed until within reach. */
  /** If the server pulled you back (out of a tree, a correction comes as a snap), take its word for where you are. */
  private takeCorrection(): void {
    const last = [...this.msgs].reverse().find((m) => m.type === 'snap') as
      | { players?: { id: string; x: number; z: number }[] }
      | undefined;
    const me = last?.players?.find((p) => p.id === this.id);
    if (me && Math.hypot(me.x - this.pose.x, me.z - this.pose.z) > 1) this.pose = { ...this.pose, x: me.x, z: me.z };
  }

  /**
   * Walk to the NPC at a legal speed, round the stems on the server's own path planner (a gap narrower than you is a
   * wall, #333, so a straight line can stall against one). Re-planned every couple of seconds: the NPC walks on.
   */
  async walkToNpc(id = 'hank'): Promise<void> {
    let via: { x: number; z: number }[] = [];
    for (let i = 0; i < 400; i++) {
      this.takeCorrection();
      const n = this.npcNow(id);
      if (Math.hypot(n.x - this.pose.x, n.z - this.pose.z) < 1.5) return;
      if (i % 20 === 0) via = [...(planRoutes([this.pose, n], COLLIDERS, PLAYER_RADIUS).legs[0] ?? [])];
      while (via[0] && Math.hypot(via[0].x - this.pose.x, via[0].z - this.pose.z) < 0.5) via.shift();
      const to = via[0] ?? n;
      const dx = to.x - this.pose.x, dz = to.z - this.pose.z, d = Math.hypot(dx, dz) || 1;
      const step = Math.min(via[0] ? d : d - 1, 0.8); // 0.8 m per 100 ms = 8 m/s
      this.pose = { ...this.pose, x: this.pose.x + (dx / d) * step, z: this.pose.z + (dz / d) * step };
      this.send({ type: 'move', ...this.pose });
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('never reached the NPC');
  }

  /**
   * Say something to an NPC and wait for its answer. The live NPC is a busy thing: it may be talking with someone
   * else (a game tab parked near its route), or have walked on by the time the line arrives. Those come back as
   * npc_busy and too_far: wait or walk closer, and say it again (at most `tries` times). Any other error fails at once.
   */
  async talkTo(npcId: string, text: string, tries = 6): Promise<Msg> {
    const seen: string[] = [];
    for (let k = 0; k < tries; k++) {
      await this.walkToNpc(npcId);
      const from = this.msgs.length;
      const id = this.send({ type: 'talk', npcId, text });
      const m = await this.wait(
        (x) => (x.type === 'npcSay' || x.type === 'error') && x.replyTo === id,
        30_000,
        from,
      );
      if (m.type === 'npcSay') return m;
      seen.push(String(m.code));
      if (m.code !== 'npc_busy' && m.code !== 'too_far') break;
      if (m.code === 'npc_busy') await new Promise((r) => setTimeout(r, 3000));
    }
    throw new Error(`${this.name} never got an answer from ${npcId}: ${seen.join(', ')}`);
  }

  /** Walk to a fixed spot at a legal speed. */
  /** Walk to a point, round anything solid (planRoutes, as walkToNpc does), taking the server's corrections. */
  async walkTo(to: { x: number; z: number }, within = 1.5): Promise<void> {
    let via: { x: number; z: number }[] = [];
    for (let i = 0; i < 600; i++) {
      this.takeCorrection();
      if (Math.hypot(to.x - this.pose.x, to.z - this.pose.z) < within) return;
      if (i % 20 === 0) via = [...(planRoutes([this.pose, to], COLLIDERS, PLAYER_RADIUS).legs[0] ?? [])];
      while (via[0] && Math.hypot(via[0].x - this.pose.x, via[0].z - this.pose.z) < 0.5) via.shift();
      const t = via[0] ?? to;
      const dx = t.x - this.pose.x, dz = t.z - this.pose.z, d = Math.hypot(dx, dz) || 1;
      const step = Math.min(d, 0.8);
      this.pose = { ...this.pose, x: this.pose.x + (dx / d) * step, z: this.pose.z + (dz / d) * step };
      this.send({ type: 'move', ...this.pose });
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('never got there');
  }


  async walkAwayFromNpc(metres: number): Promise<void> {
    for (let i = 0; i < 200; i++) {
      const n = this.npcNow();
      const dx = this.pose.x - n.x, dz = this.pose.z - n.z, d = Math.hypot(dx, dz) || 1;
      if (d >= metres) return;
      this.pose = { ...this.pose, x: this.pose.x + (dx / d) * 0.8, z: this.pose.z + (dz / d) * 0.8 };
      this.send({ type: 'move', ...this.pose });
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  close(): void {
    this.ws.close();
  }
}
