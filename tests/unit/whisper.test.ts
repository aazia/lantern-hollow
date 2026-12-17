import { describe, expect, it } from 'vitest';
import { isWhisper, parseWhisper, whisperNames } from '../../src/ui/whisper.ts';

const P = [
  { id: 'p1', name: 'Kip' },
  { id: 'p2', name: 'Kip Moss' },
  { id: 'p3', name: 'Juniper' },
];

describe('/w name words', () => {
  it('the longest online name the words start with, any case; the rest is the message', () => {
    expect(parseWhisper('/w kip moss are you there', P)).toEqual({
      to: 'p2',
      toName: 'Kip Moss',
      text: 'are you there',
    });
    expect(parseWhisper('/w Kip hello', P)).toEqual({ to: 'p1', toName: 'Kip', text: 'hello' });
    expect(parseWhisper('/W JUNIPER  psst ', P)).toEqual({ to: 'p3', toName: 'Juniper', text: 'psst' });
  });
  it('a name must end at a space: "Kipling" is nobody', () => {
    expect(parseWhisper('/w Kipling hi', P)).toEqual({ error: 'no_name', typed: 'Kipling' });
  });
  it('no message, or not a whisper', () => {
    expect(parseWhisper('/w Juniper', P)).toEqual({ error: 'nothing_said', typed: 'Juniper' });
    expect(parseWhisper('hello /w Kip', P)).toBeNull();
    expect(parseWhisper('/where', P)).toBeNull();
    expect(isWhisper('/w')).toBe(true);
  });
  it('names offered while typing one, none once you are writing the message', () => {
    expect(whisperNames('/w ', P).map((p) => p.name)).toEqual(['Juniper', 'Kip', 'Kip Moss']);
    expect(whisperNames('/w ki', P).map((p) => p.name)).toEqual(['Kip', 'Kip Moss']);
    expect(whisperNames('/w Juniper hi', P)).toEqual([]);
    expect(whisperNames('hello', P)).toEqual([]);
  });
});
