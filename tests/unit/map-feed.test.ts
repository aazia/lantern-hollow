// The map (M, CLAUDE.md §3) has no feed of its own: it draws from what every client already gets. `snap` carries every
// online player and every NPC with no distance filter, and `camps` gives your own tent (the entry with your
// playerId). This test is the tripwire. If `snap` ever gets distance filtering (e.g. for performance at 50
// players), the map needs its own low-rate feed (mapOpen/mapClose, about 1 Hz) before that ships.
// It also checks what is never sent: snap entries carry position and name only (no email, bond, inventory, needs).
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { makeTown, reply } from './harness.ts';

type Snap = Extract<ServerMessage, { type: 'snap' }>;
const TRIPWIRE =
  'snap no longer carries everyone: the map (M) draws from snap, so it now needs its own low-rate feed ' +
  '(mapOpen/mapClose, about 1 Hz); see tests/unit/map-feed.test.ts';

describe('the map draws from snap and camps', () => {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
  const kip = t.joinAt('Kip', { x: 30, z: 40 });
  const wren = t.joinAt('Wren', { x: -180, z: -170 }); // far across the hollow
  t.core.move(wren, { type: 'move', v: 1, msgId: 'move-0001', seqAck: 0, x: -180.5, y: 0, z: -170, rotY: 0 });
  t.core.flushMoves();
  const snaps = t.sent
    .filter((s) => s.m.type === 'snap' && (s.to === null || s.to === kip))
    .map((s) => s.m as Snap);
  const last = snaps.at(-1)!;

  it('every online player and every NPC, however far away', () => {
    expect(last, TRIPWIRE).toBeDefined();
    expect(last.players.map((p) => p.id).sort(), TRIPWIRE).toEqual([kip, wren].sort());
    expect(last.npcs.map((n) => n.id).sort(), TRIPWIRE).toEqual([...t.core.residents.keys()].sort()); // everyone in town (the rest arrive later)
  });

  it('a player entry is position and name only; an NPC entry adds only its route, spots and legs (never-sent check)', () => {
    for (const p of last.players)
      expect(Object.keys(p).sort()).toEqual(['id', 'name', 'rotY', 'x', 'y', 'z']);
    for (const n of last.npcs)
      expect(Object.keys(n).sort()).toEqual(
        ['id', 'legs', 'name', 'pausedAt', 'routeOffsetMs', 'rotY', 'spots', 'x', 'y', 'z'].sort(),
      );
    expect(JSON.stringify(last)).not.toMatch(/@test|email|bond|affinity|inventory|hunger/i);
  });
});
