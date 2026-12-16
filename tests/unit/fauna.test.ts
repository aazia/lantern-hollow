// The hollow's animals are its own (src/sim/fauna.ts): prompts name them, code refuses Earth ones.
import { describe, expect, it } from 'vitest';
import { earthAnimal, FAUNA_RULE, HOLLOW_ANIMALS } from '../../src/sim/fauna.ts';

describe('Earth animals', () => {
  it('are caught as whole words, plurals too', () => {
    expect(earthAnimal('Rabbit stew, if you wait an hour.')).toBe('rabbit');
    expect(earthAnimal('Two deer by the bank.')).toBe('deer');
    expect(earthAnimal('Foxes again.')).toBe('foxes');
    expect(earthAnimal('Rabbit stew, and a white rabbit.')).toBe('rabbit');
    expect(earthAnimal('An owl on the porch, "a saying" aside.')).toBe('owl');
  });
  it('leave the hollow alone: its creatures, the tent frog, moths, and words that merely contain one', () => {
    for (const t of [
      'A lampwing on the porch.',
      'Ask the frog.',
      'Seventy-one luna moths now.',
      'I can bear it.',
      'The night in which all cows are black.',
      'Concatenate the scattered rations.',
      "Minerva's owl flies at dusk, Bernardo.",
      'The owl of Minerva, again.',
      'Still counting on the owl that comes later?',
      'How is your white rabbit, Hank?',
      'Hank said, "where the bittern and the meadow-hen lurk."',
    ])
      expect(earthAnimal(t)).toBeNull();
  });
  it("the hollow's animals come from content/creatures, in plural", () => {
    expect(HOLLOW_ANIMALS).toEqual(
      expect.arrayContaining(['puffhoppers', 'veilwings', 'luna moths', 'gillfinches', 'petalfish']),
    );
    expect(HOLLOW_ANIMALS).not.toContain('settlers');
    expect(FAUNA_RULE).toContain('puffhoppers');
  });
});
