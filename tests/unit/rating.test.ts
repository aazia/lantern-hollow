// Content ratings: characters' lexicon in code (docs/design/drafts/young-players.md §3). Fails safe.
import { describe, expect, it } from 'vitest';
import { rate, rateAll, ratingSql, visibleTo } from '../../src/sim/rating.ts';

describe('rating texts', () => {
  it("the hollow's own words and general drug and sex terms are adult", () => {
    for (const t of [
      'Simone smoked lacepipe by the pond.',
      'Kip ate a hushcap and saw the dream by the pond.',
      'They were dreaming awake all night.',
      'Bagel got drunk on the berry wine.',
      'Hank thinks Wren and Lune are lovers.',
      'Augie kissed her under the lantern.',
      'They spent the night in his tent.',
      'Simone says some mushrooms make you trip.',
      'He got so high off that pipe.',
      'Augie asked Simone on a date.',
    ])
      expect(rate(t), t).toBe('adult');
  });

  it("the exceptions stay 'all': height, journeys, Bagel's Spirit, garden beds", () => {
    for (const t of [
      'Meet me at the high stones.',
      'The high root arch is slippery after rain.',
      'A long trip down the river to the reef.',
      'Bagel says the Spirit comes to know itself in history.',
      'Hank dug a new garden bed by his cave.',
      'The river bed is full of glowing pebbles.',
      'Kip told Hank he was tired and missed his sister.',
      "What's the date of the lantern evening?",
      'I had a strange dream last night about my mother.',
    ])
      expect(rate(t), t).toBe('all');
  });

  it('case, punctuation and curly quotes do not hide a term', () => {
    expect(rate('LACEPIPE!!')).toBe('adult');
    expect(rate('“Shrooms,” she said.')).toBe('adult');
    expect(rate('Making   out — by the river.')).toBe('adult');
    expect(rate('')).toBe('all');
    expect(rate(null)).toBe('all');
  });

  it('several texts rate as one; a missing rating counts as adult for a young player', () => {
    expect(rateAll('A calm evening.', 'Then the wine came out.')).toBe('adult');
    expect(rateAll('A calm evening.', undefined)).toBe('all');
    expect(visibleTo('young', 'all')).toBe(true);
    expect(visibleTo('young', 'adult')).toBe(false);
    expect(visibleTo('young', null)).toBe(false);
    expect(visibleTo('adult', null)).toBe(true);
    expect(ratingSql('young', 'm.rating')).toBe("m.rating = 'all'");
  });
});
