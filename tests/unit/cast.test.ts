// Cast files (content/cast/<id>.json and <id>.voice.json, npcs.md §5.1, living-npcs.md §14.8a): every real file
// validates against shared/cast.ts, and the cross-file rules hold. The fixture newt documents the shape.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CastFile, VoiceFile, checkCast, TOWN_BANNED } from '../../shared/cast.ts';
import { checkValues } from '../../src/sim/friendship.ts';

const DIR = 'content/cast';
const FIX = 'tests/unit/fixtures/cast';
const read = (p: string): unknown => JSON.parse(fs.readFileSync(p, 'utf8'));
const files = (dir: string, suffix: string, not?: string) =>
  fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(suffix) && !(not && f.endsWith(not)))
    .sort()
    .map((f) => path.join(dir, f));

describe('the cast schema', () => {
  it('accepts the example newt and its voice', () => {
    const c = CastFile.parse(read(`${FIX}/wick.json`));
    const v = VoiceFile.parse(read(`${FIX}/wick.voice.json`));
    expect(checkCast([c], [v])).toEqual([]);
    expect(checkValues(c.values)).toEqual([]);
  });

  it('rejects values that do not sum to 1, unknown fields, and unknown value scores', () => {
    const base = read(`${FIX}/wick.json`) as Record<string, unknown>;
    expect(CastFile.safeParse({ ...base, values: { insight: 0.5 } }).success).toBe(false);
    expect(CastFile.safeParse({ ...base, values: { charm: 1 } }).success).toBe(false);
    expect(CastFile.safeParse({ ...base, friendship: 50 }).success).toBe(false);
  });

  it('rejects secrets at thresholds that do not exist, and self-redirects', () => {
    const base = read(`${FIX}/wick.json`) as Record<string, unknown>;
    expect(CastFile.safeParse({ ...base, secrets: [{ at: 50, text: 'x' }] }).success).toBe(false);
    expect(
      CastFile.safeParse({ ...base, gossip: { disposition: 'gossip', considersGossips: ['wick'] } }).success,
    ).toBe(false);
  });

  it('cross-file checks catch a missing voice and an unknown redirect', () => {
    const c = CastFile.parse({
      ...(read(`${FIX}/wick.json`) as object),
      gossip: { disposition: 'discreet', considersGossips: ['fenwick'] },
    });
    expect(checkCast([c], [])).toEqual([
      'wick: considersGossips names "fenwick", which has no cast file',
      'wick: no wick.voice.json',
    ]);
  });

  it('town-wide banned phrases are lower case (matched case-insensitively)', () => {
    for (const p of TOWN_BANNED) expect(p).toBe(p.toLowerCase());
  });
});

describe('the real cast files', () => {
  const casts = files(DIR, '.json', '.voice.json');
  const voices = files(DIR, '.voice.json');

  it.each(casts.length ? casts : ['(none yet)'])('%s is a valid cast file', (f) => {
    if (f === '(none yet)') return;
    const r = CastFile.safeParse(read(f));
    expect(r.success ? [] : r.error.issues).toEqual([]);
    if (r.success) expect(path.basename(f)).toBe(`${r.data.id}.json`);
  });

  it.each(voices.length ? voices : ['(none yet)'])('%s is a valid voice file', (f) => {
    if (f === '(none yet)') return;
    const r = VoiceFile.safeParse(read(f));
    expect(r.success ? [] : r.error.issues).toEqual([]);
    if (r.success) expect(path.basename(f)).toBe(`${r.data.id}.voice.json`);
  });

  it('every cast file has a voice file and redirects name real NPCs', () => {
    const c = casts.map((f) => CastFile.parse(read(f)));
    const v = voices.map((f) => VoiceFile.parse(read(f)));
    expect(checkCast(c, v)).toEqual([]);
  });
});
