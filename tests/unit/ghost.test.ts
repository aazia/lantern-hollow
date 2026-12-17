// The ghost state (survival.md §16.6): starving while you play makes you a ghost where you fell. A ghost can move
// and chat with players but can't use things or be heard by NPCs; creatures don't notice them; hunger stops.
// Practising embodiment brings you back weak and hungry with skills down a fifth. The window's clock is config.
import { describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import { level, xpFor } from '../../src/sim/skills/skills.ts';
import { GHOST, ghostTimeLeft, ghostTimeUsed, onLastDay } from '../../src/sim/ghost.ts';
import { SURVIVAL } from '../../src/sim/config.ts';
import { COLLIDERS } from '../../shared/colliders.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const DAY = 86_400_000;
const MIN = 60_000;

describe('the ghost clock (pure)', () => {
  const c = { diedAt: 0, spentMs: 0, onlineSince: null };
  it('runs in real days by default; paused mode counts only time online', () => {
    expect(ghostTimeLeft(c, 2 * DAY, 'runs')).toBe(GHOST.windowMs - 2 * DAY);
    expect(ghostTimeUsed({ ...c, spentMs: 3 * 3_600_000 }, 2 * DAY, 'paused')).toBe(3 * 3_600_000);
    expect(ghostTimeUsed({ diedAt: 0, spentMs: MIN, onlineSince: 2 * DAY }, 2 * DAY + MIN, 'paused')).toBe(
      2 * MIN,
    );
    expect(ghostTimeLeft(c, 6 * DAY, 'runs')).toBe(0);
    expect(onLastDay(c, 4.5 * DAY, 'runs')).toBe(true);
    expect(onLastDay(c, 3 * DAY, 'runs')).toBe(false);
  });
});

/** Kip, online and starving: hunger at 0 long enough to die. */
function starving() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
  const kip = t.joinAt('Kip', { x: 30, z: 20 });
  const p = t.core.survival.get(kip);
  t.core.survival.save(kip, { ...p, needs: { hunger: 0 } }, t.clock.now());
  for (let i = 0; i < SURVIVAL.hunger.starveAfterMin + 5; i++) {
    t.clock.advance(MIN);
    t.core.tick();
  }
  const ghostMsgs = () =>
    t.sent.filter((s) => s.to === kip && s.m.type === 'ghost').map((s) => s.m as Of<'ghost'>);
  const act = (
    action: Extract<ClientMessage, { type: 'act' }>['action'],
    msgId = `a-${Math.random().toString(36).slice(2, 9)}`,
  ) => {
    t.core.act(kip, { type: 'act', v: 1, msgId, seqAck: 0, action });
    return t.sent.find((s) => 'replyTo' in s.m && s.m.replyTo === msgId)?.m;
  };
  return { ...t, kip, ghostMsgs, act };
}

