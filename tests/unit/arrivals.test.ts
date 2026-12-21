// The NPCs who come after launch (Azia, 2026-12-17): Lune the town's first evening, Augie the second, Bernardo the
// third, at 19:30 New York, in that order whatever happens. Pure rules, characters' files, the frog, then the town:
// the newcomer walks in, the scene plays to whoever is at the fire, everyone remembers it, a restart keeps them.
import { describe, expect, it } from 'vitest';
import augieFile from '../../content/cast/arrivals/augie.json' with { type: 'json' };
import bernardoFile from '../../content/cast/arrivals/bernardo.json' with { type: 'json' };
import luneFile from '../../content/cast/arrivals/lune.json' with { type: 'json' };
import { ArrivalFile } from '../../shared/cast.ts';
import { npcTentColliders } from '../../shared/npc-tents.ts';
import { isOpen, type Collider } from '../../src/core/collide.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';
import type { ServerMessage } from '../../shared/messages.ts';
import { PLACES } from '../../shared/places.ts';
import {
  arrivalDue,
  fillFirstWords,
  firstEvening,
  firstWordsDue,
  frogEntries,
  sceneLines,
} from '../../src/sim/arrivals.ts';
import { cleanName } from '../../src/sim/npcTurn.ts';
import { ALL_CAST, CAST } from '../../src/sim/cast.ts';
import { atNewYork, hollowTime, localHour } from '../../src/sim/clock.ts';
import { ARRIVALS } from '../../src/sim/config.ts';
import { frogHelp } from '../../src/sim/frog-help.ts';
import { makeTown, reply } from './harness.ts';

const DAY = 86_400_000;
const MIN = 60_000;
const FILES = [luneFile, augieFile, bernardoFile].map((f) => ArrivalFile.parse(f));
const OPEN = Date.UTC(2026, 11, 18, 15, 0); // 10:00 New York, a Friday
const at = (dayOffset: number, hour: number) => atNewYork(OPEN + dayOffset * DAY, hour);

describe('when each comes (pure)', () => {
  it("the first evening is the opening day's, or the next when the town opened after 19:30", () => {
    expect(firstEvening(OPEN)).toBe(at(0, 19.5));
    expect(firstEvening(at(0, 21))).toBe(at(1, 19.5));
    expect(localHour(firstEvening(OPEN))).toBe(19.5);
  });

  it('Lune the first evening, Augie the second, Bernardo the third; never two in one evening; only 19:30–23:00', () => {
    const arrived = new Map<string, number>();
    expect(arrivalDue(null, arrived, at(0, 20))).toBeNull(); // nobody has signed up
    expect(arrivalDue(OPEN, arrived, at(0, 19))).toBeNull();
    expect(arrivalDue(OPEN, arrived, at(0, 19.6))).toBe('lune');
    arrived.set('lune', at(0, 19.6));
    expect(arrivalDue(OPEN, arrived, at(0, 21))).toBeNull(); // Augie waits for tomorrow
    expect(arrivalDue(OPEN, arrived, at(1, 12))).toBeNull();
    expect(arrivalDue(OPEN, arrived, at(1, 19.5))).toBe('augie');
    arrived.set('augie', at(1, 19.5));
    expect(arrivalDue(OPEN, arrived, at(2, 23.2))).toBeNull(); // too late tonight
    expect(arrivalDue(OPEN, arrived, at(3, 19.7))).toBe('bernardo'); // missed: the next evening
    arrived.set('bernardo', at(3, 19.7));
    expect(arrivalDue(OPEN, arrived, at(4, 20))).toBeNull(); // everyone's here
  });

  it('a missed evening catches up later that evening, and the order holds', () => {
    const arrived = new Map<string, number>();
    expect(arrivalDue(OPEN, arrived, at(2, 22))).toBe('lune'); // the server was down for two days
    arrived.set('lune', at(2, 22));
    expect(arrivalDue(OPEN, arrived, at(2, 22.5))).toBeNull();
    expect(arrivalDue(OPEN, arrived, at(3, 19.5))).toBe('augie');
  });
});

