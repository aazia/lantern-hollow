// Mushrooms on the server (docs/design/drafts/mushrooms.md): the `fungi` spots each player sees, picking within reach,
// labels instead of names for what Hank hasn't named, asking Hank, the lethal meal, the `unnamed` deal refusal, the
// Hank prompt never naming what the settler can't, and a faint hunch carried to the next life.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ClientMessage, ServerMessage } from '../../shared/messages.ts';
import { GHOST, LIVES } from '../../src/sim/ghost.ts';
import { CAST, FIRST_NPC } from '../../src/sim/cast.ts';
import { FUNGI, SURVIVAL } from '../../src/sim/config.ts';
import { buildLinks, UNNAMED_LINE, type Fungi, type FungusSpot } from '../../src/sim/fungi.ts';
import { OVERPICK_NOTE } from '../../src/sim/mycelium.ts';
import type { PlayerSurvival } from '../../src/sim/survival.ts';
import { defaultLook } from '../../shared/settler.ts';
import { hankFungiLines, survivalContent } from '../../server/core/survival-content.ts';
import { makeTown, reply } from './harness.ts';
import { posAt } from '../../src/sim/creatures.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const MIN = 60_000;
const HOUR = 3_600_000;
const JULY_NIGHT = Date.UTC(2026, 6, 10, 3, 0); // 9 July, 23:00 in New York
const warm = { relevance: 2, recognition: 1, continuity: 1, warmth: 2 };

// Each test places its own spots: before each, every real spot (visuals' positions, #313) is set aside, and after it
// they come back as they were, with the links built from them.
const FG = survivalContent().fungi!;
const realAt = new Map(FG.spots.map((s) => [s.id, s.at]));
const relink = () => ((FG as { links: Fungi['links'] }).links = buildLinks(FG.spots, FG.network));
beforeEach(() => {
  for (const s of FG.spots) delete (s as { at?: unknown }).at;
  relink();
});
afterEach(() => {
  for (const s of FG.spots) (s as { at?: FungusSpot['at'] }).at = realAt.get(s.id);
  relink();
});
function place(species: string, at: { x: number; z: number }): string {
  const spot = FG.spots.find((s) => s.species === species && !s.at);
  if (!spot) throw new Error(`no more ${species} spots to place`);
  (spot as { at?: FungusSpot['at'] }).at = { world: 'land', ...at };
  relink();
  return spot.id;
}

function town(start?: number) {
  const t = makeTown({
    busy: {},
    ...(start !== undefined && { start }),
    script: async () => reply({ say: 'Mm.', intent: false, scores: warm, flags: [], reason: 'fine' }),
  });
  const last = <T extends ServerMessage['type']>(type: T, to: string) =>
    t.sent.filter((s) => s.m.type === type && (s.to === to || s.to === null)).at(-1)?.m as Of<T> | undefined;
  const answer = (msgId: string) => t.sent.find((s) => 'replyTo' in s.m && s.m.replyTo === msgId)?.m;
  const act = (who: string, action: Extract<ClientMessage, { type: 'act' }>['action'], msgId = id()) => {
    t.core.act(who, { type: 'act', v: 1, msgId, seqAck: 0, action });
    return answer(msgId);
  };
  const ask = (who: string, itemId: string, msgId = id()) => {
    t.core.ask(who, { type: 'ask', v: 1, msgId, seqAck: 0, npcId: 'hank', itemId });
    return answer(msgId);
  };
  const setBag = (who: string, items: PlayerSurvival['bag']['items'], more: Partial<PlayerSurvival> = {}) => {
    const p = t.core.survival.get(who);
    t.core.survival.save(who, { ...p, bag: { ...p.bag, items }, ...more }, t.clock.now());
  };
  return { ...t, last, answer, act, ask, setBag };
}
let n = 0;
const id = () => `msg-${(n++).toString(36).padStart(6, '0')}`;

describe('setup', () => {
  it('Hank is the first NPC (tests stand next to him), and his lines cover every species', () => {
    expect(FIRST_NPC.id).toBe('hank');
    expect(() => hankFungiLines()).not.toThrow();
  });
});

describe('the spots you see', () => {
  it('on join: placed spots that are showing, labelled by what they look like; unplaced ones are not sent', () => {
    const at = { x: 5, z: 5 };
    const spot = place('hushcap', at);
    const t = town();
    const kip = t.join('Kip');
    const f = t.last('fungi', kip)!;
    expect(f.spots).toEqual([
      { id: spot, species: 'hushcap', at, label: 'a violet mushroom with three caps', caps: 3 },
    ]);
  });

  it('everyone sees the dream mushrooms (adults only: every settler is an adult)', () => {
    place('lacepipe', { x: 1, z: 1 });
    const t = town(JULY_NIGHT);
    const kip = t.join('Kip');
    expect(t.last('fungi', kip)!.spots.map((s) => s.species)).toEqual(['lacepipe']);
  });

  it('the spots refresh when the hour turns', () => {
    place('hushcap', { x: 5, z: 5 });
    const t = town();
    const kip = t.join('Kip');
    const before = t.sent.filter((s) => s.m.type === 'fungi' && s.to === kip).length;
    t.clock.advance(HOUR);
    t.core.tick();
    expect(t.sent.filter((s) => s.m.type === 'fungi' && s.to === kip).length).toBeGreaterThan(before);
  });
});

