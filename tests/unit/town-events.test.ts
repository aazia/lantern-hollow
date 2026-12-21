// The town project's events (specs/town-project-v1.md): the lantern evening, the reading circle, the river swim,
// one after another. Pure rules (when, what to call the time, who came), then the runner with a real database and
// stand-in town: nothing before Lune, announced days ahead, the NPCs gather, two players or it fizzles, keepsakes.
import { describe, expect, it } from 'vitest';
import items from '../../content/items.json' with { type: 'json' };
import file from '../../content/rules/town-events.json' with { type: 'json' };
import { joinNames, TownEvents, type TownEventsDeps } from '../../server/core/town-events.ts';
import { migrate } from '../../server/migrations/index.ts';
import { PLACES } from '../../shared/places.ts';
import { hollowTime, localHour, manualClock } from '../../src/sim/clock.ts';
import { TOWN_EVENTS } from '../../src/sim/config.ts';
import { createRng } from '../../src/sim/rng.ts';
import {
  atLocal,
  mentionLine,
  nextKind,
  outcome,
  planSessions,
  TownEventsFile,
  whenPhrase,
} from '../../src/sim/town-events.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import lanternLines from '../../content/cast/events/lantern-evening.json' with { type: 'json' };
import circleLines from '../../content/cast/events/reading-circle.json' with { type: 'json' };
import swimLines from '../../content/cast/events/river-swim.json' with { type: 'json' };
import sharedLines from '../../content/cast/events/shared.json' with { type: 'json' };
import { EventLinesFile, EventSharedFile } from '../../shared/cast.ts';
import { cleanName } from '../../src/sim/npcTurn.ts';
import type { EventLine } from '../../src/sim/town-events.ts';
import { fillSlots, gatheringLines, ownMention, splitPiece } from '../../src/sim/town-events.ts';
import { makeTown, T0 } from './harness.ts';

const F = TownEventsFile.parse(file);
const LINES = new Map(
  [lanternLines, circleLines, swimLines].map((f) => {
    const l = EventLinesFile.parse(f);
    return [l.kind, l] as const;
  }),
);
const SHARED = EventSharedFile.parse(sharedLines);
const DAY = 86_400_000;
const HOUR = 3_600_000;
/** The chain with the swim back in it: its rules stay built. */
const SWIM_ON = { ...F, chain: [...F.chain, 'river-swim'] };
const WINTER = Date.UTC(2026, 11, 16, 15, 0); // 10:00 New York, a Wednesday
const SUMMER = Date.UTC(2027, 6, 14, 15, 0); // 11:00 New York

