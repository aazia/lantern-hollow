import { afterEach, describe, expect, it } from 'vitest';
import { isOff, setOff, takeOutIfOff } from '../../src/ui/features.ts';

afterEach(() => setOff());

describe("what v1 leaves out (the server's welcome.off)", () => {
  it('names nothing off until the server says', () => {
    expect(isOff('hunting')).toBe(false);
    expect(isOff('lanternWalk')).toBe(false);
  });
  it('takes the matching ones out in place when the system is off, and only then', () => {
    const items = [{ walk: true }, { walk: false }, { walk: true }];
    expect(takeOutIfOff('lanternWalk', items, (i) => i.walk)).toEqual([]);
    expect(items).toHaveLength(3);
    setOff(['lanternWalk']);
    const out = takeOutIfOff('lanternWalk', items, (i) => i.walk);
    expect(out).toHaveLength(2);
    expect(items).toEqual([{ walk: false }]);
    expect(takeOutIfOff('lanternWalk', items, (i) => i.walk)).toEqual([]); // a second welcome changes nothing
  });
  it('leaves a system alone that the list does not name', () => {
    setOff(['gladeVendors']);
    const items = [{ walk: true }];
    expect(takeOutIfOff('lanternWalk', items, (i) => i.walk)).toEqual([]);
    expect(items).toHaveLength(1);
  });
});