describe('picking', () => {
  it('within reach only; then the bag shows the label, not the name, and a stripped spot shows 0 caps until it regrows', () => {
    const t = town();
    const kip = t.join('Kip');
    const mo = t.join('Mo');
    const me = t.core.npcPose();
    const near = place('hushcap', { x: me.x + 1 + 1, z: me.z });
    const far = place('pockmark', { x: me.x + 1 + FUNGI.pickM + 2, z: me.z });
    expect(t.act(kip, { type: 'pick', spotId: far })).toMatchObject({
      code: 'act_refused',
      reason: 'too far',
    });
    expect(t.act(kip, { type: 'pick', spotId: near })).toMatchObject({ type: 'survival' });
    const inv = t.last('inventory', kip)!;
    expect(inv.items.some((s) => s.item === 'hushcap')).toBe(true);
    expect(inv.labels).toEqual({ hushcap: { label: 'a violet mushroom with three caps' } });
    expect(JSON.stringify(inv)).not.toMatch(/Hushcap/);
    // Caps left: still there, one fewer, for everyone. Picked bare (hushcap holds 3): sent with 0 caps until it regrows.
    expect(t.last('fungi', kip)!.spots.find((s) => s.id === near)?.caps).toBe(2);
    expect(t.last('fungi', mo)!.spots.find((s) => s.id === near)?.caps).toBe(2);
    t.act(kip, { type: 'pick', spotId: near });
    t.act(kip, { type: 'pick', spotId: near });
    expect(t.last('fungi', kip)!.spots.find((s) => s.id === near)?.caps).toBe(0); // bare: its base stays
    expect(t.last('fungi', mo)!.spots.find((s) => s.id === near)?.caps).toBe(0);
  });

  it('a retried pick does nothing twice', () => {
    const t = town();
    const kip = t.join('Kip');
    const me = t.core.npcPose();
    const spot = place('hushcap', { x: me.x + 2, z: me.z });
    const msgId = id();
    t.act(kip, { type: 'pick', spotId: spot }, msgId);
    t.act(kip, { type: 'pick', spotId: spot }, msgId);
    expect(t.core.survival.carries(kip, 'hushcap')).toBe(1);
  });

  it('every settler (all adults) may pick the dream mushrooms', () => {
    const t = town(JULY_NIGHT);
    const pip = t.join('Pip');
    const me = t.core.npcPose();
    const spot = place('lacepipe', { x: me.x + 2, z: me.z });
    expect(t.act(pip, { type: 'pick', spotId: spot })).toMatchObject({ type: 'survival' });
  });
});

describe('asking Hank', () => {
  it('he names what he knows you well enough for; the label gives way to the name', () => {
    const t = town();
    const kip = t.join('Kip');
    t.setBag(kip, [{ item: 'hushcap', qty: 1, madeAt: t.clock.now() }]);
    const said = t.ask(kip, 'hushcap') as Of<'npcSay'>;
    expect(said).toMatchObject({ type: 'npcSay', npcId: 'hank', fallback: false });
    // Every settler is an adult: the adult line.
    expect(said.text).toBe(hankFungiLines().named.hushcap!.adult);
    expect(t.core.survival.get(kip).fungi?.known).toEqual(['hushcap']);
    expect(t.last('inventory', kip)!.labels).toBeUndefined();
  });

  it('rares wait until he trusts you; a sack of asks gets his sack line; a non-mushroom is a rock', () => {
    const t = town();
    const kip = t.join('Kip');
    t.setBag(kip, [
      { item: 'waxshelf-strand', qty: 1 },
      { item: 'knife', qty: 1 },
    ]);
    const lines = hankFungiLines();
    expect((t.ask(kip, 'waxshelf-strand') as Of<'npcSay'>).text).toBe(lines.notYet[0]);
    expect((t.ask(kip, 'knife') as Of<'npcSay'>).text).toBe(lines.notMushroom);
    expect(lines.sack).toContain((t.ask(kip, 'waxshelf-strand') as Of<'npcSay'>).text);
    expect(t.core.survival.get(kip).fungi?.known ?? []).toEqual([]);
    // After the window he answers again (rejoin next to him: he walks his route meanwhile).
    t.clock.advance(FUNGI.ask.windowMs + MIN);
    t.core.leave(kip);
    expect(t.join('Kip')).toBe(kip);
    expect((t.ask(kip, 'knife') as Of<'npcSay'>).text).toBe(lines.notMushroom);
  });

  it('only face to face, and only for what you carry', () => {
    const t = town();
    const far = t.joinAt('Far', { x: t.core.npcPose().x + 40, z: t.core.npcPose().z });
    expect(t.ask(far, 'hushcap')).toMatchObject({ type: 'error', code: 'too_far' });
    const kip = t.join('Kip');
    expect(t.ask(kip, 'hushcap')).toMatchObject({ code: 'act_refused', reason: "you're not carrying that" });
  });
});