describe("characters' arrival files", () => {
  it('first words are due only for a newcomer, in its first days, to a settler it has never spoken with', () => {
    const at = OPEN;
    const never = { talk: 0, opener: 0 };
    expect(firstWordsDue(at, at + DAY, never)).toBe(true);
    expect(firstWordsDue(at, at + ARRIVALS.firstWordsDays * DAY, never)).toBe(false);
    expect(firstWordsDue(undefined, at, never)).toBe(false); // a founder
    expect(firstWordsDue(at, at + MIN, { talk: at, opener: 0 })).toBe(false); // they've talked
    expect(firstWordsDue(at, at + MIN, { talk: 0, opener: at })).toBe(false); // she has opened with them
  });

  it('CAST is the founders, the same list as ARRIVALS.founders (fixtures are recorded against it)', () => {
    expect(CAST.map((n) => n.id)).toEqual([...ARRIVALS.founders]);
  });

  it('one per newcomer, each naming only NPCs already in town, with its own memory and a frog answer', () => {
    expect(FILES.map((f) => f.id)).toEqual([...ARRIVALS.order]);
    FILES.forEach((f, i) => {
      const before = new Set([...ARRIVALS.founders, ...ARRIVALS.order.slice(0, i)]);
      for (const id of [...Object.keys(f.reactions), ...Object.keys(f.welcomes)])
        expect(before, `${f.id}: ${id}`).toContain(id);
      for (const id of Object.keys(f.memory))
        expect(before.has(id) || id === f.id, `${f.id} memory: ${id}`).toBe(true);
      expect(f.memory[f.id], f.id).toBeDefined();
      expect(ALL_CAST.some((n) => n.id === f.id)).toBe(true);
      expect(f.frog?.people).toMatch(new RegExp(ALL_CAST.find((n) => n.id === f.id)!.name.split(' ')[0]!));
      expect(PLACES.some((p) => p.id === (ARRIVALS.stage[f.id] ?? 'cooking-fire'))).toBe(true);
    });
  });

  it('the scene: the newcomer first, then each one in town reacts, then welcomes; nobody else speaks', () => {
    const lune = FILES[0]!;
    const lines = sceneLines(lune, ['hank', 'simone']);
    expect(lines.slice(0, lune.atFire.length).every((l) => l.npcId === 'lune')).toBe(true);
    const rest = lines.slice(lune.atFire.length);
    expect(new Set(rest.map((l) => l.npcId))).toEqual(new Set(['hank', 'simone']));
    expect(rest.every((l) => l.toNpcId === 'lune')).toBe(true);
    expect(rest.at(-1)?.text).toBe(lune.welcomes['simone']);
    expect(fillFirstWords('Hi, {name}!', '$& {name}')).toBe('Hi, $& {name}!');
  });
});

describe('the frog as the town grows', () => {
  const entries = [
    { id: 'people', answer: 'Three.' },
    { id: 'gatherings', answer: 'Every week.', after: 'lune' },
    { id: 'knife', answer: 'Hank.' },
  ];
  it('"people" is the last arrival\'s; an entry waiting on an NPC shows once they come', () => {
    const founders = new Set(ARRIVALS.founders);
    expect(frogEntries(entries, founders, FILES).map((e) => e.id)).toEqual(['people', 'knife']);
    expect(frogEntries(entries, founders, FILES)[0]?.answer).toBe('Three.');
    const withLune = new Set([...founders, 'lune']);
    expect(frogEntries(entries, withLune, FILES).map((e) => e.id)).toEqual(['people', 'gatherings', 'knife']);
    expect(frogEntries(entries, withLune, FILES)[0]?.answer).toBe(FILES[0]?.frog?.people);
    const all = new Set([...founders, ...ARRIVALS.order]);
    expect(frogEntries(entries, all, FILES)[0]?.answer).toBe(FILES[2]?.frog?.people);
  });

  it('the real file loads and swaps', () => {
    const people = (s: Set<string>) => frogHelp(s).find((e) => e.id === 'people')?.answer;
    const founders = new Set(ARRIVALS.founders);
    expect(people(new Set([...founders, 'lune']))).toBe(FILES[0]?.frog?.people);
    expect(people(founders)).not.toBe(FILES[0]?.frog?.people);
  });
});

type NpcLine = Extract<ServerMessage, { type: 'npcLine' }>;

