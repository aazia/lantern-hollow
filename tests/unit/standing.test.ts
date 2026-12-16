// Decision #161: relationship values are never shown. Closeness reaches the NPC only as behaviour (tells), and what
// opens with closeness ramps in just before its threshold, stable within a conversation.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TellsFile } from '../../shared/cast.ts';
import { FIRST_NPC } from '../../src/sim/cast.ts';
import {
  bandOf,
  cooledState,
  opens,
  rampChance,
  STANDING,
  standing,
  tellsFor,
  type StandingInput,
} from '../../src/sim/standing.ts';
import { TELLS } from '../../src/sim/tells.ts';

const DAY = 86_400_000;
const at = (friendship: number, more: Partial<StandingInput> = {}): StandingInput => ({
  friendship,
  highest: friendship,
  lastLossAt: null,
  now: 10 * DAY,
  conversationKey: 'hank:kip:1',
  name: 'Kip',
  ...more,
});
const BAND_WORDS = /\b(stranger|acquaintance|friendship|band|score|points?)\b/i;

describe('every tells file', () => {
  const dir = 'content/cast/tells';
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')))
    it(`${f} is valid and never names a band or a number`, () => {
      const t = TellsFile.parse(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
      expect(f).toBe(`${t.npc}.json`);
      for (const tell of [...Object.values(t.bands).flat(), ...Object.values(t.cooled).flat()]) {
        expect(tell.text).not.toMatch(/\d/);
        expect(tell.text).not.toMatch(/\b(stranger|acquaintance|band|score)\b/i);
      }
    });
});

describe('standing', () => {
  it('bands: stranger <20, acquaintance, friend from 40, close 60–99, known at 100', () => {
    expect([0, 19, 20, 39, 40, 59, 60, 80, 99, 100].map(bandOf)).toEqual([
      'stranger',
      'stranger',
      'acquaintance',
      'acquaintance',
      'friend',
      'friend',
      'close',
      'close',
      'close',
      'known',
    ]);
  });

  it('things ramp in over the ten points before their threshold, stable per conversation', () => {
    expect(rampChance(29, 40)).toBe(0);
    expect(rampChance(35, 40)).toBeCloseTo(0.5);
    expect(rampChance(40, 40)).toBe(1);
    expect(opens(at(29), 40, 'stories')).toBe(false);
    expect(opens(at(40), 40, 'stories')).toBe(true);
    const k = (i: number) => at(35, { conversationKey: `hank:kip:${i}` });
    expect(opens(k(1), 40, 'stories')).toBe(opens(k(1), 40, 'stories'));
    const share =
      Array.from({ length: 400 }, (_, i) => opens(k(i), 40, 'stories')).filter(Boolean).length / 400;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
  });

  it('cooled: a judged loss in the last three days is a slight; falling a band below the best is neglect; both fade', () => {
    expect(cooledState(at(30, { lastLossAt: 9 * DAY }))).toBe('slight');
    expect(cooledState(at(30, { lastLossAt: 6 * DAY }))).toBeNull();
    expect(cooledState(at(30, { highest: 65 }))).toBe('neglect');
    expect(cooledState(at(65, { highest: 65 }))).toBeNull(); // warmed back up
  });

  const hank = TELLS.get(FIRST_NPC.id);
  it.skipIf(!hank)(
    'the turn gets a few behaviours for the band, cooled ones when cooled, and next-band leaks near the edge',
    () => {
      if (!hank) return;
      const texts = (i: StandingInput) => tellsFor(hank, i).map((t) => t.text);
      expect(texts(at(5)).every((t) => hank.bands.stranger.some((x) => x.text === t))).toBe(true);
      expect(texts(at(5)).length).toBeLessThanOrEqual(STANDING.perTurn);
      expect(
        texts(at(30, { lastLossAt: 9 * DAY })).some((t) => hank.cooled.slight.some((x) => x.text === t)),
      ).toBe(true);
      const leaks = hank.bands.friend.filter((t) => t.leak).map((t) => t.text);
      if (leaks.length) {
        expect(texts(at(25)).some((t) => leaks.includes(t))).toBe(false);
        expect(texts(at(39)).some((t) => leaks.includes(t))).toBe(true); // ramp nearly 1 at 39
      }
    },
  );

  it.skipIf(!hank)('the standing section never carries a number or a band name, at any closeness', () => {
    for (const f of [0, 15, 25, 38, 45, 65, 85, 100]) {
      const s = standing(FIRST_NPC, at(f), hank);
      const own = s.split('\n\n')[0] ?? '';
      expect(own).not.toMatch(/\d/);
      expect(own.replace(/How you are with Kip right now[^:]*:/, '')).not.toMatch(BAND_WORDS);
    }
  });
});
