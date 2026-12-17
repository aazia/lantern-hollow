import { describe, expect, it } from 'vitest';
import { PAUSE_MS, Saver } from '../../src/ui/journalSave.ts';

describe('journal autosave', () => {
  it('saves after a pause in typing, not while typing', () => {
    const s = new Saver();
    s.edit(0);
    expect(s.due(PAUSE_MS - 1)).toBe(false);
    s.edit(4000);
    expect(s.due(PAUSE_MS + 100)).toBe(false); // still typing
    expect(s.due(4000 + PAUSE_MS)).toBe(true);
  });
  it('one save in flight; a change meanwhile is saved when it comes back', () => {
    const s = new Saver();
    s.edit(0);
    s.sent('a');
    expect(s.busy()).toBe(true);
    s.edit(1000);
    expect(s.due(99999)).toBe(false); // waits for the first
    expect(s.acked('b', 2000)).toBe(false); // not ours
    expect(s.acked('a', 2000)).toBe(true); // the change since is due at once
    expect(s.due(2000)).toBe(true);
  });
  it('nothing changed: acked leaves it clean; a failure keeps it unsaved', () => {
    const s = new Saver();
    s.edit(0);
    s.sent('a');
    expect(s.acked('a', 10)).toBe(false);
    expect(s.dirty()).toBe(false);
    s.edit(20);
    s.sent('b');
    s.failed(30);
    expect(s.dirty()).toBe(true);
    expect(s.due(30 + PAUSE_MS)).toBe(true);
  });
});