describe('dying while you play', () => {
  it('starving online makes you a ghost where you fell, shimmering for others; your things are kept', () => {
    const t = starving();
    expect(t.core.ghosts.isGhost(t.kip)).toBe(true);
    const g = t.ghostMsgs()[0];
    expect(g).toEqual(expect.objectContaining({ state: 'ghost', cause: 'starved', lastDay: false }));
    expect(g?.msLeft).toBeGreaterThan(4 * DAY);
    expect(t.core.snapshot().players.find((p) => p.id === t.kip)?.ghost).toBe(true);
    expect(t.core.survival.carries(t.kip, 'tent-kit')).toBe(1); // kept
    const deaths = t.core.ghosts.all();
    expect(deaths[0]).toEqual(expect.objectContaining({ cause: 'starved', name: 'Kip' }));
  });

  it("a ghost can't use things or be heard by NPCs, and doesn't hunger; chat with players still works", async () => {
    const t = starving();
    const refused = t.act({ type: 'eat', slot: 0 }) as Of<'error'>;
    expect(refused).toEqual(
      expect.objectContaining({ code: 'act_refused', reason: 'your hand passes through it' }),
    );
    await t.core.talk(t.kip, { type: 'talk', v: 1, msgId: 'tk', seqAck: 0, npcId: 'hank', text: 'Hank?' });
    expect(t.sent.find((s) => 'replyTo' in s.m && s.m.replyTo === 'tk')?.m).toEqual(
      expect.objectContaining({ type: 'error', code: 'ghost' }),
    );
    const hunger = t.core.survival.get(t.kip).needs.hunger;
    for (let i = 0; i < 30; i++) {
      t.clock.advance(MIN);
      t.core.tick();
    }
    expect(t.core.survival.get(t.kip).needs.hunger).toBe(hunger);
    t.core.chat(t.kip, { type: 'chat', v: 1, msgId: 'c1', seqAck: 0, text: 'can anyone see me?' });
    expect(t.sent.some((s) => s.m.type === 'chat' && s.m.text === 'can anyone see me?')).toBe(true);
  });

  it('practice counts once per 20 s; through touch, nudge, hold, use, then back: weak, hungry, skills down a fifth', () => {
    const t = starving();
    const before = t.core.survival.get(t.kip);
    t.core.survival.save(
      t.kip,
      { ...before, skills: { hunting: { xp: xpFor(40), peak: 40, last: t.clock.now() } } },
      t.clock.now(),
    );
    const first = t.act({ type: 'reach' }) as Of<'ghost'>;
    expect(first).toEqual(
      expect.objectContaining({ type: 'ghost', step: 'touch', progress: expect.any(Number) }),
    );
    const again = t.act({ type: 'reach' }) as Of<'ghost'>; // too soon: holding a key down isn't practice
    expect(again.progress).toBe(first.progress);
    const steps = new Set<string>();
    let last: Of<'ghost'> | undefined;
    for (let i = 0; i < SURVIVAL.embodiment.attempts + 5 && t.core.ghosts.isGhost(t.kip); i++) {
      t.clock.advance(SURVIVAL.embodiment.attemptEveryS * 1000);
      last = t.act({ type: 'reach' }) as Of<'ghost'>;
      if (last.step) steps.add(last.step);
    }
    expect([...steps]).toEqual(['touch', 'nudge', 'hold', 'use']);
    expect(last).toEqual(expect.objectContaining({ type: 'ghost', state: 'returned' }));
    expect(t.core.ghosts.isGhost(t.kip)).toBe(false);
    expect(t.core.snapshot().players.find((p) => p.id === t.kip)?.ghost).toBeUndefined();
    const after = t.core.survival.get(t.kip);
    expect(after.needs.hunger).toBe(GHOST.returnHunger);
    expect(after.skills.hunting && level(after.skills.hunting, t.clock.now())).toBe(32); // 40, down a fifth
    const needs = t.sent.filter((s) => s.to === t.kip && s.m.type === 'needs').at(-1)?.m as Of<'needs'>;
    expect(needs.weak).toBeDefined();
    expect(t.core.ghosts.all()[0]?.ended).toBe('returned');
  });

  it('a ghost who logs off is still a ghost on return, no bedside scene, with less time left', () => {
    const t = starving();
    t.core.leave(t.kip);
    t.online.delete(t.kip);
    t.clock.advance(2 * DAY);
    t.sent.length = 0;
    t.joinAt('Kip', { x: 30, z: 20 });
    expect(t.sent.some((s) => s.m.type === 'bedside')).toBe(false);
    const g = t.ghostMsgs().at(-1);
    expect(g?.state).toBe('ghost');
    expect(g?.msLeft).toBeLessThan(3 * DAY + 5 * MIN);
  });
});

describe('nothing solid stops a ghost (Azia)', () => {
  it("a ghost's move through a stem isn't corrected; a living settler's is", () => {
    // a stem whose walk-in start (1 m outside it) is clear of every other solid circle
    const plain = COLLIDERS.filter((c) => c.kind === 'circle' && c.y0 === undefined && c.y1 === undefined);
    const stem = plain.find(
      (c) =>
        c.kind === 'circle' &&
        plain.every(
          (o) => o === c || (o.kind === 'circle' && Math.hypot(c.x + c.r + 1 - o.x, c.z - o.z) > o.r + 0.5),
        ),
    );
    if (stem?.kind !== 'circle') throw new Error('no plain circle collider');
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
    const walkIn = (id: string, k: number) => {
      t.core.restore(id, 'x', { x: stem.x + stem.r + 1, y: 0, z: stem.z, rotY: 0 });
      t.clock.advance(1_000);
      return t.core.move(id, {
        type: 'move',
        v: 1,
        msgId: `mv-into-${k}`,
        seqAck: 0,
        // just off the centre: exactly on it, pushOut has no direction to push (reported to core's owner)
        x: stem.x + 0.25,
        y: 0,
        z: stem.z,
        rotY: 0,
      })?.pose;
    };
    const living = t.joinAt('Wren', { x: stem.x + stem.r + 1, z: stem.z });
    const p = walkIn(living, 1);
    expect(Math.hypot((p?.x ?? 0) - stem.x, (p?.z ?? 0) - stem.z)).toBeGreaterThanOrEqual(stem.r);
    const kip = t.joinAt('Kip', { x: stem.x + stem.r + 1, z: stem.z });
    t.core.ghosts.die(kip, 'starved', { x: stem.x + stem.r + 1, z: stem.z });
    const g = walkIn(kip, 2);
    expect(g).toEqual(expect.objectContaining({ x: stem.x + 0.25, z: stem.z }));
  });
});