describe('the lethal meal', () => {
  it('a bluewart eaten while weak makes you a ghost, poisoned', () => {
    const events: Record<string, unknown>[] = [];
    const t = makeTown({ busy: {}, log: (e) => events.push(e) });
    const kip = t.join('Kip');
    const p = t.core.survival.get(kip);
    t.core.survival.save(
      kip,
      {
        ...p,
        needs: { hunger: 2 },
        bag: { ...p.bag, items: [{ item: 'bluewart', qty: 1, madeAt: t.clock.now() }] },
      },
      t.clock.now(),
    );
    t.core.act(kip, { type: 'act', v: 1, msgId: id(), seqAck: 0, action: { type: 'eat', slot: 0 } });
    expect(t.core.ghosts.isGhost(kip)).toBe(true);
    expect(events).toContainEqual(expect.objectContaining({ ev: 'died', cause: 'poisoned' }));
    // It costs a life like any death (#303); what they know of mushrooms stays until a final death.
    expect(t.core.livesLeft(kip)).toBe(LIVES - 1);
    expect(t.core.survival.get(kip).fungi).toBeUndefined();
  });
});

describe('no names before Hank', () => {
  it('a deal in a mushroom you can’t name is refused as `unnamed`, until Hank names it', () => {
    const t = town();
    const kip = t.join('Kip');
    t.setBag(kip, [{ item: 'pockmark', qty: 3, madeAt: t.clock.now() }]);
    const terms = {
      npcId: 'bernardo',
      kind: 'trade' as const,
      give: [{ item: 'pockmark', qty: 3 }],
      get: [{ item: 'cap-broth', qty: 1 }],
    };
    expect(t.core.deals.check(kip, terms, t.core.survival.bagCounts(kip))).toBe('unnamed');
    t.ask(kip, 'pockmark');
    expect(t.core.deals.check(kip, terms, t.core.survival.bagCounts(kip))).not.toBe('unnamed');
  });

  it('Hank’s prompt says they carry mushrooms they can’t name, and never names them; other NPCs hear nothing', async () => {
    const t = town();
    const kip = t.join('Kip');
    t.setBag(kip, [
      { item: 'bluewart', qty: 1, madeAt: t.clock.now() },
      { item: 'pockmark', qty: 1, madeAt: t.clock.now() },
    ]);
    t.ask(kip, 'pockmark'); // named: the bluewart stays unnamed
    await t.talk(kip, 'Found these by the big caps.');
    const hank = t.calls.at(-1)!;
    const prompt = `${hank.system}\n${hank.user}`;
    expect(prompt).toContain(UNNAMED_LINE);
    expect(prompt.toLowerCase()).not.toContain('bluewart');
    // Anyone else: no line, and no name either.
    const other = CAST.find((c) => c.id !== 'hank')!.id;
    const b = t.core.npcPose(other);
    const ben = t.joinAt('Ben', { x: b.x + 1, z: b.z });
    t.setBag(ben, [{ item: 'bluewart', qty: 1, madeAt: t.clock.now() }]);
    await t.core.talk(ben, {
      type: 'talk',
      v: 1,
      msgId: id(),
      seqAck: 0,
      npcId: other,
      text: 'Hello there.',
    });
    const bern = t.calls.at(-1)!;
    const bp = `${bern.system}\n${bern.user}`;
    expect(bp).not.toContain(UNNAMED_LINE);
    expect(bp.toLowerCase()).not.toContain('bluewart');
  });
});

