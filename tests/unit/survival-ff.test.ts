// The survival seam the server calls (src/sim/survival.ts) and a 30-day fast-forward with four scripted settlers:
// invariants that must hold however people play (survival.md §16.2–16.5, living-npcs.md §14.5e).
import { describe, it, expect } from 'vitest';
import { SURVIVAL } from '../../src/sim/config.ts';
import { foodValue } from '../../src/sim/inventory.ts';
import { createRng } from '../../src/sim/rng.ts';
import { xpFor } from '../../src/sim/skills/skills.ts';
import type { Spot } from '../../src/sim/skills/scavenging.ts';
import {
  apply,
  newPlayer,
  newWorld,
  returnFromAway,
  tick,
  validatePlayer,
  type ActionCtx,
  type PlayerSurvival,
  type SurvivalAction,
  type SurvivalContent,
  type WorldSurvival,
} from '../../src/sim/survival.ts';
import { CROPS, DAY, DEFS, HOUR, HUNT, NODES, SCAV, T0 } from './fixtures/survival.ts';

const content: SurvivalContent = {
  defs: DEFS,
  scavenging: SCAV,
  nodes: NODES,
  crops: CROPS,
  hunt: new Map([[HUNT.species, HUNT]]),
};
const ctx = (now: number, seed = 'x', c = content): ActionCtx => ({ now, rng: createRng(seed), content: c });

function ok(r: ReturnType<typeof apply>) {
  if ('error' in r) throw new Error(r.error);
  return r;
}

describe('the seam', () => {
  const p0: PlayerSurvival = {
    ...newPlayer(),
    bag: {
      capacity: 3,
      items: [
        { item: 'stew', qty: 2, madeAt: T0 },
        { item: 'moon-seed', qty: 1 },
      ],
    },
    needs: { hunger: 30 },
  };
  const w0: WorldSurvival = { ...newWorld(T0), plots: { a: { id: 'a' } } };

  it('a new settler: empty bag and pantry, full, valid', () => {
    const p = newPlayer();
    expect(p.bag.capacity).toBe(SURVIVAL.bag.capacity);
    expect(p.needs.hunger).toBe(100);
    expect(validatePlayer(p, DEFS)).toEqual([]);
    expect(
      validatePlayer({ ...p, bag: { capacity: 1, items: [{ item: 'nope', qty: 1 }] } }, DEFS),
    ).toHaveLength(1);
  });

  it('eat: one from the slot, hunger up, an `ate` event; errors for bad slots and non-food', () => {
    const r = ok(apply(p0, w0, { type: 'eat', slot: 0 }, ctx(T0)));
    expect(r.player.bag.items[0]?.qty).toBe(1);
    expect(r.player.needs.hunger).toBe(80);
    expect(r.events).toEqual([{ kind: 'ate', item: 'stew', gained: 50, ill: false, band: 'fed' }]);
    expect(apply(p0, w0, { type: 'eat', slot: 9 }, ctx(T0))).toEqual({ error: 'no such slot' });
    expect(apply(p0, w0, { type: 'eat', slot: 1 }, ctx(T0))).toEqual({ error: 'not food' });
    expect(apply(p0, w0, { type: 'eat', slot: 0 }, ctx(T0 + 49 * HOUR))).toEqual({ error: 'rotten' });
  });

  it('pantry put and take move items between bag and pantry', () => {
    const put = ok(apply(p0, w0, { type: 'pantryPut', slot: 0, qty: 2 }, ctx(T0)));
    expect(put.player.bag.items).toEqual([{ item: 'moon-seed', qty: 1 }]);
    expect(put.player.pantry.items).toEqual([{ item: 'stew', qty: 2, madeAt: T0 }]);
    const back = ok(apply(put.player, w0, { type: 'pantryTake', slot: 0, qty: 1 }, ctx(T0)));
    expect(back.player.pantry.items).toEqual([{ item: 'stew', qty: 1, madeAt: T0 }]);
  });

  it('search: items into the bag, XP, the spot refills later; a full bag reports what was left behind', () => {
    const full: PlayerSurvival = { ...p0, bag: { capacity: 1, items: [{ item: 'lost-locket', qty: 1 }] } };
    const r = ok(apply(full, w0, { type: 'search', spotId: 'cap-1' }, ctx(T0)));
    expect(r.events.map((e) => e.kind)).toEqual(['found', 'full', 'xp']);
    expect(r.world.refills['cap-1']).toBeGreaterThan(T0);
    expect(apply(r.player, r.world, { type: 'search', spotId: 'cap-1' }, ctx(T0 + HOUR))).toEqual({
      error: 'empty',
    });
    expect(apply(p0, w0, { type: 'search', spotId: 'nowhere' }, ctx(T0))).toEqual({ error: 'no such spot' });
  });

  it('plant, water, harvest through the seam; plots must exist', () => {
    const planted = ok(apply(p0, w0, { type: 'plant', plotId: 'a', slot: 1 }, ctx(T0)));
    expect(planted.player.bag.items.some((s) => s.item === 'moon-seed')).toBe(false);
    expect(planted.world.plots.a?.seed).toBe('moon-seed');
    const watered = ok(
      apply(planted.player, planted.world, { type: 'water', plotId: 'a' }, ctx(T0 + 24 * HOUR)),
    );
    const h = ok(apply(watered.player, watered.world, { type: 'harvest', plotId: 'a' }, ctx(T0 + 48 * HOUR)));
    expect(h.player.bag.items.some((s) => s.item === 'moonbloom')).toBe(true);
    expect(h.world.plots.a).toEqual({ id: 'a' });
    expect(h.events.some((e) => e.kind === 'xp' && e.skill === 'gardening')).toBe(true);
    expect(apply(p0, w0, { type: 'plant', plotId: 'zz', slot: 1 }, ctx(T0))).toEqual({
      error: 'no such plot',
    });
  });

  it('hunt needs the population (and a knife)', () => {
    expect(apply(p0, w0, { type: 'hunt', species: 'puffhopper', individualId: 1 }, ctx(T0))).toEqual({
      error: 'no population',
    });
    expect(apply(p0, w0, { type: 'hunt', species: 'dragon', individualId: 1 }, ctx(T0))).toEqual({
      error: 'cannot hunt that',
    });
  });

  it('the same action with the same seed gives the same result (retries are safe)', () => {
    const a = apply(p0, w0, { type: 'search', spotId: 'bank-1' }, ctx(T0, 'p1:msg7'));
    expect(apply(p0, w0, { type: 'search', spotId: 'bank-1' }, ctx(T0, 'p1:msg7'))).toEqual(a);
  });
});