describe('the rules (pure)', () => {
  it('the file is whole: every chain kind, keepsake and (but the swim, waiting on the wading beach) place exists', () => {
    expect(F.chain).toEqual(['lantern-evening', 'reading-circle']); // the dawn swim is off for v1
    for (const k of Object.values(F.kinds)) {
      expect(
        items.some((i) => i.id === k.keepsake && i.tags.includes('keepsake')),
        k.keepsake,
      ).toBe(true);
      if (k.place !== 'swim-bend')
        expect(
          PLACES.some((p) => p.id === k.place),
          k.place,
        ).toBe(true);
    }
    expect(F.kinds['lantern-evening']?.place).toBe('cooking-fire'); // Azia: at the town fire
    expect(F.kinds['reading-circle']?.place).toBe('reading-circle');
  });

  it('a New York hour on a given day, winter or summer, and on a clock-change day', () => {
    for (const day of [WINTER, SUMMER, Date.UTC(2027, 2, 14, 15), Date.UTC(2027, 10, 7, 15)]) {
      expect(localHour(atLocal(day, 19))).toBe(19);
      expect(localHour(atLocal(day, 6.5))).toBe(6.5);
      expect(hollowTime(atLocal(day, 19)).dayKey).toBe(hollowTime(day).dayKey);
    }
  });

  it('the next one: announced days ahead, a week or more after the last, at its hour; evenings apart', () => {
    const rng = createRng('t');
    const lantern = F.kinds['lantern-evening']!;
    const [first] = planSessions(lantern, null, WINTER, rng);
    expect(first!.startsAt - WINTER).toBeGreaterThanOrEqual(TOWN_EVENTS.announceDays * DAY);
    expect(localHour(first!.startsAt)).toBe(19);
    expect(first!.endsAt - first!.startsAt).toBe(lantern.minutes * 60_000);
    const ended = WINTER + 3 * DAY;
    const circle = planSessions(F.kinds['reading-circle']!, ended, WINTER + 3 * DAY, rng);
    expect(circle).toHaveLength(3);
    expect(circle[0]!.startsAt - ended).toBeGreaterThanOrEqual(TOWN_EVENTS.spacingDays[0] * DAY);
    expect(circle[0]!.startsAt - ended).toBeLessThanOrEqual((TOWN_EVENTS.spacingDays[1] + 1) * DAY);
    for (let i = 1; i < 3; i++) {
      expect(localHour(circle[i]!.startsAt)).toBe(19);
      expect(Math.round((circle[i]!.startsAt - circle[i - 1]!.startsAt) / DAY)).toBe(2);
    }
    const [swim] = planSessions(F.kinds['river-swim']!, null, WINTER, rng);
    expect(localHour(swim!.startsAt)).toBe(6.5);
  });

  it('when, as people say it', () => {
    expect(whenPhrase(atLocal(WINTER, 19), WINTER)).toBe('tonight');
    expect(whenPhrase(atLocal(WINTER + DAY, 19), WINTER)).toBe('tomorrow evening');
    expect(whenPhrase(atLocal(WINTER + 2 * DAY, 19), WINTER)).toBe('on Friday evening');
    expect(whenPhrase(atLocal(WINTER + DAY, 6.5), WINTER)).toBe('at dawn tomorrow');
    expect(whenPhrase(atLocal(WINTER + 4 * DAY, 6.5), WINTER)).toBe('at dawn on Sunday');
  });

  it('round the chain, passing over a kind whose place is not on the map yet', () => {
    expect(nextKind(F, null)).toBe('lantern-evening');
    expect(nextKind(F, 'lantern-evening')).toBe('reading-circle');
    expect(nextKind(F, 'river-swim')).toBe('lantern-evening');
    expect(nextKind(F, 'reading-circle')).toBe('lantern-evening');
    const noSwim = (p: string) => p !== 'swim-bend';
    expect(nextKind(SWIM_ON, 'reading-circle', noSwim)).toBe('lantern-evening');
    expect(nextKind(F, null, () => false)).toBeNull();
  });

  it('two players at one evening, or it fizzles; the mention names no one', () => {
    expect(outcome([2])).toBe('done');
    expect(outcome([1, 0, 2])).toBe('done');
    expect(outcome([1, 1, 1])).toBe('fizzled');
    expect(outcome([0])).toBe('fizzled');
    expect(mentionLine('lantern evening', 'the cooking fire', 'on Friday evening')).toBe(
      "Coming up in the hollow: a lantern evening on Friday evening, at the cooking fire. You know about it and you're going. Mention it only if it fits; don't push it.",
    );
    expect(joinNames(['Kip', 'Mo', 'Ana'])).toBe('Kip, Mo and Ana');
  });
});