describe('a faint hunch survives a final death (Azia)', () => {
  it('the new person starts fed, knowing no names, with a hunch for each species the old one knew', () => {
    const t = town();
    const kip = t.join('Kip');
    const p = t.core.survival.get(kip);
    t.core.survival.save(
      kip,
      { ...p, fungi: { known: ['bluewart', 'pockmark'], hunch: { hushcap: 'safe' } } },
      t.clock.now(),
    );
    // Starve into a ghost: a death with lives left keeps what you know.
    const q = t.core.survival.get(kip);
    t.core.survival.save(kip, { ...q, needs: { hunger: 0 } }, t.clock.now());
    for (let i = 0; i < SURVIVAL.hunger.starveAfterMin + 5; i++) {
      t.clock.advance(MIN);
      t.core.tick();
    }
    expect(t.core.ghosts.isGhost(kip)).toBe(true);
    expect(t.core.survival.get(kip).fungi?.known).toEqual(['bluewart', 'pockmark']);
    // The ghost clock runs out: this life is over.
    t.clock.advance(GHOST.windowMs);
    t.core.tick();
    expect(t.core.survival.get(kip).fungi).toEqual({
      known: [],
      hunch: { bluewart: 'unsafe', pockmark: 'safe' },
    });
    t.clock.advance(3 * 86_400_000); // days pass before "Begin again"
    const msgId = id();
    t.core.rebirth(kip, {
      type: 'rebirth',
      v: 1,
      msgId,
      seqAck: 0,
      settler: { name: 'Wren', driftedFrom: '', leavingBehind: '', look: defaultLook() },
    });
    const fresh = (t.answer(msgId) as Of<'reborn'>).playerId;
    t.core.leave(kip);
    t.online.delete(kip);
    expect(t.join('Kip')).toBe(fresh);
    const now = t.core.survival.get(fresh);
    expect(now.fungi).toEqual({ known: [], hunch: { bluewart: 'unsafe', pockmark: 'safe' } });
    expect(now.needs.hunger).toBeGreaterThan(SURVIVAL.hunger.max - 5);
    expect(now.bag.items.map((s) => s.item)).toEqual(['tent-kit']);
  });
});

describe('the mycelium on the server', () => {
  it('stripping a patch dims its links for everyone; Hank remarks once a day, then his talk turn gets the note once', async () => {
    const t = town();
    const kip = t.join('Kip');
    const me = t.core.npcPose();
    const a = place('pockmark', { x: me.x + 2, z: me.z });
    const b = place('pockmark', { x: me.x + 2, z: me.z + 10 });
    const mo = t.join('Mo');
    for (let i = 0; i < 3; i++) t.act(kip, { type: 'pick', spotId: a });
    const seen = t.last('fungi', mo)!.spots;
    expect(seen.find((s) => s.id === a)?.caps).toBe(0); // bare: base only
    expect(seen.find((s) => s.id === b)?.stressed).toBe(1); // one hop: level 0.5 of a possible 3
    t.setBag(kip, [{ item: 'pockmark', qty: 1, madeAt: t.clock.now() }]);
    const lines = hankFungiLines();
    const first = (t.ask(kip, 'pockmark') as Of<'npcSay'>).text;
    expect(lines.overpick.last.some((l) => first.endsWith(l))).toBe(true);
    const second = (t.ask(kip, 'pockmark') as Of<'npcSay'>).text;
    expect(lines.overpick.last.some((l) => second.endsWith(l))).toBe(false);
    await t.talk(kip, 'Long day picking. Look at all these!');
    const prompt = `${t.calls.at(-1)!.system}\n${t.calls.at(-1)!.user}`;
    expect(prompt).toContain(OVERPICK_NOTE);
    expect(prompt.toLowerCase()).not.toContain('pockmark');
    await t.talk(kip, 'And these too.');
    expect(`${t.calls.at(-1)!.system}\n${t.calls.at(-1)!.user}`).not.toContain(OVERPICK_NOTE);
  });
  it('a creature hunted by a patch starts a flush there; Hank says where it began', () => {
    const t = town();
    const scout = t.joinAt('Scout', { x: 0, z: 0 });
    const snap = t.sent
      .filter((x) => x.to === scout && x.m.type === 'snap' && x.m.creatures)
      .map((x) => x.m as Of<'snap'>)
      .at(-1);
    const huntable = ['capcrab', 'gillfinch', 'mossback', 'puffhopper', 'thistlehound', 'whistlewhorl'];
    const c = snap?.creatures?.find((x) => huntable.includes(x.species));
    expect(c, 'something huntable is out').toBeDefined();
    const at = posAt(c!.motion, t.clock.now());
    const spot = place('pockmark', { x: at.x + 2, z: at.z });
    const mo = t.joinAt('Mo', { x: at.x + 1, z: at.z });
    t.core.survival.give('hank', mo, 'knife');
    expect(t.act(mo, { type: 'hunt', creatureId: c!.id })).toMatchObject({ type: 'survival' });
    expect(t.last('fungi', mo)!.spots.find((s) => s.id === spot)?.flush).toBe(true);
    // Hank, asked about one: where it began (the nearest named place), and when.
    const kip = t.join('Kip');
    t.setBag(kip, [{ item: 'pockmark', qty: 1, madeAt: t.clock.now() }]);
    const text = (t.ask(kip, 'pockmark') as Of<'npcSay'>).text;
    expect(text).toMatch(/ today[. ]/);
    expect(text).not.toMatch(/[{}]/);
  });
});