describe('in the town', { timeout: 60_000 }, () => {
  const start = atNewYork(OPEN, 19.25); // 19:15 on opening day
  const fire = PLACES.find((p) => p.id === 'cooking-fire')!;
  const town = () =>
    makeTown({
      start,
      arrivals: true,
      busy: {},
      script: async () => reply({ say: 'Evening.', intent: false }),
    });
  const run = (t: ReturnType<typeof town>, ms: number, step = 15_000) => {
    for (let left = ms; left > 0; left -= step) {
      t.clock.advance(Math.min(step, left));
      t.core.tick();
    }
  };

  it('opening evening: Lune walks in, the scene plays to whoever is at the fire, and everyone remembers', () => {
    const t = town();
    expect(t.core.residents.has('lune')).toBe(false);
    const kip = t.joinAt('Kip', { x: fire.x + 4, z: fire.z + 2 });
    run(t, 10 * MIN);
    expect(t.core.residents.has('lune')).toBe(false); // 19:25
    run(t, 5 * MIN + 15_000);
    expect(t.core.residents.has('lune')).toBe(true); // 19:30
    expect(t.core.errandOf('lune')).toBeDefined(); // walking in from the edge
    expect([...t.core.residents.keys()]).not.toContain('augie');
    const snap = t.sent.filter((s) => s.m.type === 'snap').at(-1)?.m as Extract<
      ServerMessage,
      { type: 'snap' }
    >;
    expect(snap.npcs.find((n) => n.id === 'lune')?.companion).toBe('moss'); // Moss at her heels
    expect(snap.npcs.find((n) => n.id === 'hank')?.companion).toBeUndefined();
    const folk = t.sent
      .filter((s) => s.m.type === 'townsfolk')
      .map((s) => s.m as Extract<ServerMessage, { type: 'townsfolk' }>);
    expect(folk[0]?.npcIds).toEqual(['hank', 'bagel', 'simone']); // on hello
    expect(folk.at(-1)?.npcIds).toEqual(['hank', 'bagel', 'simone', 'lune']); // to everyone when she comes
    run(t, 15 * MIN);
    const lines = t.sent.filter((s) => s.to === kip && s.m.type === 'npcLine').map((s) => s.m as NpcLine);
    const scene = lines.filter((l) => l.talkId === 'arrival_lune');
    expect(scene.length).toBeGreaterThanOrEqual(FILES[0]!.atFire.length + 3);
    expect(scene[0]).toMatchObject({ npcId: 'lune', text: FILES[0]!.atFire[0], i: 0, ambient: false });
    expect(t.core.errandOf('lune')?.state ?? 'home').not.toBe('seated'); // the scene is over: back to her day
    const hankThoughts = t.sql.all<{ text: string }>(
      "SELECT text FROM npc_memories WHERE npc_id = 'hank' AND kind = 'thought'",
    );
    expect(hankThoughts.map((m) => m.text)).toContain(FILES[0]!.memory['hank']);
    const luneThoughts = t.sql.all<{ text: string }>("SELECT text FROM npc_memories WHERE npc_id = 'lune'");
    expect(luneThoughts.map((m) => m.text)).toContain(FILES[0]!.memory['lune']);
    const ep = t.sql.one<{ summary: string }>("SELECT summary FROM episodes WHERE kind = 'gathering'");
    expect(ep?.summary).toMatch(/^Lune arrived/);
    // That night's Forum leads with characters' piece, as written.
    const piece = t.core.arrivals.forumPieces(0)[0];
    expect(piece).toMatchObject({ headline: 'A NEWCOMER', names: ['lune'] });
    expect(FILES[0]!.forum).toContain(piece!.body);
  });

  it('the next evening Augie, never sooner; a restart keeps who has come', () => {
    const t = town();
    t.joinAt('Kip', { x: fire.x + 4, z: fire.z + 2 });
    run(t, 30 * MIN, 60_000);
    expect(t.core.residents.has('lune')).toBe(true);
    run(t, 3 * 60 * MIN, 5 * MIN); // to 22:45
    expect(t.core.residents.has('augie')).toBe(false);
    const again = makeTown({ sql: t.sql, start: t.clock.now(), arrivals: true });
    expect(again.core.residents.has('lune')).toBe(true);
    expect(again.core.residents.has('augie')).toBe(false);
    again.clock.set(atNewYork(t.clock.now() + DAY, 19.4));
    for (let i = 0; i < 6; i++) {
      again.clock.advance(60_000);
      again.core.tick();
    }
    expect(again.core.residents.has('augie')).toBe(true);
    expect(
      hollowTime(
        Number(again.sql.one<{ value: string }>("SELECT value FROM meta WHERE key = 'arrived:augie'")?.value),
      ).dayKey,
    ).not.toBe(
      hollowTime(
        Number(again.sql.one<{ value: string }>("SELECT value FROM meta WHERE key = 'arrived:lune'")?.value),
      ).dayKey,
    );
  });

  it('arriveNow brings only the next in the order (staging and tests)', () => {
    const t = makeTown({ start: atNewYork(OPEN, 10), arrivals: true });
    expect(t.core.arrivals.arriveNow('augie')).toBe(false);
    expect(t.core.arrivals.arriveNow('lune')).toBe(true);
    expect(t.core.residents.has('lune')).toBe(true);
    expect(t.core.arrivals.arriveNow('augie')).toBe(false); // her scene is still on
  });

  it("a newcomer's first words: once, to a settler it hasn't met, in its first days; then talk as usual", async () => {
    const t = makeTown({ start: atNewYork(OPEN, 10), arrivals: true });
    expect(t.core.arrivals.arriveNow('lune')).toBe(true);
    for (let i = 0; i < 60 && t.core.errandOf('lune'); i++) {
      t.clock.advance(MIN);
      t.core.tick();
    }
    expect(t.core.errandOf('lune')).toBeUndefined(); // her scene is over
    const words = FILES[0]!.firstWords;
    const name = 'Mo<b>';
    const isFirst = (text: string) => words.some((w) => fillFirstWords(w, cleanName(name)) === text);
    const lune = t.core.npcPose('lune');
    // Walk up to her across open ground: a direction whose 25 m line meets no stem (positions depend on her route;
    // the walk starts 21 m out and leaves to 25 m).
    const dirs = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * 0.3927), z: Math.sin(i * 0.3927) }));
    const dir = dirs.find((v) =>
      Array.from({ length: 25 }, (_, k) => k + 1).every((k) =>
        isOpen(lune.x + v.x * k, lune.z + v.z * k, PLAYER_RADIUS, COLLIDERS),
      ),
    ) ?? { x: 1, z: 0 };
    const mo = t.joinAt(name, { x: lune.x + dir.x * 21, z: lune.z + dir.z * 21 }); // just beyond approach()'s start
    const approach = async () => {
      const at = t.core.npcPose('lune');
      for (let d = 20; d >= 1; d -= 1) {
        t.clock.advance(200);
        const r = t.core.move(mo, {
          type: 'move',
          v: 1,
          msgId: `mv-${Math.random()}`,
          seqAck: 0,
          x: at.x + dir.x * d,
          y: 0,
          z: at.z + dir.z * d,
          rotY: 0,
        });
        if (r?.opener) await r.opener;
      }
    };
    const leave = () => {
      const at = t.core.npcPose('lune');
      for (let d = 2; d <= 25; d += 1) {
        t.clock.advance(200);
        t.core.move(mo, {
          type: 'move',
          v: 1,
          msgId: `mv-${Math.random()}`,
          seqAck: 0,
          x: at.x + dir.x * d,
          y: 0,
          z: at.z + dir.z * d,
          rotY: 0,
        });
      }
    };
    await approach();
    const fromLune = () => t.openers().filter((m) => m.npcId === 'lune');
    expect(fromLune()).toHaveLength(1);
    expect(isFirst(fromLune()[0]!.text)).toBe(true);
    expect(fromLune()[0]!.text).not.toMatch(/[<>{}]/);
    // Met now: never her first words again (a later opener, if her mood brings one, is the usual kind).
    leave();
    t.clock.advance(2 * 3600_000);
    await approach();
    expect(fromLune().filter((m) => isFirst(m.text))).toHaveLength(1);
  });

  it("the cast's tents are solid: Bernardo's from the start, Augie's once he lives here (props' #414)", () => {
    const t = makeTown({ start: atNewYork(OPEN, 10), arrivals: true });
    const solid = () => (t.core as unknown as { solid: readonly Collider[] }).solid;
    const has = (cs: readonly Collider[]) =>
      cs.every((c) => solid().some((s) => JSON.stringify(s) === JSON.stringify(c)));
    const always = npcTentColliders([]);
    const augies = npcTentColliders(['augie']).filter(
      (c) => !always.some((a) => JSON.stringify(a) === JSON.stringify(c)),
    );
    expect(always.length).toBeGreaterThan(0);
    expect(augies.length).toBeGreaterThan(0);
    expect(has(always)).toBe(true);
    expect(solid().some((s) => augies.some((c) => JSON.stringify(c) === JSON.stringify(s)))).toBe(false);
    // Lune, then (her scene over) Augie: his tent goes up as he arrives.
    expect(t.core.arrivals.arriveNow('lune')).toBe(true);
    for (let i = 0; i < 30 && !t.core.arrivals.arriveNow('augie'); i++) {
      t.clock.advance(MIN);
      t.core.tick();
    }
    expect(t.core.residents.has('augie')).toBe(true);
    expect(has(augies)).toBe(true);
  });
});