/** The runner on a real database, with a stand-in town around it. */
function runner(
  opts: {
    residents?: string[];
    swim?: boolean;
    words?: boolean;
    stands?: (placeId: string) => readonly { x: number; z: number }[];
    open?: (at: { x: number; z: number }) => { x: number; z: number } | null;
  } = {},
) {
  const sql = nodeSql();
  migrate(sql);
  const clock = manualClock(WINTER);
  const residents = opts.residents ?? ['lune', 'hank', 'simone'];
  const players = new Map<string, { x: number; z: number; name: string }>();
  const sent: string[] = [];
  const released: string[] = [];
  const gifts: [string, string][] = [];
  const memories: { npcs: string[]; players: string[]; summary: string }[] = [];
  const thoughts: [string, string, string][] = []; // npc, text, kind
  const said: { talkId: string; lines: EventLine[] }[] = [];
  const seats = new Map<string, { x: number; z: number }>();
  const notes: string[] = [];
  const broadcasts: number[] = [];
  const director: string[][] = [];
  const place = (id: string) =>
    id === 'swim-bend'
      ? opts.swim
        ? { x: -1.5, z: 1, name: 'The swimming bend' }
        : undefined
      : PLACES.find((p) => p.id === id);
  const d: TownEventsDeps = {
    sql,
    clock,
    rng: createRng('events'),
    file: opts.swim ? SWIM_ON : F,
    place,
    residents: () => residents,
    npcFree: (id) => id !== 'hank', // Hank is busy
    sendNpc: (id, seat) => {
      sent.push(id);
      seats.set(id, seat);
    },
    ...(opts.stands && { stands: opts.stands }),
    ...(opts.open && { open: opts.open }),
    npcAt: (id) => sent.includes(id),
    releaseNpc: (id) => void released.push(id),
    playersNear: (at, r) =>
      [...players.entries()]
        .filter(([, p]) => Math.hypot(p.x - at.x, p.z - at.z) <= r)
        .map(([id, p]) => ({ id, name: p.name })),
    playerName: (id) => players.get(id)?.name ?? 'someone',
    npcName: (id) => id,
    give: (p, item, note) => {
      gifts.push([p, item]);
      if (note) notes.push(note);
    },
    lines: opts.words === false ? new Map() : LINES,
    ...(opts.words !== false && { shared: SHARED }),
    say: (_at, talkId, lines) => void said.push({ talkId, lines: [...lines] }),
    rememberGathering: (npcs, ps, summary) =>
      void memories.push({ npcs: [...npcs], players: ps.map((p) => p.id), summary }),
    remember: (npc, kind, text) => void thoughts.push([npc, text, kind]),
    directorLog: (actors) => void director.push([...actors]),
    broadcast: (m) => void broadcasts.push(m.events.length),
    log: () => {},
  };
  const ev = new TownEvents(d);
  const at = (id: string) => place(PLACES.find((p) => p.id === id)?.id ?? id) as { x: number; z: number };
  return {
    sql,
    clock,
    ev,
    players,
    sent,
    released,
    gifts,
    memories,
    thoughts,
    broadcasts,
    director,
    at,
    said,
    notes,
    seats,
  };
}

/** Tick every 5 minutes until `ms` has passed. */
function run(r: ReturnType<typeof runner>, ms: number) {
  for (let left = ms; left > 0; left -= 5 * 60_000) {
    r.clock.advance(Math.min(5 * 60_000, left));
    r.ev.tick(r.clock.now());
  }
}

