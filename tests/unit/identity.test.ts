// Connect or stay solo (src/player/identity.ts): only a valid dev identity connects, same rule as the server's.
import { describe, expect, it } from 'vitest';
import { devIdentity } from '../../src/player/identity.ts';

describe('devIdentity', () => {
  it('no ?as, or an empty one, stays solo', () => {
    expect(devIdentity('')).toBeNull();
    expect(devIdentity('?shot&q=low')).toBeNull();
    expect(devIdentity('?as=')).toBeNull();
    expect(devIdentity('?as=%20%20')).toBeNull();
  });
  it('a valid name connects, trimmed and capped at 32', () => {
    expect(devIdentity('?as=Azia')).toBe('Azia');
    expect(devIdentity('?shot&as=Kip%20Moss')).toBe('Kip Moss');
    expect(devIdentity('?as=Élodie_2')).toBe('Élodie_2');
    expect(devIdentity('?as=' + 'a'.repeat(40))).toBe('a'.repeat(32));
  });
  it('anything the server would refuse stays solo', () => {
    expect(devIdentity('?as=%3Cb%3E')).toBeNull();
    expect(devIdentity('?as=a/b')).toBeNull();
  });
});
