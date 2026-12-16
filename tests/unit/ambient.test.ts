// Ambient chatter (CLAUDE.md §0, content/cast/ambient/, src/sim/ambient.ts): characters' bank parses, covers every
// founder pair, and is chosen by time of day without repeating to a listener within a week.
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AMBIENT } from '../../src/sim/config.ts';
import { AMBIENT_BANK, ambientWhen, loadAmbient, pickAmbient } from '../../src/sim/ambient.ts';
import { pairKey } from '../../src/sim/director.ts';
import { createRng } from '../../src/sim/rng.ts';

const DAY = 86_400_000;
const founders = readdirSync('content/cast')
  .filter((f) => /^[a-z]+\.json$/.test(f))
  .map((f) => f.replace('.json', ''));

describe('the ambient bank', () => {
  it('has a file for every pair of founders, and only for them', () => {
    const want = founders.flatMap((a, i) => founders.slice(i + 1).map((b) => pairKey(a, b))).sort();
    expect([...AMBIENT_BANK.keys()].sort()).toEqual(want);
    expect(readdirSync('content/cast/ambient').filter((f) => f.endsWith('.json'))).toHaveLength(want.length);
  });

  it('every pair has something for day, evening and night', () => {
    for (const [k, ex] of AMBIENT_BANK)
      for (const t of ['day', 'evening', 'night'])
        expect(
          ex.some((e) => e.when === t || e.when === 'any'),
          `${k} ${t}`,
        ).toBe(true);
  });

  it('refuses a bad file', () => {
    const ok = {
      pair: ['bagel', 'hank'],
      exchanges: [
        {
          id: 'x-1',
          when: 'any',
          lines: [
            { by: 'bagel', text: 'a' },
            { by: 'hank', text: 'b' },
          ],
        },
      ],
    };
    expect(() => loadAmbient([ok])).not.toThrow();
    expect(() => loadAmbient([{ ...ok, pair: ['hank', 'bagel'] }])).toThrow(/alphabetical/);
    expect(() =>
      loadAmbient([
        {
          ...ok,
          exchanges: [
            {
              ...ok.exchanges[0],
              lines: [
                { by: 'lune', text: 'a' },
                { by: 'hank', text: 'b' },
              ],
            },
          ],
        },
      ]),
    ).toThrow(/one of the pair/);
    expect(() => loadAmbient([ok, ok])).toThrow(/twice/);
  });
});

describe('choosing an exchange', () => {
  const bank = loadAmbient([
    {
      pair: ['bagel', 'hank'],
      exchanges: [
        {
          id: 'd',
          when: 'day',
          lines: [
            { by: 'bagel', text: 'a' },
            { by: 'hank', text: 'b' },
          ],
        },
        {
          id: 'n',
          when: 'night',
          lines: [
            { by: 'hank', text: 'c' },
            { by: 'bagel', text: 'd' },
          ],
        },
        {
          id: 'any',
          when: 'any',
          lines: [
            { by: 'hank', text: 'e' },
            { by: 'bagel', text: 'f' },
          ],
        },
      ],
    },
  ]);
  const ids = (hour: number, heard = new Map<string, number>(), now = 100 * DAY) => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++)
      seen.add(pickAmbient('hank', 'bagel', hour, heard, now, createRng(`t${i}`), bank)?.id ?? 'none');
    return [...seen].sort();
  };

  it('day until 17:30, evening until 23:00, then night', () => {
    expect([5.5, 12, 17.49].map(ambientWhen)).toEqual(['day', 'day', 'day']);
    expect([17.5, 22.9].map(ambientWhen)).toEqual(['evening', 'evening']);
    expect([23, 2, 5.49].map(ambientWhen)).toEqual(['night', 'night', 'night']);
  });

  it('fits the time of day, either way round', () => {
    expect(ids(12)).toEqual(['any', 'd']);
    expect(ids(2)).toEqual(['any', 'n']);
    expect(ids(20)).toEqual(['any']);
  });

  it('nothing heard within the week repeats; after it, it may', () => {
    const now = 100 * DAY;
    expect(ids(12, new Map([['d', now - DAY]]), now)).toEqual(['any']);
    expect(
      ids(
        12,
        new Map([
          ['d', now - DAY],
          ['any', now - 2 * DAY],
        ]),
        now,
      ),
    ).toEqual(['none']);
    expect(ids(12, new Map([['d', now - AMBIENT.noRepeatDays * DAY]]), now)).toEqual(['any', 'd']);
  });

  it('a pair with no bank gets nothing', () => {
    expect(pickAmbient('lune', 'hank', 12, new Map(), 0, createRng('x'), bank)).toBeNull();
  });
});
