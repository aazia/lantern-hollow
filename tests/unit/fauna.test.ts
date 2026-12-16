// The hollow's animals are its own (src/sim/fauna.ts): prompts name them, code refuses Earth ones.
import { describe, expect, it } from 'vitest';
import { earthAnimal, FAUNA_RULE, HOLLOW_ANIMALS } from '../../src/sim/fauna.ts';
import { forumSystem } from '../../src/sim/prompts/forum.v3.ts';
import { npcTalkSystem } from '../../src/sim/prompts/npcTalk.v2.ts';
import { CAST } from '../../src/sim/cast.ts';
import { FORMAT } from '../../src/sim/forum.ts';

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
  it("the talk and Forum prompts carry the rule and name the hollow's own animals", () => {
    const [a, b] = CAST;
    expect(npcTalkSystem(a!, b!, 'news', CAST)).toContain(FAUNA_RULE);
    expect(forumSystem(CAST[0]!, CAST, FORMAT)).toContain(FAUNA_RULE);
    expect(FAUNA_RULE).toContain(HOLLOW_ANIMALS[0]);
  });
  it("the hollow's animals come from content/creatures, in plural", () => {
    expect(HOLLOW_ANIMALS).toEqual(
      expect.arrayContaining(['puffhoppers', 'veilwings', 'luna moths', 'gillfinches', 'petalfish']),
    );
    expect(HOLLOW_ANIMALS).not.toContain('settlers');
  });
});