describe('the runner', () => {
  it('nothing before Lune lives in town', () => {
    const r = runner({ residents: ['hank', 'simone', 'bagel'] });
    run(r, 3 * DAY);
    expect(r.ev.view()).toEqual([]);
    expect(r.ev.mention(r.clock.now())).toBeUndefined();
  });

  it('a lantern evening: announced, mentioned, the free NPCs gather, two players come, keepsakes and memories', () => {
    const r = runner();
    r.ev.tick(r.clock.now());
    const [v] = r.ev.view();
    expect(v).toMatchObject({
      kind: 'lantern-evening',
      placeId: 'cooking-fire',
      state: 'announced',
      session: 1,
      of: 1,
    });
    expect(v!.startsAt - r.clock.now()).toBeGreaterThanOrEqual(TOWN_EVENTS.announceDays * DAY);
    expect(localHour(v!.setupAt)).toBe(TOWN_EVENTS.setupHour);
    expect(r.ev.mention(r.clock.now())).toMatch(
      /^Coming up in the hollow: a lantern evening on \w+ evening, at the cooking fire\./,
    );
    expect(r.broadcasts).toHaveLength(1);

    run(r, v!.startsAt - r.clock.now() - 10 * 60_000); // ten minutes before
    expect(r.ev.view()[0]?.state).toBe('announced');
    expect(r.ev.mention(r.clock.now())).toMatch(/tonight/);
    const fire = r.at('cooking-fire');
    r.players.set('p1', { ...fire, name: 'Kip' });
    r.players.set('p2', { x: fire.x + 5, z: fire.z, name: 'Mo' });
    r.players.set('p3', { x: fire.x + 60, z: fire.z, name: 'Far' }); // online, not there
    run(r, 20 * 60_000);
    expect(r.ev.view()[0]?.state).toBe('happening');
    expect(r.sent.sort()).toEqual(['lune', 'simone']); // Hank was busy
    expect(r.director).toEqual([['lune', 'simone']]);
    expect(r.ev.mention(r.clock.now())).toMatch(/right now/);

    run(r, 2 * HOUR);
    expect(r.ev.view()[0]?.state).toBe('done');
    expect(r.released.sort()).toEqual(['lune', 'simone']);
    expect(r.gifts.sort()).toEqual([
      ['p1', 'keepsake-lantern-stub'],
      ['p2', 'keepsake-lantern-stub'],
    ]);
    expect(r.memories).toHaveLength(1);
    expect(r.memories[0]).toMatchObject({ npcs: ['lune', 'simone'], players: ['p1', 'p2'] });
    expect(r.memories[0]?.summary).toMatch(
      /^The lantern evening at the cooking fire on \d+ \w+: Kip and Mo came\.$/,
    );
    // Each NPC who came keeps characters' note naming who came (no hurt thought: it went well).
    expect(r.thoughts.length).toBeGreaterThan(0);
    for (const [npc, text, kind] of r.thoughts) {
      expect(kind).toBe('thought');
      expect(r.memories[0]?.npcs).toContain(npc);
      expect(text).toContain('Kip and Mo');
      expect(text).not.toMatch(/\{/);
    }
    // The keepsake carries its words, dated.
    expect(r.notes[0]).toMatch(/^From the lantern evening, \d+ \w+\./);

    // The next one is the reading circle, a week or more on, and announced at once.
    r.ev.tick(r.clock.now());
    const next = r.ev.view().find((e) => e.state === 'announced');
    expect(next).toMatchObject({ kind: 'reading-circle', of: 3 });
    expect(next!.startsAt - r.clock.now()).toBeGreaterThanOrEqual(
      TOWN_EVENTS.spacingDays[0] * DAY - 3 * HOUR,
    );
  });

  it("the NPCs stand at the place's stands (event-sets.json), the rest round the ring, each moved to open ground", () => {
    const opened: { x: number; z: number }[] = [];
    const r = runner({
      residents: ['lune', 'simone', 'bagel'],
      stands: (id) => (id === 'cooking-fire' ? [{ x: -14, z: 94.4 }] : []),
      // open ground is half a metre east of wherever they asked
      open: (at) => (opened.push(at), { x: at.x + 0.5, z: at.z }),
    });
    r.ev.tick(r.clock.now());
    const [v] = r.ev.view();
    run(r, v!.startsAt - r.clock.now() + 5 * 60_000);
    expect(r.ev.view()[0]?.state).toBe('happening');
    const order = [...r.seats.keys()];
    expect(order).toHaveLength(3);
    // the first stands at the stand; the others at their ring spots (r 3 round the fire); all moved
    expect(r.seats.get(order[0]!)).toEqual({ x: -13.5, z: 94.4 });
    const fire = r.at('cooking-fire');
    for (const id of order.slice(1)) {
      const s = r.seats.get(id)!;
      expect(Math.hypot(s.x - 0.5 - fire.x, s.z - fire.z)).toBeCloseTo(3, 5);
    }
    expect(opened).toHaveLength(3);
  });

  it('one player only: it fizzles, no keepsakes, and Lune minds', () => {
    const r = runner();
    r.ev.tick(r.clock.now());
    const v = r.ev.view()[0]!;
    r.players.set('p1', { ...r.at('cooking-fire'), name: 'Kip' });
    run(r, v.endsAt - r.clock.now() + 10 * 60_000);
    expect(r.ev.view()[0]?.state).toBe('fizzled');
    expect(r.gifts).toEqual([]);
    // Lune minds privately: a thought and a memory note, from characters' words; never said aloud.
    expect(r.thoughts.map(([n, , k]) => [n, k])).toEqual([
      ['lune', 'thought'],
      ['lune', 'reflection'],
    ]);
    expect(SHARED.fizzle.hurt.map((h) => fillSlots(h, { event: 'lantern evening' }))).toContain(
      r.thoughts[0]?.[1],
    );
    expect(r.thoughts[1]?.[1]).toBe(fillSlots(SHARED.fizzle.memory, { event: 'lantern evening' }));
    const aloud = r.said.flatMap((x) => x.lines.map((l) => l.text));
    for (const h of [...SHARED.fizzle.hurt, SHARED.fizzle.memory])
      expect(aloud).not.toContain(fillSlots(h, { event: 'lantern evening' }));
    // Too few came: the "just us" lines instead of the leave lines.
    const end = r.said.at(-1);
    expect(end?.talkId).toMatch(/:among$/);
    for (const l of end?.lines ?? []) expect(l.text).toBe(SHARED.fizzle.among[l.npcId]);
    expect(r.memories[0]?.summary).toMatch(/hardly anyone came/);
  });

  it('the reading circle has three evenings; two players at any one of them is enough', () => {
    const r = runner();
    r.ev.tick(r.clock.now());
    run(r, r.ev.view()[0]!.endsAt - r.clock.now() + 10 * 60_000); // the lantern evening, nobody: fizzled
    r.ev.tick(r.clock.now());
    const first = r.ev.view().find((e) => e.kind === 'reading-circle')!;
    run(r, first.endsAt - r.clock.now() + 10 * 60_000); // evening 1: nobody
    const second = r.ev.view().find((e) => e.kind === 'reading-circle')!;
    expect(second).toMatchObject({ state: 'announced', session: 2, of: 3 });
    const circle = r.at('reading-circle');
    run(r, second.startsAt - r.clock.now() + 5 * 60_000);
    r.players.set('p1', { ...circle, name: 'Kip' });
    r.players.set('p2', { ...circle, name: 'Mo' });
    run(r, 15 * 60_000);
    r.players.clear();
    const third = () => r.ev.view().find((e) => e.kind === 'reading-circle')!;
    run(r, third().endsAt - r.clock.now() + 10 * 60_000); // through evening 2
    expect(third()).toMatchObject({ session: 3, state: 'announced' });
    run(r, third().endsAt - r.clock.now() + 10 * 60_000);
    expect(third().state).toBe('done');
    expect(r.gifts.filter(([, i]) => i === 'keepsake-dog-eared-page')).toHaveLength(2);
  });

  it('the swim waits for its place: after the circle comes the lantern evening again, until the bend is on the map', () => {
    const insert = (r: ReturnType<typeof runner>, kind: string) =>
      r.sql.run(
        `INSERT INTO town_events (id, kind, season, place, sessions, session, state, created_at, ended_at)
         VALUES (?, ?, 'winter', 'x', '[]', 0, 'done', ?, ?)`,
        `old_${kind}`,
        kind,
        r.clock.now() - DAY,
        r.clock.now() - DAY,
      );
    const without = runner();
    insert(without, 'reading-circle');
    without.ev.tick(without.clock.now());
    expect(without.ev.view().find((e) => e.state === 'announced')?.kind).toBe('lantern-evening');
    const withBend = runner({ swim: true });
    insert(withBend, 'reading-circle');
    withBend.ev.tick(withBend.clock.now());
    const swim = withBend.ev.view().find((e) => e.state === 'announced');
    expect(swim).toMatchObject({ kind: 'river-swim', placeId: 'swim-bend' });
    expect(localHour(swim!.startsAt)).toBe(6.5);
    expect(withBend.ev.mention(withBend.clock.now())).toMatch(
      /a river swim at dawn on \w+, at the swimming bend/,
    );
  });
});

describe('in the town', () => {
  it('hello carries the events; with no Lune in the cast nothing is planned', () => {
    const t = makeTown({ start: T0 });
    t.join('Kip');
    const hello = t.sent.find((s) => s.m.type === 'townEvents');
    expect(hello?.m).toMatchObject({ type: 'townEvents', events: [] });
    for (let i = 0; i < 20; i++) {
      t.clock.advance(60_000);
      t.core.tick();
    }
    expect(t.core.townEvents.view()).toEqual([]);
  });
});

describe("the people layer: characters' words (content/cast/events/)", () => {
  const lantern = LINES.get('lantern-evening')!;
  const circle = LINES.get('reading-circle')!;

  it('every kind has its words, and a line with a slot its field does not take fails the file', () => {
    expect([...LINES.keys()].sort()).toEqual(Object.keys(F.kinds).sort());
    const bad = structuredClone(lanternLines) as { mentions: Record<string, string> };
    bad.mentions.hank = 'See you {name} at {when}.';
    expect(EventLinesFile.safeParse(bad).success).toBe(false);
    const typo = structuredClone(sharedLines) as { fizzle: { memory: string } };
    typo.fizzle.memory = 'Hardly anyone came to the {evnt}.';
    expect(EventSharedFile.safeParse(typo).success).toBe(false);
  });

  it("arrive / beat / leave for the NPCs there; {name} lines skipped with nobody to name; the song after Lune's intro", () => {
    const o = { evening: 0, of: 1, players: ['Kip'] };
    const arrive = gatheringLines(lantern, 'arrive', ['lune', 'simone'], o);
    expect(arrive.map((l) => [l.npcId, l.toNpcId])).toEqual([
      ['lune', 'simone'],
      ['simone', 'lune'],
    ]);
    expect(arrive.map((l) => l.text)).toEqual([lantern.atEvent.lune!.arrive, lantern.atEvent.simone!.arrive]);
    const beat = gatheringLines(lantern, 'beat', ['lune', 'simone'], o);
    expect(beat.map((l) => l.text)).toEqual([
      lantern.atEvent.lune!.beat,
      lantern.song,
      fillSlots(lantern.atEvent.simone!.beat, { name: 'Kip' }),
    ]);
    // Nobody there to name: Simone's {name} beat is left out, not said with a hole in it.
    const alone = gatheringLines(lantern, 'beat', ['simone'], { ...o, players: [] });
    expect(alone).toEqual([]);
    // Someone not in the file (or not in town) says nothing.
    expect(gatheringLines(lantern, 'leave', ['nobody'], o)).toEqual([]);
  });

  it("the reading circle: the evening's own line replaces that NPC's beat, with the passage filled", () => {
    const text = circle.texts![0]!;
    const at = (evening: number) =>
      gatheringLines(circle, 'beat', ['bernardo', 'bagel', 'lune'], { evening, of: 3, players: [], text });
    expect(at(0).find((l) => l.npcId === 'bernardo')?.text).toBe(
      `Tonight we begin ${text}. Slowly. I'll read the first part, if nobody minds.`,
    );
    expect(at(1).find((l) => l.npcId === 'bagel')?.text).toMatch(/^Last night we thought we understood /);
    expect(at(2).find((l) => l.npcId === 'lune')?.text).toMatch(/^Last night of /);
    for (const l of [...at(0), ...at(1), ...at(2)]) expect(l.text).not.toMatch(/\{/);
  });

  it('an NPC mentions it in its own words when it has some', () => {
    const own = ownMention(lantern, 'hank', { when: 'Friday evening', place: 'the cooking fire' });
    expect(own).toBe(fillSlots(lantern.mentions.hank!, { when: 'Friday evening' }));
    expect(own).not.toMatch(/\{/);
    expect(ownMention(lantern, 'nobody', { when: 'x', place: 'y' })).toBeUndefined();
  });

  it('at the gathering: arrive lines once they are there, the beat at mid-evening, leave at the end; names cleaned', () => {
    const r = runner();
    r.ev.tick(r.clock.now());
    const v = r.ev.view()[0]!;
    // Before Lune's in town nothing here changes the founders' prompts; with an event on, each NPC has its own words.
    expect(r.ev.mention(r.clock.now(), 'simone')).toContain(
      fillSlots(lantern.mentions.simone!, { when: whenPhrase(v.startsAt, r.clock.now()) }),
    );
    run(r, v.startsAt - r.clock.now() - 10 * 60_000);
    const fire = r.at('cooking-fire');
    r.players.set('p1', { ...fire, name: 'Kip<script>' });
    r.players.set('p2', { x: fire.x + 5, z: fire.z, name: 'Mo' });
    run(r, 20 * 60_000);
    expect(r.said.map((s) => s.talkId.split(':').at(-1))).toEqual(['arrive']);
    run(r, v.endsAt - r.clock.now() + 10 * 60_000);
    expect(r.said.map((s) => s.talkId.split(':').at(-1))).toEqual(['arrive', 'beat', 'leave']);
    const all = r.said.flatMap((s) => s.lines.map((l) => l.text));
    expect(all).toContain(fillSlots(lantern.atEvent.simone!.beat, { name: cleanName('Kip<script>') }));
    expect(all.join(' ')).not.toMatch(/[<>{}]/);

    // That night's Forum: the done piece, Bernardo's, printed as written with the names that came.
    const [piece] = r.ev.forumPieces(0);
    expect(piece?.headline).toBe('LANTERNS ON THE RIVER');
    expect(piece?.body).toContain('Present: Kipscript and Mo, and all of us.');
    expect(r.ev.forumPieces(r.clock.now())).toEqual([]);
  });

  it('a fizzled piece names nobody; without the words it falls back to the code-made lines', () => {
    const r = runner();
    r.ev.tick(r.clock.now());
    const v = r.ev.view()[0]!;
    const fire = r.at('cooking-fire');
    r.players.set('p1', { ...fire, name: 'Kip' });
    run(r, v.endsAt - r.clock.now() + 10 * 60_000);
    const [piece] = r.ev.forumPieces(0);
    expect(piece?.headline).toBe('THE LANTERN EVENING');
    expect(piece?.body).not.toContain('Kip');

    const bare = runner({ words: false });
    bare.ev.tick(bare.clock.now());
    expect(bare.ev.mention(bare.clock.now(), 'hank')).toMatch(/^Coming up in the hollow: a lantern evening/);
    bare.players.set('p1', { ...fire, name: 'Kip' });
    run(bare, bare.ev.view()[0]!.endsAt - bare.clock.now() + 10 * 60_000);
    expect(bare.said).toEqual([]);
    expect(bare.ev.forumPieces(0)).toEqual([]);
    expect(bare.thoughts.map(([n]) => n)).toEqual(['lune']);
  });

  it('splits a piece into its capitals headline and body', () => {
    expect(splitPiece('THE DAWN SWIM. The river was cold.')).toEqual({
      headline: 'THE DAWN SWIM',
      body: 'The river was cold.',
    });
    expect(splitPiece('no headline here')).toEqual({ headline: 'In town', body: 'no headline here' });
  });
});