// ---- 30-day fast-forward ----

/** 60 spots on the fixture's table, so the world caps are actually tested. */
const spots: Spot[] = Array.from({ length: 60 }, (_, i) => ({
  id: `s${i}`,
  kind: 'leaf-litter' as const,
  table: 'litter',
}));
const ffContent: SurvivalContent = { ...content, scavenging: { tables: SCAV.tables, spots } };

interface Settler {
  p: PlayerSurvival;
  online: boolean;
  lastSeen: number;
}

/** Who is online when: player 0 most evenings, 1 every other day, 2 rarely, 3 away for days 10–17. */
const playsOn = (i: number, day: number) =>
  i === 0 ? day % 7 !== 6 : i === 1 ? day % 2 === 0 : i === 2 ? day % 5 === 0 : day < 10 || day > 17;

function fastForward(seed: string, days = 30) {
  const rng = createRng(seed);
  let world = newWorld(T0);
  const settlers: Settler[] = [0, 1, 2, 3].map((i) => ({
    p: {
      ...newPlayer(),
      // two expert scavengers (level 100), so the world caps are reached
      skills: i < 2 ? { scavenging: { xp: xpFor(100), peak: 100, last: T0 } } : {},
      pantry: { capacity: 24, items: [{ item: 'dried-berries', qty: 10 }] },
    },
    online: false,
    lastSeen: T0,
  }));
  const problems: string[] = [];
  const perDay: Record<string, Record<string, number>> = {};
  let msg = 0;
  let bedside = 0;
  const deaths: { settler: number; day: number }[] = [];
  for (let day = 0; day < days; day++) {
    settlers.forEach((s, i) => {
      if (!playsOn(i, day)) return;
      // An evening session: 18:00–21:00 local-ish (T0 is 03:00 New York).
      const start = T0 + day * DAY + 15 * HOUR;
      const back = returnFromAway(s.p, s.lastSeen, start, ffContent, createRng(`${seed}:${i}:${day}`));
      s.p = back.player;
      // Waking near death: the bedside visitor feeds you (§16.2; the scene itself is the server's).
      if (s.p.needs.nearDeath) {
        s.p = {
          ...s.p,
          bag: { ...s.p.bag, items: [...s.p.bag.items, { item: 'stew', qty: 1, madeAt: start }] },
        };
        bedside++;
      }
      let died = false;
      for (let t = start; t < start + 3 * HOUR; t += 10 * 60_000) {
        const tk = tick(s.p, 10 * 60_000, t);
        s.p = tk.player;
        if (tk.died && !died) {
          died = true;
          deaths.push({ settler: i, day });
          // Starving with food you could eat (bag or pantry, not rotten) would be a rules bug: the script eats when hungry.
          const edible = [...s.p.bag.items, ...s.p.pantry.items].some((x) => {
            const d = DEFS.get(x.item);
            return d && foodValue(d, x, t);
          });
          if (edible) problems.push(`settler ${i} starved holding food on day ${day}`);
        }
        const act = (a: SurvivalAction) => {
          const r = apply(s.p, world, a, {
            now: t,
            rng: createRng(`${seed}:${i}:${msg++}`),
            content: ffContent,
          });
          if ('error' in r) return false;
          if (a.type === 'search' && (world.refills[a.spotId] ?? 0) > t)
            problems.push(`${a.spotId} searched early`);
          s.p = r.player;
          world = r.world;
          return true;
        };
        // Eat when hungry, from the bag; else search a ready spot (a few tries), else gather.
        // Eat when hungry: from the bag, else (at the tent) from the pantry.
        if (s.p.needs.hunger < 40) {
          const isFood = (x: { item: string }) => !!DEFS.get(x.item)?.food;
          let slot = s.p.bag.items.findIndex(isFood);
          if (slot < 0) {
            const ps = s.p.pantry.items.findIndex(isFood);
            if (ps >= 0 && act({ type: 'pantryTake', slot: ps, qty: 1 }))
              slot = s.p.bag.items.findIndex(isFood);
          }
          if (slot >= 0) act({ type: 'eat', slot });
        }
        for (let k = 0; k < 6; k++)
          if (act({ type: 'search', spotId: `s${Math.floor(rng.next() * spots.length)}` })) break;
        act({ type: 'gather', nodeId: 'glowcap-patch' });
        // invariants every step
        const h = s.p.needs.hunger;
        if (!(h >= 0 && h <= 100)) problems.push(`hunger ${h}`);
        for (const [tier, cap] of Object.entries(SURVIVAL.scavenging.dailyCap))
          if ((world.drops.counts[tier as keyof typeof world.drops.counts] ?? 0) > cap)
            problems.push(`${tier} over cap on ${world.drops.day}`);
        perDay[world.drops.day] = { ...world.drops.counts } as Record<string, number>;
        problems.push(...validatePlayer(s.p, DEFS).map((e) => `settler ${i}: ${e}`));
      }
      // Leaving: food in the bag goes to the pantry.
      for (let slot = s.p.bag.items.length - 1; slot >= 0; slot--) {
        const st = s.p.bag.items[slot];
        if (st && DEFS.get(st.item)?.food) {
          const r = apply(s.p, world, { type: 'pantryPut', slot, qty: st.qty }, ctx(start + 3 * HOUR));
          if (!('error' in r)) s.p = r.player;
        }
      }
      s.lastSeen = start + 3 * HOUR;
    });
  }
  // Settler 3 comes back after a week away; everyone's last return:
  const end = T0 + days * DAY;
  const returns = settlers.map((s, i) =>
    returnFromAway(s.p, s.lastSeen, end, ffContent, createRng(`${seed}:end:${i}`)),
  );
  return { settlers: settlers.map((s) => s.p), world, problems, perDay, returns, bedside, deaths };
}

describe('30-day fast-forward (4 settlers)', () => {
  const run = fastForward('ff');

  it('no invariant broken: hunger in range, nobody starves holding food, caps hold, no early searches, bags valid', () => {
    expect(run.problems).toEqual([]);
  });

  it('the world caps were actually reached on some days', () => {
    const capped = Object.values(run.perDay).filter(
      (c) => (c.rare ?? 0) === SURVIVAL.scavenging.dailyCap.rare,
    );
    expect(capped.length).toBeGreaterThan(5);
  });

  it('time away never kills: the rare player comes back hungry or near death, not dead', () => {
    for (const r of run.returns) {
      expect(r.player.needs.hunger).toBeGreaterThanOrEqual(0);
      if (r.player.needs.hunger === 0) expect(r.player.needs.nearDeath).toBe(true);
    }
  });

  it('skills grew for the beginners', () => {
    expect(run.settlers[2]?.skills.scavenging?.xp ?? 0).toBeGreaterThan(0);
    expect(run.settlers[3]?.skills.scavenging?.peak ?? 0).toBeGreaterThan(5);
  });

  it('is deterministic', () => {
    expect(JSON.stringify(fastForward('ff'))).toBe(JSON.stringify(run));
  });
});
