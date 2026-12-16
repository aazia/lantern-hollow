// The decisions log without conflicts (engineering.md §19.12): file names, rendering, and joining below the marker.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { joinLog, LOG, MARKER, parseEntry, type Entry } from '../../tools/decisions/join.ts';

const e = (file: string, text: string): Entry => {
  const r = parseEntry(file, text);
  if (!r.entry) throw new Error(r.error);
  return r.entry;
};

describe('decision files', () => {
  it('takes the date and session from the name', () => {
    expect(e('2026-12-16-backend-memory.md', 'Episodes.\n')).toEqual({
      file: '2026-12-16-backend-memory.md',
      date: '2026-12-16',
      session: 'backend',
      text: 'Episodes.',
    });
  });
  it('rejects bad names, empty bodies, and bodies that repeat the date', () => {
    expect(parseEntry('memory.md', 'x').error).toMatch(/name must be/);
    expect(parseEntry('2026-12-16-Backend-x.md', 'x').error).toMatch(/name must be/);
    expect(parseEntry('2026-13-45-backend-x.md', 'x').error).toMatch(/not a date/);
    expect(parseEntry('2026-12-16-backend-x.md', '  \n').error).toMatch(/empty/);
    expect(parseEntry('2026-12-16-backend-x.md', '- 2026-12-16 [backend]: x').error).toMatch(
      /date and session/,
    );
    expect(parseEntry('2026-12-16-backend-x.md', MARKER).error).toMatch(/marker/);
  });
});

describe('joining', () => {
  const head = '# Decisions\n- 2026-12-15 [pm]: old, hand-written.\n';
  const entries = [
    e('2026-12-17-client-b.md', 'Later.'),
    e('2026-12-16-visuals-a.md', 'Two lines\nof text.'),
    e('2026-12-16-backend-z.md', 'Same day.'),
  ];

  it('keeps the old log, adds the marker once, and writes the files in date then name order', () => {
    const out = joinLog(head, entries);
    expect(out).toBe(
      `${head}\n${MARKER}\n- 2026-12-16 [backend]: Same day.\n- 2026-12-16 [visuals]: Two lines\n  of text.\n- 2026-12-17 [client]: Later.\n`,
    );
  });
  it('is idempotent and replaces only what is below the marker', () => {
    const once = joinLog(head, entries);
    expect(joinLog(once, entries)).toBe(once);
    expect(joinLog(`${once}- hand edit below the marker\n`, entries)).toBe(once);
  });
  it('leaves the real log above the marker untouched', () => {
    const real = readFileSync(LOG, 'utf8');
    const before = real.includes(MARKER) ? real.slice(0, real.indexOf(MARKER)) : real;
    expect(joinLog(real, []).startsWith(before.replace(/\s*$/, '\n'))).toBe(true);
  });
});
