// The cast's tents (src/core/npc-tents.ts, content/world/npc-tents.json): Bernardo's stands from the start and
// Augie's once he has arrived; their boxes are a settler tent's; each is clear of the world's solids, off the
// trails and on fairly level ground; and each NPC's door point is just outside the box, toward the river.
import { describe, it, expect } from 'vitest';
import { NPC_TENTS, npcTentColliders, npcTentDoor, npcTentsStanding } from '../../src/core/npc-tents.ts';
import { tentColliders, type TentShapes } from '../../src/core/tents.ts';
import { pathDistance } from '../../src/core/paths.ts';
import { heightAt, riverX } from '../../src/core/terrain.ts';
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };
import RULES from '../../content/rules/tents.json' with { type: 'json' };

type C = { kind: string; x: number; z: number; r?: number; hw?: number; hd?: number };
const list = (Array.isArray(COLLIDERS) ? COLLIDERS : (COLLIDERS as { colliders: C[] }).colliders) as C[];

describe("the cast's tents", () => {
  it("Bernardo's stands from the start; Augie's once he has arrived", () => {
    expect(npcTentsStanding([]).map((t) => t.npc)).toEqual(['bernardo']);
    expect(
      npcTentsStanding(['augie'])
        .map((t) => t.npc)
        .sort(),
    ).toEqual(['augie', 'bernardo']);
    expect(npcTentColliders([])).toHaveLength(1);
    expect(npcTentColliders(['augie', 'lune'])).toHaveLength(2);
  });

  it("their boxes are a settler tent's", () => {
    const shapes = RULES.shapes as unknown as TentShapes;
    for (const t of NPC_TENTS)
      expect(npcTentColliders([t.npc]).find((c) => Math.hypot(c.x - t.x, c.z - t.z) < 1)).toEqual(
        tentColliders([{ x: t.x, z: t.z, shape: t.shape }], shapes)[0],
      );
  });

  it('each stands clear: 2 m from any solid, 3 m off the trails, under 0.5 m of slope across its claim', () => {
    for (const t of NPC_TENTS) {
      let gap = Infinity;
      for (const c of list)
        if (c.r !== undefined) gap = Math.min(gap, Math.hypot(t.x - c.x, t.z - c.z) - c.r);
      expect(gap, t.npc).toBeGreaterThan(2);
      expect(pathDistance(t.x, t.z), t.npc).toBeGreaterThan(3);
      let lo = Infinity,
        hi = -Infinity;
      for (let a = 0; a < 8; a++)
        for (const r of [0, 1.2, 2.2]) {
          const h = heightAt(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r);
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
      expect(hi - lo, t.npc).toBeLessThan(0.5);
    }
  });

  it('the door point: just outside, on the river side', () => {
    for (const t of NPC_TENTS) {
      const d = npcTentDoor(t.npc);
      expect(d, t.npc).not.toBeNull();
      const toRiver = Math.sign(riverX(t.z) - t.x);
      expect(Math.sign((d?.x ?? t.x) - t.x), t.npc).toBe(toRiver);
      expect(Math.hypot((d?.x ?? 0) - t.x, (d?.z ?? 0) - t.z)).toBeGreaterThan(0.6);
      expect(Math.hypot((d?.x ?? 0) - t.x, (d?.z ?? 0) - t.z)).toBeLessThan(1.3);
    }
    expect(npcTentDoor('nobody')).toBeNull();
  });
});
